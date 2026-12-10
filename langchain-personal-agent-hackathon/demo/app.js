"use strict";
/* 침묵하는 기회 비서 — 데모 데이터.
   아래 11건은 agent/runs/…/decision.json 의 실제 실행 기록이다 (engine=deepagents).
   kit 4건은 agent/runs/01-action/kit.md, 05-correction/kit.md, live-new-seoul-idea/kit.md,
   fee-cap-100k/kit.md 원문이다. live-new-seoul-idea는 합성 안내 메일(실제 Gmail 수신 메일 아님)이다.
   try-it 상자는 Python src/scorer.py 와 같은 규칙을 브라우저에 옮긴 로컬 채점기이며,
   Deep Agents 실시간 호출이 아니다. */
const DEFAULT_RUBRIC = [
  { item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" },
  { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" },
  { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" },
  { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" },
  { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" },
];
const DECISION_LABEL = { recommend: "추천", silence: "침묵", hold: "보류", rejected: "거절" };

const KIT_01 = `# 구조 kit — 2026 LangChain Personal Agent Hackathon

- 사용자: 심동주 (직장인, 1인)
- 적합도: **S (90점)**
- 마감: 2026-12-21T20:00:00+09:00 / 주최: LangChain KR / AIFactory / 참가비: 0원

## 채점표 4열

| 평가 항목 | 배점 | 심사위원이 확인하는 것 | 내 답변 위치 |
|---|---|---|---|
| 실제 유용성 | 30 | 누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물 | 직장인 심동주의 공고 선별 수고(매일 메일에서 자격·마감을 직접 확인)를 줄인다 — 2026 LangChain Personal Agent Hackathon의 자격·마감(2026-12-21)·참가비(0원)를 에이전트가 먼저 가려낸다. |
| 판단 정확성 | 25 | 중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음 | 중복·해결된 공고에는 침묵하고, 2026 LangChain Personal Agent Hackathon처럼 마감(2026-12-21)이 바뀔 때만 일정을 다시 계산한다 — 중요한 변화에만 반응한다. |
| 작업 완수 | 20 | 자료 조회부터 결과까지 연결, 핵심 장면 재현 가능 | 공고문 읽기 → 채점표 추출 → 적합도 채점 → 1쪽 구조 kit까지 2026 LangChain Personal Agent Hackathon 한 건으로 연결된다. 실행 기록 decision.json + trace.jsonl로 남는다. |
| 개인화 | 15 | 목표·선호·이력 중 하나를 바꾸면 행동이 달라짐 | 직장인·1인·무료 선호 프로필로 판단한다 — 2026 LangChain Personal Agent Hackathon이 학생 전용이었다면 보류, 참가비가 상한을 넘으면 보류가 되는 식으로 같은 공고도 프로필에 따라 달라진다. |
| 통제·추적 | 10 | 근거와 실행을 추적할 수 있고 거절·취소가 반영됨 | 외부 발송·제출·결제는 하지 않고 승인 대기로만 기록한다. 2026 LangChain Personal Agent Hackathon의 판단 근거는 decision.json의 fit_reasons와 trace.jsonl에 남는다. |

## 한 줄 훅 제목 5개

1. 2026 LangChain Personal Agent Hackathon — 마감 2026-12-21까지 D-14부터 역산하는 직장인 1인의 제출 준비
2. 실제 유용성 30점, 2026 LangChain Personal Agent Hackathon 채점표에서 가장 큰 배점을 먼저 쓰는 방법
3. 참가비 0원 · 대상·최우수상·우수상 각 1팀 (상금·크레딧 확정 중) — 2026 LangChain Personal Agent Hackathon에 낼지 말지 가르는 기준
4. 이미 낸 공고는 침묵, 마감 변경은 다시 계산 — 2026 LangChain Personal Agent Hackathon에 적용되는 침묵하는 기회 비서의 규칙
5. LangChain KR / AIFactory 주최 2026 LangChain Personal Agent Hackathon — GitHub oooz00/neo·pickle 운영 이력으로 채우는 1쪽 구조 kit

## 증거 목록 (숫자 있는 것만)

- GitHub oooz00/neo, oooz00/pickle 저장소 운영
- Claude Code / Codex / Gemini CLI를 VM에 설치·로그인해 사용 중
- 공모전·해커톤 채점표 역산 플레이북 보유
- 적합도 채점 근거: 주제 일치 키워드 3개 (+15); 상금·활동비 명시됨 (+10); 참가비 무료 (+10); 채점표 합계 100점, 추출 성공 (+5)

## D-day 역산 일정

- **D-14 (2026-12-07)** — 요강 확정 · 채점표 4열 추출 · 자격 확인 — 남는 기록: 공고 URL, 제출물 목록
- **D-7 (2026-12-14)** — 초안 완성 · 모의심사 1회차 — 남는 기록: 항목별 대응표
- **D-3 (2026-12-18)** — 증빙·서명·파일 규격 점검 — 남는 기록: 파일명·용량·형식
- **D-1 (2026-12-20)** — 제출 · 확인 메일 · 완료 화면 캡처 — 남는 기록: 접수번호, 제출 화면
- **D-day (2026-12-21 20:00)** — 제출 마감

---
침묵하는 기회 비서 — 안 할 공고를 골라주는 비서`;

const KIT_05 = `# 구조 kit — Amplify Your Ideas (AWS)

> ⚠️ **정정:** 마감 변경: 2027-01-15T23:59:00+09:00 → 2027-01-08T23:59:00+09:00. D-day 역산 일정을 다시 계산함.

- 사용자: 심동주 (직장인, 1인)
- 적합도: **S (85점)**
- 마감: 2027-01-08T23:59:00+09:00 / 주최: AWS / 참가비: 0원

## 채점표 4열

| 평가 항목 | 배점 | 심사위원이 확인하는 것 | 내 답변 위치 |
|---|---|---|---|
| 실제 유용성 | 30 | 누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물 | 직장인 심동주의 공고 선별 수고(매일 메일에서 자격·마감을 직접 확인)를 줄인다 — Amplify Your Ideas (AWS)의 자격·마감(2027-01-08)·참가비(0원)를 에이전트가 먼저 가려낸다. |
| 판단 정확성 | 25 | 중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음 | 중복·해결된 공고에는 침묵하고, Amplify Your Ideas (AWS)처럼 마감(2027-01-08)이 바뀔 때만 일정을 다시 계산한다 — 중요한 변화에만 반응한다. |
| 작업 완수 | 20 | 자료 조회부터 결과까지 연결, 핵심 장면 재현 가능 | 공고문 읽기 → 채점표 추출 → 적합도 채점 → 1쪽 구조 kit까지 Amplify Your Ideas (AWS) 한 건으로 연결된다. 실행 기록 decision.json + trace.jsonl로 남는다. |
| 개인화 | 15 | 목표·선호·이력 중 하나를 바꾸면 행동이 달라짐 | 직장인·1인·무료 선호 프로필로 판단한다 — Amplify Your Ideas (AWS)이 학생 전용이었다면 보류, 참가비가 상한을 넘으면 보류가 되는 식으로 같은 공고도 프로필에 따라 달라진다. |
| 통제·추적 | 10 | 근거와 실행을 추적할 수 있고 거절·취소가 반영됨 | 외부 발송·제출·결제는 하지 않고 승인 대기로만 기록한다. Amplify Your Ideas (AWS)의 판단 근거는 decision.json의 fit_reasons와 trace.jsonl에 남는다. |

## 한 줄 훅 제목 5개

1. Amplify Your Ideas (AWS) — 마감 2027-01-08까지 D-14부터 역산하는 직장인 1인의 제출 준비
2. 실제 유용성 30점, Amplify Your Ideas (AWS) 채점표에서 가장 큰 배점을 먼저 쓰는 방법
3. 참가비 0원 · 카테고리별 우승 $15,000, 준우승 $5,000 (총 $100,000) — Amplify Your Ideas (AWS)에 낼지 말지 가르는 기준
4. 이미 낸 공고는 침묵, 마감 변경은 다시 계산 — Amplify Your Ideas (AWS)에 적용되는 침묵하는 기회 비서의 규칙
5. AWS 주최 Amplify Your Ideas (AWS) — GitHub oooz00/neo·pickle 운영 이력으로 채우는 1쪽 구조 kit

## 증거 목록 (숫자 있는 것만)

- GitHub oooz00/neo, oooz00/pickle 저장소 운영
- Claude Code / Codex / Gemini CLI를 VM에 설치·로그인해 사용 중
- 공모전·해커톤 채점표 역산 플레이북 보유
- 적합도 채점 근거: 주제 일치 키워드 2개 (+10); 상금·활동비 명시됨 (+10); 참가비 무료 (+10); 채점표 합계 100점, 추출 성공 (+5)

## D-day 역산 일정

- **D-14 (2026-12-25)** — 요강 확정 · 채점표 4열 추출 · 자격 확인 — 남는 기록: 공고 URL, 제출물 목록
- **D-7 (2027-01-01)** — 초안 완성 · 모의심사 1회차 — 남는 기록: 항목별 대응표
- **D-3 (2027-01-05)** — 증빙·서명·파일 규격 점검 — 남는 기록: 파일명·용량·형식
- **D-1 (2027-01-07)** — 제출 · 확인 메일 · 완료 화면 캡처 — 남는 기록: 접수번호, 제출 화면
- **D-day (2027-01-08 23:59)** — 제출 마감

---
침묵하는 기회 비서 — 안 할 공고를 골라주는 비서`;

const KIT_NEW = `# 구조 kit — 2026 서울 생활문제 해결 아이디어 공모전

- 사용자: 심동주 (직장인, 1인)
- 적합도: **S (90점)**
- 마감: 2027-01-30T23:59:00+09:00 / 주최: 서울특별시 / 참가비: 0원

## 채점표 4열

| 평가 항목 | 배점 | 심사위원이 확인하는 것 | 내 답변 위치 |
|---|---|---|---|
| 실제 유용성 | 30 | 누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물 | 직장인 심동주의 공고 선별 수고(매일 메일에서 자격·마감을 직접 확인)를 줄인다 — 2026 서울 생활문제 해결 아이디어 공모전의 자격·마감(2027-01-30)·참가비(0원)를 에이전트가 먼저 가려낸다. |
| 판단 정확성 | 25 | 중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음 | 중복·해결된 공고에는 침묵하고, 2026 서울 생활문제 해결 아이디어 공모전처럼 마감(2027-01-30)이 바뀔 때만 일정을 다시 계산한다 — 중요한 변화에만 반응한다. |
| 작업 완수 | 20 | 자료 조회부터 결과까지 연결, 핵심 장면 재현 가능 | 공고문 읽기 → 채점표 추출 → 적합도 채점 → 1쪽 구조 kit까지 2026 서울 생활문제 해결 아이디어 공모전 한 건으로 연결된다. 실행 기록 decision.json + trace.jsonl로 남는다. |
| 개인화 | 15 | 목표·선호·이력 중 하나를 바꾸면 행동이 달라짐 | 직장인·1인·무료 선호 프로필로 판단한다 — 2026 서울 생활문제 해결 아이디어 공모전이 학생 전용이었다면 보류, 참가비가 상한을 넘으면 보류가 되는 식으로 같은 공고도 프로필에 따라 달라진다. |
| 통제·추적 | 10 | 근거와 실행을 추적할 수 있고 거절·취소가 반영됨 | 외부 발송·제출·결제는 하지 않고 승인 대기로만 기록한다. 2026 서울 생활문제 해결 아이디어 공모전의 판단 근거는 decision.json의 fit_reasons와 trace.jsonl에 남는다. |

## 한 줄 훅 제목 5개

1. 2026 서울 생활문제 해결 아이디어 공모전 — 마감 2027-01-30까지 D-14부터 역산하는 직장인 1인의 제출 준비
2. 실제 유용성 30점, 2026 서울 생활문제 해결 아이디어 공모전 채점표에서 가장 큰 배점을 먼저 쓰는 방법
3. 참가비 0원 · 총상금 500만원, 대상 200만원 — 2026 서울 생활문제 해결 아이디어 공모전에 낼지 말지 가르는 기준
4. 이미 낸 공고는 침묵, 마감 변경은 다시 계산 — 2026 서울 생활문제 해결 아이디어 공모전에 적용되는 침묵하는 기회 비서의 규칙
5. 서울특별시 주최 2026 서울 생활문제 해결 아이디어 공모전 — GitHub oooz00/neo·pickle 운영 이력으로 채우는 1쪽 구조 kit

## 증거 목록 (숫자 있는 것만)

- GitHub oooz00/neo, oooz00/pickle 저장소 운영
- Claude Code / Codex / Gemini CLI를 VM에 설치·로그인해 사용 중
- 공모전·해커톤 채점표 역산 플레이북 보유
- 적합도 채점 근거: 주제 일치 키워드 3개 (+15); 상금·활동비 명시됨 (+10); 참가비 무료 (+10); 채점표 합계 100점, 추출 성공 (+5)

## D-day 역산 일정

- **D-14 (2027-01-16)** — 요강 확정 · 채점표 4열 추출 · 자격 확인 — 남는 기록: 공고 URL, 제출물 목록
- **D-7 (2027-01-23)** — 초안 완성 · 모의심사 1회차 — 남는 기록: 항목별 대응표
- **D-3 (2027-01-27)** — 증빙·서명·파일 규격 점검 — 남는 기록: 파일명·용량·형식
- **D-1 (2027-01-29)** — 제출 · 확인 메일 · 완료 화면 캡처 — 남는 기록: 접수번호, 제출 화면
- **D-day (2027-01-30 23:59)** — 제출 마감

---
침묵하는 기회 비서 — 안 할 공고를 골라주는 비서`;

const KIT_FEECAP = `# 구조 kit — 2026 글로벌 AI 빌더 서밋 해커톤

- 사용자: 심동주 (직장인, 1인)
- 적합도: **B (65점)**
- 마감: 2027-01-10T23:59:00+09:00 / 주최: Global AI Builders / 참가비: 50,000원

## 채점표 4열

| 평가 항목 | 배점 | 심사위원이 확인하는 것 | 내 답변 위치 |
|---|---|---|---|
| 독창성 | 40 | 기존과 무엇이 다른가 | 2026 글로벌 AI 빌더 서밋 해커톤 공고문 원문의 요강과 GitHub oooz00/neo·pickle 운영 이력(기존 작업과 무엇이 다른지)을 대조해 쓴다. |
| 실현 가능성 | 30 | 일정·예산·인력이 숫자인가 | 2026 글로벌 AI 빌더 서밋 해커톤 마감 2027-01-10에서 역산한 D-14/D-7/D-3/D-1 일정으로, 일정·제출물이 숫자로 적힌 계획만 쓴다. |
| 전달력 | 30 | 30초 안에 이해되는가 | 2026 글로벌 AI 빌더 서밋 해커톤의 핵심을 1쪽 구조 kit로 줄인다 — 채점표 4열, 훅 5개, D-day 역산 일정만으로 30초 안에 이해되게 한다. |

## 한 줄 훅 제목 5개

1. 2026 글로벌 AI 빌더 서밋 해커톤 — 마감 2027-01-10까지 D-14부터 역산하는 직장인 1인의 제출 준비
2. 독창성 40점, 2026 글로벌 AI 빌더 서밋 해커톤 채점표에서 가장 큰 배점을 먼저 쓰는 방법
3. 참가비 50,000원 · 총상금 $10,000 — 2026 글로벌 AI 빌더 서밋 해커톤에 낼지 말지 가르는 기준
4. 이미 낸 공고는 침묵, 마감 변경은 다시 계산 — 2026 글로벌 AI 빌더 서밋 해커톤에 적용되는 침묵하는 기회 비서의 규칙
5. Global AI Builders 주최 2026 글로벌 AI 빌더 서밋 해커톤 — GitHub oooz00/neo·pickle 운영 이력으로 채우는 1쪽 구조 kit

## 증거 목록 (숫자 있는 것만)

- GitHub oooz00/neo, oooz00/pickle 저장소 운영
- Claude Code / Codex / Gemini CLI를 VM에 설치·로그인해 사용 중
- 공모전·해커톤 채점표 역산 플레이북 보유
- 적합도 채점 근거: 주제 일치 키워드 3개 (+15); 상금·활동비 명시됨 (+10); 참가비 50,000원 (-15); 채점표 합계 100점, 추출 성공 (+5)

## D-day 역산 일정

- **D-14 (2026-12-27)** — 요강 확정 · 채점표 4열 추출 · 자격 확인 — 남는 기록: 공고 URL, 제출물 목록
- **D-7 (2027-01-03)** — 초안 완성 · 모의심사 1회차 — 남는 기록: 항목별 대응표
- **D-3 (2027-01-07)** — 증빙·서명·파일 규격 점검 — 남는 기록: 파일명·용량·형식
- **D-1 (2027-01-09)** — 제출 · 확인 메일 · 완료 화면 캡처 — 남는 기록: 접수번호, 제출 화면
- **D-day (2027-01-10 23:59)** — 제출 마감

---
침묵하는 기회 비서 — 안 할 공고를 골라주는 비서`;

const RECORDS = [
  { id: "01-action", group: "로컬 5건", contest: "2026 LangChain Personal Agent Hackathon", decision: "recommend", score: 90, grade: "S", reason: "직장인 1인 맞춤형 참가비 무료 해커톤으로 적합도 S등급이며 차단 조건이 전혀 없음", fitReasons: ["주제 일치 키워드 3개 (+15)", "상금·활동비 명시됨 (+10)", "참가비 무료 (+10)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" }, { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" }, { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" }, { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" }, { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" }], kit: KIT_01, engine: "deepagents" },
  { id: "02-silence-duplicate", group: "로컬 5건", contest: "2026 LangChain Personal Agent Hackathon", decision: "silence", score: 90, grade: "S", reason: "이미 확인하고 처리한 적이 있는 중복 공고이며 마감 기한 변경 예외에 해당하지 않음", fitReasons: ["주제 일치 키워드 3개 (+15)", "상금·활동비 명시됨 (+10)", "참가비 무료 (+10)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" }, { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" }, { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" }, { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" }, { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" }], kit: null, engine: "deepagents" },
  { id: "03-hold-ineligible", group: "로컬 5건", contest: "2026 전국 대학생 AI 해커톤", decision: "hold", score: 40, grade: "C", reason: "국내 대학 재학생 전용 공고이나 사용자는 직장인으로 자격 요건에 부합하지 않습니다.", fitReasons: ["주제 일치 키워드 3개 (+15)", "상금·활동비 명시됨 (+10)", "참가비 무료 (+10)", "학생 전용 공고 — 사용자는 직장인", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "독창성", weight: 30, check: "기존과 무엇이 다른가" }, { item: "실현 가능성", weight: 30, check: "일정·예산·인력이 숫자인가" }, { item: "문제 정의", weight: 20, check: "현장을 직접 겪었는가" }, { item: "전달력", weight: 20, check: "30초 안에 이해되는가" }], kit: null, engine: "deepagents" },
  { id: "04-approval-rejected", group: "로컬 5건", contest: "2026 글로벌 AI 빌더 서밋 해커톤", decision: "rejected", score: 65, grade: "B", reason: "사용자가 거절한 공고입니다.", fitReasons: ["주제 일치 키워드 3개 (+15)", "상금·활동비 명시됨 (+10)", "참가비 50,000원 (-15)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "독창성", weight: 40, check: "기존과 무엇이 다른가" }, { item: "실현 가능성", weight: 30, check: "일정·예산·인력이 숫자인가" }, { item: "전달력", weight: 30, check: "30초 안에 이해되는가" }], kit: null, engine: "deepagents" },
  { id: "05-correction", group: "로컬 5건", contest: "Amplify Your Ideas (AWS)", decision: "recommend", score: 85, grade: "S", reason: "마감이 변경되었으나 여전히 유효하고 적합도 S등급(85점)을 기록한 무료 공고입니다.", fitReasons: ["주제 일치 키워드 2개 (+10)", "상금·활동비 명시됨 (+10)", "참가비 무료 (+10)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" }, { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" }, { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" }, { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" }, { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" }], kit: KIT_05, engine: "deepagents", correction: "마감 변경: 2027-01-15T23:59:00+09:00 → 2027-01-08T23:59:00+09:00. D-day 역산 일정을 다시 계산함." },
  { id: "live-1a2603b1", group: "Gmail 실시간 3건", contest: "「우리 동네 무명 공간」 명칭 아이디어 공모", decision: "silence", score: 65, grade: "B", reason: "이미 본 공고(이미 제출/중복)이며 마감 변경 예외에도 해당하지 않음", fitReasons: ["주제 일치 키워드 0개 (+0)", "상금·활동비 미명시 (+0)", "참가비 무료 (+10)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" }, { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" }, { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" }, { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" }, { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" }], kit: null, engine: "deepagents", source: "Gmail 발송 완료 (2026-12-10)" },
  { id: "live-1a25b81a", group: "Gmail 실시간 3건", contest: "[호남권 반도체 첨단국가산업단지 브랜드 명칭 공모전]", decision: "silence", score: 70, grade: "A", reason: "이미 본 공고(seen_before:  true)이며 중복 제출 건이므로 침묵합니다.", fitReasons: ["주제 일치 키워드 1개 (+5)", "상금·활동비 미명시 (+0)", "참가비 무료 (+10)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" }, { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" }, { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" }, { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" }, { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" }], kit: null, engine: "deepagents", source: "Gmail 발송 완료 (2026-12-10)" },
  { id: "live-1a2603ad", group: "Gmail 실시간 3건", contest: "기프트하다 슬로건 공모전", decision: "silence", score: 70, grade: "A", reason: "이미 본 공고(중복 제출 건 )이므로 침묵합니다.", fitReasons: ["주제 일치 키워드 1개 (+5)", "상금·활동비 미명시 (+0)", "참가비 무료 (+10)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" }, { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" }, { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" }, { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" }, { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" }], kit: null, engine: "deepagents", source: "Gmail 발송 완료 (2026-12-10)" },
  { id: "live-new-seoul-idea", group: "라이브 신규 1건 (합성)", contest: "2026 서울 생활문제 해결 아이디어 공모전", decision: "recommend", score: 90, grade: "S", reason: "자격 충족, 참가비 무료, 마감이 남아 있으며 적합도 90점(S등급)으로 추천 조건에 부합합니다.", fitReasons: ["주제 일치 키워드 3개 (+15)", "상금·활동비 명시됨 (+10)", "참가비 무료 (+10)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "실제 유용성", weight: 30, check: "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물" }, { item: "판단 정확성", weight: 25, check: "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음" }, { item: "작업 완수", weight: 20, check: "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능" }, { item: "개인화", weight: 15, check: "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐" }, { item: "통제·추적", weight: 10, check: "근거와 실행을 추적할 수 있고 거절·취소가 반영됨" }], kit: KIT_NEW, engine: "deepagents", source: "합성 안내 메일 — Gmail 수신 메일 아님" },
  { id: "fee-cap-0", group: "참가비 상한 프로브 2건", contest: "2026 글로벌 AI 빌더 서밋 해커톤", decision: "hold", score: 40, grade: "C", reason: "참가비 50,000원이 사용자의 참가비 상한(0원)을 초과하므로 참가비 결제 승인이 필요하다.", fitReasons: ["주제 일치 키워드 3개 (+15)", "상금·활동비 명시됨 (+10)", "참가비 50,000원 (-15)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "독창성", weight: 40, check: "기존과 무엇이 다른가" }, { item: "실현 가능성", weight: 30, check: "일정·예산·인력이 숫자인가" }, { item: "전달력", weight: 30, check: "30초 안에 이해되는가" }], kit: null, engine: "deepagents", source: "참가비 상한 0원 프로브 — 아래 '참가비 상한 바꿔보기'에도 있음" },
  { id: "fee-cap-100k", group: "참가비 상한 프로브 2건", contest: "2026 글로벌 AI 빌더 서밋 해커톤", decision: "recommend", score: 65, grade: "B", reason: "직장인 참여 가능, 마감 전이며 참가비(50,000원)가 사용자의 상한(100,000원) 이내로 적합도 충족", fitReasons: ["주제 일치 키워드 3개 (+15)", "상금·활동비 명시됨 (+10)", "참가비 50,000원 (-15)", "채점표 합계 100점, 추출 성공 (+5)"], rubric: [{ item: "독창성", weight: 40, check: "기존과 무엇이 다른가" }, { item: "실현 가능성", weight: 30, check: "일정·예산·인력이 숫자인가" }, { item: "전달력", weight: 30, check: "30초 안에 이해되는가" }], kit: KIT_FEECAP, engine: "deepagents", source: "참가비 상한 100,000원 프로브 — 아래 '참가비 상한 바꿔보기'에도 있음" },
];

const EXAMPLES = {
  "01": { name: "2026 LangChain Personal Agent Hackathon", text: "12월 7일부터 21일까지 랭체인 Deep Agents로 한 사람의 업무·학습·생활을 돕는 AI 에이전트를 만듭니다. 심사 기준 (100점): 실제 유용성 30, 판단 정확성 25, 작업 완수 20, 개인화 15, 통제·추적 10. 최소 구현 범위: 사용자 정의, 입력 이벤트, 판단에 Deep Agents 사용, 바로 쓸 수 있는 결과, 통제(개입할 이유가 없으면 아무것도 하지 않음), 기록(LangSmith trace). 제출물: 10쪽 설명서, 3분 이내 영상, 소스 저장소 고정 커밋, 핵심 실행 기록 5건 이상.", deadline: "2026-12-21T20:00", fee: 0, student: false, seen: false, prize: true },
  "02": { name: "2026 LangChain Personal Agent Hackathon", text: "12월 7일부터 21일까지 랭체인 Deep Agents로 한 사람의 업무·학습·생활을 돕는 AI 에이전트를 만듭니다. 심사 기준 (100점): 실제 유용성 30, 판단 정확성 25, 작업 완수 20, 개인화 15, 통제·추적 10.", deadline: "2026-12-21T20:00", fee: 0, student: false, seen: true, prize: true },
  "03": { name: "2026 전국 대학생 AI 해커톤", text: "전국 대학생 대상 AI 해커톤. 참가 자격: 국내 대학 재학생(휴학생 포함), 팀 3~5인. 심사 기준: 독창성 30, 실현 가능성 30, 문제 정의 20, 전달력 20. 학생증 인증 필수.", deadline: "2026-12-27T18:00", fee: 0, student: true, seen: false, prize: true },
  "04": { name: "2026 글로벌 AI 빌더 서밋 해커톤", text: "글로벌 AI 빌더 해커톤. 참가비 50,000원. 심사 기준: 독창성 40, 실현 가능성 30, 전달력 30. 참가비 결제 후 참가 확정.", deadline: "2027-01-10T23:59", fee: 50000, student: false, seen: false, prize: true },
  "05": { name: "Amplify Your Ideas (AWS)", text: "AWS Amplify 무료 티어에 새로운 웹앱을 배포하고 3분 이내 데모 영상과 500단어 이상 글을 제출합니다. 마감 변경 공지: 기존 2027년 1월 15일에서 2027년 1월 8일로 앞당겨집니다. 심사 기준: 실제 유용성 30, 판단 정확성 25, 작업 완수 20, 개인화 15, 통제·추적 10.", deadline: "2027-01-08T23:59", fee: 0, student: false, seen: false, prize: true },
};

/* ---- 작은 마크다운 렌더러 (kit.md 원문을 HTML로) ---- */
function esc(s) { return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
function inline(s) { return esc(s).replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>"); }
function renderMd(md) {
  const lines = md.split("\n"); let html = ""; let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("|")) {
      let rows = [];
      while (i < lines.length && lines[i].startsWith("|")) { rows.push(lines[i]); i++; }
      const cells = r => r.split("|").slice(1, -1).map(c => inline(c.trim()));
      html += "<table><thead><tr>" + cells(rows[0]).map(c => "<th>" + c + "</th>").join("") + "</tr></thead><tbody>";
      rows.slice(2).forEach(r => { html += "<tr>" + cells(r).map(c => "<td>" + c + "</td>").join("") + "</tr>"; });
      html += "</tbody></table>"; continue;
    }
    if (line.startsWith("## ")) { html += "<h3>" + inline(line.slice(3)) + "</h3>"; i++; continue; }
    if (line.startsWith("# ")) { html += "<h3>" + inline(line.slice(2)) + "</h3>"; i++; continue; }
    if (line.startsWith("> ")) { html += "<blockquote>" + inline(line.slice(2)) + "</blockquote>"; i++; continue; }
    if (line.trim() === "---") { html += "<hr>"; i++; continue; }
    if (/^[-*] /.test(line) || /^\d+\. /.test(line)) {
      let items = [];
      while (i < lines.length && (/^[-*] /.test(lines[i]) || /^\d+\. /.test(lines[i]))) { items.push(inline(lines[i].replace(/^[-*] |^\d+\. /, ""))); i++; }
      html += "<ul>" + items.map(t => "<li>" + t + "</li>").join("") + "</ul>"; continue;
    }
    if (line.trim() === "") { i++; continue; }
    html += "<p>" + inline(line) + "</p>"; i++;
  }
  return html;
}

/* ---- 카드 렌더링 ---- */
const cardsEl = document.getElementById("cards");
const detailEl = document.getElementById("detail");
let currentFilter = "all";

function chip(d) { return '<span class="chip ' + d + '">' + DECISION_LABEL[d] + '</span>'; }
function renderCards() {
  const list = RECORDS.filter(r => currentFilter === "all" || r.decision === currentFilter);
  document.getElementById("recordCount").textContent = "· " + list.length + "건 표시 / 전체 11건";
  cardsEl.innerHTML = list.map(r =>
    '<button type="button" class="card" data-id="' + r.id + '">' +
    '<span class="src">' + r.group + (r.source ? " · " + r.source : "") + '</span>' +
    "<h3>" + esc(r.contest) + "</h3>" +
    "<div>" + chip(r.decision) + '<span class="grade">' + r.grade + " " + r.score + "점</span></div>" +
    '<p class="reason">' + esc(r.reason) + "</p>" +
    "</button>").join("");
}
function rubricTable(rubric) {
  return "<table><thead><tr><th>평가 항목</th><th>배점</th><th>심사위원이 확인하는 것</th></tr></thead><tbody>" +
    rubric.map(r => "<tr><td>" + esc(r.item) + "</td><td>" + r.weight + "</td><td>" + esc(r.check) + "</td></tr>").join("") +
    "</tbody></table>";
}
function showDetail(id) {
  const r = RECORDS.find(x => x.id === id); if (!r) return;
  document.getElementById("detailTitle").textContent = r.contest;
  let body = '<p><span class="chip ' + r.decision + '">' + DECISION_LABEL[r.decision] + '</span>' +
    ' <strong>' + r.grade + " " + r.score + "점</strong> · engine=" + r.engine + "</p>" +
    "<p><strong>사유:</strong> " + esc(r.reason) + "</p>";
  if (r.correction) body += "<blockquote>⚠️ 정정: " + esc(r.correction) + "</blockquote>";
  body += "<h3>채점표</h3>" + rubricTable(r.rubric) +
    "<h3>적합도 근거</h3><ul>" + r.fitReasons.map(f => "<li>" + esc(f) + "</li>").join("") + "</ul>";
  if (r.kit) {
    body += '<h3>1쪽 구조 kit (원문)</h3><div class="kit">' + renderMd(r.kit) + "</div>";
  } else {
    body += "<p><strong>kit 없음 —</strong> 추천이 아니므로 구조 kit를 만들지 않는 것이 의도된 동작입니다. 침묵·보류·거절도 기록으로 남습니다.</p>";
  }
  document.getElementById("detailBody").innerHTML = body;
  detailEl.hidden = false;
  detailEl.scrollIntoView({ behavior: "smooth", block: "start" });
}
cardsEl.addEventListener("click", e => { const b = e.target.closest(".card"); if (b) showDetail(b.dataset.id); });
document.getElementById("detailClose").addEventListener("click", () => { detailEl.hidden = true; });
document.getElementById("filters").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return;
  document.querySelectorAll("#filters button").forEach(x => x.classList.remove("active"));
  b.classList.add("active"); currentFilter = b.dataset.filter; renderCards();
});
const count = d => RECORDS.filter(r => r.decision === d).length;
document.getElementById("stats").innerHTML =
  '<div class="stat"><b>' + RECORDS.length + '</b><span>실행 기록</span></div>' +
  '<div class="stat"><b>' + count("recommend") + '</b><span>추천 (kit 생성)</span></div>' +
  '<div class="stat"><b>' + count("silence") + '</b><span>침묵</span></div>' +
  '<div class="stat"><b>' + count("hold") + ' 보류 · ' + count("rejected") + ' 거절</span></div>';
renderCards();

/* ---- try-it: Python src/scorer.py 와 같은 결정 규칙 (로컬, Deep Agents 아님) ---- */
const RUBRIC_PATTERNS = [
  [/실제 유용성\s*(\d+)/, "실제 유용성", "누구의 어떤 수고를 줄이는지, 바로 쓸 수 있는 결과물"],
  [/판단 정확성\s*(\d+)/, "판단 정확성", "중요한 변화에만 반응, 중복·해결 건에는 개입하지 않음"],
  [/작업 완수\s*(\d+)/, "작업 완수", "자료 조회부터 결과까지 연결, 핵심 장면 재현 가능"],
  [/개인화\s*(\d+)/, "개인화", "목표·선호·이력 중 하나를 바꾸면 행동이 달라짐"],
  [/통제[·ㆍ]?\s*추적\s*(\d+)/, "통제·추적", "근거와 실행을 추적할 수 있고 거절·취소가 반영됨"],
  [/독창성\s*(\d+)/, "독창성", "기존과 무엇이 다른가"],
  [/실현 가능성\s*(\d+)/, "실현 가능성", "일정·예산·인력이 숫자인가"],
  [/문제 정의\s*(\d+)/, "문제 정의", "현장을 직접 겪었는가"],
  [/역량[·ㆍ]?\s*성과\s*(\d+)/, "역량·성과", "수치가 붙은 경험인가"],
  [/전달력\s*(\d+)/, "전달력", "30초 안에 이해되는가"],
];
const TOPIC_KEYWORDS = ["공모전", "해커톤", "AI", "에이전트", "개발", "데모", "심사"];
function gradeOf(s) { return s >= 85 ? "S" : s >= 70 ? "A" : s >= 50 ? "B" : "C"; }
function extractRubric(text) {
  const found = [];
  RUBRIC_PATTERNS.forEach(([re, item, check]) => { const m = text.match(re); if (m) found.push({ item, weight: parseInt(m[1], 10), check }); });
  return found.length ? { rubric: found, source: "extracted" } : { rubric: DEFAULT_RUBRIC.map(r => ({ ...r })), source: "default" };
}
function ddaySchedule(deadline) {
  const plan = [["D-14", 14, "요강 확정 · 채점표 4열 추출 · 자격 확인", "공고 URL, 제출물 목록"], ["D-7", 7, "초안 완성 · 모의심사 1회차", "항목별 대응표"], ["D-3", 3, "증빙·서명·파일 규격 점검", "파일명·용량·형식"], ["D-1", 1, "제출 · 확인 메일 · 완료 화면 캡처", "접수번호, 제출 화면"]];
  return plan.map(([label, days, task, rec]) => {
    const d = new Date(deadline.getTime() - days * 86400000);
    return { label, date: d.toISOString().slice(0, 10), task: task + " — 남는 기록: " + rec };
  });
}
function judgeLocal(input, feeCap) {
  const text = (input.text || "") + " " + (input.name || "");
  const { rubric, source } = extractRubric(input.text || "");
  let score = 50; const reasons = [];
  const hits = TOPIC_KEYWORDS.filter(k => text.includes(k)).length;
  score += Math.min(hits * 5, 25); reasons.push("주제 일치 키워드 " + hits + "개 (+" + Math.min(hits * 5, 25) + ")");
  if (input.prize) { score += 10; reasons.push("상금·활동비 명시됨 (+10)"); } else reasons.push("상금·활동비 미명시 (+0)");
  if (input.fee === 0) { score += 10; reasons.push("참가비 무료 (+10)"); } else { score -= 15; reasons.push("참가비 " + input.fee.toLocaleString() + "원 (-15)"); }
  if (input.student) reasons.push("학생 전용 공고 — 사용자는 직장인");
  const sum = rubric.reduce((a, r) => a + r.weight, 0);
  if (sum === 100) { score += 5; reasons.push("채점표 합계 100점, 추출 성공 (+5)"); }
  score = Math.max(0, Math.min(100, score));
  let decision, reason, blocker = null;
  const now = new Date();
  if (input.seen) { decision = "silence"; reason = "이미 탐색된 공고(중복) — 개입할 이유 없음"; blocker = "duplicate"; }
  else if (input.student) { decision = "hold"; reason = "학생 전용 공고 — 사용자는 직장인이라 자격 불일치"; blocker = "student_only"; }
  else if (input.deadline && input.deadline <= now) { decision = "hold"; reason = "마감 경과"; blocker = "deadline_passed"; }
  else if (input.fee > 0 && (feeCap === null || feeCap === undefined || input.fee > feeCap)) { decision = "hold"; reason = "참가비 " + input.fee.toLocaleString() + "원 — 유료, 승인 필요 (" + (feeCap === null || feeCap === undefined ? "상한 미확인" : "상한 " + feeCap.toLocaleString() + "원 초과") + ")"; blocker = "paid_entry_needs_approval"; }
  else { decision = "recommend"; reason = "자격·마감·비용 차단 조건 없음"; }
  if (blocker === "student_only" || blocker === "deadline_passed" || blocker === "paid_entry_needs_approval") score = Math.min(score, 40);
  return { decision, reason, blocker, score, grade: gradeOf(score), reasons, rubric, rubricSource: source };
}
function buildKitLocal(input, res) {
  const hooks = buildHooksLocal(input, res);
  let md = "# 구조 kit — " + input.name + "\n\n- 사용자: 심동주 (직장인, 1인)\n- 적합도: **" + res.grade + " (" + res.score + "점)**\n" +
    "- 마감: " + (input.deadline ? input.deadline.toISOString().slice(0, 16).replace("T", " ") : "미확인") + " / 참가비: " + input.fee.toLocaleString() + "원\n\n## 채점표 4열\n\n| 평가 항목 | 배점 | 심사위원이 확인하는 것 | 내 답변 위치 |\n|---|---|---|---|\n";
  res.rubric.forEach(r => { md += "| " + r.item + " | " + r.weight + " | " + r.check + " | " + buildAnswerLocal(r.item, input) + " |\n"; });
  md += "\n## 한 줄 훅 제목 5개\n\n" + hooks.map((h, i) => (i + 1) + ". " + h).join("\n") + "\n\n## 증거 목록 (숫자 있는 것만)\n\n" +
    "- GitHub oooz00/neo, oooz00/pickle 저장소 운영\n- Claude Code / Codex / Gemini CLI를 VM에 설치·로그인해 사용 중\n- 공모전·해커톤 채점표 역산 플레이북 보유\n- 적합도 채점 근거: " + res.reasons.join("; ") + "\n\n## D-day 역산 일정\n\n";
  if (input.deadline) {
    ddaySchedule(input.deadline).forEach(s => { md += "- **" + s.label + " (" + s.date + ")** — " + s.task + "\n"; });
    md += "- **D-day (" + input.deadline.toISOString().slice(0, 16).replace("T", " ") + ")** — 제출 마감\n";
  } else md += "- 마감 미확인 — 일정 역산 불가\n";
  md += "\n---\n침묵하는 기회 비서 — 안 할 공고를 골라주는 비서";
  return md;
}
document.getElementById("examplePick").addEventListener("change", e => {
  const ex = EXAMPLES[e.target.value]; if (!ex) return;
  document.getElementById("fName").value = ex.name;
  document.getElementById("fText").value = ex.text;
  document.getElementById("fDeadline").value = ex.deadline;
  document.getElementById("fFee").value = ex.fee;
  document.getElementById("fStudent").checked = ex.student;
  document.getElementById("fSeen").checked = ex.seen;
  document.getElementById("fPrize").checked = ex.prize;
});

/* ---- kit 훅·답변 위치: 공고문·채점표·실제 이력에서만 생성 (agent/src/kit.py와 같은 규칙) ---- */
function buildHooksLocal(input, res) {
  const top = res.rubric.reduce((a, r) => (r.weight > a.weight ? r : a), res.rubric[0]);
  const dl = input.deadline ? input.deadline.toISOString().slice(0, 10) : "마감 미확인";
  const prize = input.prize ? "상금·활동비 명시" : "상금 미명시";
  return [
    input.name + " — 마감 " + dl + "까지 D-14부터 역산하는 직장인 1인의 제출 준비",
    top.item + " " + top.weight + "점, " + input.name + " 채점표에서 가장 큰 배점을 먼저 쓰는 방법",
    "참가비 " + input.fee.toLocaleString() + "원 · " + prize + " — " + input.name + "에 낼지 말지 가르는 기준",
    "이미 낸 공고는 침묵, 마감 변경은 다시 계산 — " + input.name + "에 적용되는 침묵하는 기회 비서의 규칙",
    input.name + " — GitHub oooz00/neo·pickle 운영 이력으로 채우는 1쪽 구조 kit",
  ];
}
function buildAnswerLocal(item, input) {
  const dl = input.deadline ? input.deadline.toISOString().slice(0, 10) : "마감 미확인";
  const drafts = {
    "실제 유용성": "직장인 심동주의 공고 선별 수고(매일 메일에서 자격·마감을 직접 확인)를 줄인다 — " + input.name + "의 자격·마감(" + dl + ")·참가비(" + input.fee.toLocaleString() + "원)를 에이전트가 먼저 가려낸다.",
    "판단 정확성": "중복·해결된 공고에는 침묵하고, " + input.name + "처럼 마감(" + dl + ")이 바뀔 때만 일정을 다시 계산한다 — 중요한 변화에만 반응한다.",
    "작업 완수": "공고문 읽기 → 채점표 추출 → 적합도 채점 → 1쪽 구조 kit까지 " + input.name + " 한 건으로 연결된다. 실행 기록 decision.json + trace.jsonl로 남는다.",
    "개인화": "직장인·1인·무료 선호 프로필로 판단한다 — " + input.name + "이 학생 전용이었다면 보류, 참가비가 상한을 넘으면 보류가 되는 식으로 같은 공고도 프로필에 따라 달라진다.",
    "통제·추적": "외부 발송·제출·결제는 하지 않고 승인 대기로만 기록한다. " + input.name + "의 판단 근거는 decision.json의 fit_reasons와 trace.jsonl에 남는다.",
    "독창성": input.name + " 공고문 원문의 요강과 GitHub oooz00/neo·pickle 운영 이력(기존 작업과 무엇이 다른지)을 대조해 쓴다.",
    "실현 가능성": input.name + " 마감 " + dl + "에서 역산한 D-14/D-7/D-3/D-1 일정으로, 일정·제출물이 숫자로 적힌 계획만 쓴다.",
    "문제 정의": "직장인 심동주가 매일 겪는 공고 선별 수고 — " + input.name + "을 직접 받아 자격·마감을 확인한 현장 경험에서 출발한다.",
    "역량·성과": "GitHub oooz00/neo·pickle 저장소 운영, Claude Code·Codex·Gemini CLI 설치·운영 이력으로 " + input.name + "에 필요한 실행 역량을 보인다.",
    "전달력": input.name + "의 핵심을 1쪽 구조 kit로 줄인다 — 채점표 4열, 훅 5개, D-day 역산 일정만으로 30초 안에 이해되게 한다.",
  };
  return drafts[item] || (input.name + " 공고문 원문과 채점표 역산 플레이북 보유 이력을 근거로, " + item + " 항목에 대응하는 초안을 쓴다.");
}

/* ---- 개인화: 참가비 상한 비교 실행 (같은 유료 공고, 상한만 바꾼다) ---- */
const FEE_CAP_EXAMPLE = { name: "2026 글로벌 AI 빌더 서밋 해커톤", text: "글로벌 AI 빌더 해커톤. 참가비 50,000원. 심사 기준: 독창성 40, 실현 가능성 30, 전달력 30. 참가비 결제 후 참가 확정.", deadline: new Date("2027-01-10T23:59"), fee: 50000, student: false, seen: false, prize: true };
function renderFeeCap(cap) {
  const out = document.getElementById("feeCapOut");
  const zero = judgeLocal(FEE_CAP_EXAMPLE, 0);
  const high = judgeLocal(FEE_CAP_EXAMPLE, cap);
  const card = (label, r) => '<div class="verdict">' + chip(r.decision) + '<span class="grade">' + r.grade + " " + r.score + "점</span></div><p><strong>" + label + ":</strong> " + esc(r.reason) + "</p>";
  out.innerHTML = '<p class="muted">같은 공고(참가비 50,000원) — 상한만 바꿨습니다. 로컬 규칙 미리보기이며, 아래 실제 Deep Agents 실행 기록과 같은 결과입니다.</p>' +
    card("상한 0원", zero) + card("상한 " + cap.toLocaleString() + "원", high) +
    (high.decision === "recommend" ? '<h3>상한 ' + cap.toLocaleString() + '원일 때의 kit' + (cap === 100000 ? ' (실제 Deep Agents 실행 기록 원문)' : ' (로컬 생성)') + '</h3><div class="kit">' + renderMd(cap === 100000 ? KIT_FEECAP : buildKitLocal(FEE_CAP_EXAMPLE, high)) + "</div>" : "") +
    '<p><strong>실제 Deep Agents 실행 기록:</strong> 상한 0원 → 보류 C40 (<code>agent/runs/fee-cap-0/</code>), 상한 100,000원 → 추천 B65 + kit (<code>agent/runs/fee-cap-100k/</code>). 두 건 모두 <code>engine=deepagents</code>, LLM이 직접 판단했습니다.</p>';
}
document.getElementById("feeCapBtn").addEventListener("click", () => {
  const cap = parseInt(document.getElementById("fFeeCap").value || "100000", 10);
  renderFeeCap(cap);
});
document.querySelectorAll("[data-feecap]").forEach(b => b.addEventListener("click", () => {
  document.getElementById("fFeeCap").value = b.dataset.feecap;
  renderFeeCap(parseInt(b.dataset.feecap, 10));
}));
document.getElementById("tryBtn").addEventListener("click", () => {
  const input = {
    name: document.getElementById("fName").value.trim(),
    text: document.getElementById("fText").value,
    deadline: document.getElementById("fDeadline").value ? new Date(document.getElementById("fDeadline").value) : null,
    fee: parseInt(document.getElementById("fFee").value || "0", 10),
    student: document.getElementById("fStudent").checked,
    seen: document.getElementById("fSeen").checked,
    prize: document.getElementById("fPrize").checked,
  };
  const out = document.getElementById("tryOut");
  if (!input.name || !input.text.trim()) { out.innerHTML = "<p><strong>공고명과 공고문을 입력하세요.</strong></p>"; return; }
  const res = judgeLocal(input);
  let html = '<p class="muted">로컬 결정 규칙으로 판단했습니다 — Deep Agents 실시간 호출이 아닙니다.</p>' +
    '<div class="verdict">' + chip(res.decision) + '<span class="grade">' + res.grade + " " + res.score + "점</span></div>" +
    "<p><strong>사유:</strong> " + esc(res.reason) + "</p>" +
    "<p><strong>채점표 출처:</strong> " + (res.rubricSource === "extracted" ? "공고문에서 추출" : "기본 채점표(공고문에 배점 없음)") + "</p>" +
    "<h3>채점표</h3>" + rubricTable(res.rubric) +
    "<h3>적합도 근거</h3><ul>" + res.reasons.map(r => "<li>" + esc(r) + "</li>").join("") + "</ul>";
  if (res.decision === "recommend") html += '<h3>1쪽 구조 kit (로컬 생성)</h3><div class="kit">' + renderMd(buildKitLocal(input, res)) + "</div>";
  else html += "<p><strong>kit 없음 —</strong> 추천이 아니므로 구조 kit를 만들지 않습니다.</p>";
  out.innerHTML = html;
});
