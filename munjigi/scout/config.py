"""Paths, profile, and runtime settings for the opportunity scout."""
from __future__ import annotations

import json
import os
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

KST = timezone(timedelta(hours=9))
ROOT = Path(__file__).resolve().parent.parent


def _p(env: str, default: str) -> Path:
    raw = os.environ.get(env)
    return Path(raw).expanduser().resolve() if raw else (ROOT / default)


@dataclass
class Paths:
    root: Path = ROOT
    data: Path = field(default_factory=lambda: _p("SCOUT_DATA", "data"))
    state: Path = field(default_factory=lambda: _p("SCOUT_STATE", "state"))
    runs: Path = field(default_factory=lambda: _p("SCOUT_RUNS", "runs"))
    outbox: Path = field(default_factory=lambda: _p("SCOUT_OUTBOX", "outbox"))

    @property
    def store_file(self) -> Path:
        return self.state / "store.json"

    def ensure(self) -> "Paths":
        for d in (self.state, self.runs, self.outbox):
            d.mkdir(parents=True, exist_ok=True)
        return self


@dataclass
class Profile:
    raw: dict

    @property
    def user(self) -> dict:
        return self.raw["user"]

    @property
    def prefs(self) -> dict:
        return self.raw["preferences"]

    @property
    def name(self) -> str:
        return self.user["name"]

    @property
    def is_student(self) -> bool:
        return bool(self.user.get("student"))

    @property
    def residence_aliases(self) -> list[str]:
        return list(self.user.get("residence_aliases", []))

    @property
    def max_prep_hours(self) -> float:
        return float(self.prefs.get("max_prep_hours", 99))

    @property
    def notify_lead_days(self) -> float:
        return float(self.prefs.get("notify_lead_days", 7))

    @property
    def urgent_lead_days(self) -> float:
        return float(self.prefs.get("urgent_lead_days", 3))

    @property
    def interests(self) -> list[str]:
        return list(self.prefs.get("interests", []))


def load_profile(data_dir: Path | None = None) -> Profile:
    path = (data_dir or Paths().data) / "profile.json"
    return Profile(json.loads(path.read_text(encoding="utf-8")))


def parse_dt(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else dt.replace(tzinfo=KST)


def now_kst(value: str | None = None) -> datetime:
    """Event time. Explicit for every run so records are reproducible."""
    if value:
        dt = parse_dt(value)
        if dt is None:
            raise ValueError(f"invalid timestamp: {value}")
        return dt.astimezone(KST)
    return datetime.now(KST)
