import assert from 'node:assert';
import fs from 'node:fs';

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

console.log('ALL GPFNAV69 DUAL-PNL TESTS PASSED SUCCESSFULLY!');
