# 검증과 실험

측정한 것은 세 가지입니다. 선호를 바꾸면 판단이 달라지는가, 근거가 틀리면 막히는가, 하루 실행이 얼마나 걸리는가.

## 1. 선호를 바꾸면 판단이 달라진다

2026-12-10 21:40 이벤트(공모전 21:10 갱신본)를 같은 방식으로 다섯 번 돌렸습니다. 사용자의 선호만 바꿨습니다.

| 설정 | 알림 | 바뀐 것 |
| --- | --- | --- |
| 기본 (준비 상한 12시간, 알림 7일 전) | 4건 | 경찰청 슬로건, 리프레시 서평단, 가평군 명칭, RAYPLE |
| 준비 상한 3시간 | 3건 | RAYPLE(5시간 추정)이 빠짐. 준비 초과 제외 2건 → 7건 |
| 관심 분야에서 AI·업무 자동화 제거 | 4건 | 한국벤처투자 숏폼, 봄날엔 디저트가 '관심 밖'으로 침묵 |
| 알림 시점 1일 전 | 1건 | 경찰청 슬로건만 남음. 가평군(3일), RAYPLE(5일)은 다음 브리핑으로 |
| 학생으로 변경 | 4건 | 이 이벤트에는 학생 전용 항목이 없어 변화 없음. 규칙은 테스트로 확인 |

준비 상한을 3시간으로 낮추면 RAYPLE이 사라집니다. 근거는 "준비에 5시간쯤 걸려 상한 3시간을 넘습니다"입니다. 사용자가 시간이 없는 주에 이 값을 낮추면, 문지기는 그 주에 맞는 목록만 냅니다.

관심 분야에서 AI를 빼면 한국벤처투자 숏폼이 '관심 밖'이 됩니다. 마감이 19일 남아 있어서 지금 말하지 않는 것이 맞습니다. 3일 안이면 관심 밖이어도 알립니다. 급한 일은 취향보다 먼저이기 때문입니다.

재현:

```bash
cp -r data /tmp/eval && python3 - <<'PY'
import json, pathlib
p = pathlib.Path('/tmp/eval/profile.json'); d = json.loads(p.read_text())
d['preferences']['max_prep_hours'] = 3
p.write_text(json.dumps(d, ensure_ascii=False, indent=2))
PY
SCOUT_DATA=/tmp/eval python -m scout run --event data/events/r03-contests-2110.json
```

## 2. 근거가 틀리면 막힌다

`propose_notification`은 인용 문장을 원문과 대조합니다. 테스트 `test_invented_evidence_is_blocked`가 이렇게 부릅니다.

```
propose_notification(item_id="t-1", evidence_quotes=["이 공모전은 대상 상금이 1억 원입니다."])
→ {"status": "blocked", "code": "evidence_not_found"}
```

차단되면 알림 기록도 저장소도 바뀌지 않습니다. 판정 자체가 틀린 경우(학생 전용 대회에 알림)도 `eligibility`로 막힙니다.

## 3. 승인과 거절이 다음 판단에 남는다

`test_external_action_needs_approval`이 확인하는 순서입니다.

1. 초안 생성 → `pending_approval`
2. 승인 없이 `send_approved` → `blocked: approval_required`
3. `approve` 기록 → `send_approved` → `executed` (`simulated: true`)
4. `reject` 기록 → `send_approved` → `blocked: rejected`

거절은 항목 상태(`last_approval_status`)에 남고, 다음 실행에서 그 항목은 `declined_before`로 침묵합니다. 2026-12-10 기록에서 RAYPLE이 이 경로를 지났습니다.

## 4. 한 실행의 비용

| 항목 | 값 |
| --- | --- |
| 처리 항목 | 20건 |
| 도구 호출 | 82회 |
| 기록 줄 | 106줄 |
| 브리핑 길이 | 8.5KB |
| 실행 시간 | 7.7초 (Deep Agents 그래프, 오프라인 재생) |
| 모델 비용 | 0원 (키 없음) |

같은 실행을 실제 모델로 돌리면 모델 호출이 84회 안팎 발생합니다(항목당 네 번, 초안 두 번). 항목 수에 비례하므로 하루 40건이면 170회 안팎입니다. 작은 모델로 충분한 작업이라 비용은 크지 않지만, 이 저장소는 키 없이 재현되는 쪽을 택했습니다.

## 5. 테스트 목록 (32개)

- 규칙 23개: 자격 여섯 가지, 침묵 열 가지, 근거 대조, 승인 확인
- 도구 7개: 지어낸 근거 차단, 자격 미달 차단, 누락 표시, 승인·거절 흐름, 중복
- 하루 재현 1개: 일곱 실행을 실제 스냅샷으로 돌려 알림·침묵·승인 수 확인
- Deep Agents 그래프 1개: 실제 `create_deep_agent` 그래프에 재생 모델을 붙여 도구 호출과 기록 확인

```bash
python -m unittest discover -s tests
```
