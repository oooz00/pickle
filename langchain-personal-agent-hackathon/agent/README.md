# 침묵하는 기회 비서 — 마감 역산 에이전트 (Minimal Prototype)

LangChain Personal Agent Hackathon 2026 — 최소 구현 프로토타입.
한 줄 훅: **"지원하지 않는 게 이기는 방법 — 안 할 공고를 골라주는 비서"**

## 이 프로토타입이 하는 일

공모전·해커톤 공고 이벤트(JSON)를 받아, 다음 6가지 최소 범위를 수행한다.

| 범위 | 구현 |
|---|---|
| 사용자 | `src/profile.py`에 심동주(직장인, 1인, 공모전·해커톤 관심, 무료 선호) 하드코딩 |
| 입력 | 로컬 JSON 이벤트 재생 (`agent/examples/`) + **실시간 Gmail/캘린더 수집 (`src/ingest.py`)** — 아래 "실시간 수집" 참조 |
| 판단 | **Deep Agents LLM이 공고문에서 자격·마감을 직접 추출해 판단** → 추천 / 침묵 / 보류 결정 + 사유 (결정적 채점기는 안전장치로만 사용, 아래 "판단 구조" 참조) |
| 결과 | 추천 시 1쪽 구조 kit (채점표 4열, 훅 제목 5개, 증거 목록, D-day 역산 일정) |
| 통제 | 외부 발송·제출·결제 없음. 모든 외부 행동은 승인 대기 스텁으로만 기록 |
| 기록 | 입력·근거·도구 호출·결정을 `trace.jsonl` + `decision.json`으로 남김 |

## 판단 구조 — LLM이 판단자, 규칙은 안전장치 (2026-12-11 수정)

이전 구조는 규칙 함수(`judge()`)가 결정을 미리 정하고 LLM에게 알려줬다. 지금은 순서가 바뀌었다.

1. **LLM이 먼저 판단한다** (`src/deep_agent.py`): Deep Agents가 공고문 원문에서
   학생 전용 여부·마감·참가비를 직접 추출하고, 도구(`get_event_facts`, `extract_rubric`,
   `score_fit`)로 채점표·적합도를 확인한 뒤, `recommend / silence / hold / rejected`를
   직접 결정해 JSON으로 출력한다. 결정이 미리 정해져 있지 않다.
2. **결정적 채점기는 안전장치/타이브레이커로만 쓴다** (`src/scorer.py`의 `judge`/`score_fit`):
   LLM이 하드 차단 조건(학생 전용, 마감 경과, 중복, 사용자 거절, 참가비 상한 초과)을
   놓쳤을 때만 교정하고, LLM 최종 JSON을 파싱할 수 없을 때만 대신 결정한다.
   교정이 일어나면 `decision.json`에 `decision_source: "safety_check_override"`와
   교정 사유가 남는다. 교정이 없으면 `decision_source: "deepagents_llm"`이다.
3. **마감 변경은 중복 침묵의 예외다**: 이미 추천한 공고의 마감이 바뀌면
   (`type: "deadline_change"`, 이전 마감 ≠ 새 마감, seen 기록이 recommend) 중복으로
   침묵하지 않고 다시 판단해 D-day 역산 일정을 다시 계산한다. 별도 프로브(05b,
   Amplify 마감 2027-01-08 → 2027-01-05)로 검증했다: 재추천 S85, LLM 직접 판단
   (`decision_source=deepagents_llm`, `deadline_change_exception=true`).
   프로브 실행은 `/tmp/probe/runs/`에 남겼고 `runs/` 대시보드에는 포함하지 않았다.

검증 (2026-12-11, `LANGCHAIN_MODEL=gemini-3.5-flash-lite`, `--engine deepagents`):
로컬 5건 전부 LLM 직접 판단(`deepagents_llm`, 안전장치 교정 0건)으로 이전 결과와 동일 —
01 추천 S90, 02 침묵 S90, 03 보류 C40, 04 거절 B65, 05 추천 S85.
(참고: 첫 재실행에서는 LLM 최종 메시지 파싱 버그 — content가 텍스트 블록 리스트라
`str()`로 감싸면 JSON 파싱이 실패해 전부 안전장치로 넘어갔다. `_message_text()`로
텍스트 블록을 합치고, reason 안의 개행에도 견디는 관대한 파서로 고친 뒤 재실행해
5건 모두 LLM 판단으로 확인했다.)

## 판단 엔진 — 솔직한 표기

- **실제 Deep Agents 경로** (`src/deep_agent.py`): `deepagents.create_deep_agent`로
  에이전트를 만들고, 도구(`get_event_facts`, `extract_rubric`, `score_fit`, `build_kit`)를 붙인다.
  모델 키가 있을 때만 동작한다 (`ANTHROPIC_API_KEY` / `OPENAI_API_KEY` /
  `GOOGLE_API_KEY` 중 하나 + 선택 시 `LANGCHAIN_MODEL`).
- **결정적 로컬 폴백** (`src/scorer.py`): 모델 키가 없으면 LLM을 흉내 내지 않고,
  규칙 기반 채점기로 판단한다. trace와 decision에
  `engine: "local-deterministic-fallback"`이라고 명시한다.
  **폴백 실행을 Deep Agents 실행으로 속이지 않는다.**
  구조는 그대로라, 키만 넣으면 같은 도구·같은 출력 형식으로 Deep Agents가 돌린다.

실행 결과의 `engine` 필드로 어느 엔진이 돌았는지, `decision_source` 필드로
누가 결정했는지(LLM 직접 / 안전장치 교정 / 로컬 폴백) 항상 확인할 수 있다.

## 설치

```bash
cd agent
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
```

## 실행

```bash
# 한 건
.venv/bin/python run.py examples/01_action.json

# 5건 전부 (상태 초기화 후 순서대로)
.venv/bin/python run.py --all

# Deep Agents 실경로로 실행 (모델 키 필요)
ANTHROPIC_API_KEY=... .venv/bin/python run.py --all --engine deepagents

# 참가비 상한 프로브 (이번 실행에만 적용하는 개인화 테스트)
.venv/bin/python run.py probe_events/fee-cap-0.json --engine deepagents --fee-cap 0
.venv/bin/python run.py probe_events/fee-cap-100k.json --engine deepagents --fee-cap 100000
```

출력은 `runs/<event_id>/` 아래에 생긴다: `decision.json`, `trace.jsonl`,
추천 시 `kit.md`. 전체 요약은 `runs/summary.md` (모든 실행 기록을 스캔해 만든다).

## kit 생성 — 공고문·실제 이력에서만 (2026-12-11 수정)

`src/kit.py`의 훅 제목 5개와 채점표 "내 답변 위치"는 이제 공고문(공고명·마감·참가비·상금·채점표 배점)과
사용자의 실제 이력(`profile.py` evidence: GitHub oooz00/neo·pickle 운영 등)에서만 만든다.
출처 없는 수치("공고 200건", "응모 1,000건")는 삭제했다.
`grep -rn "200건\|1,000건" src/kit.py runs/*/kit.md` → 0건.
kit 01번과 05번은 새 생성기로 다시 만들었다 — 훅이 공고마다 달라진다.

## 실시간 수집 — Gmail + Google Calendar (`src/ingest.py`)

읽기 전용으로만 동작한다. 메일 발송, 캘린더 생성/수정/삭제, 메일 삭제는
절대 하지 않는다.

```bash
# 최근 공모전·해커톤·마감 메일 + 14일 캘린더를 읽어 이벤트 JSON 생성
.venv/bin/python -m src.ingest --out live_events

# CLI를 쓸 수 없을 때의 수동 내보내기 경로 (자격 증명 불필요)
# 1) hatch_gws_cli gmail +triage --query '...' --format json > gmail.json
# 2) hatch_gws_cli calendar +agenda --days 14 --format json > cal.json
.venv/bin/python -m src.ingest --out live_events --from-export gmail.json --calendar-export cal.json

# 수집한 실제 이벤트로 Deep Agents 실행 (Gemini 키는 ~/.gemini/.env에서 읽음)
set -a; . ~/.gemini/.env; set +a
LANGCHAIN_MODEL=gemini-3.5-flash-lite .venv/bin/python run.py live_events/live-1a2603b1.json --engine deepagents
```

변환 규칙 (데이터를 꾸미지 않음):
- 발송 완료된 응모 메일 → `type: "duplicate"`, `seen_before: true`.
  이미 제출한 공모는 에이전트가 침묵하는 것이 정답이다.
- 공모명은 제목에서만 추출하고, 제목에 없으면 본문의 "…공모전" 구절에서
  가져온다. 마감일·주최·상금·참가비는 본문에서 추출하고, 본문에 없으면 빈 값(`""`)/0으로 남기고 **절대 지어내지 않는다**.
  "학생 전용이 아니며" 같은 부정은 학생 전용으로 보지 않는다.
- 연락처·이메일은 본문에서 `[연락처]` / `[이메일]`로 가려서 저장한다.
- 캘린더 일정은 제목에 공모·해커톤 키워드가 있을 때만 공모 이벤트가 된다.
  일반 업무 일정은 manifest에 "확인했으나 공모 아님"으로만 기록한다.
- "마감"이라는 단어만으로 걸러진 ChatGPT 작업 알림, 2015년 유튜브 알림
  같은 비공모·오래된 메일은 수집에서 제외하고 manifest에 기록한다.

### 실제 수집 결과 (2026-12-11, Gmail + 캘린더)

- 들어온 공모전·해커톤 안내 메일: **0건** (2026-12-01 이후).
- 실제 발송 완료 응모: **3건** — 가평군 「우리 동네 무명 공간」 명칭
  아이디어 공모, 기프트하다 슬로건 공모전, 호남권 반도체 첨단국가산업단지
  브랜드 명칭 공모전 (2026-12-09/10). 셋 다 이미 제출됨 → 에이전트 침묵이
  정답.
- 캘린더 14일: 업무 일정 3건(여의도 진단서, 해외재무 보고, 타운홀 발표)
  뿐, 공모 마감 일정 없음. LangChain 해커톤 제출 마감(12/21 20:00)도
  캘린더에 없음 — 이건 발견 사항으로만 기록하고, 일정은 만들지 않았다.
- Deep Agents 실행 결과는 아래 "실시간 실행 결과" 참조.
- **실시간 실행 결과 (2026-12-11, engine=deepagents, 모델 gemini-3.5-flash-lite):**

| 실제 이벤트 | 결정 | 적합도 | 출력 |
|---|---|---|---|
| 가평군 「우리 동네 무명 공간」 명칭 아이디어 공모 (Gmail 발송 완료, 12/10) | silence | B (65점) | `runs/live-1a2603b1/` — decision.json + trace.jsonl, kit 없음 |
| 호남권 반도체 첨단국가산업단지 브랜드 명칭 공모전 (Gmail 발송 완료, 12/10) | silence | A (70점) | `runs/live-1a25b81a/` — decision.json + trace.jsonl, kit 없음 |
| 기프트하다 슬로건 공모전 (Gmail 발송 완료, 12/10) | silence | A (70점) | `runs/live-1a2603ad/` — decision.json + trace.jsonl, kit 없음 |

셋 다 이미 제출된 공모라 침묵이 정답이다. 추천이 아니므로 kit.md는
생성되지 않는 것이 의도된 동작이다. trace에 Deep Agents invoke와 LLM 판단이
기록돼 있다. (3건 모두 새 판단 구조로 다시 돌렸고, 결과는 이전과 동일하며
전부 `decision_source=deepagents_llm`이다.)

### 라이브 신규 공고 1건 — 합성 안내 메일 주입 (2026-12-11)

실제 신규 공고 안내 메일이 0건이라 라이브 추천+kit 경로는 검증되지 않았었다.
합성 안내 메일 파일(`/tmp/synthetic-mail.json`)을 실시간 수집 경로
(`src/ingest.py --from-export`)로 주입해 끝까지 돌렸다.

- 공고: **2026 서울 생활문제 해결 아이디어 공모전** (주최 서울특별시,
  마감 2027-01-30 23:59, 참가비 무료, 학생 전용 아님, 총상금 500만원) —
  이미 제출한 3건과 겹치지 않는 신규 공고.
- 결과: **추천 S90**, `engine=deepagents`, `decision_source=deepagents_llm`,
  `runs/live-new-seoul-idea/` — decision.json + trace.jsonl + kit.md.
- ⚠️ **이 1건은 합성 메일이다. 실제 Gmail에 도착한 메일이 아니다.**
  이벤트 파일(`live_events/live-new-seoul-idea.json`)의 note,
  `live_events/manifest.json`의 `synthetic_injection` 항목, 데모 대시보드,
  제출 설명서 7쪽에 모두 그렇게 명시했다.

## 개인화 프로브 — 참가비 상한 (2026-12-11)

같은 유료 공고(2026 글로벌 AI 빌더 서밋 해커톤, 참가비 50,000원)를
참가비 상한만 바꿔 Deep Agents로 돌렸다 (`agent/probe_events/`,
각 실행은 seen 상태를 초기화해 상한이 유일한 변수다).

| 상한 | 결정 | 적합도 | 출력 |
|---|---|---|---|
| 0원 | hold | C (40점) | `runs/fee-cap-0/` — decision.json + trace.jsonl, kit 없음 |
| 100,000원 | recommend | B (65점) | `runs/fee-cap-100k/` — decision.json + trace.jsonl + kit.md |

두 건 모두 `engine=deepagents`, `decision_source=deepagents_llm`이다.
데모의 "참가비 상한 바꿔보기"에서 같은 비교를 직접 해볼 수 있다.

## 디렉터리

```
agent/
  README.md            이 파일
  requirements.txt
  run.py               진입점 (--all, --engine deepagents, --fee-cap)
  src/
    profile.py         사용자 프로필
    events.py          이벤트 로딩·검증
    scorer.py          결정적 로컬 채점기 (폴백 + Deep Agents 안전장치)
    kit.py             1쪽 구조 kit 생성 (공고문·실제 이력에서만 생성)
    trace.py           JSONL trace 기록
    deep_agent.py      Deep Agents 배선 (LLM 판단자, 도구 4개, 시스템 프롬프트)
    agent.py           오케스트레이터 (LLM 판단 → 안전장치 → kit → 통제 → 기록)
    ingest.py          Gmail/캘린더 실시간 수집 → 이벤트 JSON 변환
  examples/            데모 이벤트 5건 (JSON)
  probe_events/        개인화 프로브 이벤트 2건 (참가비 상한 0원 / 100,000원)
  live_events/         실제 Gmail/캘린더에서 수집한 이벤트 + manifest.json (+ 합성 신규 1건)
  runs/                실행 결과 11건 (생성됨, runs/summary.md 참조)
  state/
    seen.json          이미 본 공고 기록 (중복 침묵 판단용)
```

## 알려진 한계 (솔직히)

- 실시간 Gmail 신규 공고 추천은 **합성 안내 메일 주입**으로 검증했다.
  2026-12-01 이후 실제 신규 공고 안내 메일이 0건이라, 실제 수신 메일로
  추천 kit를 만드는 장면은 아직 검증되지 않았다. 새 안내 메일이 오면 같은
  수집 경로로 자연스럽게 검증된다. 합성임을 기록·데모·설명서에 명시했다.
- 모델 키 없이는 LLM 판단이 아니라 규칙 기반 채점이다.
- LangSmith trace 연동 없음 — 로컬 JSONL trace로 대체.
- 웹 데모의 직접 해보기 상자는 로컬 규칙이다. 브라우저에서 Deep Agents를
  직접 호출하지 않는다. 화면과 README에 그렇게 적혀 있다.
- 한국어 형태소 분석 없음 — 키워드·정규식 기반 추출.
