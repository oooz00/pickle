"""Approval records and the one place that performs an external effect."""
from __future__ import annotations

import re
from datetime import datetime

from .config import Paths
from .gate import can_execute
from .store import Store


def approve(store: Store, action_id: str, *, now: datetime, by: str) -> dict:
    action = store.approval(action_id)
    if not action:
        return {"status": "error", "code": "unknown_action"}
    if action.get("status") == "executed":
        return {"status": "error", "code": "already_executed"}
    action.update({"status": "approved", "decided_at": now.isoformat(timespec="seconds"),
                   "decided_by": by})
    store.put_approval(action_id, action)
    return {"status": "approved", "action_id": action_id}


def reject(store: Store, action_id: str, *, now: datetime, by: str, reason: str) -> dict:
    action = store.approval(action_id)
    if not action:
        return {"status": "error", "code": "unknown_action"}
    action.update({"status": "rejected", "decided_at": now.isoformat(timespec="seconds"),
                   "decided_by": by, "reason": reason})
    store.put_approval(action_id, action)
    return {"status": "rejected", "action_id": action_id, "reason": reason}


def execute(paths: Paths, store: Store, action_id: str, *, now: datetime) -> dict:
    action = store.approval(action_id)
    ok, why = can_execute(action)
    if not ok:
        return {"status": "blocked", "code": why,
                "note": "승인 기록이 없으면 발송하지 않습니다."}
    sent_path = paths.outbox / "sent" / f"{action_id}.eml"
    sent_path.parent.mkdir(parents=True, exist_ok=True)
    draft = action.get("draft", "")
    m = re.search(r"^수신:\s*(.+)$", draft, re.MULTILINE)
    to = m.group(1).strip() if m else action.get("channel")
    m = re.search(r"^제목:\s*(.+)$", draft, re.MULTILINE)
    subject = m.group(1).strip() if m else action.get("title")
    sent_path.write_text(f"To: {to}\nSubject: {subject}\n\n{draft}\n", encoding="utf-8")
    action.update({"status": "executed", "executed_at": now.isoformat(timespec="seconds"),
                   "delivery": {"simulated": True, "smtp": False, "path": str(sent_path)}})
    store.put_approval(action_id, action)
    return {"status": "executed", "simulated": True, "path": str(sent_path)}
