# Cosmetic Margin Guard

**An agentic compliance & unit-economics simulator for cosmetic launches — EU, US and Korea in one run.**

[![Static site](https://img.shields.io/badge/hosting-GitHub%20Pages-3ddc97)](https://oooz00.github.io/pickle/cosmetic-margin-guard/)
[![No dependencies](https://img.shields.io/badge/dependencies-0-74a9ff)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-f7bd5b)](LICENSE)
[![Built for Arbiter Hacks V1](https://img.shields.io/badge/Arbiter%20Hacks-V1-8fa3b6)](https://arbiter-hacks-v1.devpost.com/)

**Live demo → [oooz00.github.io/pickle/cosmetic-margin-guard](https://oooz00.github.io/pickle/cosmetic-margin-guard/)**

![Cosmetic Margin Guard dashboard](docs/screenshots/desktop.png)

---

## The problem

A cosmetics brand that wants to sell in Seoul, Europe and the US has to answer two questions that
are usually kept in different rooms:

1. **Can this formula legally be sold?** EU Regulation 1223/2009 (Annexes II–VI), US MoCRA and the
   OTC sunscreen monograph, and Korea's 화장품 안전기준 / 기능성화장품 rules each set different
   concentration limits — and the limit often depends on the **product type** (leave-on vs rinse-off,
   body lotion vs face cream) and on the **claim** you print on the front of the pack.
2. **Does it make money?** Ingredient percentages, packaging, yield loss, freight, duty, trade terms
   and compliance cost roll into a landed unit cost that has to survive a sell-in price.

In practice a formulator changes 0.3% retinol to 0.25% and nobody recalculates the margin; finance
prices a product and nobody notices that 0.3% retinol is *also* over Korea's functional limit. A
single number moves both answers, and the two answers are never looked at together.

## What it does

Cosmetic Margin Guard is a single-page, zero-install console where the formula, the regulation and the
money sit on the same screen:

- **Formula lab** — 39 real cosmetic ingredients with EU / US / KR limits and per-kg benchmarks;
  edit percentages and prices, or start from one of six realistic presets (barrier cream, retinol
  serum, SPF50+, salicylic cleanser, whitening ampoule, ZPT shampoo).
- **Three-agent pipeline** — Regulatory Checker → Margin & Tariff Calculator → Risk Auditor. Press
  *Run agent pipeline* and watch each agent's trace: the Annex entries it matched, the landed cost it
  built, and the launch verdict it reached.
- **Compliance matrix** — every ingredient × every market, with the applicable limit, the formula
  value, and the legal reference (e.g. `Annex III #376`, `21 CFR 352.10`, `기능성화장품 심사 규정 [별표 4]`).
- **Unit economics** — BOM → yield-adjusted ingredient cost → packaging and filling → freight → duty →
  clearance and compliance → **landed cost** → trade terms → **gross margin**, mark-up, break-even
  units and the sell-in price needed to hit a target margin. Sensitivity for ±10% price and +20%
  ingredient cost.
- **Market comparison** — the same formula priced for EU / US / KR side by side, with duty, trade
  terms, compliance cost, gross margin and the regulatory route (cosmetic vs OTC drug).
- **Findings & risk grade** — blockers first, each with the reason and the citation; a weighted
  A–E launch-risk score across regulatory, margin, claim and supply exposure. **A** is reserved for a
  formula that clears the market's rules *and* hits the margin target; a legal blocker caps the grade
  at **D**, two or more at **E**, because the product cannot be placed on the market at all.
- **Export** — a full JSON scenario and a Markdown launch brief, ready for a PIF pack, a supplier
  review or an investment memo.

Everything runs in the browser. No backend, no build step, no API keys, no paid services — which is
also why it can be judged in one click and archived as a static site.

## Screens

| Compliance matrix | Market comparison |
|---|---|
| ![Compliance matrix](docs/screenshots/compliance.png) | ![Market comparison](docs/screenshots/markets.png) |

| Findings & risk grade | Mobile |
|---|---|
| ![Findings](docs/screenshots/findings.png) | ![Mobile](docs/screenshots/mobile.png) |

## Architecture

```mermaid
flowchart LR
  F["Formula + claim<br/>+ product type"] --> A1
  P["Prices & batch<br/>assumptions"] --> A2
  D[("data/ingredients.json<br/>39 ingredients × 3 markets<br/>6 presets")] --> A1
  D --> A2
  A1["① Regulatory Checker<br/>limit lookup by market,<br/>product type and claim"] --> A3
  A2["② Margin & Tariff<br/>BOM → landed → GM → break-even"] --> A3
  A3["③ Risk Auditor<br/>blockers · claim route ·<br/>supply exposure · A–E grade"] --> R["Report<br/>JSON / Markdown"]
  R --> UI["Dashboard<br/>(vanilla JS, no deps)"]
```

- `data/ingredients.json` is the single source of truth (regulatory limits, references, benchmark
  prices, presets, market assumptions).
- `tools/validate_data.py` checks the dataset (every ingredient has all three markets, limits are in
  range, presets sum to 100%, no unknown ids) before anything ships.
- `tools/build_data_js.py` compiles the JSON into `data/ingredients.js` so `index.html` also works
  when opened straight from disk, where `fetch()` of local JSON is blocked.
- `assets/app.js` is the engine and the view: pure functions `computeScenario`, `checkMarket`,
  `buildFindings`, `assessRisk`, plus renderers. One dependency: none.

### The three agents

| Agent | What it actually computes | Why it is an "agent" |
|---|---|---|
| **Regulatory Checker** | For each ingredient × market × product type: prohibited / restricted / allowed, the effective limit, near-limit margin (85% threshold), claim-dependent limits, allergen labelling duties. | It selects the applicable rule from a knowledge base, applies the product-type override (e.g. salicylic acid 3% rinse-off hair vs 0.5% body lotion) and emits citations. |
| **Margin & Tariff Calculator** | Yield-adjusted BOM, packaging and filling, freight, duty on customs value, clearance, amortised compliance cost, trade terms, gross profit, GM%, mark-up, break-even units, required price for target margin. | It takes the other agents' context and produces the number the launch decision hangs on — per market. |
| **Risk Auditor** | Weighted A–E score: regulatory (45%), margin (30%), claim route (15%), supply concentration (10%); blockers first, with a recommended action. | It arbitrates between "legal", "profitable" and "provable", and refuses to call a launch clear while a blocker stands. |

The pipeline is **deterministic**: the same inputs always produce the same audit, so a judge (or a
regulator) can replay it. There is no LLM in the decision path — the "agentic" part is the
decomposition, the tool-like rule lookups, and the arbitration between competing constraints.

## The economics model

For a batch of `U` units at `m` mL (density 1.0 g/mL, so `U·m/1000` kg):

```
ingredient_cost_batch = Σ (pct_i / 100 · batch_kg · price_i)
bom_unit              = ingredient_cost_batch / U
ingredient_unit_eff   = bom_unit / (1 − yield_loss)
ex_works              = ingredient_unit_eff + packaging + filling_labour
landed_market         = (ex_works + freight) · (1 + duty) + clearance + compliance_cost / U
gross_profit_unit     = sell_in · (1 − trade_terms) − landed
gross_margin          = gross_profit_unit / sell_in
break_even_units      = fixed_launch_cost / gross_profit_unit
price_for_target      = landed / (1 − trade_terms − target_margin)
```

Market defaults (editable in `data/ingredients.json`):

| Market | Trade terms | VAT | Duty (default) | Compliance / launch | Route |
|---|---:|---:|---:|---:|---|
| EU | 15% | 20% | 0% (CN 3304 third-country duty, TARIC 2026) | $1,200 | Cosmetic: CPSR + PIF, CPNP |
| US | 20% | 0% | 10.5% (HTS 3304.99.50 general rate Free; ≈10.5% measured effective duty, US Census, 12 months to Oct 2026) | $900 | Cosmetic under MoCRA, **or OTC drug** for SPF/acne |
| KR | 12% | 10% | 8% (MFN; KORUS / EU-Korea FTA can be 0%) | $700 | Cosmetic, functional review for claims |

Trade terms are listing fees, promo co-op and returns on the brand's sell-in price. The retailer's own
margin sits between sell-in and shelf price and is deliberately **not** counted as a brand cost — a
distinction that changes the answer by 25 points of gross margin.

## Regulatory coverage

| Ingredient (selection) | EU | US | KR |
|---|---|---|---|
| Retinol | 0.3% RE leave-on/rinse-off, 0.05% RE body lotion + vitamin A label (Annex III #376, Reg. 2024/996) | no limit | ≤2,500 IU/g (0.25%) for the wrinkle claim |
| Salicylic acid | 2% / 0.5% body lotion / 3% rinse-off hair, not for under-3s (Annex III #98) | 0.5–2% as OTC acne drug | 0.5% acne functional, 2% rinse-off hair |
| BHT | 0.8% other, 0.1% toothpaste, 0.001% mouthwash (Annex III #325) | no limit | no specific limit recorded |
| Phenoxyethanol | 1% (Annex V #29) | no limit | 1% |
| MIT | rinse-off only, 0.0015% (Annex V #57) | no limit | rinse-off only, 0.0015% |
| Zinc pyrithione | **prohibited since 1 Mar 2022** (Annex II #1670, Reg. 2021/1902) | 0.3–2% OTC drug | 1% anti-dandruff shampoo |
| Hydroquinone | prohibited | not a cosmetic ingredient | prohibited |
| Alpha-arbutin | 2% face cream, 0.5% body lotion (Reg. 2024/996) | no limit | 2–5% whitening functional |
| Zinc oxide / TiO₂ | 25% as UV filter (Annex VI) | 25% OTC monograph | 25% |
| Niacinamide | no limit | no limit | 2–5% whitening functional |

The full table lives in `data/ingredients.json` with a note and a legal reference per market entry.
Sources are listed in `data/ingredients.json → meta.sources`; the dataset is a **curated snapshot**
(2026-12-09) and the app says so in the footer, in every export and in the findings.

## Quick start

```bash
git clone https://github.com/oooz00/pickle.git
cd cosmetic-margin-guard
# either just open the file…
open index.html
# …or serve it (same result, nicer for a projector)
python3 -m http.server 8080
```

Open <http://localhost:8080>. No install, no build.

After editing the dataset:

```bash
python3 tools/validate_data.py    # schema + preset + limit checks
python3 tools/build_data_js.py    # regenerate data/ingredients.js
```

## Deploy

This folder is a plain static site served by GitHub Pages from the `oooz00/pickle` repository
(`main` branch, `/` root). It lives at `/cosmetic-margin-guard/`:
**https://oooz00.github.io/pickle/cosmetic-margin-guard/** — all asset paths inside the folder are
relative, so no build step is needed. No CI, no environment variables, no secrets.

## Keyboard & UX notes

- `⌘/Ctrl + Enter` runs the pipeline.
- Presets load a full scenario (formula, product type, claim, market, batch economics).
- Every change recomputes the numbers live; the agent cards show *stale* until you re-run the audit.
- The draft is kept in `localStorage`; **Reset** restores the first preset.
- English is the default UI; **EN / 한국어** switches the whole console, including ingredient names.

## Limitations (stated on purpose)

- **Not legal advice.** Limits are a curated snapshot of EU/US/KR rules; amendments happen and the
  text of the regulation wins. Every finding carries its reference so a human can verify it.
- **Prices are benchmarks**, not quotes: replace them with supplier quotes before a real margin call.
- **Three markets** and a defined ingredient set (39). No CPSR authoring, CPNP submission, MoCRA
  listing, or PIF assembly — those stay human work.
- The US duty default reflects *measured* effective duty including additional measures; the HTS
  general rate on 3304.99.50 is Free. Confirm with a customs broker and the origin rule.
- Sunscreen and acne products are **drugs** in the US. The app flags the route change but does not
  replace monograph or NDA work.

## Roadmap

- [ ] Batch-level QC and stability cost lines
- [ ] CPNP / MoCRA listing checklists generated from the findings
- [ ] Supplier quote import (CSV) and multi-currency sell-in prices
- [ ] More markets (Japan, China NMPA, ASEAN) and the full Annex III/IV/V/VI dataset
- [ ] Shareable scenario links (currently: JSON export/import)

## Built for

**Arbiter Hacks V1** (General track, deadline 2026-12-21 14:00 KST) — free topic, public repository,
2–3 minute demo video. This project is the submission draft: the repo is public, the demo is a
recording of the live page, and the whole product is static so the judge can reproduce every number.

Built by a cosmetics FP&A planner who got tired of rebuilding the same margin sheet every time a
formulator changed a percentage.

## License

MIT — see [LICENSE](LICENSE).

---

## 한국어 요약

**Cosmetic Margin Guard**는 화장품 포뮬러 하나를 EU·미국·한국 규제와 원가·마진 양쪽에서 동시에
검토하는 브라우저 콘솔입니다. 원료 함량을 바꾸면 ① 규제 검토관이 국가별 한도(제품 유형·효능 표시에
따라 달라짐)를 대조하고, ② 마진·관세 계산기가 수율·포장·운임·관세·채널 수수료를 반영한 착지원가와
매출총이익률·손익분기·목표 마진 판매가를 계산하며, ③ 리스크 감사관이 차단 요인과 A–E 등급을 냅니다.
모든 판정에는 근거 조항이 붙고, JSON·Markdown 리포트로 내보낼 수 있습니다. 서버·유료 API·API 키가
필요 없어 GitHub Pages에서 바로 열립니다.
