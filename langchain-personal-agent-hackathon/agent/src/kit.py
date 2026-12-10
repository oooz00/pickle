"""1-page rescue kit builder.

Output is a single Markdown page: rubric 4-column table, 5 hook titles,
evidence list (numbers only), and a D-day schedule counted backwards from
the deadline. Deterministic — same input always yields the same kit.

Hooks and "my answer" positions are generated ONLY from the announcement
text, the extracted rubric, and the user's real history (profile evidence).
No invented numbers: every figure in a kit must come from the event
(deadline, fee, rubric weights, prize) or from USER.evidence.
"""
from __future__ import annotations

from datetime import datetime, timedelta

from .events import Event
from .profile import USER

def dday_schedule(deadline: datetime) -> list[tuple[str, str, str]]:
    """D-14 / D-7 / D-3 / D-1 dates counted back from the deadline."""
    plan = [
        ("D-14", "요강 확정 · 채점표 4열 추출 · 자격 확인", "공고 URL, 제출물 목록"),
        ("D-7", "초안 완성 · 모의심사 1회차", "항목별 대응표"),
        ("D-3", "증빙·서명·파일 규격 점검", "파일명·용량·형식"),
        ("D-1", "제출 · 확인 메일 · 완료 화면 캡처", "접수번호, 제출 화면"),
    ]
    out = []
    for label, task, record in plan:
        days = int(label.split("-")[1])
        out.append((label, (deadline - timedelta(days=days)).strftime("%Y-%m-%d"), task + f" — 남는 기록: {record}"))
    return out


def _deadline_short(event: Event) -> str:
    d = event.deadline_dt
    return d.strftime("%Y-%m-%d") if d else "마감 미확인"


def _top_rubric(rubric: list[dict]) -> dict:
    return max(rubric, key=lambda r: r.get("weight", 0)) if rubric else {"item": "채점표", "weight": 0}


def build_hook_titles(event: Event, rubric: list[dict] | None = None) -> list[str]:
    """5 hook titles, each grounded in this announcement / real history.

    Sources used, and nothing else: contest name, organizer, deadline,
    entry fee, prize text, the top rubric item + its weight, and the
    user's real evidence (GitHub repos, CLI setup, rubric playbook).
    """
    c = event.contest
    rubric = rubric or []
    top = _top_rubric(rubric)
    prize = c.prize or "상금 미명시"
    return [
        f"{c.name} — 마감 {_deadline_short(event)}까지 D-14부터 역산하는 직장인 1인의 제출 준비",
        f"{top['item']} {top.get('weight', 0)}점, {c.name} 채점표에서 가장 큰 배점을 먼저 쓰는 방법",
        f"참가비 {c.entry_fee_krw:,}원 · {prize} — {c.name}에 낼지 말지 가르는 기준",
        f"이미 낸 공고는 침묵, 마감 변경은 다시 계산 — {c.name}에 적용되는 침묵하는 기회 비서의 규칙",
        f"{c.organizer or '주최 미확인'} 주최 {c.name} — GitHub oooz00/neo·pickle 운영 이력으로 채우는 1쪽 구조 kit",
    ]


def build_answer_position(item: str, event: Event) -> str:
    """One-line draft answer position for a rubric item.

    Grounded in the announcement (contest name, deadline, fee, prize)
    and the user's real evidence. No invented counts or results.
    """
    c = event.contest
    drafts = {
        "실제 유용성": f"직장인 심동주의 공고 선별 수고(매일 메일에서 자격·마감을 직접 확인)를 줄인다 — {c.name}의 자격·마감({_deadline_short(event)})·참가비({c.entry_fee_krw:,}원)를 에이전트가 먼저 가려낸다.",
        "판단 정확성": f"중복·해결된 공고에는 침묵하고, {c.name}처럼 마감({_deadline_short(event)})이 바뀔 때만 일정을 다시 계산한다 — 중요한 변화에만 반응한다.",
        "작업 완수": f"공고문 읽기 → 채점표 추출 → 적합도 채점 → 1쪽 구조 kit까지 {c.name} 한 건으로 연결된다. 실행 기록 decision.json + trace.jsonl로 남는다.",
        "개인화": f"직장인·1인·무료 선호 프로필로 판단한다 — {c.name}이 학생 전용이었다면 보류, 참가비가 상한을 넘으면 보류가 되는 식으로 같은 공고도 프로필에 따라 달라진다.",
        "통제·추적": f"외부 발송·제출·결제는 하지 않고 승인 대기로만 기록한다. {c.name}의 판단 근거는 decision.json의 fit_reasons와 trace.jsonl에 남는다.",
        "독창성": f"{c.name} 공고문 원문의 요강과 GitHub oooz00/neo·pickle 운영 이력(기존 작업과 무엇이 다른지)을 대조해 쓴다.",
        "실현 가능성": f"{c.name} 마감 {_deadline_short(event)}에서 역산한 D-14/D-7/D-3/D-1 일정으로, 일정·제출물이 숫자로 적힌 계획만 쓴다.",
        "문제 정의": f"직장인 심동주가 매일 겪는 공고 선별 수고 — {c.name}을 직접 받아 자격·마감을 확인한 현장 경험에서 출발한다.",
        "역량·성과": f"GitHub oooz00/neo·pickle 저장소 운영, Claude Code·Codex·Gemini CLI 설치·운영 이력으로 {c.name}에 필요한 실행 역량을 보인다.",
        "전달력": f"{c.name}의 핵심을 1쪽 구조 kit로 줄인다 — 채점표 4열, 훅 5개, D-day 역산 일정만으로 30초 안에 이해되게 한다.",
    }
    return drafts.get(
        item,
        f"{c.name} 공고문 원문과 채점표 역산 플레이북 보유 이력을 근거로, {item} 항목에 대응하는 초안을 쓴다.",
    )


def build_kit(event: Event, rubric: list[dict], score: int, grade: str, reasons: list[str], correction: str | None = None) -> str:
    c = event.contest
    deadline = event.deadline_dt
    lines = [f"# 구조 kit — {c.name}", ""]
    if correction:
        lines += [f"> ⚠️ **정정:** {correction}", ""]
    lines += [
        f"- 사용자: {USER.name} ({USER.occupation}, {USER.team_size}인)",
        f"- 적합도: **{grade} ({score}점)**",
        f"- 마감: {c.deadline} / 주최: {c.organizer or '미확인'} / 참가비: {c.entry_fee_krw:,}원",
        "",
        "## 채점표 4열",
        "",
        "| 평가 항목 | 배점 | 심사위원이 확인하는 것 | 내 답변 위치 |",
        "|---|---|---|---|",
    ]
    for r in rubric:
        lines.append(f"| {r['item']} | {r['weight']} | {r['what_judges_check']} | {build_answer_position(r['item'], event)} |")
    lines += ["", "## 한 줄 훅 제목 5개", ""]
    for i, title in enumerate(build_hook_titles(event, rubric), 1):
        lines.append(f"{i}. {title}")
    lines += ["", "## 증거 목록 (숫자 있는 것만)", ""]
    for ev in USER.evidence:
        lines.append(f"- {ev}")
    lines.append(f"- 적합도 채점 근거: {'; '.join(reasons)}")
    lines += ["", "## D-day 역산 일정", ""]
    if deadline is not None:
        for label, date, task in dday_schedule(deadline):
            lines.append(f"- **{label} ({date})** — {task}")
        lines.append(f"- **D-day ({deadline.strftime('%Y-%m-%d %H:%M')})** — 제출 마감")
    else:
        lines.append("- 마감 미확인 — 일정 역산 불가")
    lines += ["", "---", "침묵하는 기회 비서 — 안 할 공고를 골라주는 비서", ""]
    return "\n".join(lines)
