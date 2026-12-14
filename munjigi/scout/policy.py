"""Eligibility rules — deterministic, quoted, and checked before anything is said.

The agent may propose a notification; this module decides whether the user can
actually act on the opportunity, and hands back the sentence it read that
supports the call. No rule result is inferred from the model's opinion.
"""
from __future__ import annotations

import re
from dataclasses import dataclass, field

from .config import Profile
from .sources import Opportunity, estimate_effort_hours

RESOLVED_STATUSES = {"submitted", "resolved", "closed", "canceled", "expired", "done"}
KR_OK = {"한국", "대한민국", "국내", "전국", "전국민", "서울", "서울특별시", "서울시"}

STUDENT_RE = [
    (r"학생\s*전용", "학생 전용"),
    (r"재학생", "재학생 한정"),
    (r"대학(?:원)?생\s*(?:만|이상|한정)", "대학(원)생 한정"),
    (r"만\s*\d+\s*세\s*이상\s*[·,]\s*학생", "청소년·학생 대상"),
    (r"학생\s*부\s*만", "학생부 한정"),
]
REGION_RE = [
    r"([가-힣]{2,6}(?:특별시|광역시|도|시|군|구))\s*(?:에\s*)?거주(?:자|하는|한)",
    r"([가-힣]{2,6}(?:특별시|광역시|도|시|군|구))\s*주민",
    r"관내\s*(?:주민|거주자|기업)",
    r"지역\s*제한",
]
FEE_RE = r"(?:참가비|출품료|응모비|참가\s*비용)\s*[:：]?\s*([0-9,]+)\s*원"
TEAM_RE = [
    r"팀\s*필수",
    r"팀\s*단위(?:로)?만",
    r"\d+인\s*이상\s*(?:팀|으로\s*구성)",
    r"팀을\s*구성해야",
    r"공동\s*참가\s*만",
]
AI_PROXY_RE = [
    r"AI\s*(?:로|가)?\s*대리\s*(?:응답|제출|접수)",
    r"AI\s*(?:대리)?\s*제출\s*(?:금지|불가|안\s*됨)",
    r"자동\s*(?:입력|제출|응답)\s*(?:금지|불가)",
    r"대리\s*(?:응답|제출|접수)\s*(?:금지|불가)",
    r"매크로|자동화\s*프로그램\s*금지",
]
AI_CONTENT_RE = r"(?:AI|인공지능|생성형\s*AI)\s*(?:로|가)?\s*(?:만든|작성한|생성한)\s*(?:작품|본문|응모작|제안서|글)[^.]{0,25}(?:제외|불가|금지|안\s*됨)"
IDENTITY_RE = r"본인인증|휴대폰\s*인증|NICE|캡차|CAPTCHA|자필\s*서명|전자서명|인감\s*날인"
CONFLICT_RE = r"표기가?\s*충돌|규정\s*원문[^.]{0,40}Devpost|확인\s*필요|상충"
SIGNATURE_RE = r"서명|동의서|직인"


@dataclass
class Verdict:
    kind: str  # eligible | ineligible | manual | needs_check
    code: str
    reason: str
    quote: str = ""
    source_kind: str = ""
    advisories: list[str] = field(default_factory=list)
    effort_hours: float | None = None
    effort_notes: list[str] = field(default_factory=list)

    @property
    def blocks_notification(self) -> bool:
        return self.kind == "ineligible"


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?。])\s+|\n+", text)
    return [p.strip() for p in parts if p and p.strip()]


def find_quote(text: str, patterns: list[str] | str) -> tuple[str | None, str | None]:
    """Return (matched sentence, matched span). Sentence level, so the quote the
    user sees is the sentence we actually read."""
    pats = [patterns] if isinstance(patterns, str) else patterns
    for sentence in _sentences(text):
        for pat in pats:
            m = re.search(pat, sentence)
            if m:
                return sentence, m.group(0)
    return None, None


def _region_ok(sentence: str, profile: Profile) -> tuple[bool, str]:
    if "제외" in sentence:
        # "미국 거주자 제외" restricts someone else, not the user.
        return True, ""
    ok = KR_OK | set(profile.residence_aliases)
    for pat in REGION_RE:
        m = re.search(pat, sentence)
        if not m:
            continue
        token = m.group(1) if m.groups() else m.group(0)
        if any(a in sentence for a in ok):
            return True, ""
        return False, token
    return True, ""


def _interest_terms(profile: Profile) -> list[str]:
    terms: list[str] = []
    for item in profile.interests:
        terms.extend([t for t in re.split(r"[\s·/,]+", item) if len(t) >= 2])
    return sorted(set(terms))


def fit_score(opp: Opportunity, profile: Profile) -> tuple[int, list[str]]:
    text = " ".join(opp.tags)
    hits = [t for t in _interest_terms(profile) if t in text]
    return len(hits), hits


def evaluate(opp: Opportunity, profile: Profile) -> Verdict:
    text = opp.search_text()
    hours, effort_notes = estimate_effort_hours(text)

    if opp.status in RESOLVED_STATUSES:
        return Verdict("ineligible", "already_submitted" if opp.status == "submitted" else "closed",
                       f"이미 상태가 '{opp.status}'입니다.", quote=opp.status,
                       source_kind=opp.raw_kind, effort_hours=hours)

    if profile.prefs.get("solo_only", True):
        if opp.solo_ok is False:
            return Verdict("ineligible", "team_required", "팀 참가만 가능한 대회입니다.",
                           quote="solo_ok=false", source_kind=opp.raw_kind, effort_hours=hours)
        sentence, _ = find_quote(text, TEAM_RE)
        if sentence:
            return Verdict("ineligible", "team_required", "팀을 꾸려야 참가할 수 있습니다.",
                           quote=sentence, source_kind=opp.raw_kind, effort_hours=hours)

    # A source that contradicts itself is not proof of exclusion, so the
    # conflict check has to come before the student-only rule.
    if opp.eligibility_risk == "high" or find_quote(text, CONFLICT_RE)[0]:
        sentence, _ = find_quote(text, CONFLICT_RE)
        return Verdict("needs_check", "eligibility_conflict",
                       "참가 자격 표기가 서로 달라 확인이 필요합니다.",
                       quote=sentence or opp.eligibility_text, source_kind=opp.raw_kind,
                       effort_hours=hours, effort_notes=effort_notes)

    if not profile.is_student:
        sentence, _ = find_quote(text, [p for p, _ in STUDENT_RE])
        if sentence:
            return Verdict("ineligible", "student_only", "학생만 참가할 수 있습니다.",
                           quote=sentence, source_kind=opp.raw_kind, effort_hours=hours)

    for sentence in _sentences(text):
        if not any(re.search(p, sentence) for p in REGION_RE):
            continue
        ok, token = _region_ok(sentence, profile)
        if not ok:
            return Verdict("ineligible", f"region_limited:{token}",
                           f"{token} 거주자만 참가할 수 있습니다.",
                           quote=sentence, source_kind=opp.raw_kind, effort_hours=hours)

    m = re.search(FEE_RE, text)
    if m and int(m.group(1).replace(",", "")) > 0 and profile.prefs.get("free_only", True):
        sentence, _ = find_quote(text, FEE_RE)
        return Verdict("ineligible", "paid_entry", "참가비가 있습니다.",
                       quote=sentence or m.group(0), source_kind=opp.raw_kind, effort_hours=hours)

    if profile.prefs.get("no_ai_proxy_submission", True):
        sentence, _ = find_quote(text, AI_PROXY_RE)
        if sentence:
            return Verdict("manual", "ai_proxy_banned",
                           "AI 대리 제출이 금지되어 있어 직접 내야 합니다.",
                           quote=sentence, source_kind=opp.raw_kind,
                           advisories=["직접 제출"], effort_hours=hours,
                           effort_notes=effort_notes)

    if hours > profile.max_prep_hours:
        return Verdict("ineligible", "effort_too_high",
                       f"준비에 {hours}시간쯤 걸려 상한 {profile.max_prep_hours:g}시간을 넘습니다.",
                       quote=f"예상 준비 {hours}h", source_kind=opp.raw_kind,
                       effort_hours=hours, effort_notes=effort_notes)

    advisories: list[str] = []
    sentence, _ = find_quote(text, AI_CONTENT_RE)
    if sentence:
        advisories.append("AI 생성물을 그대로 내면 심사 제외 → 직접 쓴 원고만")
    sentence, _ = find_quote(text, IDENTITY_RE)
    if sentence and "없" not in sentence:
        advisories.append("본인인증·서명 필요 → 사용자가 직접")
    sentence, _ = find_quote(text, SIGNATURE_RE)
    if sentence and "서명" in sentence and "없" not in sentence:
        advisories.append("서명본 필요")

    return Verdict("eligible", "ok", "참가 자격에 맞습니다.", quote=opp.eligibility_text,
                   source_kind=opp.raw_kind, advisories=advisories, effort_hours=hours,
                   effort_notes=effort_notes)
