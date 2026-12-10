"""JSONL trace log.

One line per tool call / decision step: input, evidence, tool name,
decision. This is the local stand-in for a LangSmith trace (not wired yet).
"""
from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path


class Trace:
    def __init__(self, path: str | Path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.entries: list[dict] = []

    def log(self, step: str, tool: str, detail: dict) -> None:
        entry = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "step": step,
            "tool": tool,
            "detail": detail,
        }
        self.entries.append(entry)
        with self.path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(entry, ensure_ascii=False) + "\n")

    def dump(self) -> list[dict]:
        return self.entries
