"""Run traces: one JSONL line per event, per run.

LangSmith tracing is optional. Set LANGSMITH_API_KEY (or LANGCHAIN_API_KEY) and
LANGCHAIN_TRACING_V2=true and the Deep Agents graph reports itself; the local
JSONL trace stays the primary record because it can be read without a key.
"""
from __future__ import annotations

import json
import os
from datetime import datetime
from pathlib import Path

from .config import KST


def tracing_enabled() -> bool:
    return bool(os.environ.get("LANGSMITH_API_KEY") or os.environ.get("LANGCHAIN_API_KEY")) and \
        os.environ.get("LANGCHAIN_TRACING_V2", "").lower() in {"1", "true", "yes"}


class TraceWriter:
    def __init__(self, run_dir: Path, run_id: str):
        self.run_dir = run_dir
        self.run_id = run_id
        self.path = run_dir / "trace.jsonl"
        self.path.parent.mkdir(parents=True, exist_ok=True)
        self.count = 0

    def event(self, kind: str, **payload) -> None:
        rec = {"ts": datetime.now(KST).isoformat(timespec="seconds"), "run": self.run_id,
               "type": kind, **payload}
        with self.path.open("a", encoding="utf-8") as fh:
            fh.write(json.dumps(rec, ensure_ascii=False) + "\n")
        self.count += 1

    def tool_call(self, name: str, args: dict, result: dict) -> None:
        self.event("tool_call", tool=name, args=args, result=result)

    def decision(self, item_id: str, **payload) -> None:
        self.event("decision", item=item_id, **payload)
