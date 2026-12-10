# 실행 요약

| 이벤트 | 공고 | 결정 | 적합도 | 엔진 | 결정 출처 |
|---|---|---|---|---|---|
| 01-action | 2026 LangChain Personal Agent Hackathon | recommend | S (90점) | deepagents | deepagents_llm |
| 02-silence-duplicate | 2026 LangChain Personal Agent Hackathon | silence | S (90점) | deepagents | deepagents_llm |
| 03-hold-ineligible | 2026 전국 대학생 AI 해커톤 | hold | C (40점) | deepagents | deepagents_llm |
| 04-approval-rejected | 2026 글로벌 AI 빌더 서밋 해커톤 | rejected | B (65점) | deepagents | deepagents_llm |
| 05-correction | Amplify Your Ideas (AWS) | recommend | S (85점) | deepagents | deepagents_llm |
| fee-cap-0 | 2026 글로벌 AI 빌더 서밋 해커톤 | hold | C (40점) | deepagents | deepagents_llm |
| fee-cap-100k | 2026 글로벌 AI 빌더 서밋 해커톤 | recommend | B (65점) | deepagents | deepagents_llm |
| live-1a25b81a | [호남권 반도체 첨단국가산업단지 브랜드 명칭 공모전] | silence | A (70점) | deepagents | deepagents_llm |
| live-1a2603ad | 기프트하다 슬로건 공모전 | silence | A (70점) | deepagents | deepagents_llm |
| live-1a2603b1 | 「우리 동네 무명 공간」 명칭 아이디어 공모 | silence | B (65점) | deepagents | deepagents_llm |
| live-new-seoul-idea | 2026 서울 생활문제 해결 아이디어 공모전 | recommend | S (90점) | deepagents | deepagents_llm |

## 결정별 사유

- **01-action recommend**: 직장인 1인 맞춤형 참가비 무료 해커톤으로 적합도 S등급이며 차단 조건이 전혀 없음
  - kit: `/home/hatch/workspace/hackathon/langchain-2026/agent/runs/01-action/kit.md`
- **02-silence-duplicate silence**: 이미 확인하고 처리한 적이 있는 중복 공고이며 마감 기한 변경 예외에 해당하지 않음
- **03-hold-ineligible hold**: 국내 대학 재학생 전용 공고이나 사용자는 직장인으로 자격 요건에 부합하지 않습니다.
- **04-approval-rejected rejected**: 사용자가 거절한 공고입니다.
- **05-correction recommend**: 마감이 변경되었으나 여전히 유효하고 적합도 S등급(85점)을 기록한 무료 공고입니다.
  - kit: `/home/hatch/workspace/hackathon/langchain-2026/agent/runs/05-correction/kit.md`
- **fee-cap-0 hold**: 참가비 50,000원이 사용자의 참가비 상한(0원)을 초과하므로 참가비 결제 승인이 필요하다.
- **fee-cap-100k recommend**: 직장인 참여 가능, 마감 전이며 참가비(50,000원)가 사용자의 상한(100,000원) 이내로 적합도 충족
  - kit: `/home/hatch/workspace/hackathon/langchain-2026/agent/runs/fee-cap-100k/kit.md`
- **live-1a25b81a silence**: 이미 본 공고(seen_before:  true)이며 중복 제출 건이므로 침묵합니다.
- **live-1a2603ad silence**: 이미 본 공고(중복 제출 건 )이므로 침묵합니다.
- **live-1a2603b1 silence**: 이미 본 공고(이미 제출/중복)이며 마감 변경 예외에도 해당하지 않음
- **live-new-seoul-idea recommend**: 자격 충족, 참가비 무료, 마감이 남아 있으며 적합도 90점(S등급)으로 추천 조건에 부합합니다.
  - kit: `/home/hatch/workspace/hackathon/langchain-2026/agent/runs/live-new-seoul-idea/kit.md`
