"""Tool-level tests: the gate that the model cannot talk its way past."""
from __future__ import annotations

import shutil
import sys
import tempfile
import unittest
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from scout import actions, policy  # noqa: E402
from scout.config import KST, Paths, load_profile  # noqa: E402
from scout.sources import Opportunity  # noqa: E402
from scout.store import Store  # noqa: E402
from scout.tools import RunContext, ToolBox  # noqa: E402
from scout.trace import TraceWriter  # noqa: E402


def opp(**kw) -> Opportunity:
    base = dict(
        id="t-1", feed="contests", kind="contest", title="AI 업무 자동화 공모전",
        status="candidate", deadline=datetime(2026, 12, 15, 23, 59, tzinfo=KST),
        deadline_label="12.15 23:59", organizer="주최", platform="이메일",
        url="https://example.org", prize_display="500만원", prize_krw=5_000_000,
        summary="AI로 사무 업무를 줄이는 아이디어를 받습니다.",
        requirements=["제안서 1부", "개인정보 동의서 1부"], note="",
        category="ai", eligibility_text="", eligibility_risk="", solo_ok=None,
        raw_text="제목: AI 업무 자동화 공모전\n마감: 12.15 23:59\n제출물: 제안서 1부 / 개인정보 동의서 1부\n요약: AI로 사무 업무를 줄이는 아이디어를 받습니다.",
        raw_kind="record_snapshot", raw_source="https://example.org", record={},
    )
    base.update(kw)
    return Opportunity(**base)


class ToolTests(unittest.TestCase):
    def setUp(self):
        self.tmp = Path(tempfile.mkdtemp(prefix="scout-tools-"))
        self.paths = Paths(state=self.tmp / "state", runs=self.tmp / "runs",
                           outbox=self.tmp / "outbox").ensure()
        self.store = Store(self.paths.store_file)
        self.profile = load_profile(ROOT / "data")
        self.now = datetime(2026, 12, 10, 21, 40, tzinfo=KST)

    def tearDown(self):
        shutil.rmtree(self.tmp, ignore_errors=True)

    def ctx(self, *candidates, baseline=()) -> RunContext:
        ctx = RunContext(paths=self.paths, profile=self.profile, store=self.store,
                         now=self.now, run_id="test-run", event={}, snapshot=None,
                         baseline_ids=set(baseline), trace=TraceWriter(self.tmp / "runs", "test-run"),
                         run_dir=self.tmp / "runs")
        ctx.candidates = list(candidates)
        ctx.prepare()
        return ctx

    def test_invented_evidence_is_blocked(self):
        ctx = self.ctx(opp())
        tb = ToolBox(ctx)
        result = tb.propose_notification(
            "t-1", "제목", "왜", "다음",
            ["이 공모전은 대상 상금이 1억 원입니다."])
        self.assertEqual(result["status"], "blocked")
        self.assertEqual(result["code"], "evidence_not_found")
        self.assertEqual(len(ctx.notifications), 0)
        self.assertEqual(len((self.store.item("t-1") or {}).get("notified", [])), 0)

    def test_real_quote_is_accepted_and_recorded(self):
        ctx = self.ctx(opp())
        tb = ToolBox(ctx)
        result = tb.propose_notification(
            "t-1", "제목", "왜", "다음", ["제출물: 제안서 1부 / 개인정보 동의서 1부"])
        self.assertEqual(result["status"], "accepted")
        self.assertEqual(len(self.store.item("t-1")["notified"]), 1)

    def test_ineligible_proposal_is_blocked(self):
        ctx = self.ctx(opp(raw_text="참가 자격: 학생 전용 · 재학생만 응모 가능"))
        tb = ToolBox(ctx)
        result = tb.propose_notification("t-1", "제목", "왜", "다음", ["참가 자격: 학생 전용"])
        self.assertEqual(result["code"], "eligibility")
        self.assertEqual(ctx.notifications, [])

    def test_silence_on_due_item_is_flagged_as_missed(self):
        ctx = self.ctx(opp())
        tb = ToolBox(ctx)
        tb.stay_silent("t-1", "그냥 넘김")
        self.assertEqual(len(ctx.missed), 1)
        self.assertEqual(ctx.missed[0]["gate"], "scheduled")

    def test_external_action_needs_approval(self):
        ctx = self.ctx(opp())
        tb = ToolBox(ctx)
        prepared = tb.prepare_external_action("t-1", "submission_email", "이메일", "본문")
        self.assertEqual(prepared["status"], "pending_approval")
        blocked = tb.send_approved(prepared["action_id"])
        self.assertEqual(blocked["status"], "blocked")
        self.assertEqual(blocked["code"], "approval_required")

        actions.approve(self.store, prepared["action_id"], now=self.now, by="심동주")
        done = tb.send_approved(prepared["action_id"])
        self.assertEqual(done["status"], "executed")
        self.assertTrue(done["simulated"], "이 빌드는 실제 SMTP로 보내지 않는다")
        self.assertTrue(Path(done["path"]).exists())

    def test_rejected_action_never_executes(self):
        ctx = self.ctx(opp())
        tb = ToolBox(ctx)
        prepared = tb.prepare_external_action("t-1", "submission_email", "이메일", "본문")
        actions.reject(self.store, prepared["action_id"], now=self.now, by="심동주",
                       reason="문구 수정 필요")
        result = tb.send_approved(prepared["action_id"])
        self.assertEqual(result["status"], "blocked")
        self.assertEqual(result["code"], "rejected")

    def test_second_run_same_revision_is_duplicate_silent(self):
        first = self.ctx(opp())
        ToolBox(first).propose_notification("t-1", "제목", "왜", "다음", ["마감: 12.15 23:59"])
        entry = self.store.item("t-1")
        entry["revision"] = opp().revision
        entry["last_facts"] = opp().facts
        self.store.upsert_item("t-1", **{"revision": opp().revision, "last_facts": opp().facts})
        d = ctx_decision = policy.evaluate(opp(), self.profile)
        from scout import gate
        decision = gate.decide(opp(), d, self.store.item("t-1"), self.profile, self.now,
                               is_baseline=False)
        self.assertEqual(decision.code, "duplicate")


if __name__ == "__main__":
    unittest.main()
