"""Brief rendering: the result the user reads."""
from __future__ import annotations

from collections import Counter
from datetime import datetime

from .tools import RunContext

WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"]

SILENCE_LABELS = {
    "baseline": "처음 본 기록",
    "duplicate": "같은 내용을 이미 알림",
    "not_yet_urgent": "마감이 일주일 넘게 남음",
    "off_interest": "관심 분야와 겹치지 않음",
    "needs_check_deferred": "자격 확인 전 보류",
    "resolved_after_alert": "이미 접수돼 더 재촉하지 않음",
    "already_handled": "이미 처리된 건",
    "declined_before": "한 번 넘긴 건",
    "past_deadline": "마감 지남",
    "no_deadline": "마감 없음",
    "quiet_hours": "조용한 시간",
    "ineligible": "자격 미달",
}


def label_for(code: str) -> str:
    if code.startswith("ineligible:"):
        return f"자격 미달 ({code.split(':', 1)[1]})"
    return SILENCE_LABELS.get(code, code)


def render_brief(ctx: RunContext) -> str:
    now = ctx.now
    lines: list[str] = []
    lines.append(f"# 문지기 브리핑 — {now:%Y-%m-%d} ({WEEKDAYS[now.weekday()]}) {now:%H:%M}")
    lines.append("")
    total = len(ctx.candidates)
    lines.append(f"달라진 기회 {total}건을 확인했습니다. 알릴 것 {len(ctx.notifications)}건, "
                 f"조용히 넘긴 것 {total - len(ctx.notifications)}건.")
    lines.append("")

    if ctx.notifications:
        order = {"urgent": 0, "correction": 1, "scheduled": 2, "normal": 3}
        notifs = sorted(ctx.notifications, key=lambda n: (order.get(n["urgency"], 9), n["deadline"] or ""))
        lines.append(f"## 지금 할 것 ({len(notifs)}건)")
        lines.append("")
        for i, n in enumerate(notifs, 1):
            lines.append(f"### {i}. {n['headline']}")
            lines.append("")
            lines.append(n["why"])
            if n["changes"]:
                lines.append("")
                lines.append("바뀐 것: " + " / ".join(n["changes"]))
            lines.append("")
            lines.append(f"다음: {n['next_step']}")
            lines.append("")
            lines.append("근거(원문에서 그대로):")
            for q in n["evidence"]:
                lines.append(f"> {q}")
            lines.append("")
            lines.append(f"출처: {n['source']} ({n['source_kind']})")
            lines.append("")
    else:
        lines.append("## 지금 할 것")
        lines.append("")
        lines.append("없습니다. 자격에 맞고 급한 건이 이번에는 없었습니다.")
        lines.append("")

    if ctx.actions:
        lines.append("## 승인 대기")
        lines.append("")
        for a in ctx.actions:
            lines.append(f"- {a['action_id']} · {a['title']} · {a['channel']}")
            lines.append(f"  - 초안: {a.get('draft_path', '')}")
            lines.append(f"  - 승인: `python -m scout approve {a['action_id']}` / "
                         f"거절: `python -m scout reject {a['action_id']} --reason \"...\"`")
        lines.append("")

    if ctx.missed:
        lines.append("## 확인 필요 — 알림이 누락된 항목")
        lines.append("")
        for m in ctx.missed:
            lines.append(f"- {m['item_id']} · 규칙상 알려야 함({m['gate']}) · {m['reason']}")
        lines.append("")

    if ctx.silences:
        counts = Counter(s["code"] for s in ctx.silences)
        lines.append("## 조용히 넘긴 것")
        lines.append("")
        for code, n in counts.most_common():
            lines.append(f"- {label_for(code)} — {n}건")
        lines.append("")
        lines.append("항목별 이유:")
        for s in ctx.silences:
            title = ctx.by_id[s["item_id"]].title if s["item_id"] in ctx.by_id else s["item_id"]
            lines.append(f"- {title} — {s['reason']} ({label_for(s['code'])})")
        lines.append("")

    lines.append("## 이번 실행")
    lines.append("")
    lines.append(f"- 실행 ID: `{ctx.run_id}`")
    lines.append(f"- 모델: `{ctx.model_name}` · 엔진: `{ctx.engine}`")
    lines.append(f"- 기록: `{ctx.run_dir / 'trace.jsonl'}`")
    if ctx.blocked:
        lines.append(f"- 서버가 막은 제안: {len(ctx.blocked)}건 — " +
                     ", ".join(f"{b['item_id']}({b['code']})" for b in ctx.blocked))
    lines.append("")
    return "\n".join(lines)
