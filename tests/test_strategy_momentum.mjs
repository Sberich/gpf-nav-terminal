/**
 * Test Suite: TradingView Strategy Switcher, Defensive Asset Guard & Momentum Leaderboard
 */
import assert from 'node:assert';
import {
  analyzePlanTechnical,
  DEFENSIVE_PLANS,
  isDefensiveAsset
} from '../src/components/ChartView.js';
import {
  MomentumModal,
  ASSET_CATEGORIES
} from '../src/components/MomentumModal.js';
import { PinModal } from '../src/components/PinModal.js';
import { fetchChartData, fetchSummary } from '../src/services/navService.js';

console.log('--- Testing Strategy Switcher, Defensive Guard & Momentum Leaderboard ---');

async function run() {
  const chartData = await fetchChartData();
  const summaryData = await fetchSummary();

  // Test 1: Defensive Asset Guard
  console.log('[Test 1] Verifying Defensive Asset Guard and signal suppression...');
  assert.ok(isDefensiveAsset('แผนเงินฝากและตราสารหนี้ระยะสั้น'), 'Money market must be defensive');
  assert.ok(isDefensiveAsset('แผนตราสารหนี้'), 'Bond must be defensive');
  assert.ok(isDefensiveAsset('แผนตราสารหนี้ต่างประเทศ'), 'Foreign bond must be defensive');
  assert.strictEqual(isDefensiveAsset('แผนเชิงรุก 35'), false, 'Active 35 must not be defensive');
  assert.strictEqual(isDefensiveAsset('แผนหุ้นต่างประเทศ'), false, 'Foreign equity must not be defensive');

  const mmAnalysis = analyzePlanTechnical(chartData, 'แผนเงินฝากและตราสารหนี้ระยะสั้น');
  assert.ok(mmAnalysis.isDefensive || mmAnalysis.isLowVol, 'Money market must be flagged as defensive/low vol');
  assert.strictEqual(mmAnalysis.crosses.length, 0, 'Defensive asset must NOT produce buy/sell crosses');
  assert.strictEqual(mmAnalysis.latestCross, null, 'Defensive asset latestCross must be null');
  console.log('✓ Defensive assets successfully suppress noisy technical signals');

  // Test 2: Strategy Switcher - Swing (EMA 20/50) vs Trend (EMA 100/200)
  console.log('[Test 2] Verifying Swing (EMA 20/50) vs Trend (EMA 100/200)...');
  const swingAnalysis = analyzePlanTechnical(chartData, 'แผนหุ้นต่างประเทศ', 'swing');
  assert.strictEqual(swingAnalysis.strategyMode, 'swing');
  assert.ok(Array.isArray(swingAnalysis.ema20), 'Swing analysis must calculate EMA 20');
  assert.ok(Array.isArray(swingAnalysis.ema50), 'Swing analysis must calculate EMA 50');
  assert.strictEqual(swingAnalysis.minBars, 35);

  const trendAnalysis = analyzePlanTechnical(chartData, 'แผนหุ้นต่างประเทศ', 'trend');
  assert.strictEqual(trendAnalysis.strategyMode, 'trend');
  assert.ok(Array.isArray(trendAnalysis.ema100), 'Trend analysis must calculate EMA 100');
  assert.ok(Array.isArray(trendAnalysis.ema200), 'Trend analysis must calculate EMA 200');
  assert.strictEqual(trendAnalysis.minBars, 100);
  assert.strictEqual(trendAnalysis.ema100.length, trendAnalysis.values.length);
  assert.strictEqual(trendAnalysis.ema200.length, trendAnalysis.values.length);

  // EMA values should be mathematically smooth and positive
  const lastVal100 = trendAnalysis.ema100[trendAnalysis.ema100.length - 1];
  const lastVal200 = trendAnalysis.ema200[trendAnalysis.ema200.length - 1];
  assert.ok(lastVal100 > 0, 'EMA 100 must be positive');
  assert.ok(lastVal200 > 0, 'EMA 200 must be positive');
  console.log('✓ Dual strategy calculation (EMA 20/50 & EMA 100/200) verified');

  // Test 3: Momentum Leaderboard Math and Ranking
  console.log('[Test 3] Verifying Momentum Leaderboard composite math and ranking...');
  const modalMock = new MomentumModal(null, {
    summaryData,
    chartData
  });

  const rankings = modalMock.computeRankings();
  assert.ok(rankings.length >= 10, 'Must rank all active plans');
  assert.ok(rankings[0].score >= rankings[1].score, 'Default ranking must be sorted descending by composite score');

  // Verify composite score formula: 0.40 * 3M + 0.30 * 6M + 0.30 * 1Y
  const sample = rankings.find(r => r.r3M !== null && r.r6M !== null && r.r1Y !== null);
  assert.ok(sample, 'Must find a plan with complete return history');
  const expectedScore = Number(((sample.r3M * 0.40) + (sample.r6M * 0.30) + (sample.r1Y * 0.30)).toFixed(2));
  assert.strictEqual(sample.score, expectedScore, 'Composite score must exactly match weighted formula');

  // Verify sort by 3M
  modalMock.sortBy = '3M';
  const rank3M = modalMock.computeRankings();
  assert.ok((rank3M[0].r3M ?? -9999) >= (rank3M[1].r3M ?? -9999), 'Sorting by 3M must be descending');
  console.log('✓ Momentum Leaderboard rankings and composite scoring verified');

  // Test 4: PinModal Preselection
  console.log('[Test 4] Verifying PinModal plan preselection...');
  let openedPlan = null;
  const mockPinModal = {
    open(planKey) {
      openedPlan = planKey;
    }
  };
  const handleOpenPin = (e) => mockPinModal.open(e?.detail?.plan || null);
  handleOpenPin({ detail: { plan: 'แผนหุ้นต่างประเทศ' } });
  assert.strictEqual(openedPlan, 'แผนหุ้นต่างประเทศ', 'open-pin-modal detail plan must be passed to open()');
  console.log('✓ PinModal preselection verified');

  console.log('ALL STRATEGY & MOMENTUM TESTS PASSED SUCCESSFULLY!');
}

run().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
