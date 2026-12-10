"""Event loading and validation.

Events are local JSON replays (the hackathon rules explicitly allow local
event replay alongside realtime integration). Live Gmail/Calendar is NOT
wired yet — see README "Known limitations".
"""
from __future__ import annotations

import json
from dataclasses import dataclass, field
from datetime import datetime
from pathlib import Path


@dataclass
class Contest:
    name: str
    organizer: str = ""
    deadline: str = ""  # ISO 8601 with timezone
    entry_fee_krw: int = 0
    student_only: bool = False
    prize: str = ""
    announcement_text: str = ""
    rubric: list[dict] | None = None  # [{item, weight, what_judges_check}]


@dataclass
class Event:
    event_id: str
    type: str  # announcement | duplicate | deadline_change | approval_decision
    source: str = "gmail"
    received_at: str = ""
    contest: Contest = field(default_factory=Contest)
    user_decision: str | None = None  # e.g. "reject" for approval_decision
    previous_deadline: str | None = None
    seen_before: bool = False
    note: str = ""

    @property
    def received_dt(self) -> datetime:
        return datetime.fromisoformat(self.received_at)

    @property
    def deadline_dt(self) -> datetime | None:
        return datetime.fromisoformat(self.contest.deadline) if self.contest.deadline else None


def load_event(path: str | Path) -> Event:
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    contest = Contest(**data.get("contest", {}))
    return Event(
        event_id=data["event_id"],
        type=data["type"],
        source=data.get("source", "gmail"),
        received_at=data.get("received_at", ""),
        contest=contest,
        user_decision=data.get("user_decision"),
        previous_deadline=data.get("previous_deadline"),
        seen_before=data.get("seen_before", False),
        note=data.get("note", ""),
    )
