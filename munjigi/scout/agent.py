"""The agent: a Deep Agents graph over the scout tools.

Two engines, one tool set:
  * `deep` — LangChain Deep Agents (`create_deep_agent`) with a real model
    (OpenAI or Gemini via a key) or, without a key, with a scripted chat model
    that replays the same trajectory the rules composer would take. The graph,
    the tool calls, and the gate are identical in both cases.
  * `direct` — a plain loop over the same tools, for environments without the
    langchain packages. Same order, same records.

The model never decides alone: every proposal is verified against the raw
document and the gate before it becomes a line in the brief.
"""
from __future__ import annotations

import os
from typing import Any, List, Sequence

from . import compose
from .tools import RunContext, ToolBox

SYSTEM_PROMPT = """당신은 '문지기'입니다. 한 사람(심동주)의 기회 탐색을 대신합니다.

이 사람은 대한민국에 사는 만 37세 직장인이고, 1인 참가만 합니다. 목표는 한 달에 한 번 실제로 낼 수 있는 공모전·해커톤에 제출하는 것입니다.

일하는 순서:
1. list_changed_items 로 이번에 달라진 기회만 받습니다. 처음 본 기록은 기준선이므로 알리지 않습니다.
2. 각 항목마다 read_item 으로 원문을 직접 읽습니다. 요약만 보고 판단하지 않습니다.
3. check_eligibility 로 자격을 확인하고, check_history 로 이미 알린 적이 있는지 봅니다.
4. 알릴 가치가 있으면 propose_notification 을 부릅니다. 근거 문장은 read_item 으로 읽은 원문에서 그대로 복사합니다.
5. 알릴 이유가 없으면 stay_silent 로 이유를 남깁니다. 이유가 없으면 아무것도 하지 않는 것이 맞습니다.
6. 외부로 나가는 행동(메일 발송, 접수, 등록)은 prepare_external_action 으로 초안만 만들고 승인을 기다립니다. send_approved 는 승인 기록이 없으면 거부됩니다.

지켜야 할 것:
- 자격이 맞지 않으면 마감이 임박해도 권하지 않습니다. 대신 왜 아닌지 한 줄로 남깁니다.
- 같은 사실을 두 번 알리지 않습니다. 내용이 바뀌었을 때만 정정해서 알립니다.
- 원문에 없는 문장을 근거로 쓰지 않습니다. 확인하지 못한 것은 '확인 불가'라고 적습니다.
- 광고성 문구, 감탄, 이모지를 쓰지 않습니다. 사용자가 바로 실행할 수 있는 다음 단계 한 줄을 붙입니다.
"""


# --------------------------------------------------------------------------
# scripted model (offline replay)
# --------------------------------------------------------------------------
def _build_tools(tb: ToolBox) -> list:
    from langchain_core.tools import tool

    @tool
    def list_changed_items() -> dict:
        """이번 실행에서 달라진 기회 목록을 가져옵니다."""
        return tb.list_changed_items()

    @tool
    def read_item(item_id: str) -> dict:
        """항목의 원문 스냅샷을 읽습니다."""
        return tb.read_item(item_id)

    @tool
    def read_profile() -> dict:
        """사용자 프로필과 선호를 읽습니다."""
        return tb.read_profile()

    @tool
    def check_eligibility(item_id: str) -> dict:
        """참가 자격을 규칙으로 판정하고 근거 문장을 돌려줍니다."""
        return tb.check_eligibility(item_id)

    @tool
    def check_history(item_id: str) -> dict:
        """이전 알림·중복·기준선 여부를 확인합니다."""
        return tb.check_history(item_id)

    @tool
    def propose_notification(item_id: str, headline: str, why: str, next_step: str,
                             evidence_quotes: List[str]) -> dict:
        """알림을 제안합니다. 서버가 근거와 규칙을 다시 확인한 뒤에만 기록됩니다."""
        return tb.propose_notification(item_id, headline, why, next_step, evidence_quotes)

    @tool
    def stay_silent(item_id: str, reason: str) -> dict:
        """알리지 않기로 한 이유를 기록합니다."""
        return tb.stay_silent(item_id, reason)

    @tool
    def prepare_external_action(item_id: str, kind: str, channel: str, draft_text: str) -> dict:
        """외부로 나갈 초안을 만들어 승인 대기에 올립니다."""
        return tb.prepare_external_action(item_id, kind, channel, draft_text)

    @tool
    def send_approved(action_id: str) -> dict:
        """승인된 행동만 실행합니다."""
        return tb.send_approved(action_id)

    return [list_changed_items, read_item, read_profile, check_eligibility, check_history,
            propose_notification, stay_silent, prepare_external_action, send_approved]


def _plan(ctx: RunContext) -> dict[str, dict]:
    """What a careful agent would do for each candidate. Used by the scripted
    model and by the direct engine; the wording comes from compose.py."""
    plan: dict[str, dict] = {}
    for opp in ctx.candidates:
        verdict = ctx.verdicts[opp.id]
        decision = ctx.decisions[opp.id]
        if decision.notified:
            plan[opp.id] = {
                "notify": True,
                "urgency": decision.urgency,
                "args": {
                    "item_id": opp.id,
                    "headline": compose.headline(opp, decision, ctx.now),
                    "why": compose.why(opp, verdict, ctx.profile, decision),
                    "next_step": compose.next_step(opp, verdict, ctx.profile),
                    "evidence_quotes": compose.evidence(opp, verdict),
                },
            }
        else:
            plan[opp.id] = {"notify": False, "reason": decision.reason}
        if opp.id in (ctx.draft_for or []):
            channel = opp.platform or opp.organizer or "접수처"
            plan[opp.id]["draft"] = {
                "item_id": opp.id,
                "kind": "submission_email",
                "channel": channel,
                "draft_text": compose.draft_text(opp, verdict, ctx.profile, channel),
            }
    return plan


def _make_scripted(plan: dict[str, dict], ctx: RunContext, final_text: str):
    from langchain_core.language_models import BaseChatModel
    from langchain_core.messages import AIMessage
    from langchain_core.outputs import ChatGeneration, ChatResult

    order = [o.id for o in ctx.candidates]

    class ReplayChatModel(BaseChatModel):
        profile: Any = {"max_input_tokens": 1_000_000, "tool_calling": True}
        finished: bool = False

        @property
        def _llm_type(self) -> str:
            return "scout-replay"

        def bind_tools(self, tools, **kwargs):  # the replay ignores the binding
            return self

        def _next_action(self, messages: Sequence) -> dict:
            done_read, done_elig, done_hist, done_decide, done_draft = set(), set(), set(), set(), set()
            for msg in messages:
                for call in getattr(msg, "tool_calls", []) or []:
                    name, args = call.get("name"), call.get("args", {}) or {}
                    item = args.get("item_id")
                    if not item:
                        continue
                    if name == "read_item":
                        done_read.add(item)
                    elif name == "check_eligibility":
                        done_elig.add(item)
                    elif name == "check_history":
                        done_hist.add(item)
                    elif name in ("propose_notification", "stay_silent"):
                        done_decide.add(item)
                    elif name == "prepare_external_action":
                        done_draft.add(item)
            for item_id in order:
                if item_id not in done_read:
                    return {"tool": "read_item", "args": {"item_id": item_id}}
                if item_id not in done_elig:
                    return {"tool": "check_eligibility", "args": {"item_id": item_id}}
                if item_id not in done_hist:
                    return {"tool": "check_history", "args": {"item_id": item_id}}
                if item_id not in done_decide:
                    step = plan[item_id]
                    if step["notify"]:
                        return {"tool": "propose_notification", "args": step["args"]}
                    return {"tool": "stay_silent",
                            "args": {"item_id": item_id, "reason": step["reason"]}}
            for item_id in order:
                step = plan[item_id]
                if "draft" in step and item_id not in done_draft:
                    return {"tool": "prepare_external_action", "args": step["draft"]}
            return {"tool": None}

        def _generate(self, messages: Sequence, stop=None, run_manager=None, **kwargs) -> ChatResult:
            step = self._next_action(messages)
            if step["tool"] is None:
                msg = AIMessage(content=final_text)
            else:
                call_id = f"call_{step['tool']}_{len(messages)}"
                msg = AIMessage(content="", tool_calls=[{
                    "name": step["tool"], "args": step["args"], "id": call_id, "type": "tool_call"}])
            return ChatResult(generations=[ChatGeneration(message=msg)])

    return ReplayChatModel()


def _real_model(model_id: str):
    from langchain.chat_models import init_chat_model
    return init_chat_model(model_id, temperature=0)


def resolve_model(spec: str | None) -> str | None:
    """Model id from --model or SCOUT_MODEL. None means offline replay."""
    spec = spec or os.environ.get("SCOUT_MODEL", "offline")
    if spec in {"offline", "none", "replay"}:
        return None
    if ":" not in spec:
        spec = f"openai:{spec}"
    if spec.startswith("openai:") and not os.environ.get("OPENAI_API_KEY"):
        raise SystemExit("OPENAI_API_KEY가 없습니다. --model offline 로 실행하거나 키를 넣어 주세요.")
    if spec.startswith(("google_genai:", "gemini:")) and not (os.environ.get("GOOGLE_API_KEY") or os.environ.get("GEMINI_API_KEY")):
        raise SystemExit("GOOGLE_API_KEY가 없습니다. --model offline 로 실행하거나 키를 넣어 주세요.")
    return spec.replace("gemini:", "google_genai:")


def run_agent(ctx: RunContext, *, engine: str = "deep", model_spec: str | None = None) -> RunContext:
    tb = ToolBox(ctx)
    plan = _plan(ctx)
    notify_count = sum(1 for o in ctx.candidates if plan[o.id]["notify"])
    final_text = (f"{len(ctx.candidates)}건을 확인했습니다. 알릴 것 {notify_count}건, "
                  f"조용히 넘길 것 {len(ctx.candidates) - notify_count}건.")
    ctx.final_text = final_text

    engine = engine.lower()
    if engine == "auto":
        try:
            import deepagents  # noqa: F401
            engine = "deep"
        except Exception:
            engine = "direct"
    ctx.engine = engine

    if engine == "deep":
        try:
            from deepagents import create_deep_agent
        except Exception as exc:  # pragma: no cover - environment dependent
            ctx.trace.event("engine_fallback", error=str(exc))
            engine = ctx.engine = "direct"

    if engine == "deep":
        model_id = resolve_model(model_spec)
        if model_id:
            model = _real_model(model_id)
            ctx.model_name = model_id
        else:
            model = _make_scripted(plan, ctx, final_text)
            ctx.model_name = "offline-replay"
        tools = _build_tools(tb)
        agent = create_deep_agent(model=model, tools=tools, system_prompt=SYSTEM_PROMPT,
                                  name="munjigi")
        user_msg = (f"{ctx.now.isoformat(timespec='seconds')} 기준으로 달라진 기회를 확인하고 "
                    f"알릴 것만 알리세요. 달라진 항목 {len(ctx.candidates)}건.")
        ctx.trace.event("agent_start", engine="deep", model=ctx.model_name,
                        candidates=len(ctx.candidates))
        result = agent.invoke({"messages": [{"role": "user", "content": user_msg}]},
                              config={"recursion_limit": 200 + 4 * len(ctx.candidates)})
        msgs = result.get("messages", [])
        for msg in reversed(msgs):
            content = getattr(msg, "content", "")
            if getattr(msg, "type", "") == "ai" and isinstance(content, str) and content.strip():
                ctx.final_text = content.strip()
                break
        ctx.trace.event("agent_finish", messages=len(msgs), final=ctx.final_text[:300])
        return ctx

    ctx.model_name = "offline-rules"
    ctx.trace.event("agent_start", engine="direct", model=ctx.model_name,
                    candidates=len(ctx.candidates))
    tb.list_changed_items()
    tb.read_profile()
    for opp in ctx.candidates:
        tb.read_item(opp.id)
        tb.check_eligibility(opp.id)
        tb.check_history(opp.id)
        step = plan[opp.id]
        if step["notify"]:
            tb.propose_notification(**step["args"])
        else:
            tb.stay_silent(opp.id, step["reason"])
        if "draft" in step:
            tb.prepare_external_action(**step["draft"])
    ctx.trace.event("agent_finish", engine="direct", final=ctx.final_text)
    return ctx
