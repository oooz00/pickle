/* Cosmetic Margin Guard — deterministic agent pipeline & UI
 * No frameworks, no network calls, no external APIs. Everything runs in the browser.
 */
(function () {
  'use strict';

  var DATA = window.CMG_DATA;
  if (!DATA) {
    document.body.innerHTML = '<p style="padding:40px;font-family:sans-serif;color:#fff">Dataset missing: data/ingredients.js</p>';
    return;
  }

  var ING = {};
  DATA.ingredients.forEach(function (i) { ING[i.id] = i; });
  var MK = {};
  DATA.markets.forEach(function (m) { MK[m.id] = m; });
  var PROD = {};
  DATA.productTypes.forEach(function (p) { PROD[p.id] = p; });
  var PRESETS = {};
  DATA.presets.forEach(function (p) { PRESETS[p.id] = p; });

  /* ------------------------------------------------------------------ i18n */
  var I18N = {
    en: {
      brandSub: 'Compliance × unit economics, before you launch',
      run: 'Run agent pipeline',
      eyebrow: 'Demo console · 100% in browser · no API keys',
      heroTitle: 'Will this formula survive Brussels, Washington and Seoul — and still make money?',
      heroSub: 'Three cooperating agents check every ingredient against EU, US and Korean rules, price the batch down to a landed unit cost, and flag the risks that would stop a launch. Change one number and watch the whole case move.',
      dataset: 'Dataset', model: 'Model', modelV: 'BOM → duty → landed → GM → break-even',
      audit: 'Audit', auditV: 'Deterministic, exportable report',
      kpiBom: 'BOM / unit', kpiLanded: 'Landed / unit', kpiGm: 'Gross margin', kpiBe: 'Break-even', kpiRisk: 'Launch risk',
      formulaTitle: 'Formula lab', reset: 'Reset',
      productType: 'Product type', claim: 'Front-of-pack claim', market: 'Reference market', fill: 'Fill size (mL)',
      thIngredient: 'Ingredient', thPct: '% w/w', thPrice: '$/kg', thCost: '$/unit', thCheck: 'Check',
      total: 'Total', add: '+ Add',
      formulaHint: 'Percentages are w/w of the finished product. Click a preset to load a realistic case.',
      pipelineTitle: 'Agent pipeline', idle: 'Idle',
      agentReg: 'Regulatory Checker', agentRegSub: 'Annex II/III/V/VI · MoCRA · MFDS limits',
      agentMargin: 'Margin & Tariff Calculator', agentMarginSub: 'BOM · duty · landed cost · break-even',
      agentRisk: 'Risk Auditor', agentRiskSub: 'Blockers · claim route · supply exposure',
      agentIdle: 'Waiting for input…',
      dirty: 'Inputs changed — re-run the pipeline to refresh findings.', rerun: 'Re-run',
      economicsTitle: 'Batch & channel assumptions',
      unitsPerBatch: 'Units / batch', packaging: 'Packaging / unit ($)', conversion: 'Filling / labour / unit ($)',
      yieldLoss: 'Yield loss (%)', freight: 'Freight / unit ($)', clearance: 'Clearance / unit ($)',
      sellIn: 'Sell-in price / unit ($, ex-VAT)', targetMargin: 'Target gross margin (%)', fixedCosts: 'Fixed launch cost ($)',
      ecoHint: 'Trade terms, duty and compliance cost come from the market card and are applied per unit.',
      tabCompliance: 'Compliance', tabEconomics: 'Unit economics', tabMarkets: 'Market compare', tabFindings: 'Findings',
      exportMd: 'Export Markdown', exportJson: 'Export JSON',
      footerNote: 'Cosmetic Margin Guard is a planning aid, not legal advice. Limits are a curated snapshot (EU 1223/2009 as amended, US MoCRA / 21 CFR, Korean 화장품 안전기준) — verify against the official text before filing. Ingredient prices are indicative benchmarks and editable.'
    },
    ko: {
      brandSub: '출시 전에 규제와 원가를 한 번에',
      run: '에이전트 실행',
      eyebrow: '데모 콘솔 · 브라우저에서 바로 · API 키 없음',
      heroTitle: '이 포뮬러는 브뤼셀·워싱턴·서울을 통과하고, 남는 돈이 있을까요?',
      heroSub: '세 에이전트가 모든 원료를 EU·미국·한국 규제와 대조하고, 배치 원가를 착지 원가까지 계산해 출시를 막는 리스크를 짚어냅니다. 숫자 하나를 바꾸면 판단 전체가 다시 계산됩니다.',
      dataset: '데이터셋', model: '모델', modelV: 'BOM → 관세 → 착지원가 → 매출총이익 → 손익분기',
      audit: '감사', auditV: '결정론적 · 리포트 내보내기',
      kpiBom: 'BOM/개', kpiLanded: '착지원가/개', kpiGm: '매출총이익률', kpiBe: '손익분기', kpiRisk: '출시 리스크',
      formulaTitle: '포뮬러 랩', reset: '초기화',
      productType: '제품 유형', claim: '전면 표시 효능', market: '기준 시장', fill: '용량 (mL)',
      thIngredient: '원료', thPct: '% w/w', thPrice: '$/kg', thCost: '$/개', thCheck: '점검',
      total: '합계', add: '+ 추가',
      formulaHint: '함량은 완제품 기준 w/w입니다. 프리셋을 누르면 실제 사례가 로드됩니다.',
      pipelineTitle: '에이전트 파이프라인', idle: '대기',
      agentReg: '규제 검토관', agentRegSub: 'Annex II/III/V/VI · MoCRA · 식약처 한도',
      agentMargin: '마진·관세 계산기', agentMarginSub: 'BOM · 관세 · 착지원가 · 손익분기',
      agentRisk: '리스크 감사관', agentRiskSub: '차단 요인 · 효능 경로 · 공급 노출',
      agentIdle: '입력을 기다리는 중…',
      dirty: '입력이 바뀌었습니다 — 다시 실행해 판정을 갱신하세요.', rerun: '재실행',
      economicsTitle: '배치·채널 가정',
      unitsPerBatch: '배치당 생산량(개)', packaging: '포장비/개($)', conversion: '충전·노무/개($)',
      yieldLoss: '수율 손실(%)', freight: '운임/개($)', clearance: '통관/개($)',
      sellIn: '판매가/개($, 부가세 제외)', targetMargin: '목표 매출총이익률(%)', fixedCosts: '출시 고정비($)',
      ecoHint: '채널 수수료·관세·인증비는 시장 카드 값이 개당으로 반영됩니다.',
      tabCompliance: '규제 적합성', tabEconomics: '단위 경제성', tabMarkets: '시장 비교', tabFindings: '판정',
      exportMd: 'Markdown 내보내기', exportJson: 'JSON 내보내기',
      footerNote: 'Cosmetic Margin Guard는 기획 보조 도구이며 법률 자문이 아닙니다. 한도는 큐레이션한 스냅샷(EU 1223/2009 개정판, 미국 MoCRA·21 CFR, 한국 화장품 안전기준)이므로 제출 전 공식 원문으로 확인하세요. 원료 단가는 참고 시세이며 수정할 수 있습니다.'
    }
  };

  var lang = 'en';
  function t(key) { return (I18N[lang] && I18N[lang][key]) || I18N.en[key] || key; }
  function L(en, ko) { return lang === 'ko' ? ko : en; }

  /* ---------------------------------------------------------------- helpers */
  function el(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function usd(v, d) {
    if (v == null || !isFinite(v)) return '—';
    d = d == null ? 2 : d;
    return '$' + v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  }
  function pct(v, d) { return (v == null || !isFinite(v)) ? '—' : v.toFixed(d == null ? 1 : d) + '%'; }
  function num(v, d) { return (v == null || !isFinite(v)) ? '—' : v.toLocaleString('en-US', { maximumFractionDigits: d == null ? 0 : d }); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  /* ------------------------------------------------------------------ state */
  var app = {
    presetId: 'barrier-cream',
    productType: 'leaveOnFace',
    claim: 'whitening',
    market: 'kr',
    fillMl: 50,
    formula: [],
    prices: {},
    eco: {},
    tab: 'compliance',
    ran: false,
    dirty: false,
    logs: { reg: [], margin: [], risk: [] },
    agentState: { reg: 'idle', margin: 'idle', risk: 'idle' },
    running: false
  };

  function priceOf(id) {
    if (Object.prototype.hasOwnProperty.call(app.prices, id)) return app.prices[id];
    return ING[id] ? ING[id].price : 0;
  }

  function loadPreset(id, keepMarket) {
    var p = PRESETS[id];
    if (!p) return;
    app.presetId = id;
    app.productType = p.productType;
    app.claim = p.claim;
    if (!keepMarket) app.market = p.market || 'kr';
    app.fillMl = p.fillMl;
    app.formula = p.formula.map(function (f) { return { id: f.id, pct: f.pct }; });
    app.eco = {
      unitsPerBatch: p.economics.unitsPerBatch,
      packaging: p.economics.packaging,
      conversion: p.economics.conversion,
      yieldLossPct: p.economics.yieldLossPct,
      freightPerUnit: p.economics.freightPerUnit,
      clearancePerUnit: p.economics.clearancePerUnit,
      sellInPrice: p.economics.sellInPrice,
      targetMarginPct: p.economics.targetMarginPct,
      fixedCosts: p.economics.fixedCosts
    };
    app.prices = {};
    app.ran = false;
    app.dirty = false;
    app.logs = { reg: [], margin: [], risk: [] };
    app.agentState = { reg: 'idle', margin: 'idle', risk: 'idle' };
  }

  /* ---------------------------------------------------------------- engine */
  function limitFor(md, pt) {
    if (!md || !md.limits) return null;
    var Lm = md.limits;
    if (pt.id === 'bodyLotion' && typeof Lm.bodyLotion === 'number') return Lm.bodyLotion;
    if (pt.id === 'hairRinseOff' && typeof Lm.hairRinseOff === 'number') return Lm.hairRinseOff;
    if (pt.rinseOff && typeof Lm.rinseOff === 'number') return Lm.rinseOff;
    if (typeof Lm.generic === 'number') return Lm.generic;
    return null;
  }

  function claimApplies(ing) {
    if (app.claim === 'none') return false;
    return !!(ing.claims && ing.claims[app.claim]);
  }

  function checkMarket(ing, p, marketId) {
    var md = ing.markets ? ing.markets[marketId] : null;
    if (!md) return { level: 'na', note: '', ref: '' };
    if (md.status === 'prohibited') {
      return { level: 'bad', limit: null, prohibited: true, note: md.note || '', ref: md.ref || '' };
    }
    if (md.claimOnly && !claimApplies(ing)) {
      return { level: 'ok', limit: null, note: md.note || '', ref: md.ref || '', claimOnly: true };
    }
    var lim = limitFor(md, PROD[app.productType]);
    if (lim != null && lim >= 100) lim = null; // entry has no real concentration cap
    if (lim == null) return { level: 'ok', limit: null, note: md.note || '', ref: md.ref || '' };
    if (lim === 0) return { level: 'bad', limit: 0, note: md.note || '', ref: md.ref || '' };
    if (p > lim + 1e-9) return { level: 'bad', limit: lim, note: md.note || '', ref: md.ref || '' };
    if (p >= lim * 0.85) return { level: 'warn', limit: lim, note: md.note || '', ref: md.ref || '' };
    return { level: 'ok', limit: lim, note: md.note || '', ref: md.ref || '' };
  }

  function computeScenario() {
    var units = Math.max(1, Number(app.eco.unitsPerBatch) || 1);
    var batchKg = units * Number(app.fillMl) / 1000; // density 1.0 g/mL
    var lines = [];
    var totalPct = 0;
    var bomPerBatch = 0;

    app.formula.forEach(function (f) {
      var ing = ING[f.id];
      if (!ing) return;
      var price = priceOf(f.id);
      var kg = batchKg * (Number(f.pct) || 0) / 100;
      var cost = kg * price;
      totalPct += Number(f.pct) || 0;
      bomPerBatch += cost;
      lines.push({ id: f.id, ing: ing, pct: Number(f.pct) || 0, price: price, kg: kg, cost: cost, perUnit: cost / units, checks: {} });
    });

    var yl = clamp(Number(app.eco.yieldLossPct) || 0, 0, 50) / 100;
    var bomPerUnit = bomPerBatch / units;
    var ingPerUnit = bomPerUnit / (1 - yl);
    var pack = Number(app.eco.packaging) || 0;
    var conv = Number(app.eco.conversion) || 0;
    var exWorks = ingPerUnit + pack + conv;
    var sellIn = Number(app.eco.sellInPrice) || 0;
    var target = Number(app.eco.targetMarginPct) || 0;
    for (var li = 0; li < lines.length; li++) { lines[li].checks = {}; }

    var markets = DATA.markets.map(function (m) {
      var freight = Number(app.eco.freightPerUnit) || 0;
      var customsValue = exWorks + freight;
      var duty = customsValue * (m.duty || 0);
      var compliance = (m.complianceCost || 0) / units;
      var clearance = Number(app.eco.clearancePerUnit) || 0;
      var landed = customsValue + duty + clearance + compliance;
      var trade = sellIn * (m.tradeTerms || 0);
      var netRevenue = sellIn - trade;
      var gp = netRevenue - landed;
      var gm = sellIn > 0 ? (gp / sellIn) * 100 : 0;
      var markup = landed > 0 ? netRevenue / landed : 0;
      var fixed = Number(app.eco.fixedCosts) || 0;
      var be = gp > 0 ? Math.ceil(fixed / gp) : null;
      var denom = 1 - (m.tradeTerms || 0) - target / 100;
      var req = denom > 0.01 ? landed / denom : null;
      return {
        id: m.id, m: m, customsValue: customsValue, duty: duty, compliance: compliance, clearance: clearance,
        landed: landed, trade: trade, netRevenue: netRevenue, gp: gp, gm: gm, markup: markup,
        be: be, reqPrice: req, gap: req == null ? null : req - sellIn, units: units
      };
    });

    // per-market per-line checks
    lines.forEach(function (line) {
      DATA.markets.forEach(function (m) {
        line.checks[m.id] = checkMarket(line.ing, line.pct, m.id);
      });
    });

    var ref = markets.filter(function (x) { return x.id === app.market; })[0] || markets[0];
    lines.forEach(function (line) {
      line.share = ref.landed > 0 ? (line.perUnit / ref.landed) * 100 : 0;
    });
    var ranked = lines.slice().sort(function (a, b) { return b.perUnit - a.perUnit; });

    return {
      lines: lines, totalPct: totalPct, batchKg: batchKg, units: units,
      bomPerBatch: bomPerBatch, bomPerUnit: bomPerUnit, ingPerUnit: ingPerUnit,
      packaging: pack, conversion: conv, exWorks: exWorks, sellIn: sellIn,
      markets: markets, ref: ref, ranked: ranked,
      top: ranked[0] || null,
      volatileShare: lines.filter(function (l) { return l.ing.volatile; }).reduce(function (s, l) { return s + l.share; }, 0)
    };
  }

  function regulatorCounts(scn) {
    var out = {};
    DATA.markets.forEach(function (m) {
      var b = 0, w = 0;
      scn.lines.forEach(function (line) {
        var c = line.checks[m.id];
        if (c.level === 'bad') b++;
        else if (c.level === 'warn') w++;
      });
      out[m.id] = { blockers: b, warnings: w, score: Math.min(100, b * 40 + w * 10) };
    });
    return out;
  }

  function claimAudit(scn) {
    var res = { findings: [], score: 0 };
    if (app.claim === 'none') return res;
    var label = (DATA.claims.filter(function (c) { return c.id === app.claim; })[0] || {}).name || app.claim;

    if (app.market === 'kr') {
      var supported = scn.lines.filter(function (l) {
        var c = l.ing.claims && l.ing.claims[app.claim] && l.ing.claims[app.claim].kr;
        return !!c;
      });
      if (!supported.length) {
        res.score += 30;
        res.findings.push({
          severity: 'warn', market: 'kr',
          title: L('No listed functional ingredient supports this claim in Korea',
            '한국에서 이 효능을 뒷받침하는 고시 원료가 없습니다'),
          body: L('Korean functional claims for ' + label + ' need an ingredient at its listed level (e.g. niacinamide 2–5%, retinol ≤2,500 IU/g, adenosine 0.04%). Add one, or drop the claim and sell it as a basic cosmetic.',
            label + ' 효능을 표시하려면 고시 원료를 고시 함량으로 넣어야 합니다(예: 나이아신아마이드 2~5%, 레티놀 2,500IU/g 이하, 아데노신 0.04%). 원료를 넣거나 효능 표시를 포기하고 일반 화장품으로 판매하세요.'),
          meta: 'MFDS · 기능성화장품 심사에 관한 규정'
        });
      } else {
        supported.forEach(function (l) {
          var band = l.ing.claims[app.claim].kr;
          if (l.pct < band.min - 1e-9 || l.pct > band.max + 1e-9) {
            res.score += 18;
            res.findings.push({
              severity: 'warn', market: 'kr',
              title: l.ing.inci + ' is outside the functional band (' + band.min + '–' + band.max + '%)',
              body: L('At ' + pct(l.pct, 2) + ' the product cannot use the ' + label + ' functional claim on this ingredient. Adjust to the band or plan a 별규/심사 route.',
                pct(l.pct, 2) + '에서는 이 원료로 ' + label + ' 기능성 표시를 할 수 없습니다. 고시 함량에 맞추거나 별규·심사 경로를 검토하세요.'),
              meta: 'MFDS · ' + l.ing.inci
            });
          }
        });
      }
      if (app.claim === 'acne' && !PROD[app.productType].rinseOff) {
        res.score += 10;
        res.findings.push({
          severity: 'warn', market: 'kr',
          title: L('Acne claim is limited to rinse-off products in Korea', '여드름성 효능은 한국에서 씻어내는 제품만 가능합니다'),
          body: L('Change the product type to a cleanser, or switch the claim to "soothing".', '제품 유형을 클렌저로 바꾸거나 효능을 "진정"으로 바꾸세요.'),
          meta: 'MFDS · 기능성화장품 범위'
        });
      }
    }

    if (app.market === 'us' && (app.claim === 'uv' || app.claim === 'acne' || app.claim === 'dandruff')) {
      res.score += 70;
      res.findings.push({
        severity: 'warn', market: 'us',
        title: L('In the US this is a drug, not a cosmetic', '미국에서 이 제품은 화장품이 아니라 의약품입니다'),
        body: L('Sunscreen and acne claims fall under the OTC monograph (21 CFR 352 / 333): drug facts label, active-ingredient limits and FDA listing. MoCRA cosmetics registration alone will not cover it.',
          '선스크린·여드름 효능은 OTC 모노그래프(21 CFR 352 / 333) 대상입니다: Drug Facts 라벨, 유효성분 한도, FDA 등록이 필요합니다. MoCRA 화장품 등록만으로는 부족합니다.'),
        meta: 'FDA · OTC monograph'
      });
    }

    if (app.claim === 'uv' || app.claim === 'dandruff') {
      var supported = scn.lines.filter(function (l) {
        return !!(l.ing.claims && l.ing.claims[app.claim]);
      });
      if (!supported.length) {
        res.score += 35;
        res.findings.push({
          severity: 'warn', market: app.market,
          title: app.claim === 'uv'
            ? L('No authorised UV filter supports an SPF claim', 'SPF 효능을 뒷받침할 자외선차단 성분이 없습니다')
            : L('No anti-dandruff active supports this claim', '비듬 효능을 뒷받침할 유효 성분이 없습니다'),
          body: app.claim === 'uv'
            ? L('Add zinc oxide, titanium dioxide or an organic filter within its limit — and in the US the product becomes an OTC drug.', '징크옥사이드·티타늄디옥사이드 또는 유기 자외선차단제를 한도 내로 넣으세요. 미국에서는 이때 OTC 의약품이 됩니다.')
            : L('Add an active such as zinc pyrithione (1% KR, 0.3–2% US drug, prohibited in the EU) or drop the claim.', '징크피리치온(한국 1%, 미국 의약품 0.3~2%, EU 금지) 같은 유효 성분을 넣거나 효능 표시를 빼세요.'),
          meta: L('Claim substantiation', '효능 입증')
        });
      }
    }

    if (app.market === 'eu' && app.claim === 'acne') {
      res.score += 15;
      res.findings.push({
        severity: 'info', market: 'eu',
        title: L('"Acne" can read as a medicinal claim in the EU', 'EU에서 "여드름"은 의약품 효능으로 해석될 수 있습니다'),
        body: L('Keep the wording cosmetic ("imperfection-prone skin") unless the product is authorised as a medicine.', '의약품 허가가 아니라면 "트러블이 생기기 쉬운 피부"처럼 화장품 표현으로 유지하세요.'),
        meta: 'EU · Regulation 1223/2009 Art. 20'
      });
    }
    return res;
  }

  function buildFindings(scn) {
    var counts = regulatorCounts(scn);
    var out = [];

    DATA.markets.forEach(function (m) {
      scn.lines.forEach(function (line) {
        var c = line.checks[m.id];
        if (c.level === 'bad') {
          var ttl;
          if (c.prohibited) {
            ttl = line.ing.inci + L(' is prohibited in ' + m.name, ' — ' + m.name + ' 사용 금지 원료입니다');
          } else if (c.limit === 0) {
            ttl = line.ing.inci + L(' is not permitted in this product type in ' + m.name, ' — ' + m.name + '에서 이 제품 유형에는 사용할 수 없습니다');
          } else {
            ttl = line.ing.inci + L(' exceeds the ' + m.name + ' limit', ' — ' + m.name + ' 한도 초과');
          }
          out.push({
            severity: 'blocker', market: m.id, ingredient: line.ing.inci,
            title: ttl,
            body: L(
              'Formula ' + pct(line.pct, 3) + (c.limit != null ? ' vs max ' + c.limit + '%' : '') + '. ' + c.note,
              '배합 ' + pct(line.pct, 3) + (c.limit != null ? ' / 한도 ' + c.limit + '%' : '') + '. ' + c.note),
            meta: (c.ref || L('Regulatory check', '규제 검토'))
          });
        } else if (c.level === 'warn') {
          out.push({
            severity: 'warn', market: m.id, ingredient: line.ing.inci,
            title: line.ing.inci + L(' is close to the ' + m.name + ' limit', ' — ' + m.name + ' 한도에 근접'),
            body: L('Formula ' + pct(line.pct, 3) + ' vs max ' + c.limit + '%. Batch variation or a claim change can push this over the line.',
              '배합 ' + pct(line.pct, 3) + ' / 한도 ' + c.limit + '%. 배치 편차나 효능 변경으로 한도를 넘을 수 있습니다.'),
            meta: (c.ref || L('Regulatory check', '규제 검토'))
          });
        }
      });
    });

    // packaging-required allergen note
    var allergens = scn.lines.filter(function (l) { return l.ing.allergen; });
    var hasFragrance = scn.lines.some(function (l) { return l.ing.category === 'Fragrance'; });
    if (allergens.length) {
      out.push({
        severity: 'info', market: 'eu',
        title: L('Allergen labelling applies', '알레르기 유발성분 표시 의무'),
        body: L('Declare ' + allergens.map(function (a) { return a.ing.inci; }).join(', ') + ' on the label above 0.001% (leave-on) / 0.01% (rinse-off) in the EU; Korea uses the same 26-name list.',
          'EU에서는 0.001%(리브온)/0.01%(린스오프) 초과 시 ' + allergens.map(function (a) { return a.ing.inci; }).join(', ') + '를 표시해야 합니다. 한국도 동일한 26종 목록을 씁니다.'),
        meta: 'EU Annex III · KR 알레르기 유발성분 표시'
      });
    } else if (hasFragrance) {
      out.push({
        severity: 'info', market: 'eu',
        title: L('Check the fragrance compound for declarable allergens', '향료의 알레르기 유발성분을 확인하세요'),
        body: L('A "Parfum" entry hides its components; the supplier must document the 26 declarable allergens. US MoCRA fragrance-allergen disclosure is in rulemaking.',
          '"Parfum" 표기에는 조성이 드러나지 않습니다. 공급사에서 26종 알레르기 유발성분 내역을 받아야 합니다. 미국 MoCRA의 향료 알레르겐 공개 규칙도 진행 중입니다.'),
        meta: 'EU Annex III · MoCRA §609'
      });
    }

    // margin findings per market
    [scn.ref].forEach(function (mm) {
      var target = Number(app.eco.targetMarginPct) || 0;
      if (mm.gm < 0) {
        out.push({
          severity: 'blocker', market: mm.id,
          title: L('Negative gross margin in ' + mm.m.name, mm.m.name + ' 매출총이익률 마이너스'),
          body: L('Landed ' + usd(mm.landed) + ' against a net revenue of ' + usd(mm.netRevenue) + ' per unit. At this price every unit sold loses ' + usd(-mm.gp) + '.',
            '착지원가 ' + usd(mm.landed) + ', 개당 순매출 ' + usd(mm.netRevenue) + '. 이 가격이면 팔수록 개당 ' + usd(-mm.gp) + '씩 손실입니다.'),
          meta: L('Unit economics', '단위 경제성')
        });
      } else if (mm.gm < target) {
        out.push({
          severity: 'warn', market: mm.id,
          title: L('Gross margin misses the target in ' + mm.m.name, mm.m.name + ' 목표 매출총이익률 미달'),
          body: (function () {
            var cut = Math.max(0, mm.landed - mm.netRevenue * (1 - target / 100));
            var priceEn = 'sell in at ' + (mm.reqPrice ? usd(mm.reqPrice) : '—') + ' (+' + (mm.gap ? usd(mm.gap) : '—') + ')';
            var priceKo = '판매가 ' + (mm.reqPrice ? usd(mm.reqPrice) : '—') + '(+' + (mm.gap ? usd(mm.gap) : '—') + ')';
            return L(
              'GM ' + pct(mm.gm) + ' vs target ' + pct(target) + '. To hit target, ' + priceEn + '.' + (cut > 0.01 ? ' Or cut landed cost by ' + usd(cut) + '/unit.' : ''),
              '매출총이익률 ' + pct(mm.gm) + ' / 목표 ' + pct(target) + '. 목표를 맞추려면 ' + priceKo + '로 올려야 합니다.' + (cut > 0.01 ? ' 또는 착지원가를 개당 ' + usd(cut) + ' 줄이면 됩니다.' : ''));
          })(),
          meta: L('Unit economics', '단위 경제성')
        });
      }
      if (mm.be && mm.be > scn.units) {
        out.push({
          severity: 'info', market: mm.id,
          title: L('Break-even needs more than one batch in ' + mm.m.name, mm.m.name + ' 손익분기는 1배치로 부족'),
          body: L('Break-even at ' + num(mm.be) + ' units vs a batch of ' + num(scn.units) + '. Plan ' + (mm.be / scn.units).toFixed(1) + '× batch before the launch pays back.',
            '손익분기 ' + num(mm.be) + '개 / 배치 ' + num(scn.units) + '개. 출시비 회수에 ' + (mm.be / scn.units).toFixed(1) + '배치가 필요합니다.'),
          meta: L('Unit economics', '단위 경제성')
        });
      }
    });

    if (scn.top && scn.top.share > 35) {
      out.push({
        severity: 'info', market: app.market,
        title: L('One ingredient dominates the cost stack', '원료 하나가 원가를 지배합니다'),
        body: L(scn.top.ing.inci + ' is ' + pct(scn.top.share, 1) + ' of landed cost. A 20% price move shifts landed cost by ' + usd(scn.top.perUnit * 0.2) + '/unit — qualify a second supplier.',
          scn.top.ing.inci + '가 착지원가의 ' + pct(scn.top.share, 1) + '입니다. 단가가 20% 움직이면 개당 ' + usd(scn.top.perUnit * 0.2) + ' 변동 — 두 번째 공급사를 확보하세요.'),
        meta: L('Supply risk', '공급 리스크')
      });
    }

    var claimRes = claimAudit(scn);
    claimRes.findings.forEach(function (f) { out.push(f); });

    return { list: out, counts: counts, claimScore: claimRes.score };
  }

  function assessRisk(scn, findings) {
    var c = findings.counts[app.market] || { score: 0 };
    var target = Number(app.eco.targetMarginPct) || 0;
    var ref = scn.ref;
    var marginScore = ref.gm <= 0 ? 100 : clamp((target - ref.gm) * 4, 0, 100);
    var claimScore = clamp(findings.claimScore, 0, 100);
    var supply = clamp((scn.top ? Math.max(0, scn.top.share - 20) : 0) * 1.6 + scn.volatileShare * 0.6, 0, 100);
    var composite = 0.45 * c.score + 0.30 * marginScore + 0.15 * claimScore + 0.10 * supply;
    var blockers = findings.list.filter(function (f) { return f.severity === 'blocker' && f.market === app.market; }).length;
    // a legal blocker cannot be a "B": the product may not be placed on the market at all
    if (blockers === 1) composite = Math.max(composite, 62);
    if (blockers > 1) composite = Math.max(composite, 82);
    // an A means: clears this market's rules AND hits the margin target
    if (!blockers && ref.gm < target) composite = Math.max(composite, 22);
    var grade = composite < 18 ? 'A' : composite < 38 ? 'B' : composite < 58 ? 'C' : composite < 78 ? 'D' : 'E';
    return { reg: Math.round(c.score), margin: Math.round(marginScore), claim: Math.round(claimScore), supply: Math.round(supply), composite: Math.round(composite), grade: grade, blockers: blockers };
  }

  /* ------------------------------------------------------------- rendering */
  function optionList(items, selected, labelFn) {
    return items.map(function (it) {
      var v = typeof it === 'string' ? it : it.id;
      var label = labelFn ? labelFn(it) : (it.name || it);
      return '<option value="' + esc(v) + '"' + (v === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
    }).join('');
  }

  function renderControls() {
    el('productType').innerHTML = optionList(DATA.productTypes, app.productType, function (p) { return L(p.name, p.nameKo || p.name); });
    el('claimSelect').innerHTML = optionList(DATA.claims, app.claim, function (c) { return L(c.name, c.nameKo || c.name); });
    el('marketSelect').innerHTML = optionList(DATA.markets, app.market, function (m) { return m.name; });
    el('fillMl').value = app.fillMl;
    Object.keys(app.eco).forEach(function (k) {
      var input = document.querySelector('[data-eco="' + k + '"]');
      if (input) input.value = app.eco[k];
    });
  }

  function renderPresets() {
    el('presetRow').innerHTML = DATA.presets.map(function (p) {
      return '<button type="button" class="preset' + (p.id === app.presetId ? ' active' : '') + '" data-preset="' + p.id + '">' +
        esc(L(p.name, p.nameKo || p.name)) + '</button>';
    }).join('');
  }

  function marketDots(ing, p) {
    return DATA.markets.map(function (m) {
      var c = checkMarket(ing, p, m.id);
      var cls = c.level === 'bad' ? 'bad' : c.level === 'warn' ? 'warn' : c.level === 'na' ? 'na' : 'ok';
      var title = m.name + ': ' + (c.level === 'bad' ? L('blocked', '차단') : c.level === 'warn' ? L('near limit', '한도 근접') : L('ok', '적합'));
      if (c.limit != null) title += ' (' + L('max ', '한도 ') + c.limit + '%)';
      return '<span class="mk-dot ' + cls + '" title="' + esc(title) + '">' + esc(m.name.charAt(0)) + '</span>';
    }).join('');
  }

  function renderFormula() {
    var scn = computeScenario();
    var body = el('formulaBody');
    body.innerHTML = app.formula.map(function (f, idx) {
      var ing = ING[f.id];
      if (!ing) return '';
      var line = scn.lines[idx] || { perUnit: 0 };
      return '<tr data-row="' + idx + '">' +
        '<td><div class="ing-name"><strong>' + esc(ing.inci) + '</strong><span' + (lang === 'ko' ? ' class="ko"' : '') + '>' + esc(lang === 'ko' ? ing.ko : ing.category + ' · ' + ing.fn) + '</span></div></td>' +
        '<td class="col-num"><input class="pct" type="number" min="0" max="100" step="0.01" value="' + f.pct + '" data-idx="' + idx + '" aria-label="percent"></td>' +
        '<td class="col-num"><input class="price" type="number" min="0" step="1" value="' + priceOf(f.id) + '" data-idx="' + idx + '" aria-label="price per kg"></td>' +
        '<td class="cost-cell" data-cost="' + idx + '">' + usd(line.perUnit, 3) + '</td>' +
        '<td class="col-flag"><div class="mk-dots">' + marketDots(ing, f.pct) + '</div></td>' +
        '<td class="col-x"><button class="rm-btn" type="button" data-remove="' + idx + '" title="' + esc(L('Remove', '삭제')) + '">×</button></td>' +
        '</tr>';
    }).join('');

    var used = {};
    app.formula.forEach(function (f) { used[f.id] = true; });
    var available = DATA.ingredients.filter(function (i) { return !used[i.id]; });
    el('addIngredient').innerHTML = '<option value="">' + esc(L('Add an ingredient…', '원료 추가…')) + '</option>' +
      optionList(available, '', function (i) { return i.inci + (lang === 'ko' ? ' · ' + i.ko : ''); });

    el('formulaSum').textContent = scn.totalPct.toFixed(2);
    el('formulaCost').textContent = usd(scn.bomPerUnit, 3);
    el('formulaHint').textContent = scn.totalPct > 100.5
      ? L('Warning: the formula adds up to more than 100%.', '경고: 배합 합계가 100%를 넘습니다.')
      : scn.totalPct < 95
        ? L('The formula adds up to ' + scn.totalPct.toFixed(1) + '% — fill the rest with water or adjust.', '배합 합계가 ' + scn.totalPct.toFixed(1) + '%입니다. 나머지를 정제수로 채우거나 조정하세요.')
        : t('formulaHint');
    el('formulaHint').style.color = (scn.totalPct > 100.5 || scn.totalPct < 95) ? 'var(--amber)' : '';
  }

  function renderKpis(scn, findings, risk) {
    var ref = scn.ref;
    el('kpiBom').textContent = usd(scn.bomPerUnit, 2);
    el('kpiBomFoot').textContent = num(scn.units) + L(' units · ', '개 · ') + scn.batchKg.toFixed(1) + ' kg';
    el('kpiLanded').textContent = usd(ref.landed, 2);
    el('kpiLandedFoot').textContent = ref.m.flag + ' ' + ref.m.name + ' · ' + L('duty ', '관세 ') + pct(ref.m.duty * 100, 1);
    el('kpiGm').textContent = pct(ref.gm, 0);
    el('kpiGmFoot').textContent = L('sell-in ', '판매가 ') + usd(scn.sellIn) + ' · ' + L('target ', '목표 ') + pct(Number(app.eco.targetMarginPct), 0);
    el('kpiBe').textContent = ref.be ? num(ref.be) : '—';
    el('kpiBeFoot').textContent = ref.be ? (ref.be / scn.units).toFixed(1) + L('× batch', '배치') : L('no contribution', '공헌이익 없음');
    el('kpiRisk').textContent = risk.grade;
    el('kpiRiskFoot').textContent = L('score ', '점수 ') + risk.composite + '/100 · ' + risk.blockers + L(' blocker(s)', '건 차단');

    var gmCard = el('kpiGm').parentNode;
    gmCard.className = 'kpi ' + (ref.gm >= Number(app.eco.targetMarginPct) ? 'good' : ref.gm >= 0 ? 'warn' : 'bad');
    var riskCard = el('kpiRisk').parentNode;
    riskCard.className = 'kpi ' + (risk.grade === 'A' || risk.grade === 'B' ? 'good' : risk.grade === 'C' ? 'warn' : 'bad');
  }

  function renderCompliance(scn, findings) {
    var counts = findings.counts;
    var head = '<div class="compliance-head">' + DATA.markets.map(function (m) {
      var c = counts[m.id];
      var cls = c.blockers ? 'bad' : c.warnings ? 'warn' : 'ok';
      return '<div class="compliance-pill ' + cls + '"><span>' + m.name + '</span><strong>' +
        (c.blockers ? c.blockers + L(' blocker', '건 차단') : L('pass', '통과')) +
        (c.warnings ? ' · ' + c.warnings + L(' near limit', '건 근접') : '') + '</strong></div>';
    }).join('') + '</div>';

    var rows = scn.lines.map(function (line) {
      var cells = DATA.markets.map(function (m) {
        var c = line.checks[m.id];
        var cls = c.level === 'bad' ? 'bad' : c.level === 'warn' ? 'warn' : 'ok';
        var txt = c.level === 'bad' ? L('Blocked', '차단') : c.level === 'warn' ? L('Near limit', '한도 근접') : L('OK', '적합');
        var limitTxt = c.limit != null ? L('max ', '한도 ') + c.limit + '%' : L('no limit', '한도 없음');
        return '<td><span class="badge ' + cls + '">' + txt + '</span>' +
          '<span class="reg-note">' + esc(limitTxt + ' · ' + pct(line.pct, 2)) + '</span>' +
          (c.ref && c.ref !== '—' ? '<span class="reg-ref">' + esc(c.ref) + '</span>' : '') + '</td>';
      }).join('');
      return '<tr><td><span class="cell-name">' + esc(line.ing.inci) + '</span>' +
        '<span class="cell-sub">' + esc(lang === 'ko' ? line.ing.ko : line.ing.fn) + ' · ' + pct(line.pct, 2) + '</span></td>' + cells + '</tr>';
    }).join('');

    return head +
      '<div class="table-wrap"><table class="grid"><thead><tr><th>' + esc(t('thIngredient')) + '</th>' +
      DATA.markets.map(function (m) { return '<th>' + m.name + '</th>'; }).join('') +
      '</tr></thead><tbody>' + rows + '</tbody></table></div>' +
      '<p class="hint">' + esc(L('Checks run against the product type and claim above; changing either can change a limit.', '위 제품 유형·효능 기준으로 검사합니다. 둘 중 하나만 바꿔도 한도가 달라질 수 있습니다.')) + '</p>';
  }

  function renderEconomics(scn) {
    var ref = scn.ref;
    var max = Math.max(ref.netRevenue, ref.landed, 0.01);
    function bar(label, value, cls) {
      var w = clamp((value / max) * 100, 0, 100);
      return '<div class="wf-row"><span class="wf-label">' + esc(label) + '</span>' +
        '<div class="wf-track"><div class="wf-fill ' + (cls || '') + '" style="width:' + w.toFixed(1) + '%"></div></div>' +
        '<span class="wf-val">' + usd(value, 3) + '</span></div>';
    }
    var waterfall = '<div class="waterfall">' +
      bar(L('Ingredients (yield-adj.)', '원료(수율 반영)'), scn.ingPerUnit) +
      bar(L('Packaging', '포장'), scn.packaging, 'muted-fill') +
      bar(L('Fill & labour', '충전·노무'), scn.conversion, 'muted-fill') +
      bar(L('Freight', '운임'), Number(app.eco.freightPerUnit) || 0, 'muted-fill') +
      bar(L('Duty', '관세'), ref.duty, 'warn-fill') +
      bar(L('Clearance + compliance', '통관·인증'), ref.clearance + ref.compliance, 'warn-fill') +
      '</div>';

    var rows = [
      [L('Ingredient cost / unit', '원료비/개'), usd(scn.bomPerUnit, 3)],
      [L('BOM after yield loss', '수율 반영 원료비'), usd(scn.ingPerUnit, 3)],
      [L('Ex-works cost', '공장도 원가'), usd(scn.exWorks, 3)],
      [L('Landed cost (' + ref.m.name + ')', '착지원가 (' + ref.m.name + ')'), usd(ref.landed, 3)],
      [L('Sell-in price', '판매가'), usd(scn.sellIn, 2)],
      [L('Trade terms (' + pct(ref.m.tradeTerms * 100, 0) + ')', '채널 수수료 (' + pct(ref.m.tradeTerms * 100, 0) + ')'), '−' + usd(ref.trade, 3)],
      [L('Gross profit / unit', '개당 매출총이익'), usd(ref.gp, 3)],
      [L('Markup on landed', '착지원가 대비 배수'), (ref.markup || 0).toFixed(2) + '×'],
      [L('Break-even units', '손익분기 수량'), ref.be ? num(ref.be) + ' (' + (ref.be / scn.units).toFixed(1) + '×)' : '—'],
      [L('Price for target margin', '목표 마진 판매가'), ref.reqPrice ? usd(ref.reqPrice) + ' (' + (ref.gap >= 0 ? '+' : '') + usd(ref.gap) + ')' : '—']
    ];
    var summary = rows.map(function (r) {
      return '<div class="summary-row"><span>' + esc(r[0]) + '</span><strong>' + esc(r[1]) + '</strong></div>';
    }).join('');

    // sensitivity around the reference market
    function gmAt(price, costMul) {
      var landed = ref.landed * costMul;
      var net = price * (1 - ref.m.tradeTerms);
      return price > 0 ? ((net - landed) / price) * 100 : 0;
    }
    var sens = [
      [L('Price −10%', '판매가 −10%'), gmAt(scn.sellIn * 0.9, 1)],
      [L('Price +10%', '판매가 +10%'), gmAt(scn.sellIn * 1.1, 1)],
      [L('Ingredient cost +20%', '원료비 +20%'), gmAt(scn.sellIn, 1 + (scn.ingPerUnit * 0.2 / Math.max(ref.landed, 0.001)))],
      [L('Trade terms +5pts', '채널 수수료 +5%p'), (function () {
        var net = scn.sellIn * (1 - ref.m.tradeTerms - 0.05);
        return scn.sellIn > 0 ? ((net - ref.landed) / scn.sellIn) * 100 : 0;
      })()]
    ];
    var sensRows = sens.map(function (s) {
      var good = s[1] >= Number(app.eco.targetMarginPct);
      return '<div class="summary-row"><span>' + esc(s[0]) + '</span><strong style="color:' + (good ? 'var(--mint)' : s[1] >= 0 ? 'var(--amber)' : 'var(--red)') + '">' + pct(s[1]) + '</strong></div>';
    }).join('');

    return '<div class="econ-grid-2">' +
      '<div><h4 class="sub-h">' + esc(L('Cost build to landed — ' + ref.m.name, '착지원가 구성 — ' + ref.m.name)) + '</h4>' + waterfall +
      '<div class="hint">' + esc(L('Bars are relative to the sell-in price. Hover the numbers for exact unit costs.', '막대는 판매가 대비 비율입니다. 정확한 개당 원가는 숫자로 확인하세요.')) + '</div></div>' +
      '<div><h4 class="sub-h">' + esc(L('Unit economics', '단위 경제성')) + '</h4><div class="summary-list">' + summary + '</div>' +
      '<h4 class="sub-h" style="margin-top:16px">' + esc(L('Sensitivity', '민감도')) + '</h4><div class="summary-list">' + sensRows + '</div></div>' +
      '</div>';
  }

  function renderMarkets(scn, findings, risk) {
    var best = scn.markets.slice().sort(function (a, b) { return b.gm - a.gm; })[0];
    var cards = scn.markets.map(function (mm) {
      var c = findings.counts[mm.id];
      var blocked = c.blockers > 0;
      var gmW = clamp(mm.gm, 0, 100);
      var targetPos = clamp(Number(app.eco.targetMarginPct), 0, 100);
      return '<article class="mk-card' + (mm.id === best.id && !blocked ? ' recommended' : '') + '">' +
        '<h4>' + mm.m.name +
        (blocked ? ' <span class="badge bad">' + c.blockers + L(' blocker', '건 차단') + '</span>' :
          (mm.id === best.id ? ' <span class="badge ok">' + L('best margin', '최고 마진') + '</span>' : '')) + '</h4>' +
        '<p class="regime">' + esc(mm.m.regime) + '</p>' +
        '<div class="bar-track"><div class="bar-fill' + (mm.gm < 0 ? ' neg' : '') + '" style="width:' + gmW.toFixed(1) + '%"></div>' +
        '<div class="target-mark" style="left:' + targetPos.toFixed(1) + '%" title="' + esc(L('target', '목표') + ' ' + targetPos + '%') + '"></div></div>' +
        '<div class="mk-stat"><span>' + esc(L('Gross margin', '매출총이익률')) + '</span><strong>' + pct(mm.gm) + '</strong></div>' +
        '<div class="mk-stat"><span>' + esc(L('Landed / unit', '착지원가/개')) + '</span><strong>' + usd(mm.landed) + '</strong></div>' +
        '<div class="mk-stat"><span>' + esc(L('Duty', '관세')) + '</span><strong>' + pct(mm.m.duty * 100, 1) + '</strong></div>' +
        '<div class="mk-stat"><span>' + esc(L('Compliance / unit', '인증비/개')) + '</span><strong>' + usd(mm.compliance) + '</strong></div>' +
        '<div class="mk-stat"><span>' + esc(L('Break-even', '손익분기')) + '</span><strong>' + (mm.be ? num(mm.be) : '—') + '</strong></div>' +
        '<div class="mk-stat"><span>' + esc(L('Price for target', '목표 마진가')) + '</span><strong>' + (mm.reqPrice ? usd(mm.reqPrice) : '—') + '</strong></div>' +
        '<p class="hint">' + esc(mm.m.dutyNote) + '</p>' +
        '</article>';
    }).join('');

    var table = '<div class="table-wrap" style="margin-top:14px"><table class="grid"><thead><tr>' +
      '<th>' + esc(L('Market', '시장')) + '</th><th class="num">' + esc(L('Trade terms', '채널 수수료')) + '</th><th class="num">' + esc(L('VAT', '부가세')) + '</th>' +
      '<th class="num">' + esc(L('Duty', '관세')) + '</th><th class="num">' + esc(L('Landed', '착지원가')) + '</th>' +
      '<th class="num">' + esc(L('GM', '이익률')) + '</th><th class="num">' + esc(L('Price for target', '목표 마진가')) + '</th><th>' + esc(L('Route', '판매 경로')) + '</th></tr></thead><tbody>' +
      scn.markets.map(function (mm) {
        var blocked = findings.counts[mm.id].blockers > 0;
        return '<tr><td><span class="cell-name">' + mm.m.name + '</span>' +
          (blocked ? '<span class="cell-sub" style="color:var(--red)">' + esc(L('blocked by regulation', '규제로 차단')) + '</span>' : '') + '</td>' +
          '<td class="num">' + pct(mm.m.tradeTerms * 100, 0) + '</td>' +
          '<td class="num">' + pct(mm.m.vat * 100, 0) + '</td>' +
          '<td class="num">' + pct(mm.m.duty * 100, 1) + '</td>' +
          '<td class="num">' + usd(mm.landed) + '</td>' +
          '<td class="num" style="color:' + (mm.gm >= Number(app.eco.targetMarginPct) ? 'var(--mint)' : mm.gm >= 0 ? 'var(--amber)' : 'var(--red)') + '">' + pct(mm.gm) + '</td>' +
          '<td class="num">' + (mm.reqPrice ? usd(mm.reqPrice) : '—') + '</td>' +
          '<td>' + esc(mm.m.note) + '</td></tr>';
      }).join('') + '</tbody></table></div>';

    return '<div class="mk-cards">' + cards + '</div>' + table +
      '<p class="hint">' + esc(L('Green bar = gross margin; amber mark = your target. Duty and compliance defaults are editable in data/ingredients.json.', '초록 막대 = 매출총이익률, 노란 표시 = 목표치. 관세·인증비 기본값은 data/ingredients.json에서 수정할 수 있습니다.')) + '</p>';
  }

  function renderFindings(findings, risk) {
    var order = { blocker: 0, warn: 1, info: 2 };
    var list = findings.list.slice().sort(function (a, b) { return order[a.severity] - order[b.severity]; });
    var refList = list.filter(function (f) { return f.market === app.market; });
    var others = list.filter(function (f) { return f.market !== app.market; });
    var sorted = refList.concat(others);

    var head = '<div class="findings-head">' +
      '<div class="score-block"><span class="score-num grade-' + risk.grade + '">' + risk.grade + '</span>' +
      '<div><strong>' + esc(L('Launch risk score', '출시 리스크 점수')) + ' ' + risk.composite + '/100</strong>' +
      '<span>' + esc(L('Regulatory ' + risk.reg + ' · Margin ' + risk.margin + ' · Claim ' + risk.claim + ' · Supply ' + risk.supply,
        '규제 ' + risk.reg + ' · 마진 ' + risk.margin + ' · 효능 ' + risk.claim + ' · 공급 ' + risk.supply)) + '</span></div></div>' +
      '<div class="score-legend">' + esc(L('A < 18 · B < 38 · C < 58 · D < 78 · E ≥ 78', 'A < 18 · B < 38 · C < 58 · D < 78 · E ≥ 78')) + '</div></div>';

    if (!sorted.length) {
      return head + '<div class="empty-state"><div><strong>' + esc(L('No findings for this snapshot.', '이 스냅샷에서는 지적 사항이 없습니다.')) + '</strong>' +
        esc(L('The formula clears the EU, US and Korean checks in the dataset and the margin is on target.', '이 포뮬러는 데이터셋 기준 EU·미국·한국 검사를 통과했고 마진도 목표에 닿습니다.')) + '</div></div>';
    }

    var body = sorted.map(function (f) {
      var cls = f.severity;
      var icon = cls === 'blocker' ? '!' : cls === 'warn' ? '△' : 'i';
      var mk = (MK[f.market] ? MK[f.market].name : '');
      return '<div class="finding ' + cls + '"><div class="finding-icon">' + icon + '</div><div>' +
        '<p class="finding-title">' + esc(f.title) + '</p>' +
        '<p class="finding-body">' + esc(f.body) + '</p>' +
        '<div class="finding-meta">' + esc(mk + ' · ' + f.meta) + '</div></div></div>';
    }).join('');
    return head + body;
  }

  function renderTabs(scn, findings, risk) {
    var content = '';
    if (app.tab === 'compliance') content = renderCompliance(scn, findings);
    else if (app.tab === 'economics') content = renderEconomics(scn);
    else if (app.tab === 'markets') content = renderMarkets(scn, findings, risk);
    else content = renderFindings(findings, risk);
    el('tabContent').innerHTML = content;
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.classList.toggle('active', b.dataset.tab === app.tab);
    });
  }

  function renderMarketMini(scn, findings) {
    var host = el('marketMini');
    if (!host) return;
    host.innerHTML = scn.markets.map(function (mm) {
      var c = findings.counts[mm.id];
      var cls = c.blockers ? 'bad' : c.warnings ? 'warn' : 'ok';
      return '<div class="mm-row">' +
        '<span class="mm-code">' + esc(mm.m.name) + '</span>' +
        '<div class="mm-track"><i class="' + (mm.gm < 0 ? 'neg' : '') + '" style="width:' + clamp(mm.gm, 0, 100).toFixed(1) + '%"></i></div>' +
        '<span class="mm-gm">' + pct(mm.gm, 0) + '</span>' +
        '<span class="mm-flag ' + cls + '">' + (c.blockers ? c.blockers + L(' blocked', '건 차단') : L('clear', '통과')) + '</span>' +
        '</div>';
    }).join('');
  }

  function renderLive() {
    var scn = computeScenario();
    var findings = buildFindings(scn);
    var risk = assessRisk(scn, findings);
    renderKpis(scn, findings, risk);
    renderTabs(scn, findings, risk);
    renderMarketMini(scn, findings);
    return { scn: scn, findings: findings, risk: risk };
  }

  function refreshRowCosts() {
    var scn = computeScenario();
    scn.lines.forEach(function (line, idx) {
      var cell = document.querySelector('[data-cost="' + idx + '"]');
      if (cell) cell.textContent = usd(line.perUnit, 3);
      var row = document.querySelector('[data-row="' + idx + '"]');
      if (row) {
        var dots = row.querySelector('.mk-dots');
        if (dots) dots.innerHTML = marketDots(line.ing, line.pct);
      }
    });
    el('formulaSum').textContent = scn.totalPct.toFixed(2);
    el('formulaCost').textContent = usd(scn.bomPerUnit, 3);
  }

  /* ------------------------------------------------------------- pipeline */
  function stamp() {
    var d = new Date();
    function p2(n) { return (n < 10 ? '0' : '') + n; }
    return p2(d.getHours()) + ':' + p2(d.getMinutes()) + ':' + p2(d.getSeconds());
  }

  function logLine(agent, text, cls) {
    app.logs[agent].push({ text: text, cls: cls || '' });
  }

  function paintLogs(agent) {
    var card = document.querySelector('.agent[data-agent="' + agent + '"]');
    if (!card) return;
    var box = card.querySelector('[data-role="log"]');
    if (!app.logs[agent].length) {
      box.innerHTML = '<span class="muted">' + esc(t('agentIdle')) + '</span>';
      var sc = card.querySelector('[data-role="score"]');
      if (sc) { sc.textContent = '—'; sc.className = 'agent-score'; }
    } else {
      box.innerHTML = app.logs[agent].map(function (l) {
        return '<div class="' + l.cls + '">' + esc(l.text) + '</div>';
      }).join('');
    }
    box.scrollTop = box.scrollHeight;
  }

  function setAgentState(agent, s) {
    app.agentState[agent] = s;
    var card = document.querySelector('.agent[data-agent="' + agent + '"]');
    if (!card) return;
    card.classList.remove('running', 'done', 'blocked');
    if (s === 'running') card.classList.add('running');
    else if (s === 'done') card.classList.add('done');
    else if (s === 'blocked') card.classList.add('blocked');
    var score = card.querySelector('[data-role="score"]');
    if (s === 'running') { score.textContent = L('working…', '작업 중…'); score.className = 'agent-score'; }
  }

  function buildAgentScripts(scn, findings, risk) {
    var counts = findings.counts;
    var ref = scn.ref;
    var blockedIng = scn.lines.filter(function (l) { return l.checks[app.market].level === 'bad'; });
    var nearIng = scn.lines.filter(function (l) { return l.checks[app.market].level === 'warn'; });

    var reg = [
      '› ' + L('parsed ' + scn.lines.length + ' ingredients · ' + scn.batchKg.toFixed(1) + ' kg batch · ' + PROD[app.productType].name,
        scn.lines.length + '개 원료 파싱 · ' + scn.batchKg.toFixed(1) + ' kg 배치 · ' + (PROD[app.productType].nameKo || PROD[app.productType].name)),
      '› ' + L('EU Annex II/III/V/VI · US 21 CFR · KR 화장품 안전기준 lookup',
        'EU Annex II/III/V/VI · 미국 21 CFR · 한국 화장품 안전기준 대조'),
      '› ' + L('product class: ' + (PROD[app.productType].rinseOff ? 'rinse-off' : 'leave-on') + ' · claim: ' + app.claim,
        '제품 분류: ' + (PROD[app.productType].rinseOff ? '린스오프' : '리브온') + ' · 효능: ' + app.claim),
      counts[app.market].blockers
        ? '✗ ' + L(counts[app.market].blockers + ' blocker(s) in ' + MK[app.market].name, MK[app.market].name + ' 차단 ' + counts[app.market].blockers + '건')
        : '✓ ' + L('no blocker in ' + MK[app.market].name, MK[app.market].name + ' 차단 없음')
    ];
    blockedIng.slice(0, 3).forEach(function (l) {
      var c = l.checks[app.market];
      reg.push('  ✗ ' + l.ing.inci + ' ' + pct(l.pct, 2) + (c.limit != null ? ' > ' + c.limit + '%' : ' ' + L('prohibited', '금지')) + (c.ref ? '  [' + c.ref + ']' : ''));
    });
    if (blockedIng.length > 3) reg.push('  … +' + (blockedIng.length - 3) + L(' more', '건 더'));
    nearIng.slice(0, 2).forEach(function (l) {
      reg.push('  △ ' + l.ing.inci + ' ' + pct(l.pct, 2) + ' ' + L('near limit', '한도 근접'));
    });
    reg.push((blockedIng.length ? '✗ ' : '✓ ') + L('compliance snapshot written for 3 markets', '3개 시장 판정 저장'));

    var margin = [
      '› ' + L('BOM ' + usd(scn.bomPerUnit, 3) + '/unit (' + usd(scn.bomPerBatch, 2) + '/batch)', 'BOM ' + usd(scn.bomPerUnit, 3) + '/개 (' + usd(scn.bomPerBatch, 2) + '/배치)'),
      '› ' + L('packaging ' + usd(scn.packaging, 2) + ' + fill ' + usd(scn.conversion, 2) + ' + yield ' + pct(Number(app.eco.yieldLossPct)) ,
        '포장 ' + usd(scn.packaging, 2) + ' + 충전 ' + usd(scn.conversion, 2) + ' + 수율 ' + pct(Number(app.eco.yieldLossPct))),
      '› ' + L(ref.m.name + ' duty ' + pct(ref.m.duty * 100, 1) + ' · compliance ' + usd(ref.compliance, 2) + '/unit',
        ref.m.name + ' 관세 ' + pct(ref.m.duty * 100, 1) + ' · 인증 ' + usd(ref.compliance, 2) + '/개'),
      '› ' + L('landed ' + usd(ref.landed, 3) + ' · sell-in ' + usd(scn.sellIn, 2) + ' · GM ' + pct(ref.gm),
        '착지원가 ' + usd(ref.landed, 3) + ' · 판매가 ' + usd(scn.sellIn, 2) + ' · GM ' + pct(ref.gm)),
      (ref.be
        ? '› ' + L('break-even ' + num(ref.be) + ' units (' + (ref.be / scn.units).toFixed(1) + '× batch)',
          '손익분기 ' + num(ref.be) + '개 (' + (ref.be / scn.units).toFixed(1) + '배치)')
        : '✗ ' + L('no contribution margin — price is below landed', '공헌이익 없음 — 판매가가 착지원가보다 낮습니다')),
      (ref.reqPrice
        ? '› ' + L('price for ' + pct(Number(app.eco.targetMarginPct), 0) + ' GM: ' + usd(ref.reqPrice) + ' (' + (ref.gap >= 0 ? '+' : '') + usd(ref.gap) + ')',
          '목표 마진 ' + pct(Number(app.eco.targetMarginPct), 0) + ' 판매가: ' + usd(ref.reqPrice) + ' (' + (ref.gap >= 0 ? '+' : '') + usd(ref.gap) + ')')
        : '△ ' + L('target margin not reachable at any price with these trade terms', '이 채널 조건으로는 어떤 가격에서도 목표 마진에 못 미칩니다')),
      (ref.gm >= Number(app.eco.targetMarginPct) ? '✓ ' : '△ ') + L('GM ' + pct(ref.gm) + ' vs target ' + pct(Number(app.eco.targetMarginPct)), 'GM ' + pct(ref.gm) + ' / 목표 ' + pct(Number(app.eco.targetMarginPct)))
    ];

    var riskScript = [
      '› ' + L('claim route: ' + app.claim + ' · ' + MK[app.market].name, '효능 경로: ' + app.claim + ' · ' + MK[app.market].name),
      scn.top ? '› ' + L('largest exposure: ' + scn.top.ing.inci + ' ' + pct(scn.top.share) + ' of landed', '최대 노출: ' + scn.top.ing.inci + ' 착지원가의 ' + pct(scn.top.share)) : '› —',
      '› ' + L('regulatory ' + risk.reg + ' · margin ' + risk.margin + ' · claim ' + risk.claim + ' · supply ' + risk.supply,
        '규제 ' + risk.reg + ' · 마진 ' + risk.margin + ' · 효능 ' + risk.claim + ' · 공급 ' + risk.supply),
      '› ' + L('composite ' + risk.composite + '/100 · grade ' + risk.grade, '종합 ' + risk.composite + '/100 · 등급 ' + risk.grade),
      risk.blockers
        ? '✗ ' + L(risk.blockers + ' blocker(s) must be resolved before filing', '제출 전 ' + risk.blockers + '건의 차단 요인을 해소해야 합니다')
        : '✓ ' + L('clear to file in ' + MK[app.market].name, MK[app.market].name + ' 제출 가능')
    ];

    return { reg: reg, margin: margin, risk: riskScript };
  }

  function runPipeline() {
    if (app.running) return;
    app.running = true;
    var btn = el('runBtn');
    btn.disabled = true;
    btn.classList.add('running');
    var state = el('runState');
    state.className = 'state-badge running';
    state.textContent = L('running', '실행 중');
    app.logs = { reg: [], margin: [], risk: [] };
    ['reg', 'margin', 'risk'].forEach(function (a) { setAgentState(a, 'idle'); paintLogs(a); });
    el('dirtyNote').hidden = true;

    var snap = renderLive();
    var scripts = buildAgentScripts(snap.scn, snap.findings, snap.risk);
    var agents = ['reg', 'margin', 'risk'];
    var i = 0;

    function step() {
      if (i >= agents.length) {
        finish();
        return;
      }
      var agent = agents[i];
      var lines = scripts[agent];
      var scoreEl = document.querySelector('.agent[data-agent="' + agent + '"] [data-role="score"]');
      setAgentState(agent, 'running');
      if (scoreEl) scoreEl.textContent = '…';

      var j = 0;
      (function push() {
        if (j >= lines.length) {
          var hasBad = lines.some(function (l) { return l.indexOf('✗') === 0; });
          setAgentState(agent, hasBad ? 'blocked' : 'done');
          if (scoreEl) {
            scoreEl.className = 'agent-score ' + (hasBad ? 'bad' : agent === 'margin' ? (snap.risk.margin > 25 ? 'warn' : 'good') : 'good');
            scoreEl.textContent = agent === 'reg'
              ? (snap.findings.counts[app.market].blockers ? snap.findings.counts[app.market].blockers + L(' blocked', '건 차단') : L('pass', '통과'))
              : agent === 'margin'
                ? pct(snap.scn.ref.gm, 0)
                : riskScoreLabel(snap.risk);
          }
          i++;
          setTimeout(step, 170);
          return;
        }
        logLine(agent, lines[j], lines[j].indexOf('✗') === 0 ? 'bad' : lines[j].indexOf('✓') === 0 ? 'ok' : lines[j].indexOf('△') === 0 ? 'warn' : 'dim');
        paintLogs(agent);
        j++;
        setTimeout(push, 210 + Math.min(70, lines[j - 1].length));
      })();
    }

    function finish() {
      var ref = snap.scn.ref;
      state.className = 'state-badge ' + (snap.risk.blockers ? 'blocked' : 'done');
      state.textContent = snap.risk.blockers ? L('blocked', '차단') : L('audited', '감사 완료');
      app.ran = true;
      app.running = false;
      btn.disabled = false;
      btn.classList.remove('running');
      app.dirty = false;
      toast(snap.risk.blockers
        ? L('Audit complete — ' + snap.risk.blockers + ' blocker(s) in ' + MK[app.market].name, '감사 완료 — ' + MK[app.market].name + ' 차단 ' + snap.risk.blockers + '건')
        : L('Audit complete — clear in ' + MK[app.market].name + ' at GM ' + pct(ref.gm, 0), '감사 완료 — ' + MK[app.market].name + ' 통과, GM ' + pct(ref.gm, 0)));
      save();
    }

    step();
  }

  function riskScoreLabel(risk) {
    return L('grade ' + risk.grade, risk.grade + ' 등급');
  }

  var saveTimer = null;
  function save() {
    try {
      localStorage.setItem('cmg.v1', JSON.stringify({
        presetId: app.presetId, productType: app.productType, claim: app.claim, market: app.market,
        fillMl: app.fillMl, formula: app.formula, prices: app.prices, eco: app.eco, tab: app.tab, lang: lang
      }));
    } catch (e) { /* private mode */ }
  }

  function load() {
    try {
      var raw = localStorage.getItem('cmg.v1');
      if (!raw) return false;
      var s = JSON.parse(raw);
      if (!s || !Array.isArray(s.formula) || !s.formula.length) return false;
      app.presetId = s.presetId || null;
      app.productType = PROD[s.productType] ? s.productType : 'leaveOnFace';
      app.claim = s.claim || 'none';
      app.market = MK[s.market] ? s.market : 'kr';
      app.fillMl = s.fillMl || 50;
      app.formula = s.formula.filter(function (f) { return ING[f.id]; }).map(function (f) { return { id: f.id, pct: Number(f.pct) || 0 }; });
      app.prices = s.prices || {};
      app.eco = s.eco || PRESETS['barrier-cream'].economics;
      app.tab = s.tab || 'compliance';
      if (s.lang === 'ko' || s.lang === 'en') lang = s.lang;
      return true;
    } catch (e) { return false; }
  }

  /* -------------------------------------------------------------- exports */
  function scenarioPayload() {
    var scn = computeScenario();
    var findings = buildFindings(scn);
    var risk = assessRisk(scn, findings);
    return {
      meta: {
        tool: 'Cosmetic Margin Guard', version: DATA.meta.version, dataset_updated: DATA.meta.updated,
        generated_at: new Date().toISOString(), currency: 'USD',
        disclaimer: DATA.meta.disclaimer
      },
      scenario: {
        preset: app.presetId, product_type: app.productType, claim: app.claim, reference_market: app.market,
        fill_ml: Number(app.fillMl), units_per_batch: Number(app.eco.unitsPerBatch),
        assumptions: app.eco,
        formula: scn.lines.map(function (l) {
          return {
            inci: l.ing.inci, ko: l.ing.ko, pct: l.pct, usd_per_kg: l.price, cost_per_unit: +l.perUnit.toFixed(5),
            checks: DATA.markets.reduce(function (acc, m) {
              var c = l.checks[m.id];
              acc[m.id] = { level: c.level, limit_pct: c.limit, note: c.note, ref: c.ref };
              return acc;
            }, {})
          };
        })
      },
      results: {
        total_pct: +scn.totalPct.toFixed(2),
        bom_per_unit: +scn.bomPerUnit.toFixed(4),
        ex_works_per_unit: +scn.exWorks.toFixed(4),
        markets: scn.markets.map(function (mm) {
          return {
            market: mm.id, landed_per_unit: +mm.landed.toFixed(4), duty_pct: mm.m.duty * 100,
            trade_terms_pct: mm.m.tradeTerms * 100, sell_in: scn.sellIn,
            gross_profit_per_unit: +mm.gp.toFixed(4), gross_margin_pct: +mm.gm.toFixed(2),
            break_even_units: mm.be, price_for_target_margin: mm.reqPrice ? +mm.reqPrice.toFixed(3) : null,
            blockers: findings.counts[mm.id].blockers, warnings: findings.counts[mm.id].warnings
          };
        }),
        risk: risk
      },
      findings: findings.list
    };
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 400);
  }

  function exportJson() {
    var payload = scenarioPayload();
    download('cosmetic-margin-guard-report.json', JSON.stringify(payload, null, 2), 'application/json');
    toast(L('JSON report downloaded', 'JSON 리포트를 내려받았습니다'));
  }

  function exportMarkdown() {
    var p = scenarioPayload();
    var scn = computeScenario();
    var risk = p.results.risk;
    var Ls = [];
    Ls.push('# Cosmetic Margin Guard — launch brief');
    Ls.push('');
    Ls.push('_Generated ' + p.meta.generated_at + ' · dataset v' + p.meta.version + ' · currency USD_');
    Ls.push('');
    Ls.push('## Scenario');
    Ls.push('');
    Ls.push('- Preset: **' + (app.presetId || 'custom') + '**');
    Ls.push('- Product type: ' + PROD[app.productType].name + ' · fill ' + app.fillMl + ' mL · ' + num(scn.units) + ' units/batch');
    Ls.push('- Claim: ' + app.claim + ' · reference market: ' + MK[app.market].name);
    Ls.push('');
    Ls.push('## Unit economics');
    Ls.push('');
    Ls.push('| Market | Landed / unit | Sell-in | GM | Break-even units | Price for target GM |');
    Ls.push('|---|---:|---:|---:|---:|---:|');
    p.results.markets.forEach(function (m) {
      Ls.push('| ' + m.market.toUpperCase() + ' | $' + m.landed_per_unit.toFixed(3) + ' | $' + m.sell_in.toFixed(2) + ' | ' + m.gross_margin_pct.toFixed(1) + '% | ' + (m.break_even_units || '—') + ' | ' + (m.price_for_target_margin ? '$' + m.price_for_target_margin.toFixed(2) : '—') + ' |');
    });
    Ls.push('');
    Ls.push('Risk grade **' + risk.grade + '** (' + risk.composite + '/100): regulatory ' + risk.reg + ', margin ' + risk.margin + ', claim ' + risk.claim + ', supply ' + risk.supply + '.');
    Ls.push('');
    Ls.push('## Formula');
    Ls.push('');
    Ls.push('| Ingredient | % w/w | $/kg | $/unit | EU | US | KR |');
    Ls.push('|---|---:|---:|---:|:--:|:--:|:--:|');
    p.scenario.formula.forEach(function (f) {
      function cell(c) {
        if (c.level === 'bad') return '❌' + (c.limit_pct != null ? ' >' + c.limit_pct + '%' : '');
        if (c.level === 'warn') return '⚠️' + (c.limit_pct != null ? ' ' + c.limit_pct + '%' : '');
        if (c.level === 'na') return '—';
        return '✅';
      }
      Ls.push('| ' + f.inci + ' | ' + f.pct + ' | ' + f.usd_per_kg + ' | ' + f.cost_per_unit.toFixed(3) + ' | ' + cell(f.checks.eu) + ' | ' + cell(f.checks.us) + ' | ' + cell(f.checks.kr) + ' |');
    });
    Ls.push('');
    Ls.push('## Findings');
    Ls.push('');
    if (!p.findings.length) Ls.push('No findings.');
    p.findings.forEach(function (f) {
      Ls.push('### [' + f.severity.toUpperCase() + '] ' + f.title);
      Ls.push('');
      Ls.push(f.body);
      Ls.push('');
      Ls.push('_(' + f.meta + ')_');
      Ls.push('');
    });
    Ls.push('---');
    Ls.push(p.meta.disclaimer);
    download('cosmetic-margin-guard-brief.md', Ls.join('\n'), 'text/markdown;charset=utf-8');
    toast(L('Markdown brief downloaded', 'Markdown 브리프를 내려받았습니다'));
  }

  var toastTimer = null;
  function toast(msg) {
    var node = el('toast');
    node.textContent = msg;
    node.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.classList.remove('show'); }, 3200);
  }

  /* --------------------------------------------------------------- events */
  function markDirty() {
    if (app.running) return;
    app.dirty = true;
    el('dirtyNote').hidden = false;
    var state = el('runState');
    state.className = 'state-badge idle';
    state.textContent = L('stale', '갱신 필요');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(save, 400);
  }

  function onFormulaInput(e) {
    var target = e.target;
    if (!target || !target.dataset || target.dataset.idx == null) return;
    var idx = Number(target.dataset.idx);
    if (target.classList.contains('pct')) {
      var v = parseFloat(target.value);
      app.formula[idx].pct = isFinite(v) ? clamp(v, 0, 100) : 0;
    } else if (target.classList.contains('price')) {
      var p = parseFloat(target.value);
      app.prices[app.formula[idx].id] = isFinite(p) ? Math.max(0, p) : 0;
    }
    refreshRowCosts();
    renderLive();
    markDirty();
  }

  function onEcoInput(e) {
    var t2 = e.target;
    if (!t2 || !t2.dataset || !t2.dataset.eco) return;
    var key = t2.dataset.eco;
    var v = parseFloat(t2.value);
    app.eco[key] = isFinite(v) ? v : 0;
    renderLive();
    markDirty();
  }

  function bind() {
    el('langBtn').addEventListener('click', function () {
      lang = lang === 'en' ? 'ko' : 'en';
      applyLang();
      renderAll();
      save();
    });

    el('runBtn').addEventListener('click', runPipeline);
    el('rerunBtn').addEventListener('click', runPipeline);

    el('resetBtn').addEventListener('click', function () {
      loadPreset('barrier-cream');
      clearAgentPanels();
      renderAll();
      save();
      toast(L('Scenario reset', '시나리오를 초기화했습니다'));
    });

    el('presetRow').addEventListener('click', function (e) {
      var b = e.target.closest('[data-preset]');
      if (!b) return;
      loadPreset(b.dataset.preset, false);
      clearAgentPanels();
      renderAll();
      save();
    });

    el('productType').addEventListener('change', function (e) { app.productType = e.target.value; clearAgentPanels(); renderAll(); markDirty(); save(); });
    el('claimSelect').addEventListener('change', function (e) { app.claim = e.target.value; clearAgentPanels(); renderAll(); markDirty(); save(); });
    el('marketSelect').addEventListener('change', function (e) { app.market = e.target.value; clearAgentPanels(); renderAll(); markDirty(); save(); });
    el('fillMl').addEventListener('input', function (e) {
      var v = parseFloat(e.target.value);
      app.fillMl = isFinite(v) && v > 0 ? v : 1;
      refreshRowCosts(); renderLive(); markDirty();
    });

    el('formulaBody').addEventListener('input', onFormulaInput);
    el('formulaBody').addEventListener('click', function (e) {
      var b = e.target.closest('[data-remove]');
      if (!b) return;
      var idx = Number(b.dataset.remove);
      app.formula.splice(idx, 1);
      app.presetId = null;
      renderAll();
      markDirty();
      save();
    });

    el('addBtn').addEventListener('click', function () {
      var sel = el('addIngredient');
      var id = sel.value;
      if (!id || !ING[id]) return;
      app.formula.push({ id: id, pct: ING[id].typical || 1 });
      app.presetId = null;
      renderAll();
      markDirty();
      save();
      sel.value = '';
    });

    document.querySelectorAll('[data-eco]').forEach(function (input) {
      input.addEventListener('input', onEcoInput);
    });

    el('tabs').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (!b) return;
      app.tab = b.dataset.tab;
      renderLive();
      save();
    });

    el('exportJson').addEventListener('click', exportJson);
    el('exportMd').addEventListener('click', exportMarkdown);

    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); runPipeline(); }
    });
  }

  /* ----------------------------------------------------------------- boot */
  function applyLang() {
    document.documentElement.setAttribute('data-lang', lang);
    document.documentElement.setAttribute('lang', lang);
    document.querySelectorAll('[data-i18n]').forEach(function (node) {
      node.textContent = t(node.getAttribute('data-i18n'));
    });
    var meta = el('metaDataset');
    if (meta) meta.textContent = DATA.ingredients.length + L(' ingredients · EU / FDA / MFDS', '개 원료 · EU / FDA / 식약처');
  }

  function clearAgentPanels() {
    app.logs = { reg: [], margin: [], risk: [] };
    app.agentState = { reg: 'idle', margin: 'idle', risk: 'idle' };
    ['reg', 'margin', 'risk'].forEach(function (a) {
      var card = document.querySelector('.agent[data-agent="' + a + '"]');
      if (card) {
        card.classList.remove('running', 'done', 'blocked');
        var sc = card.querySelector('[data-role="score"]');
        if (sc) { sc.textContent = '—'; sc.className = 'agent-score'; }
      }
      paintLogs(a);
    });
  }

  function renderAll() {
    renderPresets();
    renderControls();
    renderFormula();
    renderLive();
    ['reg', 'margin', 'risk'].forEach(function (a) { paintLogs(a); });
    var state = el('runState');
    if (app.running) return;
    if (app.ran && !app.dirty) {
      var scn = computeScenario();
      var f = buildFindings(scn);
      var blocked = f.list.some(function (x) { return x.severity === 'blocker' && x.market === app.market; });
      state.className = 'state-badge ' + (blocked ? 'blocked' : 'done');
      state.textContent = blocked ? L('blocked', '차단') : L('audited', '감사 완료');
    } else {
      state.className = 'state-badge idle';
      state.textContent = app.dirty ? L('stale', '갱신 필요') : t('idle');
    }
  }

  var hadSave = load();
  if (!hadSave) loadPreset('barrier-cream');
  applyLang();
  bind();
  renderAll();
})();
