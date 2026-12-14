"""The gate: silence rules, evidence verification, and the approval check.

Nothing leaves the agent without passing here. The model only proposes.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import datetime

from .config import Profile
from .policy import Verdict, fit_score
from .sources import Opportunity


@dataclass
class Decision:
    action: str  # notify | silent
    code: str
    reason: str
    urgency: str = "normal"  # urgent | scheduled | correction | normal
    changes: list[str] = field(default_factory=list)
    facts: str = ""
    quote: str = ""
    fit: int = 0

    @property
    def notified(self) -> bool:
        return self.action == "notify"


def _norm(text: str) -> str:
    text = text.replace("\u2019", "'").replace("\u2018", "'")
    text = text.replace("\u201c", '"').replace("\u201d", '"')
    return re.sub(r"\s+", " ", text).strip()


def verify_quotes(quotes: list[str], raw_text: str) -> list[str]:
    """Every quote must exist in the source we read. Returns the ones that don't."""
    haystack = _norm(raw_text)
    bad = []
    for q in quotes:
        needle = _norm(q).strip(' "\'“”‘’')
        if len(needle) < 4:
            bad.append(q)
            continue
        if needle not in haystack:
            bad.append(q)
    return bad


def _days_left(now: datetime, deadline: datetime | None) -> float | None:
    if deadline is None:
        return None
    return (deadline - now).total_seconds() / 86400


def _diff_changes(entry: dict | None, opp: Opportunity) -> list[str]:
    if not entry:
        return []
    prev = entry
    changes = []
    if prev.get("deadline") and prev["deadline"] != (opp.deadline.isoformat() if opp.deadline else None):
        changes.append(f"마감 {prev.get('deadline_label') or prev['deadline']} → {opp.deadline_label or (opp.deadline.isoformat() if opp.deadline else '미정')}")
    if entry.get("status") and entry["status"] != opp.status:
        changes.append(f"상태 {entry['status']} → {opp.status}")
    if entry.get("prize_display") and entry["prize_display"] != opp.prize_display:
        changes.append(f"상금 {entry['prize_display']} → {opp.prize_display}")
    if entry.get("title") and entry["title"] != opp.title:
        changes.append(f"제목 '{entry['title']}' → '{opp.title}'")
    return changes


def decide(opp: Opportunity, verdict: Verdict, entry: dict | None, profile: Profile,
           now: datetime, *, is_baseline: bool, declined: bool = False) -> Decision:
    facts = opp.facts
    entry = entry or {}
    fit, _hits = fit_score(opp, profile)
    days = _days_left(now, opp.deadline)
    notified_before = bool(entry.get("notified"))
    changes = _diff_changes(entry, opp)

    if opp.status == "submitted":
        code = "resolved_after_alert" if notified_before else "already_handled"
        reason = ("앞서 알린 건을 이미 접수하셔서 더 재촉하지 않습니다." if notified_before
                  else "이미 접수된 건이라 알리지 않습니다.")
        return Decision("silent", code, reason, facts=facts, fit=fit)

    if verdict.kind == "ineligible":
        return Decision("silent", f"ineligible:{verdict.code}", verdict.reason, facts=facts,
                        quote=verdict.quote, fit=fit)

    if is_baseline:
        return Decision("silent", "baseline", "처음 가져온 기록이라 알리지 않습니다.", facts=facts, fit=fit)

    if declined or entry.get("last_approval_status") == "rejected":
        reason = entry.get("last_approval_reason") or "한 번 넘긴 건이라 다시 권하지 않습니다."
        return Decision("silent", "declined_before", reason, facts=facts, fit=fit)

    if days is not None and days < 0:
        return Decision("silent", "past_deadline", "마감이 지났습니다.", facts=facts, fit=fit)

    if entry.get("revision") == opp.revision and entry.get("last_facts") == facts:
        return Decision("silent", "duplicate", "같은 내용을 이미 알렸습니다.", facts=facts, fit=fit)

    quiet = _in_quiet_hours(now, profile)
    if notified_before and changes:
        return Decision("notify", "correction", "앞서 알린 내용이 바뀌었습니다.",
                        urgency="correction", changes=changes, facts=facts,
                        quote=verdict.quote, fit=fit)

    if verdict.kind == "needs_check":
        if days is not None and days <= profile.urgent_lead_days:
            return Decision("notify", "needs_check_urgent",
                            "자격 표기가 갈려 마감 전에 확인이 필요합니다.",
                            urgency="urgent", facts=facts, quote=verdict.quote, fit=fit)
        return Decision("silent", "needs_check_deferred",
                        "자격을 확인해야 해서 지금은 알리지 않고 보류합니다.", facts=facts, fit=fit)

    if days is None:
        return Decision("silent", "no_deadline", "마감이 없어 급하지 않습니다.", facts=facts, fit=fit)

    if fit == 0 and days > profile.notify_lead_days:
        return Decision("silent", "off_interest", "관심 분야와 겹치지 않습니다.", facts=facts, fit=fit)

    if quiet:
        return Decision("silent", "quiet_hours", "조용한 시간이라 아침 브리핑으로 넘깁니다.",
                        facts=facts, fit=fit)

    if days <= profile.urgent_lead_days:
        return Decision("notify", "urgent", "마감이 3일 안입니다.", urgency="urgent",
                        facts=facts, quote=verdict.quote, fit=fit)
    if days <= profile.notify_lead_days:
        return Decision("notify", "scheduled", "마감이 일주일 안이라 지금 준비해야 합니다.",
                        urgency="scheduled", facts=facts, quote=verdict.quote, fit=fit)
    return Decision("silent", "not_yet_urgent", "아직 일주일 넘게 남아 다음 브리핑으로 미룹니다.",
                    facts=facts, fit=fit)


def _in_quiet_hours(now: datetime, profile: Profile) -> bool:
    span = profile.prefs.get("quiet_hours")
    if not span or len(span) != 2:
        return False
    start, end = span
    hhmm = now.strftime("%H:%M")
    if start <= end:
        return start <= hhmm < end
    return hhmm >= start or hhmm < end


def can_execute(action: dict | None) -> tuple[bool, str]:
    """External effects only run after a recorded approval."""
    if not action:
        return False, "no_action"
    if action.get("status") == "approved":
        return True, "approved"
    if action.get("status") == "rejected":
        return False, "rejected"
    if action.get("status") == "executed":
        return False, "already_executed"
    return False, "approval_required"
