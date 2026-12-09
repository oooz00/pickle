# Demo video script — 2:30

Recording target: **1920×1080, browser at 100–110% zoom, 60 fps if possible.** Open
`https://oooz00.github.io/pickle/cosmetic-margin-guard/` in a clean window (no bookmarks bar, no other tabs).
Keep the pointer still while numbers change — the movement is the story.

| # | Time | On screen | Narration (EN) |
|---|---|---|---|
| 1 | 0:00–0:15 | Hero + KPI row, page loaded | "A cosmetics brand shipping to Europe, the US and Korea has to answer two questions at once: can we legally sell this formula, and does it make money? Today those live in two different rooms." |
| 2 | 0:15–0:30 | Point at the Formula lab and the agent pipeline | "This is Cosmetic Margin Guard. One formula, three agents, three markets — and every number below comes from the same source of truth." |
| 3 | 0:30–0:50 | Click **Barrier Repair Cream**, then **Run agent pipeline**; let the log animate | "I load a 50 mL barrier cream. The Regulatory Checker matches 17 ingredients against EU Annexes, US rules and Korea's safety standard; the Margin agent builds the landed cost; the Risk Auditor grades the launch." |
| 4 | 0:50–1:10 | Scroll to Compliance matrix; hover a KR niacinamide cell | "Here is the matrix. Niacinamide is unrestricted in Europe, but in Korea it is a functional ingredient between 2 and 5 percent — this one sits at 4, close to the line. Every cell carries the article it came from." |
| 5 | 1:10–1:35 | Switch to Unit economics | "On the money side: 34 cents of ingredients, 72 cents of packaging, duty, clearance, compliance — a landed cost of two dollars and eight. At a six-sixty sell-in and 12 percent trade terms, that is 56 percent gross margin, just above the 55 percent target, and break-even at 1.6 batches." |
| 6 | 1:35–1:55 | Switch to Market compare | "The same formula in all three markets: 53 in Europe, 47 in the US after duty, 56 in Korea. The tool names the best market and the price each one needs to hit target." |
| 7 | 1:55–2:15 | Click **Retinol 0.3 Night Serum**, set market to **KR**, open Compliance | "Now the failure case. Retinol at 0.3 percent is exactly at the EU limit — but over Korea's 2,500 IU per gram. One click, and a blocker appears with the article, the formula value and the limit. The risk grade drops, and the launch is stopped before the batch is made." |
| 8 | 2:15–2:25 | Click **Export Markdown**; show the downloaded brief briefly | "Every audit exports as JSON or a Markdown launch brief — enough to hand to a formulator, a supplier or an investor." |
| 9 | 2:25–2:30 | Back to the top, KPI row | "Static, offline, deterministic — no API keys, no backend. Cosmetic Margin Guard. Thank you." |

## Korean narration (same beats)

1. 화장품을 유럽·미국·한국에 동시에 팔려면 두 질문에 답해야 합니다. 이 포뮬러를 합법적으로 팔 수 있는가, 그리고 돈이 남는가. 지금은 이 두 답이 서로 다른 방에 있습니다.
2. Cosmetic Margin Guard입니다. 포뮬러 하나, 에이전트 셋, 시장 셋 — 화면의 모든 숫자는 같은 데이터에서 나옵니다.
3. 50mL 배리어 크림을 불러옵니다. 규제 검토관이 원료 17종을 EU 별표·미국 규정·한국 안전기준과 대조하고, 마진 계산기가 착지원가를 만들고, 리스크 감사관이 출시 등급을 냅니다.
4. 적합성 매트릭스입니다. 나이아신아마이드는 EU에서는 제한이 없지만 한국에서는 2~5% 기능성 원료입니다. 지금 4%로 한도에 가깝습니다. 모든 칸에 근거 조항이 붙습니다.
5. 원가 쪽입니다. 원료 0.34달러, 포장 0.72달러, 관세·통관·인증까지 더하면 착지원가 2.08달러. 판매가 6.60달러, 채널 수수료 12%면 매출총이익률 56%로 목표 55%를 살짝 넘고, 손익분기는 1.6배치입니다.
6. 같은 포뮬러를 세 시장에서 비교합니다. 유럽 53%, 관세 반영한 미국 47%, 한국 56%. 어느 시장이 가장 남는지, 목표 마진에 필요한 판매가가 얼마인지 바로 나옵니다.
7. 실패 사례입니다. 레티놀 0.3%는 EU 한도에는 딱 맞지만 한국 2,500IU/g은 넘습니다. 클릭 한 번에 근거 조항과 함께 차단 요인이 뜨고, 등급이 떨어지며, 배치를 만들기 전에 출시가 멈춥니다.
8. 모든 판정은 JSON과 Markdown 브리프로 내보낼 수 있습니다. 제형 연구원, 공급사, 투자자에게 그대로 전달할 수 있는 형태입니다.
9. 정적·오프라인·결정론적입니다. API 키도 서버도 없습니다. Cosmetic Margin Guard였습니다.

## Recording checklist

- [ ] Reset the scenario (top-right **Reset**) before recording so the first frame is the barrier cream.
- [ ] Pre-load the page once so fonts and localStorage are warm; then Reset.
- [ ] Record in one take; the pipeline animation is ~5 s, do not cut mid-animation.
- [ ] Upload to YouTube as **Unlisted** (Vimeo also accepted), title `Cosmetic Margin Guard — compliance × unit economics for cosmetics`.
- [ ] Paste the link into the Devpost submission and into the README's demo line.
- [ ] Keep the video under 3:00 — the rules cap it at 2–3 minutes.
