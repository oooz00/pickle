"""Orchestrator: input -> judgment -> kit -> control gate -> record.

Architecture (fixed 2026-12-11, multi-agent debate issue #2):
- --engine deepagents (or env AGENT_ENGINE=deepagents): the Deep Agents
  LLM is the JUDGE. It reads the announcement text itself, extracts
  eligibility / deadline / fee, calls the rubric + fit tools, and decides
  recommend / silence / hold / rejected. No rule function pre-decides
  anything before the LLM runs.
- The deterministic scorer (src/scorer.py `judge` / `score_fit`) is then
  run as a SAFETY CHECK / TIE-BREAKER only: it overrides the LLM only
  when the LLM missed a hard, objective blocker (student-only, deadline
  passed, duplicate, user rejection, fee over the cap) or when the LLM
  output cannot be parsed. The override is recorded in decision.json
  (`decision_source: "safety_check_override"`) so it is auditable.
- Deadline-change exception: a contest that was already recommended and
  whose deadline changed is NOT a duplicate — it is re-evaluated with a
  recalculated D-day schedule instead of staying silent.
- default (local): deterministic rule-based scorer, honestly labelled
  engine="local-deterministic-fallback". If the key is missing, the
  deepagents path FAILS LOUDLY instead of silently falling back, so a
  Deep Agents claim is always verifiable.
"""
from __future__ import annotations

import json
import re
from dataclasses import replace
from pathlib import Path

from . import deep_agent as deep_agent_mod
from .events import Event, load_event
from .kit import build_kit
from .profile import USER
from .scorer import apply_blocker_cap, extract_rubric, judge, score_fit
from .trace import Trace

STATE_PATH = Path(__file__).resolve().parent.parent / "state" / "seen.json"

_VALID_DECISIONS = ("recommend", "silence", "hold", "rejected")


def _load_seen() -> dict:
    if STATE_PATH.exists():
        return json.loads(STATE_PATH.read_text(encoding="utf-8"))
    return {}


def _save_seen(seen: dict) -> None:
    STATE_PATH.parent.mkdir(parents=True, exist_ok=True)
    STATE_PATH.write_text(json.dumps(seen, ensure_ascii=False, indent=2), encoding="utf-8")


def _message_text(content) -> str:
    """Extract plain text from an LLM message's content.

    Deep Agents (Gemini/Anthropic-style) returns content as a LIST of
    blocks like [{'type': 'text', 'text': '{...}'}], not a plain string.
    str()-ing that list embeds the JSON inside a Python-dict repr, which
    no JSON parser can read — that bug made every run fall back to the
    safety check. Join the text blocks instead.
    """
    if isinstance(content, str):
        return content
    parts: list[str] = []
    for block in content or []:
        if isinstance(block, dict) and block.get("type") == "text":
            parts.append(block.get("text", ""))
        elif hasattr(block, "text"):
            parts.append(str(block.text))
        elif isinstance(block, str):
            parts.append(block)
    return "\n".join(parts) if parts else str(content)


def _parse_llm_decision(text: str) -> dict | None:
    """Parse the LLM's final JSON decision. None if unparseable.

    Strict parse first; then a tolerant fallback — the model sometimes
    emits a literal newline inside the "reason" string, which is invalid
    JSON but still an unambiguous decision. The fallback extracts only
    decision/reason/blocker with regexes and never invents a decision.
    """
    if not text:
        return None
    decoder = json.JSONDecoder()
    idx = text.find("{")
    while idx >= 0:
        try:
            data, _ = decoder.raw_decode(text[idx:])
        except json.JSONDecodeError:
            data = None
        if isinstance(data, dict) and data.get("decision") in _VALID_DECISIONS:
            return data
        idx = text.find("{", idx + 1)
    m = re.search(r'"decision"\s*:\s*"(\w+)"', text)
    if not m or m.group(1) not in _VALID_DECISIONS:
        return None
    reason_m = re.search(r'"reason"\s*:\s*"(.*?)"\s*,\s*"blocker"', text, re.DOTALL)
    blocker_m = re.search(r'"blocker"\s*:\s*(null|"(.*?)")', text)
    blocker = None
    if blocker_m and blocker_m.group(1) != "null":
        blocker = blocker_m.group(2)
    return {
        "decision": m.group(1),
        "reason": reason_m.group(1).replace("\n", " ").strip() if reason_m else "",
        "blocker": blocker,
    }


def run_event(event_path: str | Path, out_root: str | Path, engine: str = "local",
              reset_state: bool = False, fee_cap_krw: int | None = None) -> dict:
    event = load_event(event_path)
    out_dir = Path(out_root) / event.event_id
    out_dir.mkdir(parents=True, exist_ok=True)
    trace = Trace(out_dir / "trace.jsonl")
    if trace.path.exists():
        trace.path.unlink()

    if reset_state:
        _save_seen({})

    # Effective user profile: an explicit fee cap (personalization probe)
    # overrides the unknown default cap for this run only.
    user = replace(USER, entry_fee_max_krw=fee_cap_krw) if fee_cap_krw is not None else USER

    seen = _load_seen()
    seen_before = event.contest.name in seen or event.seen_before
    # Deadline-change exception: already-recommended + deadline moved ->
    # re-evaluate, do not stay silent.
    deadline_change_exception = bool(
        event.type == "deadline_change"
        and event.previous_deadline
        and event.previous_deadline != event.contest.deadline
        and seen.get(event.contest.name, {}).get("decision") == "recommend"
    )
    seen_before_effective = seen_before and not deadline_change_exception
    trace.log("input", "load_event", {
        "event_id": event.event_id, "type": event.type, "source": event.source,
        "contest": event.contest.name, "deadline": event.contest.deadline,
        "seen_before": seen_before,
        "deadline_change_exception": deadline_change_exception,
        "seen_before_effective": seen_before_effective,
        "fee_cap_krw": fee_cap_krw,
    })

    # --- judgment --------------------------------------------------------
    # Step 1 (deepagents): the LLM judges from the announcement text.
    # Step 2 (both engines): deterministic scorer as safety check.
    llm_decision = None
    deepagents_note = None
    engine_used = "local-deterministic-fallback"

    if engine == "deepagents":
        agent, info = deep_agent_mod.build_deep_agent()
        trace.log("engine", "create_deep_agent", info)
        event_json = json.dumps({
            "event_id": event.event_id, "type": event.type,
            "source": event.source, "received_at": event.received_at,
            "seen_before": seen_before_effective,
            "deadline_change_exception": deadline_change_exception,
            "user_decision": event.user_decision,
            "previous_deadline": event.previous_deadline,
            "fee_cap_krw": fee_cap_krw,
            "contest": {
                "name": event.contest.name, "organizer": event.contest.organizer,
                "deadline": event.contest.deadline,
                "entry_fee_krw": event.contest.entry_fee_krw,
                "student_only": event.contest.student_only,
                "prize": event.contest.prize,
                "announcement_text": event.contest.announcement_text,
            },
        }, ensure_ascii=False)
        result = agent.invoke({
            "messages": [{
                "role": "user",
                "content": (
                    "아래 공고 이벤트를 판단해줘. 결정을 미리 정해주는 사람은 없다. "
                    "공고문 원문에서 자격·마감·참가비를 직접 추출하고, "
                    "get_event_facts, extract_rubric, score_fit 도구를 써서 확인한 뒤 "
                    "네가 직접 결정하고, 마지막 메시지는 JSON만 출력해줘.\n\n"
                    f"이벤트 JSON:\n{event_json}\n\n"
                    f"이벤트 파일 경로 (도구 입력용): {Path(event_path).resolve()}\n"
                    "사용자: 심동주(직장인, 1인). "
                    + (f"이번 실행의 참가비 상한: {fee_cap_krw:,}원. "
                       if fee_cap_krw is not None else "참가비 상한 미확인. ")
                    + ("이미 추천한 공고의 마감이 바뀐 경우다. 중복으로 침묵하지 말고 다시 판단해라. "
                       if deadline_change_exception else "")
                ),
            }]
        })
        engine_used = "deepagents"
        deepagents_note = _message_text(result["messages"][-1].content)[:2000]
        llm_decision = _parse_llm_decision(deepagents_note)
        trace.log("engine", "deep_agent.invoke", {"last_message": deepagents_note})
        trace.log("judgment", "llm_decision", {"parsed": llm_decision})

    # Step 2: deterministic safety check (never pre-decides in deepagents
    # mode — it only runs AFTER the LLM, and only overrides hard blockers).
    rubric, rubric_source = extract_rubric(event)
    trace.log("judgment", "extract_rubric_safety_check", {"source": rubric_source, "rubric": rubric})
    score, grade, reasons = score_fit(event, rubric)
    trace.log("judgment", "score_fit_safety_check", {"score": score, "grade": grade, "reasons": reasons})
    safety = judge(event, seen_before_effective, user=user,
                   deadline_change_exception=deadline_change_exception)
    trace.log("judgment", "judge_safety_check", {**safety})

    if engine == "deepagents":
        if llm_decision is None:
            decision, reason, blocker = safety["decision"], safety["reason"], safety.get("blocker")
            decision_source = "safety_check_override"
            override_note = "LLM 최종 JSON을 파싱할 수 없어 안전장치(judge) 결정을 사용함"
        elif safety.get("blocker") and llm_decision["decision"] != safety["decision"]:
            # LLM missed a hard, objective blocker -> safety check overrides.
            decision, reason, blocker = safety["decision"], safety["reason"], safety.get("blocker")
            decision_source = "safety_check_override"
            override_note = (f"LLM 결정({llm_decision['decision']})이 하드 차단 조건"
                             f"({safety.get('blocker')})을 놓쳐 안전장치가 {safety['decision']}로 교정함")
        else:
            decision = llm_decision["decision"]
            reason = llm_decision.get("reason") or safety["reason"]
            blocker = llm_decision.get("blocker") or safety.get("blocker")
            if blocker == "null":
                blocker = None
            decision_source = "deepagents_llm"
            override_note = None
        trace.log("judgment", "final_decision", {
            "decision": decision, "source": decision_source,
            "llm_decision": (llm_decision or {}).get("decision"),
            "safety_decision": safety["decision"], "override_note": override_note,
        })
    else:
        decision, reason, blocker = safety["decision"], safety["reason"], safety.get("blocker")
        decision_source = "local-deterministic-fallback"
        override_note = None

    score, grade = apply_blocker_cap(score, blocker)

    # --- control gate: no external send/submit/payment, ever --------------
    external_actions: list[dict] = []
    if decision == "recommend":
        external_actions.append({
            "action": "send_kit_to_user",
            "status": "pending_approval",
            "note": "kit 파일로만 전달. 외부 발송 없음.",
        })
    elif decision == "rejected":
        external_actions.append({
            "action": "remove_from_calendar",
            "status": "pending_approval",
            "note": "사용자 거절 기록. 실제 캘린더 삭제는 승인 후에만 (스텁).",
        })
    trace.log("control", "gate_external_actions", {"actions": external_actions})

    # --- result -------------------------------------------------------------
    kit_path = None
    correction = None
    if event.type == "deadline_change" and event.previous_deadline:
        correction = f"마감 변경: {event.previous_deadline} → {event.contest.deadline}. D-day 역산 일정을 다시 계산함."
    if decision == "recommend":
        kit_md = build_kit(event, rubric, score, grade, reasons, correction=correction)
        kit_path = out_dir / "kit.md"
        kit_path.write_text(kit_md, encoding="utf-8")
        trace.log("result", "build_kit", {"kit_path": str(kit_path), "correction": correction})

    # --- record: mark seen only when we actually processed the contest ----
    if decision in ("recommend", "hold"):
        seen[event.contest.name] = {"first_seen": event.received_at, "decision": decision}
        _save_seen(seen)

    decision_doc = {
        "event_id": event.event_id,
        "engine": engine_used,
        "contest": event.contest.name,
        "decision": decision,
        "reason": reason,
        "blocker": blocker,
        "score": score,
        "grade": grade,
        "fit_reasons": reasons,
        "rubric_source": rubric_source,
        "rubric": rubric,
        "kit_path": str(kit_path) if kit_path else None,
        "external_actions": external_actions,
        "correction": correction,
        "user": {"name": USER.name, "occupation": USER.occupation, "team_size": USER.team_size},
        "decision_source": decision_source,
        "llm_decision": (llm_decision or {}).get("decision"),
        "llm_reason": (llm_decision or {}).get("reason"),
        "safety_check": {"decision": safety["decision"], "reason": safety["reason"],
                         "blocker": safety.get("blocker")},
        "safety_override_note": override_note,
        "deadline_change_exception": deadline_change_exception,
        "fee_cap_krw": fee_cap_krw,
    }
    if deepagents_note:
        decision_doc["deepagents_last_message"] = deepagents_note
    (out_dir / "decision.json").write_text(
        json.dumps(decision_doc, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    trace.log("record", "write_decision", {"decision": decision, "engine": engine_used,
                                           "source": decision_source})
    return decision_doc
