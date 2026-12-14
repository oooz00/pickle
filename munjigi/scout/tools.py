"""Tools the agent may call. Every one of them is read-only except the three
that write the run's own records (proposal, silence, draft). None of them can
reach outside: the only external-effect tool refuses unless an approval exists.
"""
from __future__ import annotations

import hashlib
from datetime import datetime

from . import compose, gate, policy
from .config import Profile, Paths
from .sources import Opportunity
from .store import Store
from .trace import TraceWriter


class RunContext:
    def __init__(self, *, paths: Paths, profile: Profile, store: Store, now: datetime,
                 run_id: str, event: dict, snapshot, baseline_ids: set[str],
                 trace: TraceWriter, run_dir):
        self.paths = paths
        self.profile = profile
        self.store = store
        self.now = now
        self.run_id = run_id
        self.event = event
        self.snapshot = snapshot
        self.baseline_ids = baseline_ids
        self.trace = trace
        self.run_dir = run_dir
        self.candidates: list[Opportunity] = []
        self.by_id: dict[str, Opportunity] = {}
        self.excluded: list[dict] = []
        self.verdicts: dict[str, policy.Verdict] = {}
        self.decisions: dict[str, gate.Decision] = {}
        self.notifications: list[dict] = []
        self.silences: list[dict] = []
        self.blocked: list[dict] = []
        self.missed: list[dict] = []
        self.actions: list[dict] = []
        self.model_name = "offline-rules"
        self.engine = "direct"
        self.final_text = ""
        self.draft_for: str | None = None

    def prepare(self) -> None:
        for opp in self.candidates:
            self.by_id[opp.id] = opp
            self.verdicts[opp.id] = policy.evaluate(opp, self.profile)
            entry = self.store.item(opp.id)
            declined = any(d.get("item_id") == opp.id for d in self.profile.raw.get("history", {}).get("declined", []))
            self.decisions[opp.id] = gate.decide(
                opp, self.verdicts[opp.id], entry, self.profile, self.now,
                is_baseline=opp.id in self.baseline_ids, declined=declined)


class ToolBox:
    def __init__(self, ctx: RunContext):
        self.ctx = ctx

    # -- reading -----------------------------------------------------------
    def list_changed_items(self) -> dict:
        items = [{
            "id": o.id,
            "title": o.title,
            "kind": o.kind,
            "deadline": o.deadline_label or (o.deadline.isoformat() if o.deadline else None),
            "status": o.status,
        } for o in self.ctx.candidates]
        result = {"now": self.ctx.now.isoformat(timespec="seconds"), "count": len(items), "items": items}
        self.ctx.trace.tool_call("list_changed_items", {}, {"count": len(items)})
        return result

    def read_item(self, item_id: str) -> dict:
        opp = self.ctx.by_id.get(item_id)
        if not opp:
            return {"error": "unknown_item", "item_id": item_id}
        raw_path = self.ctx.paths.data / "raw" / f"{item_id}.txt"
        on_disk = raw_path.read_text(encoding="utf-8") if raw_path.exists() else ""
        same_as_disk = bool(on_disk) and opp.raw_text.strip() in on_disk
        result = {
            "id": opp.id,
            "title": opp.title,
            "source_kind": opp.raw_kind,
            "source": opp.raw_source,
            "raw_text": opp.raw_text,
            "note_on_read": ("원문 문서를 읽었습니다." if same_as_disk or not on_disk
                             else "스냅샷 시점 문서를 읽었습니다. 파일 사본은 이후 개정판입니다."),
        }
        self.ctx.trace.tool_call("read_item", {"item_id": item_id},
                                 {"source_kind": opp.raw_kind, "chars": len(opp.raw_text)})
        return result

    def read_profile(self) -> dict:
        p = self.ctx.profile
        result = {
            "name": p.name,
            "goal": p.raw.get("goal"),
            "student": p.is_student,
            "residence": p.user.get("residence"),
            "team_size": p.user.get("team_size"),
            "preferences": {k: p.prefs.get(k) for k in ("free_only", "solo_only", "max_prep_hours",
                                                        "notify_lead_days", "urgent_lead_days",
                                                        "interests", "quiet_hours")},
        }
        self.ctx.trace.tool_call("read_profile", {}, {"name": p.name})
        return result

    def check_eligibility(self, item_id: str) -> dict:
        opp = self.ctx.by_id.get(item_id)
        if not opp:
            return {"error": "unknown_item", "item_id": item_id}
        v = self.ctx.verdicts[item_id]
        result = {
            "item_id": item_id,
            "kind": v.kind,
            "code": v.code,
            "reason": v.reason,
            "quote": v.quote,
            "advisories": v.advisories,
            "effort_hours": v.effort_hours,
        }
        self.ctx.trace.tool_call("check_eligibility", {"item_id": item_id},
                                 {"kind": v.kind, "code": v.code})
        return result

    def check_history(self, item_id: str) -> dict:
        opp = self.ctx.by_id.get(item_id)
        if not opp:
            return {"error": "unknown_item", "item_id": item_id}
        entry = self.ctx.store.item(item_id) or {}
        decision = self.ctx.decisions[item_id]
        result = {
            "item_id": item_id,
            "notified_before": len(entry.get("notified", [])),
            "last_notified_at": entry.get("last_notified_at"),
            "same_revision": entry.get("revision") == opp.revision,
            "gate": decision.code,
            "gate_action": decision.action,
            "changes": decision.changes,
            "is_baseline": item_id in self.ctx.baseline_ids,
        }
        self.ctx.trace.tool_call("check_history", {"item_id": item_id},
                                 {"gate": decision.code, "action": decision.action})
        return result

    # -- judgements --------------------------------------------------------
    def propose_notification(self, item_id: str, headline: str, why: str,
                             next_step: str, evidence_quotes: list[str]) -> dict:
        opp = self.ctx.by_id.get(item_id)
        if not opp:
            return {"status": "blocked", "code": "unknown_item"}
        verdict = self.ctx.verdicts[item_id]
        if verdict.blocks_notification:
            return self._blocked(item_id, "eligibility", verdict.reason)

        bad = gate.verify_quotes(evidence_quotes, opp.raw_text)
        if bad:
            return self._blocked(item_id, "evidence_not_found",
                                 "근거 문장이 원문에 없습니다: " + " | ".join(bad[:2]))

        decision = self.ctx.decisions[item_id]
        if not decision.notified:
            return self._blocked(item_id, f"gate:{decision.code}", decision.reason)

        record = {
            "item_id": item_id,
            "title": opp.title,
            "headline": headline,
            "why": why,
            "next_step": next_step,
            "evidence": evidence_quotes,
            "urgency": decision.urgency,
            "code": decision.code,
            "changes": decision.changes,
            "deadline": opp.deadline_label,
            "days_left": compose.days_left_text(opp, self.ctx.now),
            "source": opp.raw_source,
            "source_kind": opp.raw_kind,
            "notified_at": self.ctx.now.isoformat(timespec="seconds"),
        }
        self.ctx.notifications.append(record)
        self.ctx.store.record_notification(
            item_id, at=record["notified_at"], facts=opp.facts, revision=opp.revision,
            headline=headline, run_id=self.ctx.run_id, code=decision.code)
        self.ctx.trace.tool_call("propose_notification", {"item_id": item_id, "headline": headline},
                                 {"status": "accepted", "urgency": decision.urgency})
        self.ctx.trace.decision(item_id, outcome="notify", code=decision.code,
                                evidence=evidence_quotes)
        return {"status": "accepted", "item_id": item_id, "urgency": decision.urgency}

    def stay_silent(self, item_id: str, reason: str = "") -> dict:
        opp = self.ctx.by_id.get(item_id)
        if not opp:
            return {"status": "blocked", "code": "unknown_item"}
        decision = self.ctx.decisions[item_id]
        if decision.notified:
            self.ctx.missed.append({"item_id": item_id, "gate": decision.code,
                                    "reason": decision.reason, "agent_reason": reason})
            self.ctx.trace.event("missed_notification", item=item_id, gate=decision.code)
        else:
            self.ctx.silences.append({"item_id": item_id, "code": decision.code,
                                      "reason": reason or decision.reason})
        self.ctx.trace.tool_call("stay_silent", {"item_id": item_id, "reason": reason},
                                 {"gate": decision.code})
        self.ctx.trace.decision(item_id, outcome="silent", code=decision.code)
        return {"status": "recorded", "gate": decision.code, "gate_says": decision.action}

    # -- external action ---------------------------------------------------
    def prepare_external_action(self, item_id: str, kind: str, channel: str,
                                draft_text: str) -> dict:
        opp = self.ctx.by_id.get(item_id)
        if not opp:
            return {"status": "blocked", "code": "unknown_item"}
        seq = len(self.ctx.actions) + 1
        action_id = f"act-{self.ctx.now:%m%d%H%M}-{seq:02d}"
        action = {
            "action_id": action_id,
            "item_id": item_id,
            "title": opp.title,
            "kind": kind,
            "channel": channel,
            "status": "pending",
            "requested_at": self.ctx.now.isoformat(timespec="seconds"),
            "run_id": self.ctx.run_id,
            "draft": draft_text,
            "deadline": opp.deadline_label,
        }
        self.ctx.store.put_approval(action_id, action)
        self.ctx.actions.append(action)
        path = self.ctx.paths.outbox / "pending" / f"{action_id}.md"
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(f"# 승인 대기 — {opp.title}\n\n채널: {channel}\n\n```\n{draft_text}\n```\n",
                        encoding="utf-8")
        action["draft_path"] = str(path)
        self.ctx.trace.tool_call("prepare_external_action",
                                 {"item_id": item_id, "kind": kind, "channel": channel},
                                 {"action_id": action_id, "status": "pending_approval"})
        return {"action_id": action_id, "status": "pending_approval",
                "note": "외부로 나가는 행동입니다. 승인 전에는 실행하지 않습니다."}

    def send_approved(self, action_id: str) -> dict:
        from . import actions

        result = actions.execute(self.ctx.paths, self.ctx.store, action_id, now=self.ctx.now)
        self.ctx.trace.tool_call("send_approved", {"action_id": action_id}, result)
        return result

    # -- helpers -----------------------------------------------------------
    def _blocked(self, item_id: str, code: str, reason: str) -> dict:
        self.ctx.blocked.append({"item_id": item_id, "code": code, "reason": reason})
        self.ctx.trace.tool_call("propose_notification", {"item_id": item_id},
                                 {"status": "blocked", "code": code, "reason": reason})
        self.ctx.trace.decision(item_id, outcome="blocked", code=code, reason=reason)
        return {"status": "blocked", "code": code, "reason": reason}
