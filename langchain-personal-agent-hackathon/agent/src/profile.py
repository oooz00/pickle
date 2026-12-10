"""User profile — hardcoded for the hackathon prototype.

Solo user 심동주, office worker. Per the plan, anything not answered is
left as 'unknown' rather than guessed.
"""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass(frozen=True)
class UserProfile:
    name: str = "심동주"
    occupation: str = "직장인"
    is_student: bool = False
    team_size: int = 1
    interests: tuple[str, ...] = ("공모전", "대외활동", "해커톤")
    entry_fee_preference: str = "무료 선호"
    entry_fee_max_krw: int | None = None  # unknown — do not guess
    weekly_hours_available: int | None = None  # unknown
    skills: tuple[str, ...] = ("웹 데모", "Python", "AI 도구 활용")
    evidence: tuple[str, ...] = (
        "GitHub oooz00/neo, oooz00/pickle 저장소 운영",
        "Claude Code / Codex / Gemini CLI를 VM에 설치·로그인해 사용 중",
        "공모전·해커톤 채점표 역산 플레이북 보유",
    )


USER = UserProfile()


def personalization_probe(profile: UserProfile = USER) -> dict:
    """Show how a profile change would change behaviour (personalization test).

    Used by the demo: flipping one profile field must change the decision.
    """
    return {
        "if_student": "학생 전용 공고도 추천 대상이 된다",
        "if_paid_ok": "참가비 있는 공고도 승인 절차를 거쳐 추천할 수 있다",
        "if_team": "팀원 모집이 필요한 공고도 추천 대상이 된다",
    }
