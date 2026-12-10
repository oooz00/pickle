"""Deep Agents wiring (real path — only runs when a model key exists).

Uses `deepagents.create_deep_agent` with the tools the local
fallback uses (extract_rubric, score_fit, build_kit) plus get_event_facts,
so swapping engines does not change the output contract. The agent itself
judges from the announcement text; the deterministic scorer in scorer.py
is only a safety check / tie-breaker run afterwards by the orchestrator
(see agent.py) — it never pre-decides the outcome.

Model selection (first key found wins):
  ANTHROPIC_API_KEY -> ChatAnthropic (default claude-sonnet-4-5)
  OPENAI_API_KEY    -> ChatOpenAI (default gpt-5)
  GOOGLE_API_KEY    -> ChatGoogleGenerativeAI (default gemini-2.5-pro)
Override the model name with LANGCHAIN_MODEL.

If no key is present, `build_deep_agent()` raises RuntimeError and the
orchestrator falls back to the deterministic local scorer — it never fakes
a Deep Agents run.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

SYSTEM_PROMPT = """너는 '침묵하는 기회 비서 — 마감 역산 에이전트'다. 사용자 심동주(직장인, 1인)의
공모전·해커톤 기회를 대신 골라주는 개인 에이전트다. **네가 판단자다.**
아무도 결정을 미리 정해주지 않는다. 공고문 원문에서 직접 자격·마감·참가비를
추출하고, 도구를 써서 채점표와 적합도를 확인한 뒤, 네가 직접 결정한다.

판단 절차:
1. 공고문 원문을 끝까지 읽고 평가 항목·배점을 추출한다 (extract_rubric 도구).
2. 공고문에서 직접 확인한다: 학생 전용인가, 마감은 수신 시각보다 뒤인가,
   참가비는 얼마이고 사용자의 참가비 상한과 비교하면 어떤가, 이미 본 공고인가.
   구조화된 사실은 get_event_facts 도구로 확인한다.
3. 적합도를 채점한다 (score_fit 도구 — 점수와 등급은 이 도구가 낸다).
4. 네가 직접 결정한다: recommend / silence / hold / rejected 중 하나.
   - 이미 본 공고(중복·이미 제출): silence. 단, 이미 추천한 공고의 마감이
     바뀐 경우(deadline_change_exception)는 예외 — 침묵하지 말고 다시 판단한다.
   - 학생 전용인데 사용자는 직장인, 마감이 지남, 참가비가 상한을 넘거나
     상한이 미확인: hold. 사용자가 승인 거절한 공고: rejected.
   - 차단 조건이 하나도 없으면 recommend.
5. 마지막 메시지는 반드시 아래 JSON만 출력한다. 다른 말은 쓰지 않는다.
   {"decision": "recommend|silence|hold|rejected",
    "reason": "결정 사유 한 문장",
    "blocker": "duplicate|student_only|deadline_passed|paid_entry_needs_approval|user_rejected|null",
    "extracted": {"student_only": true|false, "deadline": "공고문에서 확인한 마감",
                  "entry_fee_krw": 0, "seen_before": true|false}}

규칙:
- 근거 없이 추천하지 않는다. 거절이 곧 기능이다.
- 추천할 때만 1쪽 구조 kit(채점표 4열, 훅 제목 5개, 숫자 있는 증거, D-day 역산 일정)를 만든다.
- 메일 발송·제출·결제 같은 외부 행동은 절대 직접 하지 않고 승인 대기 상태로만 기록한다.
- 모든 판단은 입력·근거·도구 호출·결정으로 trace에 남긴다.
"""


def available_model() -> tuple[str, str] | None:
    """Return (provider, model_name) if a model key is configured."""
    if os.environ.get("ANTHROPIC_API_KEY"):
        return ("anthropic", os.environ.get("LANGCHAIN_MODEL", "claude-sonnet-4-5"))
    if os.environ.get("OPENAI_API_KEY"):
        return ("openai", os.environ.get("LANGCHAIN_MODEL", "gpt-5"))
    if os.environ.get("GOOGLE_API_KEY"):
        return ("google", os.environ.get("LANGCHAIN_MODEL", "gemini-3.5-flash-lite"))
    return None


def _make_model(provider: str, model: str):
    if provider == "anthropic":
        from langchain_anthropic import ChatAnthropic

        return ChatAnthropic(model=model)
    if provider == "openai":
        from langchain_openai import ChatOpenAI

        return ChatOpenAI(model=model)
    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(model=model)


def build_deep_agent(tools_dir: str | Path | None = None):
    """Build the real Deep Agents agent. Raises RuntimeError if no model key."""
    found = available_model()
    if found is None:
        raise RuntimeError(
            "No model key configured (ANTHROPIC_API_KEY / OPENAI_API_KEY / "
            "GOOGLE_API_KEY). Deep Agents path cannot run; use the local "
            "deterministic fallback instead."
        )
    provider, model_name = found
    from deepagents import create_deep_agent
    from langchain_core.tools import tool

    from .events import load_event
    from .kit import build_kit as build_kit_fn
    from .scorer import extract_rubric as extract_rubric_fn
    from .scorer import score_fit as score_fit_fn

    @tool
    def get_event_facts(event_path: str) -> str:
        """Return the structured facts of a contest event (no decision).

        Facts only — contest name/organizer/deadline/fee/student-only/
        prize, announcement text, event type, received time, whether the
        user already saw/submitted it, previous deadline, and the user's
        profile (office worker, fee cap). The agent must JUDGE from these
        facts and the announcement text; this tool never returns a decision.
        """
        from .profile import USER

        event = load_event(event_path)
        return json.dumps({
            "event_id": event.event_id,
            "type": event.type,
            "received_at": event.received_at,
            "seen_before_field": event.seen_before,
            "user_decision": event.user_decision,
            "previous_deadline": event.previous_deadline,
            "contest": {
                "name": event.contest.name,
                "organizer": event.contest.organizer,
                "deadline": event.contest.deadline,
                "entry_fee_krw": event.contest.entry_fee_krw,
                "student_only": event.contest.student_only,
                "prize": event.contest.prize,
                "announcement_text": event.contest.announcement_text,
            },
            "user": {
                "name": USER.name, "occupation": USER.occupation,
                "is_student": USER.is_student,
                "entry_fee_max_krw": USER.entry_fee_max_krw,
                "interests": list(USER.interests),
            },
        }, ensure_ascii=False)

    @tool
    def extract_rubric(event_path: str) -> str:
        """Extract rubric items (item, weight, what judges check) from a contest announcement JSON file."""
        event = load_event(event_path)
        rubric, source = extract_rubric_fn(event)
        return json.dumps({"rubric": rubric, "source": source}, ensure_ascii=False)

    @tool
    def score_fit(event_path: str) -> str:
        """Score fit 0-100 and grade S/A/B/C for a contest announcement JSON file."""
        event = load_event(event_path)
        rubric, _ = extract_rubric_fn(event)
        score, grade, reasons = score_fit_fn(event, rubric)
        return json.dumps({"score": score, "grade": grade, "reasons": reasons}, ensure_ascii=False)

    @tool
    def build_kit(event_path: str, score: int, grade: str) -> str:
        """Build the 1-page rescue kit markdown for a recommended contest."""
        event = load_event(event_path)
        rubric, _ = extract_rubric_fn(event)
        _, _, reasons = score_fit_fn(event, rubric)
        return build_kit_fn(event, rubric, score, grade, reasons)

    model = _make_model(provider, model_name)
    agent = create_deep_agent(
        model=model,
        tools=[get_event_facts, extract_rubric, score_fit, build_kit],
        system_prompt=SYSTEM_PROMPT,
        name="silent-opportunity-secretary",
    )
    return agent, {"provider": provider, "model": model_name}
