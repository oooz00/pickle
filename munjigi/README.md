# 문지기 (Munjigi)

**저장소:** https://github.com/oooz00/pickle/tree/main/munjigi · **제출:** 2026 LangChain Personal Agent Hackathon

공모전·해커톤을 대신 찾아 주는 사람은 많습니다. 문지기는 그 앞에서 한 가지를 더 합니다. **자격이 맞지 않으면 마감이 임박해도 말하지 않습니다.** 말할 때는 근거 문장과 다음에 할 일을 함께 내놓고, 밖으로 나가는 행동은 승인을 받은 뒤에만 합니다.

심동주(대한민국 거주, 1인 참가)의 실제 공모전·해커톤 현황판을 재료로 2026-12-10 하루 동안 돌린 기록이 `runs/2026-12-10/`에 그대로 들어 있습니다.

## 사용 전과 후

| 사용 전 | 사용 후 |
| --- | --- |
| 현황판에 40건이 쌓여 있고, 마감이 급한 순서로 눈에 들어옵니다. 학생 전용이나 20~25편을 써야 하는 건도 같은 줄에 섞여 있습니다. | 아침에 네 줄을 받습니다. 지금 낼 수 있는 것, 확인이 필요한 것, 오늘은 넘긴 것과 그 이유. |
| 자격 조건은 공고문을 열어 봐야 압니다. 확인하다 지치면 마감이 지나 있습니다. | 자격 판정은 규칙이 하고, 판정에 쓴 문장을 원문에서 그대로 인용해 붙입니다. |
| 제출 메일을 쓰다가 실수로 보냅니다. | 초안까지 만들고 멈춥니다. `approve`를 눌러야 발송 기록이 남습니다. |

## 어떻게 도는가

```
이벤트(현황판 갱신)  →  바뀐 항목만 추림  →  Deep Agents가 원문 읽고 제안
                                                  │
                              ┌───────────────────┴───────────────────┐
                              │  서버 검증 (모델 밖)                    │
                              │  · 자격 규칙: 학생 전용·지역·팀·참가비·준비량 │
                              │  · 근거 문장이 원문에 실제로 있는가          │
                              │  · 이미 알린 사실인가, 접수된 건인가          │
                              └───────────────────┬───────────────────┘
                                                  │
                       알림(브리핑)  ←────────────┴────────────→  침묵(이유 기록)
                                                  │
                                        외부 행동은 승인 대기 → 승인/거절 기록
```

모델은 "말할지"를 제안하고, 실제로 말하는 것은 서버 규칙을 통과한 경우뿐입니다. 판정 근거는 모두 `runs/<날짜>/<실행>/trace.jsonl`에 남습니다.

## 3분 안에 돌려보기

```bash
git clone https://github.com/oooz00/pickle.git && cd pickle/munjigi
python -m scout run --event data/events/r03-contests-2110.json
```

`pip install` 없이도 돌아갑니다. Deep Agents가 없으면 같은 도구를 순서대로 부르는 `direct` 엔진이 규칙으로 판정하고(`offline-rules`), 설치되어 있으면 실제 그래프가 돌면서 모델 자리에 기록된 궤적을 재생하는 `offline-replay`가 들어갑니다. Deep Agents까지 쓰려면 `pip install -r requirements.txt`. 실제 모델을 붙이려면:

```bash
export OPENAI_API_KEY=...
python -m scout run --event data/events/r03-contests-2110.json --model openai:gpt-4.1-mini
```

### `offline-replay` 데모 (키·네트워크 없이)

API 키가 없으면 모델 호출 자리에 `offline-replay`가 들어갑니다. 2026-12-10에 실제로 돈 도구 호출 궤적을 그대로 재생하므로, 네트워크·과금 없이 같은 판정과 같은 브리핑이 나옵니다. 재생 결과는 아래처럼 따로 쌓여 저장된 기록을 덮지 않습니다.

의존성을 설치하지 않은 상태에서도 이 데모는 돌아가며, 그때는 `direct` 엔진의 규칙 엔진 재생(`offline-rules · direct`)이 판정을 맡습니다. Deep Agents 그래프 연동은 별도 테스트(`tests/test_deep_agent.py`)와 API 키를 넣은 실행으로 검증합니다.

```bash
export SCOUT_STATE=state-replay SCOUT_RUNS=runs-replay SCOUT_OUTBOX=outbox-replay
rm -rf state-replay runs-replay outbox-replay

python -m scout run --event data/events/r01-baseline-contests.json     # 기준선: 알릴 것 0건
python -m scout run --event data/events/r02-baseline-hackathons.json   # 기준선: 알릴 것 0건
python -m scout run --event data/events/r03-contests-2110.json         # 알릴 것 4건 / 조용히 넘긴 것 16건
python -m scout approve act-12102140-02 --execute --now 2026-12-10T21:47:00+09:00
python -m scout reject  act-12102140-01 --reason "권리 보증 확약서 준비가 안 돼 이번에는 넘김" --now 2026-12-10T22:10:00+09:00
python -m scout run --event data/events/r06-hackathons-2240.json       # 알릴 것 1건 (QNX)
python -m scout run --event data/events/r07-contests-2158.json         # 알릴 것 0건, 이전 알림 철회
python -m scout run --event data/events/r07-contests-2158.json         # 달라진 기회 0건
```

기준선 두 번이 먼저입니다. 빼면 21:40 화면이 "31건 · 알릴 것 0건"으로 나옵니다. 문지기는 처음 보는 항목을 소식으로 알리지 않기 때문입니다. 같은 이유로 승인은 한 번만 됩니다. 다시 찍으려면 `rm -rf`부터 하세요. 전체 설명은 `docs/DEMO.md`에 있습니다.

## 실제 기록 (2026-12-10)

| 실행 | 무슨 일이 있었나 | 결과 |
| --- | --- | --- |
| `r01` 01:46 | 공모전 현황판 첫 수집 20건 | 알림 0, 전부 기준선 |
| `r02` 09:05 | 해커톤 현황판 첫 수집 12건 | 알림 0, Arbiter·SLAY는 학생 전용으로 제외 |
| `r03` 21:40 | 21:10 갱신본(신규 13건, 상태 변경 11건) | 알림 4, 제외 2(준비량), 제출 완료 7건 침묵 |
| `r04` 21:47 | 가평군 제안서 메일 초안 승인 | 승인 → 발송 파일 생성(모의) |
| `r05` 22:10 | RAYPLE 초안 거절 | 거절 기록, 이후 재권유 없음 |
| `r06` 22:50 | 해커톤 22:40 재검증본 | QNX 알림 1, Zyrelyx 보류, 학생 전용 2건 침묵 |
| `r07` 22:56 | 경찰청 슬로건이 접수됨 | 알림 0, 이전 알림 철회 |

자세한 판단과 근거는 `docs/RUNS.md`에 실행별로 적어 두었습니다.

## 구조

```
scout/
  sources.py   현황판 스냅샷과 원문 문서를 읽는다 (개정본이 과거 실행으로 새지 않게)
  policy.py    자격 규칙. 판정마다 근거 문장을 함께 돌려준다
  gate.py      침묵 규칙·중복·정정·조용한 시간·승인 확인
  compose.py   알림과 초안 문구. 원문에 있는 것만 쓴다
  tools.py     에이전트가 부르는 도구. 읽기는 전부 읽기 전용
  agent.py     Deep Agents 그래프와 오프라인 재생 모델
  store.py     무엇을 봤고 무엇을 말했는지 (JSON)
  trace.py     실행 기록 (JSONL, LangSmith 선택)
data/
  snapshots/   2026-12-10 실제 현황판 개정본 5개
  raw/         항목별 원문 문서 (페이지 발췌 / 기록 스냅샷 / 확인 메모)
  events/      실행 이벤트
runs/          실행별 brief.md, trace.jsonl, decisions.json, input.json
```

## 테스트

```bash
python -m unittest discover -s tests
```

의존성을 설치하지 않으면 31개가 통과하고 1개가 스킵됩니다(`deepagents` 미설치 시 그래프 테스트 스킵). `pip install -r requirements.txt`로 설치하면 Deep Agents 그래프 테스트를 포함해 32개가 모두 통과합니다. 어느 쪽이든 네트워크와 API 키는 필요하지 않습니다.

규칙 23개(자격·침묵·근거 검증), 도구 7개(모델이 근거를 지어내면 막히는지), 하루 재현 1개, Deep Agents 그래프 1개입니다.

## 알려진 한계

- 자격 판정은 정규식 규칙입니다. 공고문에 없는 표현으로 조건이 적혀 있으면 놓칩니다. 그래서 '확인 필요'로 보류하는 길을 열어 두었습니다.
- 준비 소요 시간은 표시어(쪽, 화, 편, 영상, 기획안)로 어림잡은 값입니다. 사용자가 상한을 바꾸면 결과가 달라집니다.
- Devpost 조회 도구는 이 저장소의 실행 기록에 쓰지 않았습니다. 네트워크가 없어도 재현되도록 스냅샷을 함께 넣었습니다.
- 발송 어댑터는 이 빌드에서 실제 SMTP로 보내지 않고 `outbox/sent/*.eml`로만 남깁니다. 외부 등록·제출은 하지 않습니다.

## 라이선스

MIT
