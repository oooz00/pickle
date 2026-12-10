# 웹 데모 — 침묵하는 기회 비서

LangChain Personal Agent Hackathon 2026 제출용 데모. 설치·로그인 없이 3초 안에 열린다.

## 열기

```bash
# 방법 1: 파일로 바로 열기 (오프라인 가능)
# demo/index.html 을 브라우저로 열기

# 방법 2: 정적 서버
cd ~/workspace/hackathon/langchain-2026/demo
python3 -m http.server 8123
# → http://localhost:8123/
```

외부 리소스(폰트·CDN·지도 등)가 전혀 없어서 오프라인에서도 그대로 뜬다.

## 구성

- `index.html` — 구조 (제목·훅·대시보드·상세·개인화(참가비 상한)·직접 해보기·제출 사실)
- `style.css` — 시각 위주, 큰 결정 칩
- `app.js` — 실행 기록 데이터 + 카드/상세 렌더링 + try-it 로컬 채점기 + 참가비 상한 비교

## 보여주는 것

1. **실행 기록 대시보드 (11건)** — 전부 `agent/runs/*/decision.json`의 실제 기록 (`engine=deepagents`, LLM이 직접 판단, `decision_source=deepagents_llm`).
   - 로컬 5건: 01 추천 S90, 02 침묵(중복) S90, 03 보류(학생 전용) C40, 04 거절 B65, 05 추천 S85(마감 정정)
   - Gmail 실시간 3건: 가평군 명칭 공모 B65 침묵, 호남권 반도체 브랜드 명칭 A70 침묵, 기프트하다 슬로건 A70 침묵
   - 라이브 신규 1건: 2026 서울 생활문제 해결 아이디어 공모전, 추천 S90 + kit (`runs/live-new-seoul-idea/`).
   - 참가비 상한 프로브 2건: 같은 유료 공고(2026 글로벌 AI 빌더 서밋 해커톤, 참가비 50,000원)를 상한 0원에서는 보류 C40(`runs/fee-cap-0/`), 상한 100,000원에서는 추천 B65 + kit(`runs/fee-cap-100k/`). 이 2건은 대시보드 카드로도, 아래 2번 '참가비 상한 바꿔보기' 섹션으로도 보인다.
     ⚠️ 이 1건은 **합성 안내 메일**을 실시간 수집 경로(`src/ingest.py --from-export`)로 주입한 실행이다.
     실제 Gmail에 도착한 메일이 아님을 카드·대시보드·설명서에 명시했다. 2026-12-01 이후 실제 신규 공고 안내 메일이 0건이라 라이브 추천+kit 경로를 검증하기 위해 합성 메일을 썼다.
   - 카드 클릭 → 추천이면 `kit.md` **원문 그대로** 렌더링(01·05·라이브 신규·fee-cap-100k, 총 4건), 아니면 침묵·보류 사유와 채점표 표시.
2. **개인화 — 참가비 상한 바꿔보기** — 같은 유료 공고(2026 글로벌 AI 빌더 서밋 해커톤, 참가비 50,000원)를 상한만 바꿔 판단한다.
   상한 0원 → 보류 C40, 상한 100,000원 → 추천 B65 + kit. 로컬 미리보기와 함께 실제 Deep Agents 실행 기록
   (`agent/runs/fee-cap-0/`, `agent/runs/fee-cap-100k/`, 둘 다 `engine=deepagents`, LLM 직접 판단)을 보여준다.
   상한 100,000원일 때 표시되는 kit은 `runs/fee-cap-100k/kit.md` 원문이다.
3. **직접 해보기** — 공고문을 붙여넣으면 채점표 추출 + 적합도 채점을 즉시 보여준다.
   ⚠️ 이 상자는 Python `agent/src/scorer.py`와 같은 규칙을 브라우저에 옮긴 **로컬 결정 규칙**이며,
   **Deep Agents 실시간 호출이 아니다.** 실제 Deep Agents 실행은 아래 명령으로 `agent/`에서 돌렸고, 그 결과가 위 카드다.
   ```bash
   cd ../agent
   set -a; . ~/.gemini/.env; set +a
   LANGCHAIN_MODEL=gemini-3.5-flash-lite .venv/bin/python run.py <event.json> --engine deepagents
   ```
   kit 훅·답변 위치는 공고문·채점표·실제 이력에서만 생성한다. 출처 없는 수치("공고 200건", "응모 1,000건")는 kit 생성기(`src/kit.py`)와 데모에서 삭제했다.
4. **제출 사실 푸터** — 마감 2026-12-21 20:00 KST, 배점 30/25/20/15/10, 1인, Deep Agents.

## 검증 (2026-12-11)

- `node --check app.js` 통과.
- Node DOM 스텁으로 렌더링 실행: 카드 11건 전부 표시, 통계(추천 4·침묵 4·보류 2·거절 1) 일치,
  카드 01 kit 렌더링(채점표·D-14·훅 제목) 확인, 카드 03 "kit 없음" 확인, 카드 live-new kit 렌더링(D-14 2027-01-16) 확인,
  try-it 예시 05 → 추천, 예시 04(상한 미확인) → 보류 C40 확인, fee-cap-0 카드 'kit 없음' 확인, fee-cap-100k 카드 kit 렌더링 확인,
  참가비 상한 비교 실행(0원 → 보류 / 100,000원 → 추천 + 실제 kit 원문) 확인.
- kit 원문 대조: `kit.md` 4건 모두 비어 있지 않은 줄이 `app.js`에 빠짐없이 들어 있음. kit 문구를 지어내지 않았다.
- 출처 없는 수치 삭제 확인: `grep -rn "200건\|1,000건" demo/app.js agent/src/kit.py agent/runs/*/kit.md` → 0건.
- 정적 서버 확인: `index.html`·`style.css`·`app.js` 모두 HTTP 200, 외부 링크 없음.

## 남은 제출물

- 10쪽 설명서 — `submission/`에 있음 (완료)
- 3분 이내 영상 (이 데모 화면을 촬영해 사용, 대본은 `video/script.md` — 11건 기준)
