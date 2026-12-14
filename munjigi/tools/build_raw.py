"""Build `data/raw/<id>.txt` source documents from feed snapshots.

Each document is what the agent is allowed to read before judging. The header
records where the text came from, so a quote in a notification can be traced to
a page excerpt, a record snapshot, or an operator note.
"""
from __future__ import annotations

import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SNAP = ROOT / "data" / "snapshots"
RAW = ROOT / "data" / "raw"
OVERRIDES = ROOT / "data" / "raw_overrides"

FIELDS_CONTEST = [
    ("title", "제목"), ("organizer", "주최"), ("platform", "접수처"),
    ("deadline_label", "마감 표기"), ("deadline_kst", "마감"), ("prize_display", "상금"),
    ("summary", "요약"), ("requirements", "제출물"), ("note", "확인 메모"),
    ("official_url", "원문"),
]


def _fmt(value) -> str:
    if isinstance(value, list):
        return " / ".join(str(v) for v in value)
    return str(value)


def doc_for(item: dict, source_url: str) -> str:
    lines = []
    for key, label in FIELDS_CONTEST:
        if item.get(key):
            lines.append(f"{label}: {_fmt(item[key])}")
    if item.get("eligibility"):
        lines.append(f"참가 자격: {item['eligibility']}")
    if item.get("eligibility_risk"):
        lines.append(f"자격 위험도: {item['eligibility_risk']}")
    return "\n".join(lines)


def write_doc(item_id: str, body: str, kind: str, source: str, fetched_at: str) -> None:
    header = f"---\nid: {item_id}\nkind: {kind}\nsource: {source}\nfetched_at: {fetched_at}\n---\n"
    (RAW / f"{item_id}.txt").write_text(header + body.strip() + "\n", encoding="utf-8")


def main() -> None:
    RAW.mkdir(parents=True, exist_ok=True)
    seen: dict[str, str] = {}
    for path in sorted(SNAP.glob("*.json")):
        doc = json.loads(path.read_text(encoding="utf-8"))
        fetched_at = doc.get("meta", {}).get("updated_at", "")
        rows = doc.get("contests") or doc.get("hackathons") or []
        for item in rows:
            source = item.get("official_url") or item.get("verified_source") or ""
            body = doc_for(item, source)
            if item["id"] in seen and seen[item["id"]] == body:
                continue
            seen[item["id"]] = body
            write_doc(item["id"], body, "record_snapshot", source, fetched_at)
        for ex in doc.get("meta", {}).get("excluded", []):
            body = f"제목: {ex.get('title')}\n확인 결과: {ex.get('reason')}\n확인일: {ex.get('checked_at')}"
            write_doc(ex["id"], body, "exclusion_note", ex.get("source", ""), fetched_at)

    if OVERRIDES.exists():
        for path in sorted(OVERRIDES.glob("*.txt")):
            text = path.read_text(encoding="utf-8")
            if not text.startswith("---"):
                continue
            end = text.find("\n---", 3)
            header, body = text[3:end], text[end + 4:].lstrip("\n")
            meta = {line.split(":", 1)[0].strip(): line.split(":", 1)[1].strip()
                    for line in header.splitlines() if ":" in line}
            write_doc(path.stem, body, meta.get("kind", "page_excerpt"),
                      meta.get("source", ""), meta.get("fetched_at", ""))
            print("override:", path.stem, meta.get("kind"))

    count = len(list(RAW.glob("*.txt")))
    print(f"wrote {count} raw documents to {RAW}")


if __name__ == "__main__":
    main()
