import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const htmlPath = path.join(rootDir, 'public', 'gpfrobo', 'index.html');
const swPath = path.join(rootDir, 'public', 'gpfrobo', 'sw.js');
const chartPath = path.join(rootDir, 'public', 'data', 'nav_chart.json');

const html = fs.readFileSync(htmlPath, 'utf8');
const sw = fs.readFileSync(swPath, 'utf8');
const chartData = JSON.parse(fs.readFileSync(chartPath, 'utf8'));

const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, 'Inline <script> not found in public/gpfrobo/index.html');
const scriptSrc = scriptMatch[1];

function createDomStub() {
  const elements = new Map();
  const makeEl = (id = '') => ({
    id,
    value: id === 'isPre1997' ? 'no' : (id === 'startServiceAge' ? '29' : (id === 'riskTolerance' ? '20' : '')),
    checked: false,
    innerHTML: '',
    innerText: '',
    placeholder: '',
    style: {},
    disabled: false,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    querySelector() { return makeEl(); },
    addEventListener() {},
    removeEventListener() {},
    removeAttribute() {}
  });
  return {
    elements,
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeEl(id));
      return elements.get(id);
    },
    querySelectorAll() { return []; },
    querySelector() { return null; },
    addEventListener() {},
    body: { classList: { add() {}, remove() {} } }
  };
}

function loadRoboContext() {
  const dom = createDomStub();
  const ctx = vm.createContext({
    console: { log() {}, warn() {}, error() {} },
    Math, Date, Array, Object, Number, String, Boolean, JSON, Map, Set, RegExp, Promise, Error,
    isNaN, Number, parseFloat, parseInt, setTimeout, clearTimeout, encodeURIComponent,
    document: dom,
    window: { addEventListener() {}, location: {} },
    navigator: {},
    localStorage: {
      _map: new Map(),
      getItem(k) { return this._map.has(k) ? this._map.get(k) : null; },
      setItem(k, v) { this._map.set(k, String(v)); }
    },
    GAS_URL: 'https://example.invalid/exec',
    alert() { throw new Error('Blocking alert() should not be used'); }
  });
  vm.runInContext(scriptSrc, ctx, { filename: 'gpfrobo/index.html' });

  const PLAN_COLORS = [
    '#00BCD4', '#2196F3', '#E91E63', '#8BC34A', '#607D8B', '#FF9800',
    '#009688', '#F44336', '#9C27B0', '#FF5722', '#FFC107', '#3F51B5',
    '#FF6F00', '#4CAF50', '#FF6F00'
  ];
  ctx.__realData = {
    dates: chartData.dates,
    fullDates: chartData.dates,
    plans: chartData.series.map((s, idx) => ({
      key: s.name,
      label: s.name,
      color: PLAN_COLORS[idx % PLAN_COLORS.length],
      data: s.data,
      fullData: s.data
    }))
  };
  vm.runInContext('allData = __realData; planMetrics = computeAllMetrics(__realData);', ctx);
  return { ctx, dom };
}

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`  ✅ ${name}`);
}

console.log('🧪 Running GPF Robo audit tests...');
const { ctx, dom } = loadRoboContext();

// Test 1: calcCorrelation invariants on real 15-plan dataset
test('1. calcCorrelation is symmetric, unit-diagonal, strictly in [-1, 1]', () => {
  const corr = vm.runInContext('correlationMatrix', ctx);
  const n = corr.length;
  assert.equal(n, chartData.series.length);
  for (let i = 0; i < n; i++) {
    assert.ok(Math.abs(corr[i][i] - 1) < 1e-12, `Diagonal [${i}][${i}] != 1`);
    for (let j = 0; j < n; j++) {
      assert.ok(Number.isFinite(corr[i][j]), `corr[${i}][${j}] is not finite`);
      assert.ok(corr[i][j] >= -1 - 1e-12 && corr[i][j] <= 1 + 1e-12, `corr[${i}][${j}] = ${corr[i][j]} out of [-1, 1]`);
      assert.ok(Math.abs(corr[i][j] - corr[j][i]) < 1e-12, `corr not symmetric at [${i}][${j}]`);
    }
  }
});

// Test 2: calcCovMatrix invariants (symmetric, diagonal = vol^2, Cauchy-Schwarz)
test('2. calcCovMatrix is symmetric, diagonal matches vol^2, satisfies Cauchy-Schwarz', () => {
  const { cov, metrics } = vm.runInContext('({ cov: covarianceMatrix, metrics: planMetrics })', ctx);
  const n = cov.length;
  assert.equal(n, metrics.length);
  for (let i = 0; i < n; i++) {
    const expectedVar = Math.pow(Math.max(metrics[i].vol, 0.001), 2);
    assert.ok(Math.abs(cov[i][i] - expectedVar) < 1e-10, `cov[${i}][${i}] mismatch for ${metrics[i].name}`);
    for (let j = 0; j < n; j++) {
      assert.ok(Math.abs(cov[i][j] - cov[j][i]) < 1e-12, `cov not symmetric at [${i}][${j}]`);
      const bound = Math.sqrt(cov[i][i] * cov[j][j]) + 1e-12;
      assert.ok(Math.abs(cov[i][j]) <= bound, `Cauchy-Schwarz violated at [${i}][${j}]`);
    }
  }
});

// Test 3: Dynamic RF equals safe plan calcCAGR -> safe plan Sharpe ≈ 0, Sortino ≈ 0
test('3. Dynamic RF matches safe plan CAGR (Sharpe ≈ 0, Sortino ≈ 0)', () => {
  const res = vm.runInContext(`(() => {
    const safe = planMetrics.find(p => p.name.includes('ระยะสั้น') || p.name.includes('เงินฝาก'));
    return { rf: RF, cagr: safe.cagr, sharpe: safe.sharpe, sortino: safe.sortino };
  })()`, ctx);
  assert.ok(Math.abs(res.rf - res.cagr) < 1e-12, `RF (${res.rf}) != safe CAGR (${res.cagr})`);
  assert.ok(Math.abs(res.sharpe) < 1e-9, `Safe Sharpe expected ~0, got ${res.sharpe}`);
  assert.ok(Math.abs(res.sortino) < 1e-9, `Safe Sortino expected ~0, got ${res.sortino}`);
});

// Test 4: Discontinuity & stale plan guard on แผนเกษียณสบายใจ 2569
test('4. Discontinued/reset plan 2569 is flagged, cleaned, and excluded from recommendations', () => {
  const p2569 = vm.runInContext(`planMetrics.find(p => p.name.includes('2569'))`, ctx);
  assert.ok(p2569, '2569 plan not found');
  assert.equal(p2569.isDiscontinued, true, '2569 should be marked isDiscontinued');
  assert.ok(Math.abs(p2569.sharpe) < 10, `2569 Sharpe should be sane (<10), got ${p2569.sharpe}`);
  assert.ok(p2569.mdd > -0.10, `2569 MDD should be cleaned (>-10%), got ${p2569.mdd}`);
  assert.equal(p2569.isEstimatedCAGR, true, '2569 post-reset segment < 2Y should be estimated');
});

// Test 5: Strategic Mode structural equity suitability
test('5. Strategic Mode blocks แผนเชิงรุก 75 for risk=10 (age 38) and age=58 (risk=50)', () => {
  const r10 = vm.runInContext(`generateRecommendation(38, 10, 'strategic')`, ctx);
  const r58 = vm.runInContext(`generateRecommendation(58, 50, 'strategic')`, ctx);
  assert.notEqual(r10.label, 'แผนเชิงรุก 75', 'risk=10 age 38 must not get แผนเชิงรุก 75');
  assert.notEqual(r58.label, 'แผนเชิงรุก 75', 'age=58 must not get แผนเชิงรุก 75');
  if (r10.type === 'mix') {
    assert.ok(!r10.allocation.some(a => a.name.includes('2569')), 'Must not include discontinued 2569');
  }
  if (r58.type === 'mix') {
    assert.ok(!r58.allocation.some(a => a.name.includes('2569')), 'Must not include discontinued 2569');
  }
});

// Test 6: Weight conservation across all styles, risks, ages + Gold-only Sniper risk=50 edge case
test('6. All recommendations sum to 100%, 5% steps, Gold <= 25% (incl. Gold-only Sniper risk=50)', () => {
  const checks = vm.runInContext(`(() => {
    const out = [];
    for (const age of [25, 38, 55, 58, 59]) {
      for (const risk of [5, 10, 20, 35, 50]) {
        for (const style of ['strategic', 'tactical', 'sniper']) {
          const rec = generateRecommendation(age, risk, style);
          if (rec.type === 'mix') {
            const sum = rec.allocation.reduce((a, b) => a + b.weight, 0);
            const gold = rec.allocation.find(a => a.name === 'แผนทองคำ');
            const stepsOk = rec.allocation.every(a => Math.abs((a.weight * 20) - Math.round(a.weight * 20)) < 1e-6);
            out.push({ age, risk, style, sum, goldW: gold ? gold.weight : 0, stepsOk, has2569: rec.allocation.some(a => a.name.includes('2569')) });
          } else {
            out.push({ age, risk, style, sum: 1, goldW: rec.label === 'แผนทองคำ' ? 1 : 0, stepsOk: true, has2569: rec.label.includes('2569') });
          }
        }
      }
    }
    return out;
  })()`, ctx);
  for (const c of checks) {
    assert.ok(Math.abs(c.sum - 1.0) < 1e-6, `Sum != 1 for age=${c.age} risk=${c.risk} style=${c.style}: ${c.sum}`);
    assert.ok(c.goldW <= 0.25 + 1e-9, `Gold > 25% for age=${c.age} risk=${c.risk} style=${c.style}: ${c.goldW}`);
    assert.equal(c.stepsOk, true, `Non-5% step for age=${c.age} risk=${c.risk} style=${c.style}`);
    assert.equal(c.has2569, false, `Discontinued 2569 leaked for age=${c.age} risk=${c.risk} style=${c.style}`);
  }

  // Synthetic Gold-only Sniper risk=50 edge case
  const goldOnly = vm.runInContext(`(() => {
    const savedMetrics = planMetrics;
    const savedCov = covarianceMatrix;
    const safeNav = Array.from({length: 120}, (_, i) => 10 * Math.pow(1.00005, i));
    const goldNav = Array.from({length: 120}, (_, i) => 10 * Math.pow(1.004, i));
    const badNav = Array.from({length: 120}, (_, i) => 10 * Math.pow(0.998, i));
    planMetrics = [
      { name: 'แผนเงินฝากและตราสารหนี้ระยะสั้น', color: '#888', cagr: 0.015, vol: 0.005, mdd: -0.001, cvar: -0.0002, sharpe: 0, sortino: 0, score: 50, isMixable: true, isLock100: false, isDiscontinued: false, nav: safeNav, returns: calcLogReturns(safeNav) },
      { name: 'แผนทองคำ', color: '#f59e0b', cagr: 0.15, vol: 0.15, mdd: -0.10, cvar: -0.02, sharpe: 0.9, sortino: 1.2, score: 80, isMixable: true, isLock100: false, isDiscontinued: false, nav: goldNav, returns: calcLogReturns(goldNav) },
      { name: 'แผนหุ้นไทย', color: '#3b82f6', cagr: -0.05, vol: 0.16, mdd: -0.25, cvar: -0.03, sharpe: -0.4, sortino: -0.5, score: 20, isMixable: true, isLock100: false, isDiscontinued: false, nav: badNav, returns: calcLogReturns(badNav) }
    ];
    covarianceMatrix = calcCovMatrix(planMetrics.map(p => p.returns));
    const rec = generateSniperRecommendation(25, 50);
    planMetrics = savedMetrics;
    covarianceMatrix = savedCov;
    return rec;
  })()`, ctx);
  assert.equal(goldOnly.type, 'mix');
  const gSum = goldOnly.allocation.reduce((a, b) => a + b.weight, 0);
  const gGold = goldOnly.allocation.find(a => a.name === 'แผนทองคำ')?.weight || 0;
  assert.ok(Math.abs(gSum - 1.0) < 1e-6, `Gold-only Sniper sum should be 1.0, got ${gSum}`);
  assert.ok(gGold <= 0.25 + 1e-9, `Gold-only Sniper gold weight should be <= 0.25, got ${gGold}`);
});

// Test 7: generateThreeModels invariants
test('7. generateThreeModels sums to 100%, 5% steps, Gold <= 25%', () => {
  const mods = vm.runInContext('generateThreeModels(20)', ctx);
  assert.equal(mods.length, 3);
  for (const mod of mods) {
    const sum = mod.allocation.reduce((a, b) => a + b.weight, 0);
    const gold = mod.allocation.find(a => a.name === 'แผนทองคำ')?.weight || 0;
    const stepsOk = mod.allocation.every(a => Math.abs((a.weight * 20) - Math.round(a.weight * 20)) < 1e-6);
    assert.ok(Math.abs(sum - 1.0) < 1e-6, `Model ${mod.name} sum != 1: ${sum}`);
    assert.ok(gold <= 0.25 + 1e-9, `Model ${mod.name} gold > 25%: ${gold}`);
    assert.equal(stepsOk, true, `Model ${mod.name} not in 5% steps`);
  }
});

// Test 8: buildBlendedNav starts at t=0 and matches exact daily simple-return compounding
test('8. buildBlendedNav starts at t=0 and matches exact simple-return compounding', () => {
  const res = vm.runInContext(`(() => {
    const p1 = { nav: [100, 110, 99, 100, 105, 110, 115, 120, 125, 130] };
    const p2 = { nav: [100, 90, 99, 100, 102, 104, 106, 108, 110, 112] };
    return buildBlendedNav([0.5, 0.5], [p1, p2]);
  })()`, ctx);
  // Day 1: p1 = +10%, p2 = -10% -> simple blended = 0% -> NAV stays 1.0!
  assert.ok(Math.abs(res.nav[1] - 1.0) < 1e-12, `Expected NAV[1] = 1.0 with simple returns, got ${res.nav[1]}`);
  // Day 2: p1 = -10%, p2 = +10% -> simple blended = 0% -> NAV stays 1.0!
  assert.ok(Math.abs(res.nav[2] - 1.0) < 1e-12, `Expected NAV[2] = 1.0 with simple returns, got ${res.nav[2]}`);
  // Day 3: p1 = +1/99, p2 = +1/99 -> blended = 1/99 -> NAV[3] = 100/99
  assert.ok(Math.abs(res.nav[3] - (100 / 99)) < 1e-12, `Expected NAV[3] = 100/99, got ${res.nav[3]}`);
});

// Test 9: monteCarloSim deterministic, handles negative mu without NaN, mid-year hurdle
test('9. monteCarloSim is deterministic, safe on negative mu, and uses mid-year inflation hurdle', () => {
  const { mc1, mc2, mcNeg } = vm.runInContext(`({
    mc1: monteCarloSim(100000, 30000, 0.12, 0.05, 10, 0.05, 0.08, 200, 40, 0.6, 1.0, 0.85, false),
    mc2: monteCarloSim(100000, 30000, 0.12, 0.05, 10, 0.05, 0.08, 200, 40, 0.6, 1.0, 0.85, false),
    mcNeg: monteCarloSim(100000, 30000, 0.12, 0.05, 5, -1.5, 0.05, 100, 50, 0.3, 1.0, 0.85, true)
  })`, ctx);
  assert.equal(mc1.p50[10], mc2.p50[10], 'Monte Carlo must be deterministic with fixed seed');
  assert.ok(Number.isFinite(mcNeg.p50[5]) && mcNeg.p50[5] > 0, 'Negative mu must not produce NaN');
  // Expected mid-year hurdle for y=0..9 with salary 30000*12=360000, rate=0.15, growth=0.05
  let expectedTarget = 100000 * Math.pow(1.03, 10);
  let curS = 30000 * 12;
  for (let y = 0; y < 10; y++) {
    expectedTarget += curS * 0.15 * Math.pow(1.03, Math.max(0, 10 - y - 0.5));
    curS *= 1.05;
  }
  assert.ok(Math.abs(mc1.targetBalance - expectedTarget) < 1e-6, 'Mid-year inflation hurdle mismatch');
});

// Test 10: renderTactical excludes low-vol & discontinued plans from buy/sell counts
test('10. renderTactical excludes low-vol and discontinued plans from signal counts', () => {
  vm.runInContext(`(() => {
    const saved = planMetrics;
    planMetrics = [
      { name: 'แผนเงินฝาก', color: '#888', vol: 0.005, rsi: 95, ret1M: 0.001, ret3M: 0.003, macd: { hist: 0.0001, histArray: [0, 0.0001], isUnreliable: false }, isDiscontinued: false },
      { name: 'แผนค้าง', color: '#777', vol: 0.15, rsi: 20, ret1M: -0.05, ret3M: -0.10, macd: { hist: -0.1, histArray: [0, -0.1], isUnreliable: false }, isDiscontinued: true },
      { name: 'แผนหุ้นปกติ', color: '#0f0', vol: 0.15, rsi: 25, ret1M: -0.03, ret3M: -0.04, macd: { hist: 0.05, histArray: [-0.01, 0.05], isUnreliable: false }, isDiscontinued: false }
    ];
    renderTactical();
    planMetrics = saved;
  })()`, ctx);
  const summaryHtml = dom.getElementById('tacticalSummary').innerHTML;
  const gridHtml = dom.getElementById('tacticalGrid').innerHTML;
  assert.ok(!gridHtml.includes('แผนค้าง'), 'Discontinued plan must not render in tacticalGrid');
  assert.ok(summaryHtml.includes('สัญญาณซื้อ (Oversold)<br>\n            <b style="color:var(--green);font-size:1.1rem">1</b>'), 'Expected exactly 1 buy signal (excluding discontinued plan)');
  assert.ok(summaryHtml.includes('สัญญาณขาย (Overbought)<br>\n            <b style="color:var(--red);font-size:1.1rem">0</b>'), 'Expected 0 sell signals (excluding low-vol deposit plan with RSI 95)');
});

// Test 11: Static security & SW hygiene checks
test('11. Static security, AI chat history role, and SW hygiene checks', () => {
  assert.ok(!html.includes('AKfycbzlJ'), 'Stale hardcoded GAS URL must be removed');
  assert.ok(html.includes("actionParam = allData ? 'port_only' : 'data'"), 'Dual-Speed action=port_only must be used');
  assert.ok(html.includes("role: 'ai'"), "AI Chat must push role: 'ai' to match GAS backend");
  assert.ok(!html.includes("role: 'model'"), "AI Chat must not push role: 'model' (mismatch with GAS)");
  assert.ok(html.includes('function escapeHtml('), 'Hoisted escapeHtml helper must exist');
  assert.ok(html.includes('function safeGetStorage(') && html.includes('function safeSetStorage('), 'safeGetStorage/safeSetStorage helpers must exist');
  assert.ok(html.includes('id="unlockPortBtn"'), 'unlockPortBtn must exist for optional PIN unlock');
  assert.ok(sw.includes("gpf-robo-cache-v7"), 'SW cache name must be bumped to gpf-robo-cache-v7');
  assert.ok(!sw.includes('apexcharts'), 'Unused apexcharts must be removed from robo sw.js');
  assert.ok(!sw.includes('Sarabun'), 'Unused Sarabun font must be removed from robo sw.js');
});

// Test 12: runStrategyBacktest on real nav_chart.json (T+2 lag, <=12 swaps/yr, zero mutation)
test('12. runStrategyBacktest (tactical & sniper) obeys T+2 lag, <=12 swaps/yr, and does not mutate planMetrics', () => {
  const beforeSnap = vm.runInContext(`JSON.stringify(planMetrics.map(m => ({ name: m.name, cagr: m.cagr, mdd: m.mdd, sharpe: m.sharpe })))`, ctx);
  const t0 = Date.now();
  const btTac = vm.runInContext(`runStrategyBacktest('tactical', 38, 20)`, ctx);
  const btSnp = vm.runInContext(`runStrategyBacktest('sniper', 38, 35)`, ctx);
  const elapsedMs = Date.now() - t0;
  const afterSnap = vm.runInContext(`JSON.stringify(planMetrics.map(m => ({ name: m.name, cagr: m.cagr, mdd: m.mdd, sharpe: m.sharpe })))`, ctx);

  assert.equal(beforeSnap, afterSnap, 'planMetrics must NOT be mutated by backtest');
  assert.ok(elapsedMs < 500, `Both backtests should run fast (<500ms), took ${elapsedMs}ms`);
  for (const [label, bt] of [['tactical', btTac], ['sniper', btSnp]]) {
    assert.ok(bt, `${label} backtest returned null`);
    assert.equal(bt.meta.lagDays, 2, `${label} must enforce T+2 lag`);
    assert.equal(bt.meta.maxSwapsPerYear, 12, `${label} must enforce <=12 swaps/yr`);
    assert.ok(Number.isFinite(bt.strategy.cagr) && Number.isFinite(bt.strategy.mdd) && Number.isFinite(bt.strategy.sharpe), `${label} strategy metrics must be finite`);
    assert.ok(Number.isFinite(bt.benchmark.cagr) && Number.isFinite(bt.benchmark.mdd) && Number.isFinite(bt.benchmark.sharpe), `${label} benchmark metrics must be finite`);
    assert.equal(bt.strategy.nav.length, bt.benchmark.nav.length, `${label} strategy/benchmark window mismatch`);
    for (let i = 1; i < bt.strategy.nav.length; i++) {
      const dailyMove = Math.abs(bt.strategy.nav[i] / bt.strategy.nav[i - 1] - 1);
      assert.ok(dailyMove < 0.10, `${label} impossible single-day jump at ${bt.dates[i]}: ${(dailyMove * 100).toFixed(2)}%`);
    }
    for (const [yr, cnt] of Object.entries(bt.meta.swapsByYear)) {
      assert.ok(cnt <= 12, `${label} year ${yr} exceeded 12 swaps: ${cnt}`);
    }
  }
  // Strategic mode should return null (no backtest needed)
  const btStrat = vm.runInContext(`runStrategyBacktest('strategic', 38, 20)`, ctx);
  assert.equal(btStrat, null);
});

// Test 13: buildRoboContextSummary empty before analysis, bounded after analysis
test('13. buildRoboContextSummary returns empty before analysis and bounded summary after', () => {
  const empty = vm.runInContext('buildRoboContextSummary()', ctx);
  assert.equal(empty, '', 'Should return empty string before analysis');
  const summary = vm.runInContext(`(() => {
    analysisResult = generateRecommendation(38, 20, 'tactical');
    currentAnalysisMeta = { age: 38, risk: 20, style: 'tactical', balance: 340000, salary: 32000, adjustInflation: false };
    currentMcResult = { p50: [340000, 4500000], p10: [340000, 3200000], successRate: 0.91 };
    currentBacktestResult = runStrategyBacktest('tactical', 38, 20);
    return buildRoboContextSummary();
  })()`, ctx);
  assert.ok(summary.length > 50 && summary.length <= 1200, `Unexpected summary length: ${summary.length}`);
  assert.ok(summary.includes('Tactical'), 'Summary should include style');
  assert.ok(summary.includes('Monte Carlo'), 'Summary should include Monte Carlo P50');
  assert.ok(summary.includes('Backtest'), 'Summary should include Backtest summary');
});

// Test 14: Frontend roboContext payload & GAS Code.js compatibility check
test('14. Frontend sends roboContext and GAS Code.js accepts ai/model roles + capped roboContext', () => {
  assert.ok(html.includes('roboContext, deviceId: getDeviceId()'), 'AI Chat POST must include roboContext');
  assert.ok(html.includes('fetchAiResponse(text, historyPayload, roboContext)'), 'google.script.run must pass roboContext');
  const gasPath = path.resolve(rootDir, '..', 'GPF1', 'appsscript', 'Code.js');
  if (fs.existsSync(gasPath)) {
    const gasCode = fs.readFileSync(gasPath, 'utf8');
    new vm.Script(gasCode, { filename: 'appsscript/Code.js' });
    assert.ok(gasCode.includes("payload.roboContext || ''"), 'GAS doPost must pass payload.roboContext');
    assert.ok(gasCode.includes("function fetchAiResponse(userMessage, history = [], roboContext = '')"), 'GAS fetchAiResponse must accept roboContext');
    assert.ok(gasCode.includes(".slice(0, 1500)"), 'GAS must cap roboContext length');
    assert.ok(gasCode.includes("msg.role === 'ai' || msg.role === 'model'"), 'GAS must accept both ai and model roles');
  }
});

// Test 15: evaluateDailyActions on real nav_chart.json (sniper risk=35, non-mutating, exit_switch alert)
test('15. evaluateDailyActions classifies fresh entries, flags held exit_switch, and does not mutate planMetrics', () => {
  const beforeSnap = vm.runInContext(`JSON.stringify(planMetrics.map(m => ({ name: m.name, cagr: m.cagr, mdd: m.mdd, sharpe: m.sharpe })))`, ctx);
  const t0 = Date.now();
  const report = vm.runInContext(`evaluateDailyActions('sniper', 38, 35, { heldPlans: ['แผนหุ้นต่างประเทศ'], swapsUsed: 2 })`, ctx);
  const elapsedMs = Date.now() - t0;
  const afterSnap = vm.runInContext(`JSON.stringify(planMetrics.map(m => ({ name: m.name, cagr: m.cagr, mdd: m.mdd, sharpe: m.sharpe })))`, ctx);

  assert.equal(beforeSnap, afterSnap, 'planMetrics must NOT be mutated');
  assert.ok(elapsedMs < 200, `evaluateDailyActions should be fast (<200ms), took ${elapsedMs}ms`);
  assert.ok(report, 'report should not be null');
  assert.ok(report.riskyPicks.length >= 1, 'Expected at least 1 sniper pick on 2026-12-17');
  for (const p of report.riskyPicks) {
    assert.ok(p.streak >= 1, `${p.name} streak should be >= 1`);
    assert.ok(Number.isFinite(p.moveSinceEntry), `${p.name} moveSinceEntry should be finite`);
    assert.ok(['fresh_entry', 'late_entry', 'cycle_expired'].includes(p.status), `Invalid status: ${p.status}`);
  }
  const reit = report.riskyPicks.find(p => p.name.includes('อสังหาริมทรัพย์ไทย'));
  assert.ok(reit, 'Expected แผนกองทุนอสังหาริมทรัพย์ไทย in sniper picks');
  assert.equal(reit.status, 'fresh_entry', 'REIT pick with 2-day streak and RSI 55.1 should be fresh_entry');
  const exitAlert = report.heldAlerts.find(a => a.planName === 'แผนหุ้นต่างประเทศ');
  assert.ok(exitAlert && exitAlert.status === 'exit_switch', 'Held plan outside picks must trigger exit_switch alert');
});

// Test 16: evaluateDailyActions handles quota exhausted (12/12) & WAIT / RISK-OFF market
test('16. evaluateDailyActions handles swap quota exhausted and WAIT/RISK-OFF market', () => {
  const qReport = vm.runInContext(`evaluateDailyActions('sniper', 38, 35, { heldPlans: ['แผนหุ้นต่างประเทศ'], swapsUsed: 12 })`, ctx);
  assert.equal(qReport.verdict.quotaExhausted, true);
  assert.equal(qReport.verdict.remainingSwaps, 0);
  assert.equal(qReport.verdict.code, 'quota_exhausted');

  const waitReport = vm.runInContext(`(() => {
    const saved = planMetrics;
    const safeNav = Array.from({length: 120}, (_, i) => 10 * Math.pow(1.00005, i));
    const downNav = Array.from({length: 120}, (_, i) => 10 * Math.pow(0.996, i));
    planMetrics = [
      { name: 'แผนเงินฝากและตราสารหนี้ระยะสั้น', color: '#888', cagr: 0.015, vol: 0.005, mdd: -0.001, cvar: -0.0002, sharpe: 0, sortino: 0, score: 50, isMixable: true, isLock100: false, isDiscontinued: false, nav: safeNav, returns: calcLogReturns(safeNav) },
      { name: 'แผนหุ้นไทย', color: '#3b82f6', cagr: -0.10, vol: 0.16, mdd: -0.35, cvar: -0.03, sharpe: -0.7, sortino: -0.9, score: 10, isMixable: true, isLock100: false, isDiscontinued: false, nav: downNav, returns: calcLogReturns(downNav) }
    ];
    const r = evaluateDailyActions('tactical', 38, 20, { heldPlans: [], swapsUsed: 0 });
    planMetrics = saved;
    return r;
  })()`, ctx);
  assert.equal(waitReport.isWaitOrRiskOff, true);
  assert.equal(waitReport.verdict.code, 'wait_safe');
});

// Test 17: renderActionAssistant, renderTactical consistency, and AI chat verdict integration
test('17. renderActionAssistant & renderTactical stay synced and AI chat context includes verdict', () => {
  const ctxSummary = vm.runInContext(`(() => {
    analysisResult = generateRecommendation(38, 35, 'sniper');
    currentAnalysisMeta = { age: 38, risk: 35, style: 'sniper', balance: 340000, salary: 32000, adjustInflation: false };
    currentMcResult = { p50: [340000, 4500000], p10: [340000, 3200000], successRate: 0.91 };
    currentBacktestResult = runStrategyBacktest('sniper', 38, 35);
    currentActionReport = evaluateDailyActions('sniper', 38, 35, { heldPlans: ['แผนหุ้นต่างประเทศ'], swapsUsed: 1 });
    renderActionAssistant(currentActionReport, 'sniper');
    renderTactical();
    return buildRoboContextSummary();
  })()`, ctx);
  assert.ok(dom.getElementById('actionVerdictBanner').innerHTML.includes('พิจารณาเปลี่ยนแผน'), 'Verdict banner should advise switching');
  assert.ok(dom.getElementById('actionHeldAlerts').innerHTML.includes('แผนหุ้นต่างประเทศ'), 'Held alert should list held plan');
  assert.ok(dom.getElementById('actionPlanList').innerHTML.includes('เข้าจังหวะวันนี้ได้'), 'Plan list should mark fresh entry');
  assert.ok(dom.getElementById('tacticalSummary').innerHTML.includes('เข้าจังหวะได้'), 'Tab 6 summary should include action strip');
  assert.ok(dom.getElementById('tacticalGrid').innerHTML.includes('💼 ถืออยู่'), 'Tab 6 card should mark held plan');
  assert.ok(ctxSummary.includes('สถานะตัดสินใจวันนี้:'), 'AI chat context should include daily verdict');
});

// Test 18: Apple Design CSS accessibility/responsive rules & Tab 6 filter pills
test('18. Apple Design accessibility/responsive CSS rules and setTacticalFilter work cleanly', () => {
  assert.ok(html.includes('prefers-reduced-motion: reduce'), 'Missing prefers-reduced-motion rule');
  assert.ok(html.includes('prefers-reduced-transparency: reduce'), 'Missing prefers-reduced-transparency rule');
  assert.ok(html.includes('prefers-contrast: more'), 'Missing prefers-contrast rule');
  assert.ok(html.includes('font-variant-numeric:tabular-nums'), 'Missing tabular-nums rule');
  assert.ok(html.includes('.rec-kpi-grid'), 'Missing .rec-kpi-grid');
  assert.ok(html.includes('.tac-filter-bar'), 'Missing .tac-filter-bar');
  assert.ok(html.includes('@media(max-width:1040px){.tactical-grid{grid-template-columns:repeat(2,1fr)}}'), 'Missing iPad 2-col tactical grid');

  const counts = vm.runInContext(`(() => {
    setTacticalFilter('all');
    const allCount = (document.getElementById('tacticalGrid').innerHTML.match(/class="tac-card"/g) || []).length;
    setTacticalFilter('fresh');
    const freshCount = (document.getElementById('tacticalGrid').innerHTML.match(/class="tac-card"/g) || []).length;
    setTacticalFilter('exit');
    const exitCount = (document.getElementById('tacticalGrid').innerHTML.match(/class="tac-card"/g) || []).length;
    setTacticalFilter('all');
    const restoredCount = (document.getElementById('tacticalGrid').innerHTML.match(/class="tac-card"/g) || []).length;
    return { allCount, freshCount, exitCount, restoredCount };
  })()`, ctx);
  assert.ok(counts.allCount >= 10, `Expected >=10 active cards, got ${counts.allCount}`);
  assert.equal(counts.freshCount, 2, `Expected 2 fresh cards for Sniper risk=35, got ${counts.freshCount}`);
  assert.equal(counts.exitCount, 1, `Expected 1 exit card (held foreign equity), got ${counts.exitCount}`);
  assert.equal(counts.restoredCount, counts.allCount, 'Resetting filter to all must restore all active cards');
});

console.log(`\n🎉 All ${passed} GPF Robo tests passed!\n`);
