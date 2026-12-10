"""Deterministic local rubric/fit scorer.

This is the FALLBACK engine, used only when no LLM model key is available.
It does NOT pretend to be an LLM: it is a transparent rule-based scorer
(regex + keyword matching). Every decision records
engine="local-deterministic-fallback" so a fallback run can never be
mistaken for a Deep Agents run.

When a model key is present, src/deep_agent.py wires the same tools into a
real Deep Agents agent instead.
"""
from __future__ import annotations

import re
from datetime import datetime

from .events import Event
from .profile import USER

# Default rubric (LangChain hackathon official rubric) used only when the
# announcement text carries no extractable rubric at all.
DEFAULT_RUBRIC = [
    {"item": "실제 유용성", "weight": 30, "what_judges_check": "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물"},
    {"item": "판단 정확성", "weight": 25, "what_judges_check": "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음"},
    {"item": "작업 완수", "weight": 20, "what_judges_check": "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능"},
    {"item": "개인화", "weight": 15, "what_judges_check": "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐"},
    {"item": "통제·추적", "weight": 10, "what_judges_check": "근거와 실행을 추적할 수 있고 거절·취소가 반영됨"},
]

# (regex, weight) patterns for extracting a rubric from announcement text.
RUBRIC_PATTERNS = [
    (r"실제 유용성\s*(\d+)", "실제 유용성", "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물"),
    (r"판단 정확성\s*(\d+)", "판단 정확성", "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음"),
    (r"작업 완수\s*(\d+)", "작업 완수", "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능"),
    (r"개인화\s*(\d+)", "개인화", "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐"),
    (r"통제[·ㆍ]?\s*추적\s*(\d+)", "통제·추적", "근거와 실행을 추적할 수 있고 거절·취소가 반영됨"),
    (r"독창성\s*(\d+)", "독창성", "기존과 무엇이 다른가"),
    (r"실현 가능성\s*(\d+)", "실현 가능성", "일정·예산·인력이 숫자인가"),
    (r"문제 정의\s*(\d+)", "문제 정의", "현장을 직접 겪었는가"),
    (r"역량[·ㆍ]?\s*성과\s*(\d+)", "역량·성과", "수치가 붙은 경험인가"),
    (r"전달력\s*(\d+)", "전달력", "30초 안에 이해되는가"),
]

TOPIC_KEYWORDS = ("공모전", "해커톤", "AI", "에이전트", "개발", "데모", "심사")


def extract_rubric(event: Event) -> tuple[list[dict], str]:
    """Tool: extract rubric items from the announcement.

    Returns (rubric, source) where source is 'provided' | 'extracted' | 'default'.
    """
    if event.contest.rubric:
        return event.contest.rubric, "provided"
    text = event.contest.announcement_text or ""
    found: list[dict] = []
    for pattern, item, check in RUBRIC_PATTERNS:
        m = re.search(pattern, text)
        if m:
            found.append({"item": item, "weight": int(m.group(1)), "what_judges_check": check})
    if found:
        return found, "extracted"
    return [dict(r) for r in DEFAULT_RUBRIC], "default"


def score_fit(event: Event, rubric: list[dict]) -> tuple[int, str, list[str]]:
    """Tool: score fit 0-100 and return (score, grade, reasons)."""
    reasons: list[str] = []
    score = 50  # neutral base; evidence moves it up or down
    text = (event.contest.announcement_text or "") + " " + event.contest.name

    topic_hits = sum(1 for kw in TOPIC_KEYWORDS if kw in text)
    score += min(topic_hits * 5, 25)
    reasons.append(f"주제 일치 키워드 {topic_hits}개 (+{min(topic_hits * 5, 25)})")

    if event.contest.prize:
        score += 10
        reasons.append("상금·활동비 명시됨 (+10)")
    else:
        reasons.append("상금·활동비 미명시 (+0)")

    if event.contest.entry_fee_krw == 0:
        score += 10
        reasons.append("참가비 무료 (+10)")
    else:
        score -= 15
        reasons.append(f"참가비 {event.contest.entry_fee_krw:,}원 (-15)")

    if event.contest.student_only:
        reasons.append("학생 전용 공고 — 사용자는 직장인")
    if rubric and sum(r.get("weight", 0) for r in rubric) == 100:
        score += 5
        reasons.append("채점표 합계 100점, 추출 성공 (+5)")

    score = max(0, min(100, score))
    grade = "S" if score >= 85 else "A" if score >= 70 else "B" if score >= 50 else "C"
    return score, grade, reasons


def apply_blocker_cap(score: int, blocker: str | None) -> tuple[int, str]:
    """Hard eligibility blockers cap the fit score.

    Topic fit alone must not read as "S" for a contest the user cannot
    enter. The cap keeps grade and decision coherent.
    """
    if blocker in ("student_only", "deadline_passed", "paid_entry_needs_approval"):
        score = min(score, 40)
    grade = "S" if score >= 85 else "A" if score >= 70 else "B" if score >= 50 else "C"
    return score, grade


def judge(event: Event, seen_before: bool, user: "UserProfile | None" = None,
          deadline_change_exception: bool = False) -> dict:
    """Safety check / tie-breaker ONLY in the Deep Agents path.

    The LLM judge (src/deep_agent.py) decides first, from the announcement
    text itself. This function is then run as a deterministic safety check:
    it catches hard blockers the LLM may have missed (student-only,
    deadline passed, duplicate, user rejection, unpaid fee over the cap).
    It never pre-decides an outcome before the LLM runs — see agent.py.

    Order matters — silence and hard blocks are checked before scoring,
    because the whole point of this agent is NOT acting.

    deadline_change_exception: a contest that was already recommended and
    whose deadline changed is NOT a duplicate — it must be re-evaluated
    (new D-day schedule), not silenced.
    """
    from .profile import USER as _DEFAULT_USER

    user = user or _DEFAULT_USER
    now = event.received_dt
    deadline = event.deadline_dt

    if event.type == "approval_decision" and event.user_decision == "reject":
        return {"decision": "rejected", "reason": "사용자가 승인 거절 — 캘린더에서 제외하고 기록만 남김", "blocker": "user_rejected"}
    if seen_before or event.seen_before:
        if deadline_change_exception:
            # 마감 변경은 중복 침묵의 예외: 다시 판단한다 (아래로 진행).
            pass
        else:
            return {"decision": "silence", "reason": "이미 탐색된 공고(중복) — 개입할 이유 없음", "blocker": "duplicate"}
    if event.contest.student_only and not user.is_student:
        return {"decision": "hold", "reason": "학생 전용 공고 — 사용자는 직장인이라 자격 불일치", "blocker": "student_only"}
    if deadline is not None and deadline <= now:
        return {"decision": "hold", "reason": f"마감 경과 ({event.contest.deadline})", "blocker": "deadline_passed"}
    fee = event.contest.entry_fee_krw
    cap = user.entry_fee_max_krw
    if fee > 0 and (cap is None or fee > cap):
        # Paid entry with no confirmed budget, or over the user's cap:
        # hold for approval, do not auto-recommend.
        cap_note = f"상한 {cap:,}원 초과" if cap is not None else "상한 미확인"
        return {"decision": "hold", "reason": f"참가비 {fee:,}원 — 유료, 승인 필요 ({cap_note})", "blocker": "paid_entry_needs_approval"}
    return {"decision": "recommend", "reason": "자격·마감·비용 차단 조건 없음", "blocker": None}
