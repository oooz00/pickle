# 침묵하는 기회 비서 — 마감 역산 에이전트

LangChain Personal Agent Hackathon 2026 제출용 고정 커밋 스냅샷.
팀명: 테오 / 참가자: 심동주 (직장인, 1인 참가). 마감 2026-12-21 20:00 KST.

- `plan.md` — 기획안 (개념, 6가지 최소 범위, 일정, 제출 체크리스트)
- `agent/` — Deep Agents 프로토타입 (Python). 실행 방법과 실시간 Gmail/캘린더 수집은 `agent/README.md` 참조. 모델 키(`ANTHROPIC_API_KEY` / `OPENAI_API_KEY` / `GOOGLE_API_KEY`)는 환경 변수로 넣어야 하며, 이 저장소에는 키가 없다.
- `demo/` — 웹 데모 (정적 HTML, 설치·가입 없이 열 수 있음). 실행 기록 11건(추천 4 · 침묵 4 · 보류 2 · 거절 1).
- `submission/` — 10쪽 제출 설명서 (`.md` 정본 + 인쇄용 `.html`)
- `video/` — 3분 이내 영상 대본 (2분 45초)

실행 기록 원본은 `agent/runs/` (`decision.json`, `trace.jsonl`, 추천 시 `kit.md`)에 있다.
