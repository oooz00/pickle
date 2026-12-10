"""Runnable entry point.

Usage:
    python run.py examples/01_action.json
    python run.py --all [--engine deepagents] [--reset-state]
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from src.agent import run_event  # noqa: E402

BASE = Path(__file__).resolve().parent
EXAMPLES = sorted((BASE / "examples").glob("*.json"))
RUNS = BASE / "runs"


def write_summary(decisions: list[dict]) -> Path:
    # Full index: this run's decisions first, then every other run dir
    # (live Gmail runs, live-new synthetic run, fee-cap probes) so the
    # summary always reflects all recorded runs, not just the last --all.
    by_id: dict[str, dict] = {}
    for d in decisions:
        by_id[d["event_id"]] = d
    for p in sorted(RUNS.glob("*/decision.json")):
        try:
            doc = json.loads(p.read_text(encoding="utf-8"))
        except (json.JSONDecodeError, OSError):
            continue
        by_id.setdefault(doc["event_id"], doc)
    order = ["01-action", "02-silence-duplicate", "03-hold-ineligible",
             "04-approval-rejected", "05-correction"]
    ordered = [by_id[k] for k in order if k in by_id]
    ordered += [d for k, d in sorted(by_id.items()) if k not in order]
    lines = ["# 실행 요약", ""]
    lines.append("| 이벤트 | 공고 | 결정 | 적합도 | 엔진 | 결정 출처 |")
    lines.append("|---|---|---|---|---|---|")
    for d in ordered:
        lines.append(
            f"| {d['event_id']} | {d['contest']} | {d['decision']} | "
            f"{d['grade']} ({d['score']}점) | {d['engine']} | {d.get('decision_source', '')} |"
        )
    lines += ["", "## 결정별 사유", ""]
    for d in ordered:
        lines.append(f"- **{d['event_id']} {d['decision']}**: {d['reason']}")
        if d.get("kit_path"):
            lines.append(f"  - kit: `{d['kit_path']}`")
        if d.get("safety_override_note"):
            lines.append(f"  - 안전장치 교정: {d['safety_override_note']}")
    path = RUNS / "summary.md"
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")
    return path


def main() -> int:
    parser = argparse.ArgumentParser(description="침묵하는 기회 비서 — 최소 프로토타입")
    parser.add_argument("event", nargs="?", help="이벤트 JSON 파일 경로")
    parser.add_argument("--all", action="store_true", help="examples/ 5건 전부 순서대로 실행")
    parser.add_argument("--engine", default="local", choices=["local", "deepagents"])
    parser.add_argument("--reset-state", action="store_true", help="seen.json 초기화 후 실행")
    parser.add_argument("--fee-cap", type=int, default=None,
                        help="참가비 상한(원) — 이번 실행에만 적용하는 개인화 프로브")
    args = parser.parse_args()

    if not args.all and not args.event:
        parser.error("이벤트 파일 하나를 지정하거나 --all을 사용하세요.")

    targets = [Path(p) for p in EXAMPLES] if args.all else [Path(args.event)]
    decisions: list[dict] = []
    reset = args.reset_state or args.all
    for i, target in enumerate(targets):
        d = run_event(target, RUNS, engine=args.engine, reset_state=reset and i == 0,
                      fee_cap_krw=args.fee_cap)
        decisions.append(d)
        print(f"[{d['event_id']}] {d['contest']} -> {d['decision']} "
              f"({d['grade']} {d['score']}점, engine={d['engine']}, "
              f"source={d.get('decision_source')}) — {d['reason']}")
    if len(decisions) > 1:
        print(f"\n요약: {write_summary(decisions)}")
    else:
        write_summary(decisions)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
