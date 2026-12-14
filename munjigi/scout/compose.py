"""Wording for notifications and drafts.

Templates only pull from what was read (deadline label, prize, requirements,
the quoted sentence). They never add a claim the source does not carry. This is
also the offline author: when no model key is set, these lines are what the
replayed trajectory sends through the same tools.
"""
from __future__ import annotations

import re

from .config import Profile
from .gate import Decision
from .policy import Verdict, fit_score
from .sources import Opportunity


def days_left_text(opp: Opportunity, now) -> str:
    if not opp.deadline:
        return "마감 미정"
    delta = opp.deadline - now
    days = delta.days
    hours = int(delta.total_seconds() // 3600)
    if delta.total_seconds() < 0:
        return "마감 지남"
    if days >= 1:
        return f"{days}일 남음"
    return f"{max(hours, 1)}시간 남음"


def deadline_text(opp: Opportunity) -> str:
    if not opp.deadline:
        return "마감 미정"
    wd = "월화수목금토일"[opp.deadline.weekday()]
    return f"{opp.deadline:%m.%d} ({wd}) {opp.deadline:%H:%M}"


def headline(opp: Opportunity, decision: Decision, now) -> str:
    prefix = {"correction": "정정 — ", "urgent": "", "scheduled": ""}.get(decision.urgency, "")
    return f"{prefix}{opp.title} · {deadline_text(opp)} ({days_left_text(opp, now)})"


def why(opp: Opportunity, verdict: Verdict, profile: Profile, decision=None) -> str:
    facts = []
    if opp.prize_display:
        facts.append(f"상금 {opp.prize_display}")
    if opp.organizer:
        facts.append(opp.organizer)
    _fit, hits = fit_score(opp, profile)
    if hits:
        facts.append("관심 분야 " + ", ".join(hits[:3]))

    if verdict.kind == "needs_check":
        head = "참가 자격 표기가 서로 달라 그대로 권하지 않습니다. 확인이 먼저 필요합니다."
    elif verdict.kind == "manual":
        head = "자격은 맞지만 접수처가 AI 대리 제출을 막아 두어, 마지막 제출은 직접 하셔야 합니다."
    else:
        head = "자격이 맞고 준비 부담도 상한 안에 들어옵니다."

    line = head + (" " + " · ".join(facts) + "." if facts else "")
    if decision is not None:
        line = f"{decision.reason} {line}"
    if verdict.advisories:
        line += " " + " / ".join(dict.fromkeys(verdict.advisories)) + "."
    return line


def next_step(opp: Opportunity, verdict: Verdict, profile: Profile) -> str:
    steps: list[str] = []
    if opp.status == "ready" or (opp.note and "완성" in opp.note):
        steps.append("준비된 파일을 접수처에 올리기")
    if opp.requirements:
        steps.append("제출물 " + ", ".join(opp.requirements[:3]) + " 확인")
    if verdict.code == "ai_proxy_banned":
        steps.append("접수는 직접 (AI 대리 제출 금지)")
    if verdict.kind == "needs_check":
        steps.append("주최에 자격 문의 후 등록 여부 결정")
    if not steps:
        steps.append("공고 원문에서 제출 형식 확인")
    if opp.url:
        steps.append(f"원문 {opp.url}")
    return " → ".join(dict.fromkeys(steps))


def evidence(opp: Opportunity, verdict: Verdict, limit: int = 3) -> list[str]:
    """Lines copied out of the raw document, verbatim."""
    lines = [ln.strip() for ln in opp.raw_text.splitlines() if ln.strip()]
    picked: list[str] = []
    if verdict.quote:
        needle = re.sub(r"\s+", " ", verdict.quote).strip(' "\'“”')
        if needle and re.sub(r"\s+", " ", opp.raw_text).find(needle) >= 0:
            picked.append(verdict.quote)
    order = ("참가 자격", "자격 위험도", "확인한 것", "요약", "확인 메모", "제출물", "마감", "상금")
    for key in order:
        if len(picked) >= limit:
            break
        for line in lines:
            if len(picked) >= limit:
                break
            if line in picked or key not in line:
                continue
            if any(q.strip(' "\'') in line for q in picked):
                continue
            picked.append(line)
    if not picked:
        picked.append(lines[0] if lines else opp.title)
    return picked[:limit]


def _recipient(opp: Opportunity, channel: str) -> str:
    m = re.search(r"[\w.+-]+@[\w-]+\.[\w.]+", " ".join([opp.note, " ".join(opp.requirements), opp.raw_text]))
    return m.group(0) if m else (opp.platform or opp.organizer or channel)


ATTACH_HINTS = ("신청서", "제안서", "동의서", "파일", "이미지", "내역서", "확약서", "PDF", "영상", "원고", "증빙")


def draft_text(opp: Opportunity, verdict: Verdict, profile: Profile, channel: str) -> str:
    """A ready-to-send draft for an external action. Approval is required before
    anything is sent; this text is what the user reviews."""
    attachments = [r for r in opp.requirements if any(h in r for h in ATTACH_HINTS)]
    conditions = [r for r in opp.requirements if r not in attachments]
    lines = [
        f"수신: {_recipient(opp, channel)}",
        f"제목: [{opp.title}] 제출 — {profile.name}",
        "",
        "안녕하세요. 아래와 같이 제출합니다.",
        "",
        f"- 공모전: {opp.title}",
        f"- 마감: {deadline_text(opp)}",
        f"- 제출자: {profile.name}",
    ]
    if attachments:
        lines += ["", "첨부:", *[f"- {a}" for a in attachments]]
    if conditions:
        lines += ["", "확인 사항:", *[f"- {c}" for c in conditions]]
    lines += ["", "확인 부탁드립니다. 감사합니다.", profile.name]
    return "\n".join(lines)
