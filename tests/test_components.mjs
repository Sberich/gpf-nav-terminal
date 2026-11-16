import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

const ROOT_DIR = path.resolve('.');

console.log('--- Testing Task 7: Metric Summary Cards & Plan Selector ---');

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

  querySelector(selector) {
    if (selector.startsWith('.')) {
      const cls = selector.slice(1);
      return this.children.find(c => c.classList.contains(cls)) || null;
    }
    if (selector.startsWith('#')) {
      const id = selector.slice(1);
      return this.children.find(c => c.getAttribute('id') === id) || null;
    }
    return this.children.find(c => c.tagName.toLowerCase() === selector.toLowerCase()) || null;
  }

  querySelectorAll(selector) {
    const results = [];
    const walk = (el) => {
      for (const child of el.children) {
        if (selector.startsWith('.') && child.classList.contains(selector.slice(1))) {
          results.push(child);
        } else if (selector.startsWith('#') && child.getAttribute('id') === selector.slice(1)) {
          results.push(child);
        } else if (child.tagName.toLowerCase() === selector.toLowerCase()) {
          results.push(child);
        }
        walk(child);
      }
    };
    walk(this);
    return results;
  }
}

// Setup global mock DOM
globalThis.document = {
  createElement: (tag) => new MockElement(tag),
  getElementById: (id) => new MockElement('div'),
  querySelector: () => new MockElement('div'),
  querySelectorAll: () => [],
  documentElement: new MockElement('html'),
  addEventListener: () => {},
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

async function runTests() {
  // Test 1: Service navService.js
  console.log('[Test 1] Verifying navService.js...');
  const { fetchSummary, fetchChartData, fetchFullHistory, getPlanDetails } = await import('../src/services/navService.js');
  assert.ok(typeof fetchSummary === 'function', 'fetchSummary must be a function');
  assert.ok(typeof fetchChartData === 'function', 'fetchChartData must be a function');
  assert.ok(typeof fetchFullHistory === 'function', 'fetchFullHistory must be a function');
  assert.ok(typeof getPlanDetails === 'function', 'getPlanDetails must be a function');

  const summary = await fetchSummary();
  assert.ok(summary, 'Summary data must not be empty');
  assert.ok(summary.plans, 'Summary data must have plans object');
  assert.strictEqual(Object.keys(summary.plans).length, 15, 'Summary data must contain all 15 plans');

  const plan35 = getPlanDetails('แผนเชิงรุก 35');
  assert.ok(plan35, 'getPlanDetails must return plan object for แผนเชิงรุก 35');
  assert.strictEqual(plan35.key, 'แผนเชิงรุก 35', 'Plan key must match');
  assert.strictEqual(plan35.category, 'active', 'Plan category must match active');
  assert.strictEqual(typeof plan35.latestNav, 'number', 'latestNav must be number');
  assert.ok(plan35.returns, 'returns object must exist');
  assert.ok(plan35.ath && plan35.atl, 'ath and atl must exist');
  console.log('✓ navService passed');

  // Test 2: MetricCards Component
  console.log('[Test 2] Verifying MetricCards.js...');
  const { MetricCards, renderMetricCards } = await import('../src/components/MetricCards.js');
  assert.ok(MetricCards || renderMetricCards, 'MetricCards component must be exported');

  const mockContainer = new MockElement('div');
  const metricCards = renderMetricCards 
    ? renderMetricCards(mockContainer, { summaryData: summary, activePlanKey: 'แผนเชิงรุก 35' })
    : new MetricCards(mockContainer, { summaryData: summary, activePlanKey: 'แผนเชิงรุก 35' });

  assert.ok(mockContainer.innerHTML.length > 0, 'MetricCards must render HTML into container');
  assert.ok(mockContainer.innerHTML.includes('NAV ล่าสุด') || mockContainer.innerHTML.includes('nav-value'), 'Latest NAV card must be rendered');
  assert.ok(mockContainer.innerHTML.includes(plan35.latestNav.toFixed(4)) || mockContainer.innerHTML.includes(plan35.latestNav.toFixed(2)), 'NAV value must be formatted');
  assert.ok(mockContainer.innerHTML.includes('YTD') || mockContainer.innerHTML.includes('ผลตอบแทนปีนี้'), 'YTD card must be rendered');
  assert.ok(mockContainer.innerHTML.includes('CAGR') || mockContainer.innerHTML.includes('เฉลี่ยต่อปี'), 'CAGR card must be rendered');
  assert.ok(mockContainer.innerHTML.includes('ATH') || mockContainer.innerHTML.includes('สูงสุด'), 'ATH/ATL card must be rendered');

  // Test setPlan
  metricCards.setPlan('แผนทองคำ');
  assert.ok(mockContainer.innerHTML.includes('แผนทองคำ'), 'Card must update to display new plan title or values');

  // Test null-handling in MetricCards (no false profit badge)
  const summaryWithNull = {
    ...summary,
    plans: {
      ...summary.plans,
      'แผนทดสอบใหม่': {
        key: 'แผนทดสอบใหม่',
        category: 'special',
        color: '#999999',
        latestNav: 10.0,
        change: null,
        changePct: null,
        returns: {
          YTD: null,
          '1Y': null,
          '3Y_annualized': null,
          '5Y_annualized': null
        },
        ath: { nav: 10.0, date: '2026-11-11' },
        atl: { nav: 10.0, date: '2026-11-11' }
      }
    }
  };
  metricCards.setData(summaryWithNull, 'แผนทดสอบใหม่');
  assert.ok(!mockContainer.innerHTML.includes('▲ กำไร'), 'Must not display false profit badge for null YTD');
  assert.ok(!mockContainer.innerHTML.includes('▲ บวกรอบปี'), 'Must not display false positive badge for null 1Y');
  assert.ok(mockContainer.innerHTML.includes('badge-neutral'), 'Must display badge-neutral for null return');
  console.log('✓ MetricCards passed (including null-return safety)');

  // Test 3: PlanSelector Component
  console.log('[Test 3] Verifying PlanSelector.js...');
  const { PlanSelector, renderPlanSelector } = await import('../src/components/PlanSelector.js');
  assert.ok(PlanSelector || renderPlanSelector, 'PlanSelector component must be exported');

  const selectorContainer = new MockElement('div');
  let eventDispatches = 0;
  let dispatchedEvent = null;
  selectorContainer.addEventListener('plan-change', (e) => {
    eventDispatches++;
    dispatchedEvent = e;
  });

  const planSelector = renderPlanSelector
    ? renderPlanSelector(selectorContainer, { summaryData: summary, defaultPlan: 'แผนเชิงรุก 35' })
    : new PlanSelector(selectorContainer, { summaryData: summary, defaultPlan: 'แผนเชิงรุก 35' });

  const html = selectorContainer.innerHTML;
  // Verify 4 categories
  assert.ok(html.includes('แผนเชิงรุก') || html.includes('Active'), 'Category 1: แผนเชิงรุก must be rendered');
  assert.ok(html.includes('ตราสารหนี้') || html.includes('Fixed Income'), 'Category 2: ตลาดเงินและตราสารหนี้ must be rendered');
  assert.ok(html.includes('หุ้น') || html.includes('Equities'), 'Category 3: หุ้นและอสังหาริมทรัพย์ must be rendered');
  assert.ok(html.includes('พิเศษ') || html.includes('Specialized'), 'Category 4: แผนพิเศษและทางเลือก must be rendered');

  // Verify all 15 plans are in the selector
  const all15PlanNames = [
    'แผนเชิงรุก 20', 'แผนเชิงรุก 35', 'แผนเชิงรุก 65', 'แผนเชิงรุก 75',
    'แผนเงินฝากและตราสารหนี้ระยะสั้น', 'แผนตราสารหนี้', 'แผนตราสารหนี้ต่างประเทศ',
    'แผนหุ้นไทย', 'แผนหุ้นต่างประเทศ', 'แผนกองทุนอสังหาริมทรัพย์ไทย',
    'แผนทองคำ', 'แผนกองทุนรวมวายุภักษ์', 'แผนการลงทุนตามหลักชะรีอะฮ์',
    'แผนลงทุนพื้นฐานทั่วไป', 'แผนเกษียณสบายใจ 2569'
  ];
  for (const name of all15PlanNames) {
    assert.ok(html.includes(name), `PlanSelector must include plan: ${name}`);
  }

  // Verify select all & select only this quick buttons
  assert.ok(html.includes('เลือกทั้งหมด') || html.includes('select-all'), 'Must have "เลือกทั้งหมด" button');

  // Verify elements for custom-check and primary-tag
  assert.ok(html.includes('custom-check'), 'Must render custom-check element');
  assert.ok(html.includes('primary-tag'), 'Must render primary-tag element');

  // Verify plan-change single event dispatch (no duplicates)
  eventDispatches = 0;
  planSelector.selectPlan('แผนทองคำ');
  assert.strictEqual(eventDispatches, 1, 'plan-change event must be dispatched exactly once per action');
  assert.ok(dispatchedEvent, 'plan-change event must be dispatched on plan selection');
  assert.strictEqual(dispatchedEvent.detail.primaryPlan, 'แผนทองคำ', 'dispatchedEvent primaryPlan must be แผนทองคำ');
  console.log('✓ PlanSelector passed (including deduplicated event dispatch)');

  // Test 4: CSS Components
  console.log('[Test 4] Verifying components.css...');
  const cssPath = path.join(ROOT_DIR, 'src/styles/components.css');
  assert.ok(fs.existsSync(cssPath), 'src/styles/components.css must exist');
  const cssContent = fs.readFileSync(cssPath, 'utf8');
  assert.ok(cssContent.includes('.metric-cards-grid'), 'components.css must define .metric-cards-grid');
  assert.ok(cssContent.includes('grid-template-columns'), 'components.css must use grid layout');
  assert.ok(cssContent.includes('.plan-selector') || cssContent.includes('.plan-category'), 'components.css must style plan selector');
  assert.ok(cssContent.includes('.plan-pill'), 'components.css must style .plan-pill');
  assert.ok(cssContent.includes('.plan-pill.is-selected .custom-check'), 'components.css must style selected custom check');
  assert.ok(cssContent.includes('.plan-pill:not(.is-selected) .custom-check'), 'components.css must style unselected custom check');
  assert.ok(cssContent.includes('.plan-pill.is-primary .primary-tag'), 'components.css must style primary tag visibility');
  console.log('✓ components.css passed (including custom-check and primary-tag styles)');

  // Test 5: main.css & main.js integration
  console.log('[Test 5] Verifying main.css & main.js integration...');
  const mainCss = fs.readFileSync(path.join(ROOT_DIR, 'src/styles/main.css'), 'utf8');
  assert.ok(mainCss.includes('components.css'), 'main.css must import components.css');

  const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'src/main.js'), 'utf8');
  assert.ok(mainJs.includes('navService') || mainJs.includes('fetchSummary'), 'main.js must import navService');
  assert.ok(mainJs.includes('MetricCards') || mainJs.includes('renderMetricCards'), 'main.js must import MetricCards');
  assert.ok(mainJs.includes('PlanSelector') || mainJs.includes('renderPlanSelector'), 'main.js must import PlanSelector');
  assert.ok(mainJs.includes('plan-change'), 'main.js must handle plan-change event');
  console.log('✓ main.js integration passed');

  console.log('ALL COMPONENT TESTS PASSED SUCCESSFULLY!');
}

runTests().catch(err => {
  console.error('Test failed:', err);
  process.exit(1);
});
