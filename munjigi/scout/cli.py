"""Command line entry point.

    python -m scout run --event data/events/r03-contests-2110.json
    python -m scout approve act-2110-01 --execute
    python -m scout reject act-2110-01 --reason "..."
    python -m scout status
"""
from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime
from pathlib import Path

from . import actions, agent, render
from .config import KST, ROOT, Paths, load_profile, now_kst
from .sources import Opportunity, load_snapshot
from .store import Store
from .tools import RunContext, ToolBox
from .trace import TraceWriter, tracing_enabled


def _resolve(path_str: str) -> Path:
    p = Path(path_str)
    return p if p.is_absolute() else (ROOT / p)


def _make_run_id(now: datetime, event_id: str) -> str:
    return f"{now:%Y-%m-%dT%H%M}-{event_id}"


def _excluded_opportunity(ex: dict, feed: str, data_dir: Path) -> Opportunity:
    raw_path = data_dir / "raw" / f"{ex['id']}.txt"
    raw_text = raw_path.read_text(encoding="utf-8") if raw_path.exists() else ex.get("reason", "")
    return Opportunity(
        id=ex["id"], feed=feed, kind="excluded", title=ex.get("title", ex["id"]),
        status="excluded", deadline=None, deadline_label="", organizer="", platform="",
        url=ex.get("source", ""), prize_display="", prize_krw=None, summary="",
        requirements=[], note="", category="", eligibility_text=ex.get("reason", ""),
        eligibility_risk="", solo_ok=None, raw_text=raw_text, raw_kind="exclusion_note",
        raw_source=ex.get("source", ""), record=ex)


def cmd_run(args: argparse.Namespace) -> int:
    paths = Paths().ensure()
    store = Store(paths.store_file)
    profile = load_profile(paths.data)
    event = json.loads(_resolve(args.event).read_text(encoding="utf-8"))
    now = now_kst(args.now or event.get("at"))
    run_id = _make_run_id(now, event.get("id", "run"))
    run_dir = paths.runs / f"{now:%Y-%m-%d}" / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    trace = TraceWriter(run_dir, run_id)
    (run_dir / "input.json").write_text(json.dumps(event, ensure_ascii=False, indent=1), encoding="utf-8")

    snapshot = load_snapshot(_resolve(event["snapshot"]), paths.data)
    trace.event("input", event=event.get("id"), feed=snapshot.feed,
                snapshot=str(snapshot.path.name), taken_at=snapshot.taken_at.isoformat(),
                items=len(snapshot.items), tracing="langsmith" if tracing_enabled() else "local")

    feed_baseline = not store.feed(snapshot.feed).get("raw_hash")
    baseline_ids: set[str] = set()
    candidates: list[Opportunity] = []
    unchanged = 0
    for opp in snapshot.items:
        entry = store.item(opp.id)
        if entry is not None and entry.get("feed") and entry["feed"] != snapshot.feed:
            # 같은 항목이 다른 현황판에도 들어 있다. 먼저 다루는 쪽 기록을 따른다.
            unchanged += 1
            continue
        if entry is not None and entry.get("revision") == opp.revision:
            unchanged += 1
            continue
        candidates.append(opp)
        if feed_baseline:
            baseline_ids.add(opp.id)
    excluded_opps = []
    excluded_reasons: dict[str, str] = {}
    for ex in snapshot.excluded:
        entry = store.item(ex["id"])
        if entry is None or entry.get("excluded_reason") != ex.get("reason"):
            excluded_opps.append(_excluded_opportunity(ex, snapshot.feed, paths.data))
            excluded_reasons[ex["id"]] = ex.get("reason", "")
    candidates.extend(excluded_opps)
    if excluded_opps:
        baseline_ids.update(o.id for o in excluded_opps)

    ctx = RunContext(paths=paths, profile=profile, store=store, now=now, run_id=run_id,
                     event=event, snapshot=snapshot, baseline_ids=baseline_ids,
                     trace=trace, run_dir=run_dir)
    ctx.candidates = candidates
    draft_for = event.get("prepare_draft_for")
    ctx.draft_for = [draft_for] if isinstance(draft_for, str) else list(draft_for or [])
    ctx.prepare()

    agent.run_agent(ctx, engine=args.engine, model_spec=args.model)

    # after the agent, the store keeps the last seen shape of every item
    for opp in ctx.candidates:
        store.upsert_item(
            opp.id,
            title=opp.title, status=opp.status, revision=opp.revision, last_facts=opp.facts,
            deadline=opp.deadline.isoformat() if opp.deadline else None,
            deadline_label=opp.deadline_label, prize_display=opp.prize_display,
            last_seen_at=now.isoformat(timespec="seconds"),
            feed=snapshot.feed,
            **({"excluded_reason": excluded_reasons[opp.id]} if opp.id in excluded_reasons else {}))

    counts = {
        "candidates": len(candidates),
        "unchanged": unchanged,
        "notified": len(ctx.notifications),
        "silent": len(ctx.candidates) - len(ctx.notifications),
        "blocked": len(ctx.blocked),
        "missed": len(ctx.missed),
        "baseline": len([o for o in candidates if o.id in baseline_ids]),
    }
    store.set_feed(snapshot.feed, last_snapshot=str(snapshot.path), raw_hash=snapshot.raw_hash,
                   taken_at=snapshot.taken_at.isoformat(), items=len(snapshot.items))
    store.add_run({"run_id": run_id, "at": now.isoformat(timespec="seconds"),
                   "event": event.get("id"), "feed": snapshot.feed,
                   "engine": ctx.engine, "model": ctx.model_name, "counts": counts})
    store.save()

    brief = render.render_brief(ctx)
    (run_dir / "brief.md").write_text(brief, encoding="utf-8")
    (run_dir / "decisions.json").write_text(json.dumps({
        "notifications": ctx.notifications,
        "silences": ctx.silences,
        "blocked": ctx.blocked,
        "missed": ctx.missed,
        "actions": [{k: v for k, v in a.items() if k != "draft"} for a in ctx.actions],
        "counts": counts,
    }, ensure_ascii=False, indent=1), encoding="utf-8")
    trace.event("run_finish", counts=counts, engine=ctx.engine, model=ctx.model_name)

    print(brief)
    print(f"\n[trace] {run_dir / 'trace.jsonl'}")
    return 0


def cmd_approve(args: argparse.Namespace) -> int:
    paths = Paths().ensure()
    store = Store(paths.store_file)
    now = now_kst(args.now)
    result = actions.approve(store, args.action_id, now=now, by=args.by)
    if result.get("status") == "error":
        print(json.dumps(result, ensure_ascii=False))
        return 1
    run_id = _make_run_id(now, "approve")
    run_dir = paths.runs / f"{now:%Y-%m-%d}" / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    trace = TraceWriter(run_dir, run_id)
    trace.event("approval", action=args.action_id, decision="approve", by=args.by)
    if args.execute:
        result["execution"] = actions.execute(paths, store, args.action_id, now=now)
        trace.event("execution", action=args.action_id, **result["execution"])
        store.add_run({"run_id": run_id, "at": now.isoformat(timespec="seconds"),
                       "event": "approve", "counts": {"executed": 1}})
    store.save()
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return 0


def cmd_reject(args: argparse.Namespace) -> int:
    paths = Paths().ensure()
    store = Store(paths.store_file)
    now = now_kst(args.now)
    action = store.approval(args.action_id)
    if not action:
        print(json.dumps({"status": "error", "code": "unknown_action"}, ensure_ascii=False))
        return 1
    result = actions.reject(store, args.action_id, now=now, by=args.by, reason=args.reason)
    store.upsert_item(action["item_id"], last_approval_status="rejected",
                      last_approval_reason=args.reason,
                      last_approval_at=now.isoformat(timespec="seconds"))
    run_id = _make_run_id(now, "reject")
    run_dir = paths.runs / f"{now:%Y-%m-%d}" / run_id
    run_dir.mkdir(parents=True, exist_ok=True)
    TraceWriter(run_dir, run_id).event("approval", action=args.action_id, decision="reject",
                                       reason=args.reason, by=args.by)
    store.add_run({"run_id": run_id, "at": now.isoformat(timespec="seconds"),
                   "event": "reject", "counts": {"rejected": 1}})
    store.save()
    print(json.dumps(result, ensure_ascii=False, indent=1))
    return 0


def cmd_status(args: argparse.Namespace) -> int:
    paths = Paths().ensure()
    store = Store(paths.store_file)
    data = store.data
    print(f"항목 {len(data['items'])}건 · 승인 대기 {len(store.pending_approvals())}건 · "
          f"실행 {len(data['runs'])}회")
    for feed, state in data["feeds"].items():
        print(f"- {feed}: {state.get('items')}건, 마지막 스냅샷 {state.get('taken_at')}")
    for action in store.pending_approvals():
        print(f"- 대기 {action['action_id']}: {action['title']} ({action['channel']})")
    recent = data["runs"][-5:]
    if recent:
        print("최근 실행:")
        for run in recent:
            print(f"  {run['at']} {run['run_id']} 알림 {run['counts'].get('notified', 0)}건")
    return 0


def cmd_selftest(args: argparse.Namespace) -> int:
    import unittest
    loader = unittest.TestLoader()
    suite = loader.discover(str(ROOT / "tests"))
    result = unittest.TextTestRunner(verbosity=2).run(suite)
    return 0 if result.wasSuccessful() else 1


def build_parser() -> argparse.ArgumentParser:
    p = argparse.ArgumentParser(prog="scout", description="문지기 — 기회 탐색 비서")
    sub = p.add_subparsers(dest="command", required=True)

    run = sub.add_parser("run", help="이벤트 하나를 처리합니다")
    run.add_argument("--event", required=True)
    run.add_argument("--engine", default="auto", choices=["auto", "deep", "direct"])
    run.add_argument("--model", default=None,
                     help="offline | openai:gpt-4.1-mini | google_genai:gemini-2.5-flash")
    run.add_argument("--now", default=None, help="이벤트 시각을 직접 지정 (기록 재현용)")
    run.set_defaults(func=cmd_run)

    ap = sub.add_parser("approve", help="승인 대기 행동을 승인합니다")
    ap.add_argument("action_id")
    ap.add_argument("--by", default="심동주")
    ap.add_argument("--execute", action="store_true", help="승인 직후 실행까지")
    ap.add_argument("--now", default=None)
    ap.set_defaults(func=cmd_approve)

    rj = sub.add_parser("reject", help="승인 대기 행동을 거절합니다")
    rj.add_argument("action_id")
    rj.add_argument("--reason", required=True)
    rj.add_argument("--by", default="심동주")
    rj.add_argument("--now", default=None)
    rj.set_defaults(func=cmd_reject)

    st = sub.add_parser("status", help="현재 상태")
    st.set_defaults(func=cmd_status)

    selft = sub.add_parser("selftest", help="테스트 실행")
    selft.set_defaults(func=cmd_selftest)
    return p


def main(argv: list[str] | None = None) -> int:
    parser = build_parser()
    args = parser.parse_args(argv)
    if args.command == "run" and args.engine == "auto":
        try:
            import deepagents  # noqa: F401
            args.engine = "deep"
        except Exception:
            args.engine = "direct"
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
