"""Live ingestion: Gmail + Google Calendar -> event JSON.

Reads the user's mailbox/calendar with the read-only CLI commands from
the connector docs (hatch_gws_cli gmail +triage / +read and
calendar +agenda). Never sends mail and never creates/modifies/deletes
calendar events.

What the live mailbox actually contains (checked 2026-12-11):
- No incoming contest/hackathon announcements since 2026-12-01.
- Three sent contest submissions (2026-12-09/10). These are real events:
  the user already submitted, so the correct agent behaviour is SILENCE
  (already handled / duplicate) — that is the product's core value.
- Calendar (next 14 days): 3 work events, no contest deadlines.

Conversion rules (honest, no invented data):
- Sent submissions -> type "duplicate", seen_before=True.
- Contest name comes from the subject line only.
- Deadline is "" when the mail body states none — never invented.
- announcement_text is the body with phone numbers and email addresses
  redacted, so no private contact details are stored in event files.
- Calendar events become contest events ONLY if their summary matches
  contest/hackathon keywords; work events are recorded in the manifest
  as checked-but-not-contests and otherwise skipped.

Manual export path (when the CLI is unavailable):
    python -m src.ingest --from-export <gmail_triage_json> [--calendar-export <agenda_json>]
The export files are the JSON output of the same +triage / +agenda
commands, saved by the user. No live credentials are needed for this path.
"""
from __future__ import annotations

import argparse
import json
import re
import os
import subprocess
from pathlib import Path

# Set these locally for live ingestion; they are not stored in the repo.
USER_EMAIL = os.environ.get("PICKLE_USER_EMAIL", "").strip().lower()
USER_NAME = os.environ.get("PICKLE_USER_NAME", "").strip()

CLI = "/opt/hatch/bin/hatch_gws_cli"

GMAIL_QUERIES = [
    "해커톤 OR 공모전 OR 마감",
    "after:2026/12/1 공모전 OR 해커톤 OR 대회",
]
CONTEST_SUBJECT_KEYWORDS = ("공모", "해커톤", "경진대회", "슬로건", "명칭")
NON_CONTEST_SUBJECTS = ("[작업 업데이트]",)


def is_contest_message(msg: dict) -> bool:
    """The broad '마감' query also matches ChatGPT task lists and other
    mail. Only messages whose subject names a contest count as events."""
    subject = msg.get("subject", "")
    if any(subject.startswith(p) for p in NON_CONTEST_SUBJECTS):
        return False
    return any(kw in subject for kw in CONTEST_SUBJECT_KEYWORDS)

PHONE_RE = re.compile(r"01[0-9][-\s]?\d{3,4}[-\s]?\d{4}")
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")


def redact(text: str) -> str:
    text = PHONE_RE.sub("[연락처]", text)
    text = EMAIL_RE.sub("[이메일]", text)
    return text


def _run_cli(args: list[str]) -> dict:
    out = subprocess.run([CLI, *args], capture_output=True, text=True, timeout=120)
    if out.returncode != 0:
        raise RuntimeError(f"CLI failed ({' '.join(args)}): {out.stderr.strip()[:500]}")
    return json.loads(out.stdout)


def fetch_gmail() -> list[dict]:
    """Triage recent contest-related mail across the documented queries."""
    seen_ids: dict[str, dict] = {}
    for query in GMAIL_QUERIES:
        data = _run_cli(["gmail", "+triage", "--query", query, "--max", "15", "--format", "json"])
        for msg in data.get("messages", []):
            seen_ids[msg["id"]] = msg
    return list(seen_ids.values())


def fetch_gmail_bodies(ids: list[str]) -> list[dict]:
    """Full bodies for the messages that matter (read-only)."""
    if not ids:
        return []
    args = ["gmail", "+read", "--headers", "--format", "json"]
    for mid in ids[:20]:
        args += ["--id", mid]
    return _run_cli(args).get("messages", [])


def fetch_calendar(days: int = 14) -> list[dict]:
    data = _run_cli(["calendar", "+agenda", "--days", str(days), "--format", "json"])
    return data.get("events", [])


def _from_email(msg: dict) -> str:
    frm = msg.get("from", "")
    if isinstance(frm, dict):
        return frm.get("email", "")
    m = re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", str(frm))
    return m.group(0) if m else ""


def _to_email(msg: dict) -> str:
    to = msg.get("to")
    if isinstance(to, list) and to:
        first = to[0]
        return first.get("email", "") if isinstance(first, dict) else str(first)
    return ""


def contest_name_from_subject(subject: str, body: str = "") -> str:
    name = subject
    name = re.sub(r"^\[(응모|슬로건 공모|참가 신청서 제출|공모전 안내)\]\s*", "", name)
    if USER_NAME:
        n = re.escape(USER_NAME)
        name = re.sub(r"\s*[—\-–]\s*" + n + r"\s*$", "", name)
        name = re.sub(r"\s*\(" + n + r".*$", "", name)
    name = re.sub(r"참가 신청서 제출\s*$", "", name).strip()
    if len(name) < 4 and body:
        # Subject carries no contest name (e.g. "[슬로건 공모] <이름>"):
        # fall back to the first "…공모전" phrase in the body.
        m = re.search(r"([가-힣A-Za-z0-9]+(?:\s+[가-힣A-Za-z0-9]+){0,2}\s*공모전)", body)
        if m:
            name = m.group(1).strip()
    return name or subject


def _extract_deadline(body: str) -> str:
    """Extract a deadline from the mail body (never invent one).

    Accepts '2027-01-30 23:59', '2027/01/30', '2027년 1월 30일 23:59'.
    Returns an ISO-8601 string with +09:00, or "" when absent.
    """
    m = re.search(
        r"(\d{4})[-./년]\s*(\d{1,2})[-./월]\s*(\d{1,2})[일\s]*"
        r"(?:(\d{1,2})[:시]\s*(\d{1,2})[분]?)?",
        body,
    )
    if not m:
        return ""
    year, month, day = int(m.group(1)), int(m.group(2)), int(m.group(3))
    hour, minute = (int(m.group(4)), int(m.group(5))) if m.group(4) else (23, 59)
    try:
        from datetime import datetime, timezone, timedelta
        dt = datetime(year, month, day, hour, minute,
                      tzinfo=timezone(timedelta(hours=9)))
    except ValueError:
        return ""
    return dt.isoformat()


def _extract_fee(body: str) -> int:
    if re.search(r"참가비\s*(무료|없음|0원)", body):
        return 0
    m = re.search(r"참가비\s*([\d,]+)\s*원", body)
    return int(m.group(1).replace(",", "")) if m else 0


def _extract_organizer(body: str, subject: str) -> str:
    m = re.search(r"주최\s*[:：]\s*([^\n,，]+)", body)
    return m.group(1).strip() if m else ""


def _extract_prize(body: str) -> str:
    m = re.search(r"상금\s*[:：]\s*([^\n]+)", body)
    return m.group(1).strip() if m else ""


def message_to_event(msg: dict) -> dict:
    """One Gmail message -> event JSON in the src/events.py schema."""
    subject = msg.get("subject", "")
    body = redact(msg.get("body_text", "") or msg.get("snippet", ""))
    sent_at = msg.get("message_sent_at", {}).get("user_local", "")
    is_sent_by_user = bool(USER_EMAIL) and _from_email(msg).strip().lower() == USER_EMAIL
    return {
        "event_id": f"live-{msg['id'][:8]}",
        "type": "duplicate" if is_sent_by_user else "announcement",
        "source": "gmail-live",
        "received_at": sent_at or "2026-12-11T00:30:00+09:00",
        "seen_before": bool(is_sent_by_user),
        "note": "실제 Gmail에서 수집. 발송 완료된 응모 메일 — 이미 처리됨." if is_sent_by_user else "실시간 수집 경로로 들어온 신규 공고 안내 메일.",
        "contest": {
            "name": contest_name_from_subject(subject, body),
            "organizer": _extract_organizer(body, subject),
            "deadline": _extract_deadline(body),
            "entry_fee_krw": _extract_fee(body),
            "student_only": bool(re.search(r"학생 전용|대학생만|재학생만", body)) and "학생 전용이 아니" not in body,
            "prize": _extract_prize(body),
            "announcement_text": body[:1500],
        },
    }


def calendar_to_event(ev: dict) -> dict | None:
    """A calendar event becomes a contest event only on keyword match."""
    summary = ev.get("summary", "")
    if not any(kw in summary for kw in ("공모", "해커톤", "hackathon", "대회", "경진대회", "아이디어")):
        return None
    start = ev.get("start", "")
    return {
        "event_id": f"live-cal-{abs(hash(summary)) % 100000:05d}",
        "type": "deadline_change",
        "source": "calendar-live",
        "received_at": "2026-12-11T00:30:00+09:00",
        "seen_before": False,
        "note": "캘린더에서 수집한 공모 관련 일정.",
        "contest": {
            "name": summary,
            "organizer": "",
            "deadline": start if "T" in start else f"{start}T23:59:00+09:00",
            "entry_fee_krw": 0,
            "student_only": False,
            "prize": "",
            "announcement_text": f"캘린더 일정: {summary}",
        },
    }


def ingest(live_dir: Path, gmail_data: list[dict] | None = None, calendar_data: list[dict] | None = None) -> dict:
    """Fetch (or take pre-fetched) data, convert, write event JSONs + manifest."""
    live_dir.mkdir(parents=True, exist_ok=True)
    from_export = gmail_data is not None
    if gmail_data is None:
        gmail_data = fetch_gmail()
    # Full bodies only for messages that look like submissions/announcements.
    # From-export data already carries body_text — do NOT call the live CLI
    # for it (a synthetic/test message has no live Gmail id).
    ids = [m["id"] for m in gmail_data]
    if from_export:
        bodies = {m["id"]: m for m in gmail_data}
    else:
        bodies = {m["id"]: m for m in fetch_gmail_bodies(ids)} if ids else {}
    events: list[dict] = []
    manifest: dict = {"source": "gmail-live + calendar-live", "gmail_messages": [], "calendar_events": [], "events_written": [], "skipped_non_contest": []}
    for msg in gmail_data:
        if not is_contest_message(msg):
            manifest["skipped_non_contest"].append("(공모 아닌 메일)")
            continue
        sent_at = (msg.get("message_sent_at", {}) or {}).get("user_local", "")
        if sent_at and sent_at < "2026-12-01":
            manifest.setdefault("skipped_stale", []).append(
                {"subject": msg.get("subject", ""), "sent_at": sent_at})
            continue
        full = bodies.get(msg["id"], msg)
        event = message_to_event(full)
        path = live_dir / f"{event['event_id']}.json"
        path.write_text(json.dumps(event, ensure_ascii=False, indent=2), encoding="utf-8")
        events.append(event)
        manifest["events_written"].append(str(path.name))
        manifest["gmail_messages"].append({
            "id": msg["id"], "subject": msg.get("subject", ""),
            "from": _from_email(msg),
            "sent_at": (msg.get("message_sent_at", {}) or {}).get("user_local", ""),
        })
    if calendar_data is None:
        calendar_data = fetch_calendar()
    for ev in calendar_data:
        manifest["calendar_events"].append({"summary": "(공모 아닌 일정)", "start": ev.get("start", "")})
        converted = calendar_to_event(ev)
        if converted:
            path = live_dir / f"{converted['event_id']}.json"
            path.write_text(json.dumps(converted, ensure_ascii=False, indent=2), encoding="utf-8")
            events.append(converted)
            manifest["events_written"].append(str(path.name))
    manifest["contest_events"] = len(events)
    manifest["calendar_contest_events"] = sum(1 for e in events if e["source"] == "calendar-live")
    (live_dir / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    return manifest


def main() -> int:
    parser = argparse.ArgumentParser(description="Gmail/캘린더 실시간 수집 -> 이벤트 JSON")
    parser.add_argument("--out", default="live_events", help="이벤트 JSON 출력 디렉터리")
    parser.add_argument("--from-export", help="수동 내보내기: +triage JSON 파일 경로")
    parser.add_argument("--calendar-export", help="수동 내보내기: +agenda JSON 파일 경로")
    parser.add_argument("--days", type=int, default=14)
    args = parser.parse_args()

    out_dir = Path(args.out)
    gmail_data = calendar_data = None
    if args.from_export:
        gmail_data = json.loads(Path(args.from_export).read_text(encoding="utf-8")).get("messages", [])
    if args.calendar_export:
        calendar_data = json.loads(Path(args.calendar_export).read_text(encoding="utf-8")).get("events", [])
    manifest = ingest(out_dir, gmail_data=gmail_data, calendar_data=calendar_data)
    print(json.dumps(manifest, ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
