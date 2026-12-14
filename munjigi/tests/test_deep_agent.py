"""Deep Agents smoke test.

Runs the real `create_deep_agent` graph over the scout tools. Without a model
key the scripted replay model drives it, so this test proves the wiring — tool
schema, gate, trace — without any API cost.
"""
from __future__ import annotations

import json
import shutil
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from scout.config import KST, Paths, load_profile  # noqa: E402
from scout.store import Store  # noqa: E402
from scout.tools import RunContext  # noqa: E402
from scout.trace import TraceWriter  # noqa: E402

try:
    import deepagents  # noqa: F401
    HAS_DEEPAGENTS = True
except Exception:  # pragma: no cover
    HAS_DEEPAGENTS = False

from tests.test_tools import opp  # noqa: E402


@unittest.skipUnless(HAS_DEEPAGENTS, "deepagents not installed")
class DeepAgentTests(unittest.TestCase):
    def test_graph_runs_tools_and_records_trace(self):
        from scout import agent

        tmp = Path(tempfile.mkdtemp(prefix="scout-deep-"))
        try:
            paths = Paths(state=tmp / "state", runs=tmp / "runs", outbox=tmp / "outbox").ensure()
            store = Store(paths.store_file)
            profile = load_profile(ROOT / "data")
            now = datetime(2026, 12, 10, 21, 40, tzinfo=KST)
            run_dir = paths.runs / "deep"
            run_dir.mkdir(parents=True, exist_ok=True)
            ctx = RunContext(paths=paths, profile=profile, store=store, now=now,
                             run_id="deep-test", event={}, snapshot=None, baseline_ids=set(),
                             trace=TraceWriter(run_dir, "deep-test"), run_dir=run_dir)
            ctx.candidates = [opp(), opp(id="t-2", title="학생 전용 공모전",
                                         raw_text="참가 자격: 학생 전용")]
            ctx.prepare()

            agent.run_agent(ctx, engine="deep", model_spec="offline")
            self.assertEqual(ctx.engine, "deep")
            self.assertEqual(ctx.model_name, "offline-replay")
            self.assertEqual(len(ctx.notifications), 1)
            self.assertEqual(ctx.notifications[0]["item_id"], "t-1")

            rows = [json.loads(line) for line in (run_dir / "trace.jsonl").read_text().splitlines()]
            tools = [r["tool"] for r in rows if r["type"] == "tool_call"]
            self.assertIn("read_item", tools)
            self.assertIn("check_eligibility", tools)
            self.assertIn("propose_notification", tools)
            self.assertGreaterEqual(len(tools), 8)
        finally:
            shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    unittest.main()
