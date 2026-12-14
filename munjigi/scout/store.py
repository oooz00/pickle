"""Durable state: what was seen, what was said, what was approved.

A JSON file is enough here and keeps every run auditable by hand.
"""
from __future__ import annotations

import json
from datetime import datetime
from pathlib import Path

from .config import KST


def _now_iso() -> str:
    return datetime.now(KST).isoformat(timespec="seconds")


class Store:
    def __init__(self, path: Path):
        self.path = path
        self.data = {"version": 1, "feeds": {}, "items": {}, "approvals": {}, "runs": []}
        if path.exists():
            self.data = json.loads(path.read_text(encoding="utf-8"))
            for key in ("feeds", "items", "approvals"):
                self.data.setdefault(key, {})
            self.data.setdefault("runs", [])

    # -- feeds -------------------------------------------------------------
    def feed(self, name: str) -> dict:
        return self.data["feeds"].get(name, {})

    def set_feed(self, name: str, **kw) -> None:
        self.data["feeds"][name] = {**self.data["feeds"].get(name, {}), **kw}

    # -- items -------------------------------------------------------------
    def item(self, item_id: str) -> dict | None:
        return self.data["items"].get(item_id)

    def upsert_item(self, item_id: str, **kw) -> dict:
        entry = self.data["items"].setdefault(item_id, {"notified": [], "history": []})
        for k, v in kw.items():
            entry[k] = v
        return entry

    def record_notification(self, item_id: str, *, at: str, facts: str, revision: str,
                            headline: str, run_id: str, code: str) -> dict:
        entry = self.upsert_item(item_id)
        entry["notified"].append({"at": at, "facts": facts, "revision": revision,
                                  "headline": headline, "run": run_id, "code": code})
        entry["last_notified_at"] = at
        return entry

    def record_history(self, item_id: str, event: dict) -> None:
        self.upsert_item(item_id)["history"].append(event)

    # -- approvals ---------------------------------------------------------
    def approval(self, action_id: str) -> dict | None:
        return self.data["approvals"].get(action_id)

    def put_approval(self, action_id: str, payload: dict) -> dict:
        self.data["approvals"][action_id] = payload
        return payload

    def pending_approvals(self) -> list[dict]:
        return [a for a in self.data["approvals"].values() if a.get("status") == "pending"]

    # -- runs --------------------------------------------------------------
    def add_run(self, record: dict) -> None:
        self.data["runs"].append(record)

    def save(self) -> None:
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.path.write_text(json.dumps(self.data, ensure_ascii=False, indent=1), encoding="utf-8")
