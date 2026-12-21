import assert from 'node:assert';
import fs from 'node:fs';
import vm from 'node:vm';

console.log('--- Testing gpfnav69.html: Dual-Perspective PnL & Anti-Inflation Logic ---');

// [Test 1] Verify Constants and Math Parity
const BASE_DEC_2564 = {
  TOTAL_VALUE: 117008.99,
  PAST_PROFIT: 16715.30,
  COMPENSATION: 23638.61,
  MEMBER_AND_GOV: 76655.08,
  TRUE_PRINCIPAL: 100293.69
};

assert.strictEqual(
  Number((BASE_DEC_2564.TOTAL_VALUE - BASE_DEC_2564.PAST_PROFIT).toFixed(2)),
  BASE_DEC_2564.TRUE_PRINCIPAL,
  'True principal must equal Total Value minus Past Profit'
);

assert.strictEqual(
  Number((BASE_DEC_2564.MEMBER_AND_GOV + BASE_DEC_2564.COMPENSATION).toFixed(2)),
  BASE_DEC_2564.TRUE_PRINCIPAL,
  'True principal must equal Member+Gov plus Compensation'
);
console.log('✓ [Test 1] 2564 Accounting Parity verified (100,293.69 ฿)');

// [Test 2] Active Era calculation
const sampleTotalValue = 314072.09;
const sampleTotalContrib = 140332.40;

const activeCost = BASE_DEC_2564.TOTAL_VALUE + sampleTotalContrib;
const activeProfit = sampleTotalValue - activeCost;
const activePct = (activeProfit / activeCost) * 100;

assert.strictEqual(Number(activeCost.toFixed(2)), 257341.39);
assert.strictEqual(Number(activeProfit.toFixed(2)), 56730.70);
assert.strictEqual(Number(activePct.toFixed(2)), 22.04);
console.log('✓ [Test 2] Active Era Management Profit verified: +56,730.70 ฿ (+22.04%)');

// [Test 3] Lifetime Wealth calculation
const lifetimeCost = BASE_DEC_2564.TRUE_PRINCIPAL + sampleTotalContrib;
const lifetimeProfit = sampleTotalValue - lifetimeCost;
const lifetimePct = (lifetimeProfit / lifetimeCost) * 100;

assert.strictEqual(Number(lifetimeCost.toFixed(2)), 240626.09);
assert.strictEqual(Number(lifetimeProfit.toFixed(2)), 73446.00);
assert.strictEqual(Number(lifetimePct.toFixed(2)), 30.52);

// Lifetime Profit MUST exactly equal Active Profit + Past Returns
assert.strictEqual(
  Number((activeProfit + BASE_DEC_2564.PAST_PROFIT).toFixed(2)),
  Number(lifetimeProfit.toFixed(2))
);
console.log('✓ [Test 3] Lifetime Wealth Profit verified: +73,446.00 ฿ (+30.52%)');

// [Test 4] Verify public/gpfnav69/index.html and dist/gpfnav69/index.html file contents
const publicHtmlPath = fs.existsSync('c:/Users/TNKPTP/Documents/GPF-Remaster/public/gpfnav69/index.html')
  ? 'c:/Users/TNKPTP/Documents/GPF-Remaster/public/gpfnav69/index.html'
  : 'c:/Users/TNKPTP/Documents/GPF-Remaster/public/gpfnav69.html';
const distHtmlPath = fs.existsSync('c:/Users/TNKPTP/Documents/GPF-Remaster/dist/gpfnav69/index.html')
  ? 'c:/Users/TNKPTP/Documents/GPF-Remaster/dist/gpfnav69/index.html'
  : 'c:/Users/TNKPTP/Documents/GPF-Remaster/dist/gpfnav69.html';

const publicHtml = fs.readFileSync(publicHtmlPath, 'utf-8');
const distHtml = fs.existsSync(distHtmlPath) ? fs.readFileSync(distHtmlPath, 'utf-8') : publicHtml;

assert.ok(publicHtml.includes('BASE_DEC_2564'), 'public/gpfnav69/index.html contains BASE_DEC_2564');
assert.ok(publicHtml.includes('switchPnlMode'), 'public/gpfnav69/index.html contains switchPnlMode');
assert.ok(publicHtml.includes('tab-pnl-active'), 'public/gpfnav69/index.html contains tab-pnl-active');
assert.ok(publicHtml.includes('tab-pnl-lifetime'), 'public/gpfnav69/index.html contains tab-pnl-lifetime');

if (fs.existsSync(distHtmlPath)) {
  assert.ok(distHtml.includes('BASE_DEC_2564'), 'dist/gpfnav69 contains BASE_DEC_2564');
  assert.ok(distHtml.includes('switchPnlMode'), 'dist/gpfnav69 contains switchPnlMode');
}
console.log('✓ [Test 4] HTML file structures and dual-perspective elements verified');

// Load real inline main <script> into a sandboxed VM context (stubbing DOM/fetch/localStorage)
const mainScriptMatch = publicHtml.match(/<script>([\s\S]*?)<\/script>\s*<!-- PWA:/);
assert.ok(mainScriptMatch, 'Main inline <script> block must be present before PWA block');
const mainScriptCode = mainScriptMatch[1];

// Syntax check the full script block
new vm.Script(mainScriptCode, { filename: 'public/gpfnav69/index.html' });

// Extract pure helper functions by evaluating script in a stubbed browser context
const noopEl = () => ({
  style: {},
  innerHTML: '',
  innerText: '',
  textContent: '',
  value: '',
  children: [],
  open: false,
  classList: { add() {}, remove() {} },
  querySelector() { return null; },
  appendChild() {},
  getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; },
  previousElementSibling: { textContent: '' }
});
const sandbox = {
  console: { log() {}, warn() {}, error() {} },
  Math, Date, Number, String, Array, Object, Set, WeakMap, JSON, Promise,
  isNaN, isFinite, parseInt, parseFloat,
  setTimeout: () => 0,
  clearTimeout: () => {},
  requestAnimationFrame: () => {},
  GAS_URL: 'https://example.invalid/exec',
  fetch: () => new Promise(() => {}),
  localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  document: {
    getElementById: () => noopEl(),
    querySelector: () => noopEl(),
    querySelectorAll: () => [],
    createElement: () => noopEl(),
    body: { appendChild() {} }
  },
  window: { globalTotalValue: 0, globalTotalCost: 0, location: { reload() {} } },
  crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000001' }
};
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(mainScriptCode, sandbox);

// [Test 5] getEffectivePortfolioMetrics: anti-double-counting pre-2565 contribs
const portWithPre65 = {
  startingCost: 117008.99,
  totalContrib: 10000, // includes 2000 pre-2565 + 8000 post-2565
  contribs: [
    { date: '01/2564', amount: 1000 },
    { date: '12/2564', amount: 1000 },
    { date: '01/2565', amount: 3000 },
    { date: '02/2565', amount: 5000 }
  ]
};
const m1 = sandbox.getEffectivePortfolioMetrics(portWithPre65);
assert.strictEqual(m1.contribsBefore65, 2000, 'Must detect pre-2565 contributions');
assert.strictEqual(m1.contribsActiveEra, 8000, 'Must sum 2565+ contributions');
assert.strictEqual(m1.effectiveNewContrib, 8000, 'Must exclude pre-2565 contribs from new contrib');
assert.strictEqual(Number(m1.activeCost.toFixed(2)), 125008.99, 'activeCost must not double-count pre-2565');
assert.strictEqual(m1.activeCashflows.length, 3, 'activeCashflows must have base + 2 post-2565 entries only');
assert.strictEqual(m1.activeCashflows[0].amount, -117008.99);

const portOnly65Plus = {
  startingCost: 117008.99,
  totalContrib: 5000,
  contribs: [
    { date: '01/2565', amount: 2000 },
    { date: '02/2565', amount: 3000 }
  ]
};
const m2 = sandbox.getEffectivePortfolioMetrics(portOnly65Plus);
assert.strictEqual(m2.contribsBefore65, 0);
assert.strictEqual(m2.effectiveNewContrib, 5000, 'Must equal totalContrib when no pre-2565 contribs exist');
console.log('✓ [Test 5] getEffectivePortfolioMetrics anti-double-counting verified');

// [Test 6] calcXIRR: positive, negative (bisection fallback), and invalid inputs
const xirrPos = sandbox.calcXIRR([
  { date: new Date(2024, 0, 1), amount: -100000 },
  { date: new Date(2024, 11, 31), amount: 110000 }
], 0.05);
assert.ok(xirrPos !== null && Math.abs(xirrPos - 0.10) < 0.002, `Expected ~10% XIRR, got ${xirrPos}`);

const xirrNeg = sandbox.calcXIRR([
  { date: new Date(2024, 0, 1), amount: -100000 },
  { date: new Date(2024, 11, 31), amount: 70000 }
], 0.1);
assert.ok(xirrNeg !== null && Math.abs(xirrNeg - (-0.30)) < 0.005, `Expected ~-30% XIRR, got ${xirrNeg}`);

const xirrSteepNeg = sandbox.calcXIRR([
  { date: new Date(2024, 0, 1), amount: -100000 },
  { date: new Date(2025, 0, 1), amount: 10000 }
], 0.5);
assert.ok(xirrSteepNeg !== null && Math.abs(xirrSteepNeg - (-0.90)) < 0.01, `Expected ~-90% XIRR, got ${xirrSteepNeg}`);

assert.strictEqual(sandbox.calcXIRR([{ date: new Date(2024, 0, 1), amount: -100 }]), null, '<2 flows -> null');
assert.strictEqual(sandbox.calcXIRR([
  { date: new Date(2024, 0, 1), amount: -100 },
  { date: new Date(2025, 0, 1), amount: -100 }
]), null, 'all negative -> null');
assert.strictEqual(sandbox.calcXIRR([
  { date: new Date(2024, 0, 1), amount: -100 },
  { date: new Date(2024, 0, 1), amount: 110 }
]), null, 'zero time span -> null');
console.log('✓ [Test 6] calcXIRR positive, negative, bisection fallback, and guards verified');

// [Test 7] calcModifiedDietz: exact math & strict > startMs boundary
const startMs = new Date(2025, 0, 1).getTime();
const midMs = new Date(2025, 0, 16).getTime();
const endMs = new Date(2025, 0, 31).getTime();
const dRes = sandbox.calcModifiedDietz(
  100000,
  112000,
  [
    { date: new Date(startMs), amount: -5000 }, // MUST be ignored (strict > startMs)
    { date: new Date(midMs), amount: -10000 }   // weight = 15/30 = 0.5 -> weighted = 5000
  ],
  startMs,
  endMs
);
assert.strictEqual(dRes.netCF, 10000, 'Cashflow at startMs must NOT be double-counted');
assert.strictEqual(dRes.profit, 2000, 'Profit = 112000 - 100000 - 10000 = 2000');
assert.ok(Math.abs(dRes.pct - (2000 / 105000) * 100) < 1e-6, `Expected Dietz ~1.90476%, got ${dRes.pct}`);
console.log('✓ [Test 7] calcModifiedDietz math & strict > startMs boundary verified');

// [Test 8] parseDateDMY: BE leap year, single-digit, ISO, and invalid rollover
const dLeap = sandbox.parseDateDMY('29/02/2567');
assert.ok(dLeap && dLeap.getFullYear() === 2024 && dLeap.getMonth() === 1 && dLeap.getDate() === 29, '29/02/2567 -> 2024-02-29');
const dSingle = sandbox.parseDateDMY('2/7/2567');
assert.ok(dSingle && dSingle.getFullYear() === 2024 && dSingle.getMonth() === 6 && dSingle.getDate() === 2, '2/7/2567 -> 2024-07-02');
const dIso = sandbox.parseDateDMY('2026-05-13');
assert.ok(dIso && dIso.getFullYear() === 2026 && dIso.getMonth() === 4 && dIso.getDate() === 13, '2026-05-13 parsed');
assert.strictEqual(sandbox.parseDateDMY('31/02/2567'), null, 'Invalid calendar rollover must return null');
console.log('✓ [Test 8] parseDateDMY BE leap year, single-digit, ISO & rollover guard verified');

// [Test 9] findClosestDateIndex binary search & applyStaticSummaryOverlay
const sampleDates = ['2025-01-01', '2025-01-10', '2025-01-20', '2025-01-30'];
const ts = sandbox.getDateTimestamps(sampleDates);
assert.strictEqual(sandbox.findClosestDateIndex(ts, new Date(2025, 0, 1).getTime()), 0);
assert.strictEqual(sandbox.findClosestDateIndex(ts, new Date(2025, 0, 11).getTime()), 1);
assert.strictEqual(sandbox.findClosestDateIndex(ts, new Date(2025, 0, 19).getTime()), 2);
assert.strictEqual(sandbox.findClosestDateIndex(ts, new Date(2025, 1, 5).getTime()), 3);
assert.strictEqual(sandbox.findClosestDateIndex([], new Date(2025, 0, 1).getTime()), -1);

const targetOverlay = {
  endDate: '2026-11-17',
  dates: ['2026-11-17'],
  fullDates: ['2026-11-17'],
  plans: [
    { key: 'แผนทองคำ', label: 'แผนทองคำ', data: [58.0], fullData: [58.0] },
    { key: 'แผนหุ้นไทย', label: 'แผนหุ้นไทย', data: [25.0], fullData: [25.0] }
  ]
};
const overlaid = sandbox.applyStaticSummaryOverlay(targetOverlay, {
  latestDate: '2026-11-18',
  plans: { 'แผนทองคำ': { latestNav: 59.5 } } // แผนหุ้นไทย omitted -> must push null to keep indices aligned
});
assert.strictEqual(overlaid, true);
assert.strictEqual(targetOverlay.dates.length, 2);
assert.strictEqual(targetOverlay.fullDates.length, 2);
assert.deepStrictEqual(targetOverlay.plans[0].data, [58.0, 59.5]);
assert.deepStrictEqual(targetOverlay.plans[1].data, [25.0, null]);
assert.strictEqual(targetOverlay.plans[1].fullData.length, targetOverlay.fullDates.length);
console.log('✓ [Test 9] findClosestDateIndex & applyStaticSummaryOverlay index alignment verified');

// [Test 10] HTML Structure, Auth Containment & Security Guards
const mainContentStart = publicHtml.indexOf('<div id="main-content"');
const mockBoxIdx = publicHtml.indexOf('id="mockport-box"');
const updateBoxIdx = publicHtml.indexOf('id="update-box"');
const scriptIdx = publicHtml.indexOf('<script>', updateBoxIdx);
// Ensure there are no premature extra closing </div> before mockport-box
const sliceBeforeMock = publicHtml.slice(mainContentStart, mockBoxIdx);
const opensBeforeMock = (sliceBeforeMock.match(/<div\b/g) || []).length;
const closesBeforeMock = (sliceBeforeMock.match(/<\/div>/g) || []).length;
assert.strictEqual(opensBeforeMock - closesBeforeMock, 1, 'Exactly #main-content must remain open at #mockport-box');

const snapCardStart = publicHtml.indexOf('id="snapshot-card"');
const snapChartStart = publicHtml.indexOf('id="chart-container"');
const snapSlice = publicHtml.slice(snapCardStart, snapChartStart);
assert.ok(snapSlice.indexOf('</details>') < snapSlice.lastIndexOf('</div>'), '</details> must close before #snapshot-card </div>');

assert.ok(publicHtml.includes('chart.js@4.4.7/dist/chart.umd.min.js'), 'Chart.js must be pinned to 4.4.7');
assert.ok(publicHtml.includes('escapeHtml'), 'escapeHtml helper must be present');
assert.ok(publicHtml.includes('totalCost > 0 ? ((totalValue - totalCost) / totalCost) * 100 : 0'), 'saveSnapshot divide-by-zero guard must be present');

const swContent = fs.readFileSync('c:/Users/TNKPTP/Documents/GPF-Remaster/public/gpfnav69/sw.js', 'utf-8');
assert.ok(!swContent.includes('apexcharts'), 'sw.js must not precache unused apexcharts');
assert.ok(!swContent.includes('flatpickr'), 'sw.js must not precache unused flatpickr');
assert.ok(swContent.includes('chart.js@4.4.7'), 'sw.js must precache pinned chart.js');

const headersExist = fs.existsSync('c:/Users/TNKPTP/Documents/GPF-Remaster/public/_headers');
assert.ok(headersExist, 'public/_headers must exist for Cloudflare Pages security headers');
console.log('✓ [Test 10] HTML structure, auth containment, pinned Chart.js, sw.js & _headers verified');

// [Test 11] buildNavDataFromStaticChart & mergeStaticNavIntoData
const mockStaticChart = {
  dates: ['2026-12-12', '2026-12-15'],
  series: [
    { name: 'แผนทองคำ', data: [55.1, 56.2] },
    { name: 'แผนหุ้นไทย', data: [29.0, 29.5] }
  ]
};
const builtNav = sandbox.buildNavDataFromStaticChart(mockStaticChart);
assert.ok(builtNav, 'buildNavDataFromStaticChart must return parsed nav object');
assert.strictEqual(builtNav.endDate, '2026-12-15');
assert.strictEqual(builtNav.plans.length, 2);
assert.strictEqual(builtNav.plans[0].color, '#FFC107', 'Gold plan color must match PLAN_COLORS');
assert.deepStrictEqual(builtNav.plans[0].fullData, [55.1, 56.2]);

const staleGasData = {
  endDate: '2026-11-17',
  dates: ['2026-11-17'],
  fullDates: ['2026-11-17'],
  plans: [{ key: 'แผนทองคำ', label: 'แผนทองคำ', color: '#FFC107', data: [54.0], fullData: [54.0] }],
  myPort: { units: [{ plan: 'แผนทองคำ', units: 100 }] },
  mockPort: { startCapital: 10000 }
};
const didMerge = sandbox.mergeStaticNavIntoData(staleGasData, builtNav);
assert.strictEqual(didMerge, true);
assert.strictEqual(staleGasData.endDate, '2026-12-15');
assert.strictEqual(staleGasData.plans.length, 2);
assert.strictEqual(staleGasData.myPort.units[0].units, 100, 'Must preserve myPort');
assert.strictEqual(staleGasData.mockPort.startCapital, 10000, 'Must preserve mockPort');

const fresherGasData = { endDate: '2026-12-20', dates: ['2026-12-20'], plans: [{ key: 'แผนทองคำ', data: [57] }] };
assert.strictEqual(sandbox.mergeStaticNavIntoData(fresherGasData, builtNav), false, 'Must not overwrite fresher GAS data');
console.log('✓ [Test 11] buildNavDataFromStaticChart & mergeStaticNavIntoData verified');

// [Test 12] calcDirect1DPnl: exact units × ΔNAV, null-skipping, and insufficient-data guard
const directRes = sandbox.calcDirect1DPnl(
  {
    units: [
      { plan: 'แผนทองคำ', units: 100 },
      { plan: 'แผนหุ้นไทย', units: 200 },
      { plan: 'แผนที่ไม่มีหน่วย', units: 0 }
    ]
  },
  [
    { key: 'แผนทองคำ', label: 'แผนทองคำ', fullData: [50.0, null, 52.0, null] }, // latest=52, prev=50 -> +200
    { key: 'แผนหุ้นไทย', label: 'แผนหุ้นไทย', fullData: [30.0, 29.5] }          // latest=29.5, prev=30 -> -100
  ]
);
assert.ok(directRes, 'calcDirect1DPnl must return result');
assert.strictEqual(Number(directRes.profit.toFixed(2)), 100.00, '100*(52-50) + 200*(29.5-30) = +100');
assert.strictEqual(Number(directRes.prevVal.toFixed(2)), 11000.00);
assert.strictEqual(Number(directRes.pct.toFixed(4)), Number(((100 / 11000) * 100).toFixed(4)));
assert.strictEqual(
  sandbox.calcDirect1DPnl(
    { units: [{ plan: 'แผนทองคำ', units: 10 }] },
    [{ key: 'แผนทองคำ', label: 'แผนทองคำ', fullData: [null, 50.0] }]
  ),
  null,
  'Must return null when fewer than 2 valid NAV points exist'
);
console.log('✓ [Test 12] calcDirect1DPnl exact math, null-skipping & guard verified');

// [Test 13] Dual-speed port_only fallback & dual-line growth chart elements
assert.ok(publicHtml.includes('action=port_only'), 'Must try action=port_only first');
assert.ok(publicHtml.includes('action=data'), 'Must fall back to action=data for old GAS');
assert.ok(publicHtml.includes('กราฟมูลค่าพอร์ต vs ต้นทุนสะสม'), 'Dual-line growth chart header must be present');
assert.ok(publicHtml.includes("label: 'ต้นทุนสะสม'"), 'Cost basis dataset must be rendered on growth chart');
console.log('✓ [Test 13] Dual-speed port_only fallback & dual-line growth chart verified');

// [Test 14] calcCostAtDate: monotonic clean stepped cost curve (immune to dirty snapshot.cost)
const mCost = sandbox.getEffectivePortfolioMetrics({
  startingCost: 117008.99,
  totalContrib: 10000, // includes 2000 pre-65 + 8000 active era
  contribs: [
    { date: '01/2564', amount: 2000 },
    { date: '07/2569', amount: 3000 },
    { date: '10/2569', amount: 5000 }
  ]
});
const cBefore = sandbox.calcCostAtDate(mCost, 'active', new Date(2026, 6, 1).getTime());
const cMid = sandbox.calcCostAtDate(mCost, 'active', new Date(2026, 7, 1).getTime());
const cEnd = sandbox.calcCostAtDate(mCost, 'active', new Date(2026, 11, 15).getTime());
const cLifeEnd = sandbox.calcCostAtDate(mCost, 'lifetime', new Date(2026, 11, 15).getTime());
assert.strictEqual(Number(cBefore.toFixed(2)), 117008.99, 'Before 07/2569 contrib -> base only');
assert.strictEqual(Number(cMid.toFixed(2)), 120008.99, 'After 07/2569 contrib -> base + 3000');
assert.strictEqual(Number(cEnd.toFixed(2)), Number(mCost.activeCost.toFixed(2)), 'End matches activeCost without pre-65 double count');
assert.strictEqual(Number(cLifeEnd.toFixed(2)), Number(mCost.lifetimeCost.toFixed(2)), 'Lifetime end matches lifetimeCost');
assert.ok(cBefore <= cMid && cMid <= cEnd, 'Cost curve must be monotonically non-decreasing');
console.log('✓ [Test 14] calcCostAtDate clean stepped curve & dual-mode parity verified');

// [Test 15] filterContinuousSnapshots: removes multi-year seed gap (e.g. 2021-12-31 -> 2026-07-07)
const gappedSnaps = [
  { date: new Date(2021, 11, 31).getTime(), value: 117008.99 },
  { date: new Date(2026, 6, 7).getTime(), value: 330000 },
  { date: new Date(2026, 7, 13).getTime(), value: 335000 },
  { date: new Date(2026, 11, 15).getTime(), value: 340000 }
];
const continuous = sandbox.filterContinuousSnapshots(gappedSnaps, 90);
assert.strictEqual(continuous.length, 3, 'Must drop the 2021 seed point across the 4.5-year gap');
assert.strictEqual(continuous[0].value, 330000);
assert.strictEqual(sandbox.filterContinuousSnapshots(gappedSnaps.slice(0, 2), 90).length, 2, 'Must keep both if only 2 snaps exist');
console.log('✓ [Test 15] filterContinuousSnapshots seed-gap removal verified');

// [Test 16] Parity between XIRR 1M/6M and Snapshot 1M/6M using getValuationDate + findClosestSnapshot
const valDate = sandbox.getValuationDate({ endDate: '2026-12-15' });
const valMs = valDate.getTime();
const t1m = new Date(valDate.getFullYear(), valDate.getMonth() - 1, valDate.getDate()).getTime();
const paritySnaps = [
  { date: new Date(2026, 10, 14).getTime(), value: 340000 },
  { date: new Date(2026, 10, 20).getTime(), value: 342000 }
];
const sPicked = sandbox.findClosestSnapshot(paritySnaps, t1m, 7);
assert.strictEqual(sPicked.value, 340000, 'Must pick 2026-11-14 (1 day away from 2026-11-15)');
const dParity = sandbox.calcModifiedDietz(sPicked.value, 340090.73, mCost.activeCashflows, sPicked.date, valMs);
assert.ok(isFinite(dParity.pct) && dParity.profit > 0);
assert.ok(publicHtml.includes('(ตั้งแต่ปี 65)'), 'XIRR header must clarify (ตั้งแต่ปี 65)');
console.log('✓ [Test 16] 1M/6M valuation date & snapshot lookup parity verified');

console.log('ALL GPFNAV69 DUAL-PNL TESTS PASSED SUCCESSFULLY!');
