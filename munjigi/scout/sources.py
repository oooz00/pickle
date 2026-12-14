"""Snapshot loading: contest/hackathon feeds and their raw source text.

Every opportunity carries a raw document (`data/raw/<id>.txt`) that the agent
reads before judging. The document declares what kind of evidence it is, so a
judgement can never quietly rest on a summary we wrote ourselves.
"""
from __future__ import annotations

import hashlib
import json
import re
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path

from .config import KST, Paths, parse_dt

RAW_KINDS = ("page_excerpt", "record_snapshot", "operator_note", "exclusion_note")


@dataclass
class Opportunity:
    id: str
    feed: str
    kind: str  # contest | hackathon
    title: str
    status: str
    deadline: datetime | None
    deadline_label: str
    organizer: str
    platform: str
    url: str
    prize_display: str
    prize_krw: int | None
    summary: str
    requirements: list[str]
    note: str
    category: str
    eligibility_text: str
    eligibility_risk: str
    solo_ok: bool | None
    raw_text: str
    raw_kind: str
    raw_source: str
    record: dict = field(default_factory=dict)

    @property
    def tags(self) -> list[str]:
        parts = [self.category or "", self.title, " ".join(self.requirements), self.summary]
        return [p for p in parts if p]

    @property
    def revision(self) -> str:
        """Hash of the fields that change what the user can do about it."""
        payload = {
            "title": self.title,
            "status": self.status,
            "deadline": self.deadline.isoformat() if self.deadline else None,
            "prize": self.prize_display,
            "requirements": self.requirements,
            "eligibility": self.eligibility_text,
            "solo_ok": self.solo_ok,
            "raw": hashlib.sha1(self.raw_text.encode("utf-8")).hexdigest(),
        }
        blob = json.dumps(payload, ensure_ascii=False, sort_keys=True)
        return hashlib.sha1(blob.encode("utf-8")).hexdigest()[:16]

    @property
    def facts(self) -> str:
        """Coarser than `revision`: what a notification would tell the user."""
        payload = [self.title, self.deadline.isoformat() if self.deadline else None,
                   self.prize_display, self.status]
        return hashlib.sha1(json.dumps(payload, ensure_ascii=False).encode("utf-8")).hexdigest()[:16]

    def search_text(self) -> str:
        return "\n".join([self.title, self.summary, self.note, self.eligibility_text,
                          " ".join(self.requirements), self.raw_text])


@dataclass
class Snapshot:
    feed: str
    taken_at: datetime
    path: Path
    items: list[Opportunity]
    excluded: list[dict]
    raw_hash: str


def _doc_meta(data_dir: Path, item_id: str) -> dict | None:
    path = data_dir / "raw" / f"{item_id}.txt"
    if not path.exists():
        return None
    text = path.read_text(encoding="utf-8")
    kind, source, fetched_at, body = "record_snapshot", "", "", text
    if text.startswith("---"):
        end = text.find("\n---", 3)
        if end != -1:
            header = text[3:end]
            body = text[end + 4:].lstrip("\n")
            for line in header.splitlines():
                key, _, value = line.partition(":")
                key, value = key.strip(), value.strip()
                if key == "kind":
                    kind = value
                elif key == "source":
                    source = value
                elif key == "fetched_at":
                    fetched_at = value
    return {"kind": kind, "source": source, "fetched_at": fetched_at, "body": body.strip()}


def _record_text(item: dict) -> str:
    rows = [
        ("제목", item.get("title")), ("주최", item.get("organizer")), ("접수처", item.get("platform")),
        ("마감 표기", item.get("deadline_label")), ("마감", item.get("deadline_kst")),
        ("상금", item.get("prize_display")), ("요약", item.get("summary")),
        ("제출물", " / ".join(item.get("requirements") or [])), ("확인 메모", item.get("note")),
    ]
    lines = [f"{label}: {value}" for label, value in rows if value]
    if item.get("eligibility"):
        lines.append(f"참가 자격: {item['eligibility']}")
    if item.get("eligibility_risk"):
        lines.append(f"자격 위험도: {item['eligibility_risk']}")
    if item.get("official_url"):
        lines.append(f"원문: {item['official_url']}")
    return "\n".join(lines)


def _to_opportunity(item: dict, feed: str, kind: str, data_dir: Path,
                    taken_at: datetime) -> Opportunity:
    """Raw text is the snapshot's own record unless a page excerpt or operator
    note overrides it. A later revision never leaks into an earlier run."""
    doc = _doc_meta(data_dir, item["id"])
    raw_text, raw_kind, raw_source = _record_text(item), "record_snapshot", ""
    if doc and doc["kind"] in ("page_excerpt", "operator_note", "exclusion_note"):
        raw_text, raw_kind, raw_source = doc["body"], doc["kind"], doc["source"]
    elif doc:
        raw_source = doc["source"]
    if not raw_text:
        raw_text = item.get("title", item["id"])
    return Opportunity(
        id=item["id"],
        feed=feed,
        kind=kind,
        title=item.get("title", item["id"]),
        status=item.get("status", "candidate"),
        deadline=parse_dt(item.get("deadline_kst")),
        deadline_label=item.get("deadline_label", ""),
        organizer=item.get("organizer", ""),
        platform=item.get("platform", ""),
        url=item.get("official_url") or item.get("verified_source", ""),
        prize_display=item.get("prize_display", ""),
        prize_krw=item.get("prize_krw"),
        summary=item.get("summary", ""),
        requirements=list(item.get("requirements") or []),
        note=item.get("note", ""),
        category=item.get("category") or item.get("fit") or "",
        eligibility_text=item.get("eligibility", ""),
        eligibility_risk=item.get("eligibility_risk") or "",
        solo_ok=item.get("solo_ok"),
        raw_text=raw_text,
        raw_kind=raw_kind,
        raw_source=raw_source or item.get("official_url", ""),
        record=item,
    )


def load_snapshot(path: Path, data_dir: Path | None = None) -> Snapshot:
    data_dir = data_dir or Paths().data
    blob = path.read_bytes()
    doc = json.loads(blob)
    meta = doc.get("meta", {})
    if "contests" in doc:
        feed, kind = "contests", "contest"
        rows = doc["contests"]
    elif "hackathons" in doc:
        feed, kind = "hackathons", "hackathon"
        rows = doc["hackathons"]
    else:
        raise ValueError(f"unknown feed shape: {path}")
    taken_at = parse_dt(meta.get("updated_at")) or datetime.fromtimestamp(path.stat().st_mtime, KST)
    items = [_to_opportunity(r, feed, kind, data_dir, taken_at) for r in rows]

    excluded = []
    for ex in meta.get("excluded", []):
        excluded.append({
            "id": ex.get("id"),
            "title": ex.get("title"),
            "reason": ex.get("reason", ""),
            "source": ex.get("source", ""),
            "checked_at": ex.get("checked_at", ""),
        })
    return Snapshot(feed=feed, taken_at=taken_at, path=path, items=items,
                    excluded=excluded, raw_hash=hashlib.sha1(blob).hexdigest()[:16])


def estimate_effort_hours(text: str) -> tuple[float, list[str]]:
    """Heuristic prep effort. Deliberately simple and inspectable: each marker
    adds a fixed cost and every added cost is reported with its marker."""
    hours = 1.0
    notes = ["기본 준비 1시간"]
    rules = [
        (r"(\d+)\s*화", lambda m: 0.8 * int(m.group(1)), None),
        (r"(\d+)\s*만\s*자", lambda m: 10.0, "원고 10만 자"),
        (r"(\d+)\s*[~-]\s*(\d+)\s*편", lambda m: 0.6 * int(m.group(2)), None),
        (r"(\d+)\s*쪽\s*(?:이내|분량|설명서|제안서)", lambda m: 0.3 * min(int(m.group(1)), 16), None),
        (r"영상|숏폼|뮤직비디오", lambda m: 4.0, "영상 제작"),
        (r"기획안|사업계획|운영체계|소요예산", lambda m: 4.0, "실행형 기획안"),
        (r"PPT|발표\s*자료|질의응답", lambda m: 2.0, "발표 자료"),
        (r"포트폴리오|작품\s*집", lambda m: 3.0, "포트폴리오"),
        (r"서명|동의서|인감|직인", lambda m: 0.5, "서명·동의서"),
    ]
    for pattern, cost, label in rules:
        m = re.search(pattern, text)
        if not m:
            continue
        add = cost(m)
        hours += add
        notes.append(f"{label or m.group(0)} +{add:.1f}h")
    return round(hours, 1), notes
