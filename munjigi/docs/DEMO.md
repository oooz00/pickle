# 하루 재현하기

2026-12-10에 실제로 돌린 순서 그대로입니다. 저장된 기록(`runs/2026-12-10/`)을 지우지 않도록, 재현 결과는 다른 폴더에 씁니다.

```bash
export SCOUT_STATE=state-replay SCOUT_RUNS=runs-replay SCOUT_OUTBOX=outbox-replay

python -m scout run --event data/events/r01-baseline-contests.json
python -m scout run --event data/events/r02-baseline-hackathons.json
python -m scout run --event data/events/r03-contests-2110.json
python -m scout approve act-12102140-02 --execute --now 2026-12-10T21:47:00+09:00
python -m scout reject  act-12102140-01 --reason "권리 보증 확약서 준비가 안 돼 이번에는 넘김" --now 2026-12-10T22:10:00+09:00
python -m scout run --event data/events/r06-hackathons-2240.json
python -m scout run --event data/events/r07-contests-2158.json
```

이벤트 파일에는 `at` 시각이 들어 있어서 `run`은 `--now` 없이도 같은 판단을 냅니다. 승인·거절 기록에는 이벤트 시각이 없으므로 `--now`로 고정했습니다.

처음 상태에서 다시 돌리려면 `rm -rf state-replay runs-replay outbox-replay`를 먼저 실행하세요.

## 확인할 것

- `runs-replay/2026-12-10/<실행>/brief.md` — 그때 사용자가 본 브리핑
- `runs-replay/2026-12-10/<실행>/trace.jsonl` — 도구 호출, 판정, 근거 인용
- `runs-replay/2026-12-10/<실행>/decisions.json` — 알림·침묵·차단·누락을 기계가 읽는 형태로

이미 저장된 기록은 `runs/2026-12-10/`에 있습니다. `store-after-day.json`은 그날 마지막 상태입니다.

## 모델을 붙여서

```bash
export OPENAI_API_KEY=sk-...
python -m scout run --event data/events/r03-contests-2110.json --model openai:gpt-4.1-mini
```

같은 이벤트를 실제 모델로 돌리면 에이전트가 스스로 읽고 판단합니다. 판정이 규칙과 어긋나면 서버가 막고, 막힌 기록이 `decisions.json`의 `blocked`에 남습니다.

## LangSmith로 보기

```bash
export LANGCHAIN_TRACING_V2=true
export LANGCHAIN_API_KEY=lsv2_...
export LANGCHAIN_PROJECT=munjigi-scout
python -m scout run --event data/events/r03-contests-2110.json --model openai:gpt-4.1-mini
```

로컬 JSONL 기록은 그대로 남습니다. 키 없이도 심사자가 같은 장면을 확인할 수 있어야 해서, 로컬 기록을 1차 자료로 두었습니다.
