# Submission pack

Everything the Devpost form asks for, ready to paste — plus the checks that decide whether this
repository is eligible at all.

## 0. Eligibility — read before submitting

Arbiter Hacks V1's overview page states, under **Who can participate**:

> Ages 13+ only · **Students only** · Companies/professional organizations excluded from participation

If the submitter is a full-time employee and not an enrolled student, confirm eligibility with the
organizer **before** recording the video or registering the project:

- organizer contact on the page: `aaryavlal12@gmail.com`
- deadline: **Dec 20, 2026, 9:00 PM PST = 12/21 (Mon) 14:00 KST**
- one submission per team, 1–4 people, one track only

The repository itself does not depend on this hackathon: the same build can be submitted to any
free-topic event (for example SLAY HACKS 2026 on 12/26, or Zyrelyx on 1/1) without changes.

## 1. Devpost fields

**Project name**

```
Cosmetic Margin Guard
```

**Tagline / elevator pitch (≤ 200 chars)**

```
A cosmetic formula checked against EU, US and Korean rules and priced to a landed unit cost in one run — three agents, one audit, no API keys.
```

**Track**

```
General
```

**Built with**

```
javascript, html, css, json, github-pages, vanilla-js, no-dependencies, regulatory-tech, cosmetics, unit-economics, multi-agent
```

**Repository**

```
https://github.com/oooz00/pickle/tree/main/cosmetic-margin-guard
```

**Live demo**

```
https://oooz00.github.io/pickle/cosmetic-margin-guard/
```

**Demo video**

```
(paste the unlisted YouTube / Vimeo link after recording — see docs/DEMO_SCRIPT.md)
```

## 2. Written description (paste-ready)

> **What it does**
>
> Cosmetic Margin Guard is a browser console that answers two questions about the same cosmetic
> formula at the same time: can it be sold legally in the EU, the US and Korea, and does it make
> money?
>
> You edit a formula — either from six realistic presets or ingredient by ingredient — and press *Run
> agent pipeline*. Three cooperating agents work on it:
>
> 1. **Regulatory Checker** matches every ingredient against EU Regulation 1223/2009 (Annexes II, III,
>    V, VI), the US FD&C Act as amended by MoCRA plus the OTC sunscreen monograph, and Korea's
>    화장품 안전기준 and 기능성화장품 rules. Limits are resolved by product type and by the claim on the
>    pack — salicylic acid is 3% in a rinse-off hair product, 2% in a face wash and 0.5% in a body
>    lotion; retinol is 0.3% in the EU for a serum but 0.05% in a body lotion; zinc pyrithione has been
>    prohibited in the EU since March 2022. Every finding cites the article it came from.
> 2. **Margin & Tariff Calculator** turns percentages into money: yield-adjusted BOM, packaging,
>    filling, freight, duty on the customs value, clearance, amortised compliance cost, trade terms,
>    gross margin, mark-up, break-even units and the sell-in price required to hit a target margin —
>    per market.
> 3. **Risk Auditor** weighs regulatory (45%), margin (30%), claim route (15%) and supply
>    concentration (10%) into an A–E launch grade, blockers first, with the recommended action.
>
> The result is an audit you can export as JSON or as a Markdown launch brief.
>
> **How we built it**
>
> No framework, no backend, no paid API — the whole product is `index.html`, one stylesheet and one
> JavaScript module, published as a static site on GitHub Pages. The regulatory knowledge lives in a
> single JSON dataset (39 ingredients × 3 markets × product-type-specific limits, with references and
> indicative prices), validated by a Python script and compiled to a JS wrapper so the page also works
> when opened from disk. The engine is deterministic: the same inputs always produce the same audit,
> so a judge can replay any number. The three agents are rule engines chained together — the
> "agentic" part is the decomposition, the rule lookups and the arbitration between
> legal, profitable and provable.
>
> **Challenges we ran into**
>
> The hard part was not the UI, it was modelling the *same* ingredient differently in three
> jurisdictions and in two product types. We rebuilt the limit table around "which limit applies to
> this ingredient, in this product type, under this claim" rather than a single max percentage — that
> is where most real formulation mistakes happen. The second was the finance model: counting the
> retailer's margin as a brand cost double-counts 25 points of gross margin, so trade terms are
> modelled separately from sell-in price.
>
> **What we learned**
>
> A compliance tool that stops at "you are over the limit" is only half useful; a margin tool that
> ignores the regulation is dangerous. Putting them in one loop makes the trade-off visible — for
> example, that dropping retinol from 0.3% to 0.25% to clear Korea costs 6% of the ingredient budget
> but keeps a 61% gross margin.
>
> **What's next**
>
> Batch-level QC and stability costs, CPNP/MoCRA listing checklists generated from the findings,
> supplier quote import, and more markets (Japan, China NMPA, ASEAN) with the full Annex dataset.

## 3. Screenshots for the gallery

| File | Use |
|---|---|
| `docs/screenshots/desktop.png` | Devpost thumbnail (dashboard, default preset) |
| `docs/screenshots/audit.png` | Pipeline after a run (agent traces) |
| `docs/screenshots/compliance.png` | Retinol in Korea — the blocker case |
| `docs/screenshots/markets.png` | EU / US / KR margin comparison |
| `docs/screenshots/findings.png` | Risk grade and findings list |
| `docs/screenshots/mobile.png` | Mobile layout |

## 4. Pre-submission checklist

- [ ] Eligibility confirmed with the organizer (see §0)
- [ ] Repository is public and the Pages URL opens with no console errors
- [ ] `python3 tools/validate_data.py` passes
- [ ] Demo video recorded at 2:00–2:59, uploaded unlisted, link works in an incognito window
- [ ] Video shows the working product end-to-end (rules require the project working, not slides)
- [ ] Devpost project description pasted, built-with tags added, screenshots uploaded
- [ ] Track set to **General** (only one track allowed)
- [ ] Submitted before **12/21 (Mon) 14:00 KST** — late submissions are not judged
- [ ] Optional: add the video link to the README demo line and commit

## 5. What is deliberately *not* claimed

- Not legal advice; the dataset is a snapshot and every finding carries its source so a human can
  verify it.
- Ingredient prices are benchmarks, not quotes.
- No CPSR authoring, CPNP submission or MoCRA listing automation.
- The US duty default is the *measured effective* rate (≈10.5%, US Census, 12 months to Oct 2026);
  the HTS general rate on 3304.99.50 is Free and origin rules apply.
