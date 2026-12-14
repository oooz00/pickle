"""Rule-level tests. No network, no model key, no Deep Agents needed."""
from __future__ import annotations

import json
import sys
import unittest
from datetime import datetime
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from scout import gate, policy  # noqa: E402
from scout.config import KST, Profile, load_profile  # noqa: E402
from scout.sources import Opportunity  # noqa: E402

PROFILE = load_profile(ROOT / "data")


def make(**kw) -> Opportunity:
    base = dict(
        id=kw.pop("id", "x-1"), feed="contests", kind="contest",
        title=kw.pop("title", "AI 아이디어 공모전"), status="candidate",
        deadline=datetime(2026, 12, 15, 23, 59, tzinfo=KST), deadline_label="12.15 23:59",
        organizer="주최", platform="접수처", url="https://example.org",
        prize_display="100만원", prize_krw=1_000_000, summary="AI로 업무를 줄이는 아이디어 공모.",
        requirements=[], note="", category="", eligibility_text="",
        eligibility_risk="", solo_ok=None,
        raw_text=kw.pop("raw_text", "제목: AI 아이디어 공모전\n마감: 12.15 23:59\n요약: AI로 업무를 줄이는 아이디어 공모."),
        raw_kind="record_snapshot", raw_source="https://example.org", record={},
    )
    base.update(kw)
    return Opportunity(**base)


def with_prefs(**over) -> Profile:
    raw = json.loads(json.dumps(PROFILE.raw))
    raw["preferences"].update(over)
    return Profile(raw)


class PolicyTests(unittest.TestCase):
    def test_student_only_is_excluded(self):
        opp = make(raw_text="참가 자격: 만 13세 이상 · 학생 전용 · 기업/전문직 제외")
        v = policy.evaluate(opp, PROFILE)
        self.assertEqual(v.kind, "ineligible")
        self.assertEqual(v.code, "student_only")
        self.assertIn("학생 전용", v.quote)

    def test_student_only_ignored_when_user_is_student(self):
        opp = make(raw_text="참가 자격: 만 13세 이상 · 학생 전용")
        raw = json.loads(json.dumps(PROFILE.raw))
        raw["user"]["student"] = True
        v = policy.evaluate(opp, Profile(raw))
        self.assertNotEqual(v.code, "student_only")

    def test_region_limit_excludes_other_province(self):
        opp = make(raw_text="부산광역시에 거주하는 사람만 응모할 수 있습니다.")
        v = policy.evaluate(opp, PROFILE)
        self.assertEqual(v.kind, "ineligible")
        self.assertTrue(v.code.startswith("region_limited"))

    def test_region_ok_for_seoul(self):
        opp = make(raw_text="서울특별시 주민을 우대합니다. 참가 자격에 제한 없음.")
        self.assertNotIn("region_limited", policy.evaluate(opp, PROFILE).code)

    def test_region_exclusion_of_foreign_country_is_not_a_block(self):
        opp = make(raw_text="한국 거주자 제외 규정 없음(제외국: 브라질·러시아·북한 등)")
        self.assertEqual(policy.evaluate(opp, PROFILE).kind, "eligible")

    def test_team_only_is_excluded_for_solo_user(self):
        opp = make(solo_ok=False)
        self.assertEqual(policy.evaluate(opp, PROFILE).code, "team_required")

    def test_team_phrase_is_excluded(self):
        opp = make(raw_text="3인 이상 팀으로 구성해야 접수됩니다.")
        self.assertEqual(policy.evaluate(opp, PROFILE).code, "team_required")

    def test_paid_entry_is_excluded(self):
        opp = make(raw_text="참가비: 30,000원")
        self.assertEqual(policy.evaluate(opp, PROFILE).code, "paid_entry")

    def test_ai_proxy_ban_becomes_manual(self):
        opp = make(raw_text="접수 폼은 AI 대리 제출을 금지하고 있어 직접 제출해야 합니다.")
        v = policy.evaluate(opp, PROFILE)
        self.assertEqual(v.kind, "manual")
        self.assertEqual(v.code, "ai_proxy_banned")

    def test_conflict_beats_student_flag(self):
        opp = make(
            eligibility_risk="high",
            raw_text="참가 자격: 규정 원문은 개인 또는 4인 이하 팀만 정하고 학생 제한을 두지 않지만, "
                     "Devpost 참가 자격란에는 '학생 전용 · 기업 제외'로 표기돼 있습니다. 표기가 충돌하므로 확인이 필요합니다.",
        )
        v = policy.evaluate(opp, PROFILE)
        self.assertEqual(v.kind, "needs_check")
        self.assertEqual(v.code, "eligibility_conflict")

    def test_effort_follows_user_preference(self):
        opp = make(raw_text="1인당 20~25편의 단편을 제출해야 합니다.")
        strict = with_prefs(max_prep_hours=6)
        loose = with_prefs(max_prep_hours=40)
        self.assertEqual(policy.evaluate(opp, strict).code, "effort_too_high")
        self.assertEqual(policy.evaluate(opp, loose).kind, "eligible")

    def test_identity_check_is_advisory_not_block(self):
        opp = make(raw_text="접수는 본인인증 후 가능합니다.")
        v = policy.evaluate(opp, PROFILE)
        self.assertEqual(v.kind, "eligible")
        self.assertTrue(any("본인인증" in a for a in v.advisories))

    def test_identity_absence_is_not_advisory(self):
        opp = make(raw_text="제출물: 구글폼 접수, 본인인증 없음")
        v = policy.evaluate(opp, PROFILE)
        self.assertFalse(any("본인인증" in a for a in v.advisories))


class GateTests(unittest.TestCase):
    def setUp(self):
        self.opp = make()
        self.verdict = policy.evaluate(self.opp, PROFILE)
        self.now = datetime(2026, 12, 10, 21, 40, tzinfo=KST)

    def test_baseline_stays_quiet(self):
        d = gate.decide(self.opp, self.verdict, None, PROFILE, self.now, is_baseline=True)
        self.assertEqual((d.action, d.code), ("silent", "baseline"))

    def test_new_item_within_week_notifies(self):
        d = gate.decide(self.opp, self.verdict, None, PROFILE, self.now, is_baseline=False)
        self.assertEqual((d.action, d.code), ("notify", "scheduled"))

    def test_urgent_within_three_days(self):
        opp = make(deadline=datetime(2026, 12, 12, 23, 59, tzinfo=KST))
        d = gate.decide(opp, policy.evaluate(opp, PROFILE), None, PROFILE, self.now, is_baseline=False)
        self.assertEqual(d.urgency, "urgent")

    def test_already_notified_same_facts_is_silent(self):
        entry = {"notified": [{"facts": self.opp.facts}], "revision": self.opp.revision,
                 "last_facts": self.opp.facts}
        d = gate.decide(self.opp, self.verdict, entry, PROFILE, self.now, is_baseline=False)
        self.assertEqual((d.action, d.code), ("silent", "duplicate"))

    def test_changed_deadline_becomes_correction(self):
        entry = {"notified": [{"facts": "old"}], "revision": "old",
                 "deadline": "2026-12-11T18:00:00+09:00", "deadline_label": "12.11 18:00",
                 "last_facts": "old", "status": "candidate"}
        d = gate.decide(self.opp, self.verdict, entry, PROFILE, self.now, is_baseline=False)
        self.assertEqual((d.action, d.code), ("notify", "correction"))
        self.assertTrue(d.changes)

    def test_rejected_approval_suppresses_later_nudge(self):
        entry = {"notified": [], "last_approval_status": "rejected",
                 "last_approval_reason": "이번엔 넘김"}
        d = gate.decide(self.opp, self.verdict, entry, PROFILE, self.now, is_baseline=False)
        self.assertEqual((d.action, d.code), ("silent", "declined_before"))
        self.assertEqual(d.reason, "이번엔 넘김")

    def test_submitted_after_alert_stops_nudging(self):
        opp = make(status="submitted")
        entry = {"notified": [{"facts": "x"}]}
        d = gate.decide(opp, policy.evaluate(opp, PROFILE), entry, PROFILE, self.now, is_baseline=False)
        self.assertEqual(d.code, "resolved_after_alert")

    def test_quiet_hours_defers(self):
        late = datetime(2026, 12, 10, 23, 45, tzinfo=KST)
        d = gate.decide(self.opp, self.verdict, None, PROFILE, late, is_baseline=False)
        self.assertEqual((d.action, d.code), ("silent", "quiet_hours"))

    def test_verify_quotes_blocks_invented_sentence(self):
        bad = gate.verify_quotes(["이 공모전은 상금이 1억 원입니다."], self.opp.raw_text)
        self.assertEqual(len(bad), 1)
        good = gate.verify_quotes(["마감: 12.15 23:59"], self.opp.raw_text)
        self.assertEqual(good, [])

    def test_can_execute_requires_approval(self):
        self.assertFalse(gate.can_execute({"status": "pending"})[0])
        self.assertTrue(gate.can_execute({"status": "approved"})[0])
        self.assertFalse(gate.can_execute({"status": "rejected"})[0])


if __name__ == "__main__":
    unittest.main()
