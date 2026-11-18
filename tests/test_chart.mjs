import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

const ROOT_DIR = path.resolve('.');

console.log('--- Testing Task 8: Interactive Multi-Series ApexCharts Component ---');

// Mock a lightweight browser DOM for Node.js environment
class MockClassList {
  constructor() {
    this.classes = new Set();
  }
  add(...names) { names.forEach(n => this.classes.add(n)); }
  remove(...names) { names.forEach(n => this.classes.delete(n)); }
  contains(name) { return this.classes.has(name); }
  toggle(name, force) {
    if (force === true) { this.classes.add(name); return true; }
    if (force === false) { this.classes.delete(name); return false; }
    if (this.classes.has(name)) { this.classes.delete(name); return false; }
    this.classes.add(name); return true;
  }
  get value() { return Array.from(this.classes).join(' '); }
  toString() { return this.value; }
}

class MockElement {
  constructor(tagName = 'div') {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.classList = new MockClassList();
    this.dataset = {};
    this.style = {
      getPropertyValue: (prop) => this.style[prop] || ''
    };
    this.attributes = {};
    this.listeners = {};
    this._innerHTML = '';
  }

  get innerHTML() {
    return this._innerHTML;
  }

  set innerHTML(html) {
    this._innerHTML = html;
    this.children = [];
    this._parseHtml(html);
  }

  get textContent() {
    return this._innerHTML.replace(/<[^>]+>/g, '').trim();
  }

  set textContent(text) {
    this._innerHTML = text;
  }

  setAttribute(name, value) {
    this.attributes[name] = String(value);
    if (name === 'class') {
      this.classList = new MockClassList();
      String(value).split(/\s+/).filter(Boolean).forEach(c => this.classList.add(c));
    }
  }

  getAttribute(name) {
    if (name === 'class') return this.classList.value;
    return this.attributes[name] ?? null;
  }

  removeAttribute(name) {
    delete this.attributes[name];
  }

  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }

  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx !== -1) {
      this.children.splice(idx, 1);
      child.parentNode = null;
    }
    return child;
  }

  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }

  removeEventListener(event, fn) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(f => f !== fn);
  }

  dispatchEvent(event) {
    if (this.listeners[event.type]) {
      this.listeners[event.type].forEach(fn => fn(event));
    }
    if (event.bubbles && this.parentNode && typeof this.parentNode.dispatchEvent === 'function') {
      this.parentNode.dispatchEvent(event);
    }
    return true;
  }

  click() {
    this.dispatchEvent({ type: 'click', target: this, bubbles: true });
  }

  _parseHtml(html) {
    const tagRegex = /<(\/)?([a-z0-9-]+)([^>]*)>|([^<]+)/gi;
    const stack = [this];
    let match;
    while ((match = tagRegex.exec(html)) !== null) {
      const isClosing = Boolean(match[1]);
      const tagName = match[2];
      const attrsStr = match[3];
      const text = match[4];

      if (text) {
        const trimmed = text.trim();
        if (trimmed && stack.length > 0) {
          const top = stack[stack.length - 1];
          top.textContent = (top.textContent ? top.textContent + ' ' : '') + trimmed;
        }
      } else if (isClosing) {
        if (stack.length > 1) {
          stack.pop();
        }
      } else if (tagName) {
        const el = new MockElement(tagName);
        if (attrsStr) {
          const attrRegex = /([a-z0-9_-]+)(?:=["']([^"']*)["'])?/gi;
          let aMatch;
          while ((aMatch = attrRegex.exec(attrsStr)) !== null) {
            const aName = aMatch[1];
            const aVal = aMatch[2] ?? '';
            el.setAttribute(aName, aVal);
            if (aName.startsWith('data-')) {
              const dataKey = aName.slice(5).replace(/-([a-z])/g, (_, l) => l.toUpperCase());
              el.dataset[dataKey] = aVal;
            }
          }
        }
        const parent = stack[stack.length - 1];
        if (parent) {
          parent.appendChild(el);
        }
        const isVoid = ['input', 'img', 'br', 'hr', 'link', 'meta'].includes(tagName.toLowerCase()) || (attrsStr && attrsStr.trim().endsWith('/'));
        if (!isVoid) {
          stack.push(el);
        }
      }
    }
  }

  _matches(selector) {
    if (selector.startsWith('.')) {
      const classes = selector.split('.').filter(Boolean);
      return classes.every(c => this.classList.contains(c));
    }
    if (selector.startsWith('#')) {
      return this.getAttribute('id') === selector.slice(1);
    }
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }

  querySelector(selector) {
    const results = this.querySelectorAll(selector);
    return results[0] || null;
  }

  querySelectorAll(selector) {
    const results = [];
    const walk = (el) => {
      for (const child of el.children) {
        if (child._matches(selector)) {
          results.push(child);
        }
        walk(child);
      }
    };
    walk(this);
    return results;
  }
}

// Global mock DOM
const mockDocElement = new MockElement('html');
mockDocElement.setAttribute('data-theme', 'dark');

globalThis.document = {
  createElement: (tag) => new MockElement(tag),
  getElementById: (id) => new MockElement('div'),
  querySelector: () => new MockElement('div'),
  querySelectorAll: () => [],
  documentElement: mockDocElement,
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => {}
};
globalThis.window = globalThis;
if (typeof globalThis.CustomEvent === 'undefined') {
  globalThis.CustomEvent = class CustomEvent {
    constructor(type, init = {}) {
      this.type = type;
      this.detail = init.detail || null;
      this.bubbles = !!init.bubbles;
    }
  };
}

// Mock ApexCharts class for unit tests
class MockApexCharts {
  constructor(el, options) {
    this.el = el;
    this.options = options;
    this.rendered = false;
    this.destroyed = false;
    this.seriesUpdates = [];
    this.optionsUpdates = [];
  }

  async render() {
    this.rendered = true;
    return this;
  }

  async updateSeries(newSeries, animate = true) {
    this.seriesUpdates.push({ series: newSeries, animate });
    this.options.series = newSeries;
    return newSeries;
  }

  async updateOptions(newOptions, redrawPaths = false, animate = true) {
    this.optionsUpdates.push({ options: newOptions, redrawPaths, animate });
    this.options = { ...this.options, ...newOptions };
    return this.options;
  }

  destroy() {
    this.destroyed = true;
  }
}

async function runTests() {
  console.log('[Test 1] Importing ChartView and helper modules...');
  const {
    ChartView,
    renderChartView,
    calculateCutoffDate,
    sliceSeriesData,
    RANGE_DELTAS,
    TIMEFRAMES,
    getPlanColor,
    DEFAULT_PLAN_COLORS
  } = await import('../src/components/ChartView.js');

  assert.ok(typeof ChartView === 'function', 'ChartView must be exported as a class or function');
  assert.ok(typeof renderChartView === 'function', 'renderChartView factory must be exported');
  assert.ok(Array.isArray(TIMEFRAMES), 'TIMEFRAMES must be exported as an array');
  assert.deepStrictEqual(
    TIMEFRAMES,
    ['1M', '3M', '6M', 'YTD', '1Y', '3Y', '5Y', 'ALL'],
    'TIMEFRAMES must include 1M, 3M, 6M, YTD, 1Y, 3Y, 5Y, ALL'
  );
  console.log('✓ ChartView exports verified');

  console.log('[Test 2] Verifying range slicing logic and calendar date math...');
  const refDateStr = '2026-11-11';
  const refDate = new Date('2026-11-11T00:00:00Z');

  // 1M: 30 days
  const cutoff1M = calculateCutoffDate('1M', refDate);
  assert.strictEqual(cutoff1M.toISOString().slice(0, 10), '2026-10-12', '1M cutoff must be 30 days prior');

  // 3M: 91 days
  const cutoff3M = calculateCutoffDate('3M', refDate);
  assert.strictEqual(cutoff3M.toISOString().slice(0, 10), '2026-08-12', '3M cutoff must be 91 days prior');

  // 6M: 182 days
  const cutoff6M = calculateCutoffDate('6M', refDate);
  assert.strictEqual(cutoff6M.toISOString().slice(0, 10), '2026-05-13', '6M cutoff must be 182 days prior');

  // YTD: Jan 1 of current year (2026-01-01)
  const cutoffYTD = calculateCutoffDate('YTD', refDate);
  assert.strictEqual(cutoffYTD.toISOString().slice(0, 10), '2026-01-01', 'YTD cutoff must be Jan 1 of current year');

  // 1Y: 365 days
  const cutoff1Y = calculateCutoffDate('1Y', refDate);
  assert.strictEqual(cutoff1Y.toISOString().slice(0, 10), '2025-11-11', '1Y cutoff must be 365 days prior');

  // 3Y: 1095 days
  const cutoff3Y = calculateCutoffDate('3Y', refDate);
  assert.strictEqual(cutoff3Y.toISOString().slice(0, 10), '2023-11-12', '3Y cutoff must be 1095 days prior');

  // 5Y: 1826 days
  const cutoff5Y = calculateCutoffDate('5Y', refDate);
  assert.strictEqual(cutoff5Y.toISOString().slice(0, 10), '2021-11-11', '5Y cutoff must be 1826 days prior');

  // ALL: null cutoff (unbounded)
  const cutoffALL = calculateCutoffDate('ALL', refDate);
  assert.strictEqual(cutoffALL, null, 'ALL cutoff must be null');
  console.log('✓ Calendar date calculations verified');

  console.log('[Test 3] Verifying data slicing and resolution source routing...');
  // Load actual data files
  const chartData = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'public/data/nav_chart.json'), 'utf8'));
  const historyData = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'public/data/nav_history.json'), 'utf8'));
  const summaryData = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'public/data/nav_summary.json'), 'utf8'));

  // Slicing 1M (<= 1Y -> historyData)
  const result1M = sliceSeriesData({
    timeframe: '1M',
    activePlans: ['แผนเชิงรุก 35', 'แผนหุ้นไทย'],
    historyData,
    chartData,
    summaryData,
    referenceDate: refDateStr
  });

  assert.strictEqual(result1M.source, 'history', 'Ranges <= 1Y must use history data');
  assert.strictEqual(result1M.series.length, 2, 'Result must contain exactly 2 series');
  assert.strictEqual(result1M.series[0].name, 'แผนเชิงรุก 35');
  assert.strictEqual(result1M.series[1].name, 'แผนหุ้นไทย');
  assert.ok(result1M.series[0].data.length > 0, 'Series 1M data must not be empty');
  const firstPoint1MTs = result1M.series[0].data[0][0];
  const firstPoint1MDate = new Date(firstPoint1MTs).toISOString().slice(0, 10);
  assert.ok(firstPoint1MDate >= '2026-10-12', `First date ${firstPoint1MDate} must be >= 2026-10-12`);

  // Slicing ALL (> 1Y -> chartData)
  const resultALL = sliceSeriesData({
    timeframe: 'ALL',
    activePlans: ['แผนเชิงรุก 35'],
    historyData,
    chartData,
    summaryData,
    referenceDate: refDateStr
  });

  assert.strictEqual(resultALL.source, 'chart', 'Ranges > 1Y (like ALL) must use chart data');
  assert.strictEqual(resultALL.series.length, 1);
  assert.strictEqual(resultALL.series[0].data.length, chartData.dates.length, 'ALL must contain all chart dates');
  assert.deepStrictEqual(resultALL.colors, [getPlanColor('แผนเชิงรุก 35', summaryData)], 'Colors must match active plan');
  console.log('✓ Slicing & dataset source routing verified');

  console.log('[Test 4] Verifying ChartView component mounting and DOM structure...');
  const container = new MockElement('div');
  container.setAttribute('id', 'chart-container');

  const chartView = new ChartView(container, {
    chartData,
    historyData,
    summaryData,
    activePlans: ['แผนเชิงรุก 35'],
    defaultTimeframe: '1Y',
    ApexCharts: MockApexCharts
  });

  await chartView.init();

  assert.ok(container.innerHTML.includes('chart-wrapper'), 'Must render .chart-wrapper');
  assert.ok(container.innerHTML.includes('timeframe-group'), 'Must render timeframe buttons');
  
  // Verify 8 timeframe buttons are present
  const btns = container.querySelectorAll('.timeframe-btn');
  assert.strictEqual(btns.length, 8, 'Must render exactly 8 timeframe buttons');
  
  // Default active must be 1Y
  const activeBtn = container.querySelector('.timeframe-btn.is-active');
  assert.ok(activeBtn, 'Active timeframe button must exist');
  assert.strictEqual(activeBtn.dataset.timeframe, '1Y', 'Default active timeframe must be 1Y');
  console.log('✓ ChartView mounting and DOM structure verified');

  console.log('[Test 5] Verifying ApexCharts options configuration...');
  const apexOptions = chartView.chart.options;
  assert.strictEqual(apexOptions.chart.type, 'line', 'Chart type must be line');
  assert.strictEqual(apexOptions.chart.height, 450, 'Chart height must be 450');
  assert.strictEqual(apexOptions.stroke.curve, 'smooth', 'Stroke curve must be smooth');
  assert.strictEqual(apexOptions.stroke.width, 2.5, 'Stroke width must be 2.5');
  assert.strictEqual(apexOptions.legend.show, false, 'Legend must be hidden');
  assert.strictEqual(apexOptions.tooltip.shared, true, 'Tooltip must be shared');
  assert.strictEqual(apexOptions.tooltip.intersect, false, 'Tooltip intersect must be false');
  assert.strictEqual(apexOptions.xaxis.type, 'datetime', 'X-axis type must be datetime');
  assert.strictEqual(apexOptions.theme.mode, 'dark', 'Theme mode must default to dark');
  console.log('✓ ApexCharts options verified');

  console.log('[Test 6] Verifying range button switching & updateActivePlans...');
  // Click 3M button
  const btn3M = btns.find(b => b.dataset.timeframe === '3M');
  assert.ok(btn3M, '3M button must exist');
  btn3M.click();

  assert.strictEqual(chartView.currentTimeframe, '3M', 'Current timeframe must switch to 3M');
  assert.ok(btn3M.classList.contains('is-active'), '3M button must now have is-active class');
  assert.ok(!activeBtn.classList.contains('is-active'), 'Previous 1Y button must not have is-active');

  // Update active plans
  chartView.updateActivePlans(['แผนเชิงรุก 20', 'แผนเชิงรุก 35', 'แผนทองคำ']);
  assert.strictEqual(chartView.activePlans.size, 3, 'Active plans size must update to 3');
  assert.strictEqual(chartView.chart.options.series.length, 3, 'Series length must update to 3');
  assert.strictEqual(chartView.chart.options.colors.length, 3, 'Colors length must update to 3');
  console.log('✓ Range switching and updateActivePlans verified');

  console.log('[Test 7] Verifying theme switching & destruction...');
  chartView.setTheme('light');
  assert.strictEqual(chartView.currentTheme, 'light', 'Theme must update to light');
  assert.strictEqual(chartView.chart.options.theme.mode, 'light', 'ApexCharts theme mode must update to light');

  chartView.destroy();
  assert.strictEqual(chartView.chart, null, 'Chart instance reference must be null after destroy');
  console.log('✓ Theme switching and cleanup verified');

  console.log('[Test 8] Verifying chart.css & main.css integration...');
  const chartCssPath = path.join(ROOT_DIR, 'src/styles/chart.css');
  assert.ok(fs.existsSync(chartCssPath), 'src/styles/chart.css must exist');
  const chartCss = fs.readFileSync(chartCssPath, 'utf8');
  assert.ok(chartCss.includes('chart-wrapper'), 'chart.css must style .chart-wrapper');
  assert.ok(chartCss.includes('timeframe-btn'), 'chart.css must style .timeframe-btn');
  assert.ok(chartCss.includes('480px'), 'chart.css must specify 480px desktop height');
  assert.ok(chartCss.includes('360px'), 'chart.css must specify 360px mobile height');

  const mainCss = fs.readFileSync(path.join(ROOT_DIR, 'src/styles/main.css'), 'utf8');
  assert.ok(mainCss.includes('chart.css'), 'main.css must import chart.css');

  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'src/main.js'), 'utf8');
  assert.ok(mainJs.includes('ChartView') || mainJs.includes('renderChartView'), 'main.js must import ChartView');
  assert.ok(mainJs.includes('updateActivePlans'), 'main.js must call updateActivePlans on plan-change');
  console.log('✓ CSS and main.js integration verified');

  console.log('[Test 9] Verifying Hybrid MACD Tactical Signal engine and Sub-Chart options...');
  const {
    calcEMA,
    calcRSI,
    analyzePlanTechnical,
    buildMacdSubChartOptions
  } = await import('../src/components/ChartView.js');

  assert.ok(typeof calcEMA === 'function', 'calcEMA must be exported');
  assert.ok(typeof calcRSI === 'function', 'calcRSI must be exported');
  assert.ok(typeof analyzePlanTechnical === 'function', 'analyzePlanTechnical must be exported');
  assert.ok(typeof buildMacdSubChartOptions === 'function', 'buildMacdSubChartOptions must be exported');

  // Verify EMA
  const emaTest = calcEMA([10, 12, 14, 16], 3);
  assert.strictEqual(emaTest.length, 4, 'EMA result length must match input');
  assert.strictEqual(emaTest[0], 10, 'First EMA value is initial price');

  // Verify RSI
  const dummyPrices = [20, 21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35];
  const rsiTest = calcRSI(dummyPrices, 14);
  assert.ok(rsiTest >= 0 && rsiTest <= 100, 'RSI must be between 0 and 100');

  // Verify Low-Volatility Guard on Money Market Fund
  const mmAnalysis = analyzePlanTechnical(chartData, 'แผนเงินฝากและตราสารหนี้ระยะสั้น');
  assert.ok(mmAnalysis, 'Money Market analysis must succeed');
  assert.strictEqual(mmAnalysis.isLowVol, true, 'Money Market must be flagged as low-volatility');

  // Verify High-Volatility Tactical Plan (Foreign Equity)
  const eqAnalysis = analyzePlanTechnical(chartData, 'แผนหุ้นต่างประเทศ');
  assert.ok(eqAnalysis, 'Foreign Equity analysis must succeed');
  assert.strictEqual(eqAnalysis.isLowVol, false, 'Foreign Equity must not be low-volatility');
  assert.ok(eqAnalysis.crosses.length > 0, 'Foreign Equity must have Golden/Dead crosses detected');
  assert.ok(eqAnalysis.latestCross != null, 'Must have a latest cross object');
  assert.ok(['golden', 'dead'].includes(eqAnalysis.latestCross.type), 'Latest cross must be golden or dead');

  // Verify Sub-Chart Options
  const subOptions = buildMacdSubChartOptions({
    dates: ['2026-11-10', '2026-11-11', '2026-11-12'],
    macdLine: [0.1, 0.05, -0.02],
    signalLine: [0.08, 0.06, 0.02],
    hist: [0.02, -0.01, -0.04],
    themeMode: 'dark',
    planName: 'แผนหุ้นต่างประเทศ'
  });
  assert.strictEqual(subOptions.chart.type, 'line');
  assert.strictEqual(subOptions.series.length, 3);
  assert.strictEqual(subOptions.series[0].name, 'Histogram');
  assert.strictEqual(subOptions.series[0].type, 'column');
  assert.strictEqual(subOptions.series[1].name, 'MACD (12,26)');
  assert.strictEqual(subOptions.series[2].name, 'Signal (9)');
  assert.ok(subOptions.plotOptions.bar.colors.ranges.length >= 2, 'Must have green and red ranges for histogram');
  console.log('✓ Hybrid MACD Tactical Signal engine and Sub-Chart options verified');

  console.log('[Test 10] Verifying Dual-EMA Overlay (EMA 20/50) and Smart 3-Layer Signal Filtering...');
  const { calcRSISeries } = await import('../src/components/ChartView.js');
  assert.ok(typeof calcRSISeries === 'function', 'calcRSISeries must be exported');

  // Verify EMA 20 and EMA 50 calculations in analysis
  assert.ok(Array.isArray(eqAnalysis.ema20), 'eqAnalysis must return ema20 array');
  assert.ok(Array.isArray(eqAnalysis.ema50), 'eqAnalysis must return ema50 array');
  assert.strictEqual(eqAnalysis.ema20.length, eqAnalysis.values.length, 'ema20 length must match values');
  assert.strictEqual(eqAnalysis.ema50.length, eqAnalysis.values.length, 'ema50 length must match values');

  // Verify alternating Golden/Dead crosses and cooldown separation
  let prevState = null;
  let prevIdx = -999;
  for (const cross of eqAnalysis.crosses) {
    assert.notStrictEqual(cross.type, prevState, 'Cross signals must alternate between golden and dead');
    assert.ok(cross.index - prevIdx >= 12, 'Cross signals must respect the 12-bar cooldown guard');
    prevState = cross.type;
    prevIdx = cross.index;
  }

  // Verify ChartView toggleEma and showEma
  const chartViewInstance = new ChartView(document.createElement('div'), {
    chartData,
    summaryData
  });
  assert.strictEqual(typeof chartViewInstance.toggleEma, 'function', 'ChartView must have toggleEma method');
  const initialEma = chartViewInstance.showEma;
  chartViewInstance.toggleEma();
  assert.strictEqual(chartViewInstance.showEma, !initialEma, 'toggleEma must flip showEma state');
  console.log('✓ Dual-EMA Overlay and Smart 3-Layer Filter verified');

  console.log('ALL CHART TESTS PASSED SUCCESSFULLY!');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
