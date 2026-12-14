"""End-to-end runs over the real 2026-12-10 snapshots, in a temporary state dir."""
from __future__ import annotations

import io
import json
import os
import shutil
import sys
import tempfile
import unittest
from contextlib import redirect_stdout
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from scout import cli  # noqa: E402


class FlowTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix="scout-e2e-"))
        os.environ["SCOUT_DATA"] = str(ROOT / "data")
        os.environ["SCOUT_STATE"] = str(cls.tmp / "state")
        os.environ["SCOUT_RUNS"] = str(cls.tmp / "runs")
        os.environ["SCOUT_OUTBOX"] = str(cls.tmp / "outbox")

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)
        for key in ("SCOUT_DATA", "SCOUT_STATE", "SCOUT_RUNS", "SCOUT_OUTBOX"):
            os.environ.pop(key, None)

    def run_event(self, name: str) -> str:
        buf = io.StringIO()
        with redirect_stdout(buf):
            code = cli.main(["run", "--event", str(ROOT / "data" / "events" / f"{name}.json"),
                             "--engine", "direct"])
        self.assertEqual(code, 0)
        return buf.getvalue()

    def store(self) -> dict:
        return json.loads((self.tmp / "state" / "store.json").read_text(encoding="utf-8"))

    def test_sequence(self):
        first = self.run_event("r01-baseline-contests")
        self.assertIn("알릴 것 0건", first, "첫 수집은 기준선이라 조용해야 한다")
        self.assertIn("처음 본 기록", first)

        second = self.run_event("r02-baseline-hackathons")
        self.assertIn("알릴 것 0건", second)

        third = self.run_event("r03-contests-2110")
        self.assertIn("알릴 것 4건", third)
        for title in ("경찰청", "리프레시", "무명(無名)", "RAYPLE"):
            self.assertIn(title, third)
        self.assertIn("자격 미달 (effort_too_high)", third)
        self.assertIn("이미 접수된 건", third)

        store = self.store()
        pending = [a for a in store["approvals"].values() if a["status"] == "pending"]
        self.assertEqual(len(pending), 2)
        self.assertTrue((self.tmp / "outbox" / "pending").exists())

        gapyeong = [a for a in pending if a["item_id"] == "gapyeong-nameless-space-2026"][0]
        rayple = [a for a in pending if a["item_id"] == "rayple-ai-content-2026"][0]

        buf = io.StringIO()
        with redirect_stdout(buf):
            cli.main(["approve", gapyeong["action_id"], "--execute",
                      "--now", "2026-12-10T21:47:00+09:00"])
        self.assertIn("executed", buf.getvalue())
        self.assertTrue((self.tmp / "outbox" / "sent" / f"{gapyeong['action_id']}.eml").exists())

        buf = io.StringIO()
        with redirect_stdout(buf):
            cli.main(["reject", rayple["action_id"], "--reason",
                      "권리 보증 확약서 준비가 안 돼 이번에는 넘김",
                      "--now", "2026-12-10T22:10:00+09:00"])
        self.assertIn("rejected", buf.getvalue())

        # 같은 항목은 거절 기록 뒤에 다시 권하지 않는다
        store = self.store()
        self.assertEqual(store["items"]["rayple-ai-content-2026"]["last_approval_status"], "rejected")

        fourth = self.run_event("r06-hackathons-2240")
        self.assertIn("QNX", fourth)
        self.assertIn("Zyrelyx", fourth)
        self.assertIn("자격 미달 (student_only)", fourth)

        fifth = self.run_event("r07-contests-2158")
        self.assertIn("알릴 것 0건", fifth)
        self.assertIn("이미 접수하셔서", fifth)

        runs = self.store()["runs"]
        self.assertEqual(len(runs), 7)  # 5 feed runs + approve + reject


if __name__ == "__main__":
    unittest.main()
