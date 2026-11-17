import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

console.log('--- Testing Task 9: Client-Side Price Pinning & What-If Calculator ---');

// Mock localStorage for Node.js
class MockLocalStorage {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return Object.prototype.hasOwnProperty.call(this.store, key) ? this.store[key] : null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

const mockStorage = new MockLocalStorage();
globalThis.localStorage = mockStorage;

// Mock ClassList & DOM elements for testing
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
      display: '',
      getPropertyValue: (prop) => this.style[prop] || ''
    };
    this.attributes = {};
    this.listeners = {};
    this._innerHTML = '';
    this.value = '';
    this.id = '';
    this.disabled = false;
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
    if (name === 'id') this.id = String(value);
    if (name === 'value') this.value = String(value);
    if (name === 'class') {
      this.classList = new MockClassList();
      String(value).split(/\s+/).filter(Boolean).forEach(c => this.classList.add(c));
    }
    if (name.startsWith('data-')) {
      const prop = name.slice(5).replace(/-([a-z])/g, (_, l) => l.toUpperCase());
      this.dataset[prop] = String(value);
    }
  }

  getAttribute(name) {
    if (name === 'id') return this.id || null;
    if (name === 'class') return this.classList.value || null;
    if (name.startsWith('data-')) {
      const prop = name.slice(5).replace(/-([a-z])/g, (_, l) => l.toUpperCase());
      return this.dataset[prop] || null;
    }
    return this.attributes[name] || null;
  }

  removeAttribute(name) {
    delete this.attributes[name];
    if (name === 'id') this.id = '';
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

  insertAdjacentHTML(position, html) {
    if (position === 'afterbegin' || position === 'beforeend') {
      this.innerHTML = (this.innerHTML || '') + html;
    }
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

  closest(selector) {
    let curr = this;
    while (curr) {
      if (curr._matches(selector)) return curr;
      curr = curr.parentNode;
    }
    return null;
  }

  _matches(selector) {
    if (!selector) return false;
    if (selector.startsWith('#')) return this.id === selector.slice(1);
    if (selector.startsWith('.')) return this.classList.contains(selector.slice(1));
    return this.tagName.toLowerCase() === selector.toLowerCase();
  }

  querySelector(selector) {
    const results = this.querySelectorAll(selector);
    return results.length > 0 ? results[0] : null;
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

  _parseHtml(html) {
    if (!html) return;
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
            el.setAttribute(aMatch[1], aMatch[2] !== undefined ? aMatch[2] : '');
          }
        }
        if (stack.length > 0) {
          stack[stack.length - 1].appendChild(el);
        }
        const voidTags = ['input', 'img', 'br', 'hr', 'link', 'meta'];
        if (!voidTags.includes(tagName.toLowerCase())) {
          stack.push(el);
        }
      }
    }
  }
}

// Global Document mock
const mockDocElement = new MockElement('html');
mockDocElement.setAttribute('data-theme', 'dark');

const elementRegistry = new Map();

globalThis.document = {
  createElement: (tag) => new MockElement(tag),
  getElementById: (id) => elementRegistry.get(id) || null,
  querySelector: (sel) => {
    if (sel.startsWith('#')) return elementRegistry.get(sel.slice(1)) || null;
    return null;
  },
  querySelectorAll: () => [],
  documentElement: mockDocElement,
  body: new MockElement('body'),
  listeners: {},
  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  },
  removeEventListener(event, fn) {
    if (!this.listeners[event]) return;
    this.listeners[event] = this.listeners[event].filter(f => f !== fn);
  },
  dispatchEvent(event) {
    if (this.listeners[event.type]) {
      this.listeners[event.type].forEach(fn => fn(event));
    }
    return true;
  }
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

// Helper to register mock elements
function registerMockEl(id, el) {
  el.id = id;
  elementRegistry.set(id, el);
  return el;
}

// Mock ApexCharts
class MockApexCharts {
  constructor(el, options) {
    this.el = el;
    this.options = options;
    this.rendered = false;
    this.optionsUpdates = [];
  }
  async render() {
    this.rendered = true;
    return this;
  }
  async updateOptions(newOptions, redrawPaths = false, animate = true) {
    this.optionsUpdates.push({ options: newOptions, redrawPaths, animate });
    this.options = { ...this.options, ...newOptions };
    return this.options;
  }
  async updateSeries(newSeries) {
    this.options.series = newSeries;
  }
  destroy() {}
}

async function runTests() {
  // Test 1: pinService storage, adding, removing, and events
  console.log('[Test 1] Verifying pinService.js methods and localStorage persistence...');
  mockStorage.clear();
  const pinService = await import('../src/services/pinService.js');

  assert.strictEqual(typeof pinService.getPins, 'function', 'getPins must be a function');
  assert.strictEqual(typeof pinService.getPinsForPlan, 'function', 'getPinsForPlan must be a function');
  assert.strictEqual(typeof pinService.addPin, 'function', 'addPin must be a function');
  assert.strictEqual(typeof pinService.removePin, 'function', 'removePin must be a function');

  // Initial empty
  assert.deepStrictEqual(pinService.getPins(), {}, 'Initially getPins should return empty object');
  assert.deepStrictEqual(pinService.getPinsForPlan('แผนเชิงรุก 35'), [], 'Initial plan pins should be empty');

  // Track pins-changed event
  let eventDispatched = false;
  let eventDetail = null;
  const pinsListener = (e) => {
    eventDispatched = true;
    eventDetail = e.detail;
  };
  document.addEventListener('pins-changed', pinsListener);

  // Add pin
  const pin1 = pinService.addPin('แผนเชิงรุก 35', 36.50, 'แนวรับสำคัญ');
  assert.ok(pin1.id, 'Pin should have a generated id');
  assert.strictEqual(pin1.value, 36.5, 'Pin value should be numeric 36.5');
  assert.strictEqual(pin1.note, 'แนวรับสำคัญ', 'Pin note should match');
  assert.ok(pin1.createdAt, 'Pin should have a createdAt timestamp');
  assert.strictEqual(eventDispatched, true, 'pins-changed event must be dispatched on addPin');
  assert.strictEqual(eventDetail.planKey, 'แผนเชิงรุก 35');

  // Check stored in localStorage
  const storedJson = mockStorage.getItem('gpf_pinned_levels_v1');
  assert.ok(storedJson, 'localStorage must contain gpf_pinned_levels_v1 key');
  const stored = JSON.parse(storedJson);
  assert.strictEqual(stored['แผนเชิงรุก 35'].length, 1);
  assert.strictEqual(stored['แผนเชิงรุก 35'][0].value, 36.5);

  // Add second pin to another plan
  const pin2 = pinService.addPin('แผนทองคำ', 20.00, 'เป้าขายทำกำไร');
  assert.strictEqual(pinService.getPinsForPlan('แผนทองคำ').length, 1);
  assert.strictEqual(pinService.getPinsForPlan('แผนเชิงรุก 35').length, 1);

  // Remove first pin
  eventDispatched = false;
  const removed = pinService.removePin('แผนเชิงรุก 35', pin1.id);
  assert.strictEqual(removed, true, 'removePin should return true on success');
  assert.strictEqual(pinService.getPinsForPlan('แผนเชิงรุก 35').length, 0);
  assert.strictEqual(eventDispatched, true, 'pins-changed event must be dispatched on removePin');

  document.removeEventListener('pins-changed', pinsListener);
  console.log('✓ pinService operations and event dispatch verified');

  // Test 2: What-If Historical Simulation Math
  console.log('[Test 2] Verifying What-If historical simulation engine math...');
  const { simulateInvestment, runWhatIfSimulation } = await import('../src/components/WhatIfModal.js');
  assert.strictEqual(typeof simulateInvestment, 'function', 'simulateInvestment must be exported');
  assert.strictEqual(typeof runWhatIfSimulation, 'function', 'runWhatIfSimulation must be exported');

  // Synthetic historical dataset
  const testHistory = [
    { date: '2023-01-04', plans: { 'แผน A': 20.0000, 'แผน B': 25.0000 } },
    { date: '2023-01-25', plans: { 'แผน A': 20.5000, 'แผน B': 25.5000 } },
    { date: '2023-02-27', plans: { 'แผน A': 21.0000, 'แผน B': 26.0000 } },
    { date: '2023-03-27', plans: { 'แผน A': 22.0000, 'แผน B': 27.0000 } },
    { date: '2023-12-25', plans: { 'แผน A': 24.0000, 'แผน B': 30.0000 } }
  ];

  // Case A: Lump sum only (initialCapital = 100,000, monthlyContribution = 0)
  const resA = simulateInvestment({
    historyData: testHistory,
    planKey: 'แผน A',
    startDate: '2023-01-01',
    initialCapital: 100000,
    monthlyContribution: 0
  });

  // Start NAV = 20.0000 -> 5,000 units
  // Latest NAV = 24.0000 -> final value = 5,000 * 24 = 120,000
  // Profit = 20,000 (+20%)
  assert.strictEqual(resA.totalCost, 100000, 'Total cost should be 100,000');
  assert.strictEqual(resA.finalValue, 120000, 'Final value should be 120,000');
  assert.strictEqual(resA.totalProfit, 20000, 'Profit should be 20,000');
  assert.strictEqual(resA.profitPct, 20.0, 'Profit % should be 20%');

  // Case B: Plan A vs Plan B comparative simulation
  const comp = runWhatIfSimulation({
    historyData: testHistory,
    planA: 'แผน A',
    planB: 'แผน B',
    startDate: '2023-01-01',
    initialCapital: 100000,
    monthlyContribution: 5000
  });

  assert.ok(comp.planA, 'Result must contain planA details');
  assert.ok(comp.planB, 'Result must contain planB details');
  assert.ok(comp.difference, 'Result must contain comparison difference');
  assert.strictEqual(typeof comp.difference.valueDiff, 'number');
  assert.strictEqual(typeof comp.difference.betterPlan, 'string');
  console.log('✓ What-If simulation math and comparative engine verified');

  // Test 3: WhatIfModal Component Mounting & Interactive Execution
  console.log('[Test 3] Verifying WhatIfModal component rendering and interaction...');
  const { WhatIfModal, renderWhatIfModal } = await import('../src/components/WhatIfModal.js');
  const modalContainer = new MockElement('div');
  registerMockEl('modals-container', modalContainer);

  const whatIfModalInstance = renderWhatIfModal(modalContainer, {
    historyData: testHistory,
    defaultPlanA: 'แผน A',
    defaultPlanB: 'แผน B'
  });

  assert.ok(whatIfModalInstance, 'WhatIfModal instance must be returned');
  const whatIfEl = modalContainer.querySelector('#whatif-modal');
  assert.ok(whatIfEl, '#whatif-modal must exist in modal container');

  // Check inputs exist
  const planASelect = modalContainer.querySelector('#whatif-plan-a');
  const planBSelect = modalContainer.querySelector('#whatif-plan-b');
  const capitalInput = modalContainer.querySelector('#whatif-capital');
  const monthlyInput = modalContainer.querySelector('#whatif-monthly');
  const calcBtn = modalContainer.querySelector('#btn-run-whatif');

  assert.ok(planASelect, 'Plan A select input should exist');
  assert.ok(planBSelect, 'Plan B select input should exist');
  assert.ok(capitalInput, 'Initial capital input should exist');
  assert.ok(monthlyInput, 'Monthly contribution input should exist');
  assert.ok(calcBtn, 'Calculate button should exist');

  // Trigger calculation
  whatIfModalInstance.runCalculation();
  const resultsContainer = modalContainer.querySelector('#whatif-results');
  assert.ok(resultsContainer, 'Results container must exist');
  assert.ok(resultsContainer.innerHTML.includes('แผน A'), 'Results should show Plan A outcome');
  assert.ok(resultsContainer.innerHTML.includes('แผน B'), 'Results should show Plan B outcome');
  console.log('✓ WhatIfModal DOM rendering and simulation calculation verified');

  // Test 3.5: Blended Portfolio Calculation Engine & DIY Mix UI Integration
  console.log('[Test 3.5] Verifying DIY Blended Portfolio calculation engine and UI integration...');
  const { calculateBlendedReturn, compareBlendedPortfolios } = await import('../src/components/WhatIfModal.js');

  const blendedA = calculateBlendedReturn({
    historyData: testHistory,
    allocations: [
      { planKey: 'แผน A', weightPct: 50 },
      { planKey: 'แผน B', weightPct: 50 }
    ],
    startDate: '2023-01-01',
    endDate: '2023-12-31'
  });

  assert.ok(blendedA, 'blendedA calculation result must not be null');
  assert.strictEqual(blendedA.totalWeight, 100);
  assert.strictEqual(blendedA.totalReturnPct, 20.0, 'Weighted return should be 20.0%');
  assert.strictEqual(blendedA.breakdown.length, 2);

  const compMix = compareBlendedPortfolios({
    historyData: testHistory,
    portA: {
      allocations: [
        { planKey: 'แผน A', weightPct: 50 },
        { planKey: 'แผน B', weightPct: 50 }
      ],
      startDate: '2023-01-01',
      endDate: '2023-02-01'
    },
    portB: {
      allocations: [
        { planKey: 'แผน A', weightPct: 100 }
      ],
      startDate: '2023-01-01',
      endDate: '2023-02-01'
    }
  });

  assert.ok(compMix, 'compMix result must not be null');
  assert.strictEqual(compMix.portA.totalReturnPct, 2.25);
  assert.strictEqual(compMix.portB.totalReturnPct, 2.5);
  assert.strictEqual(compMix.diffPct, 0.25);
  assert.strictEqual(compMix.winner, 'B');

  const tabSingleBtn = modalContainer.querySelector('#tab-btn-single');
  const tabMixBtn = modalContainer.querySelector('#tab-btn-mix');
  const singlePanel = modalContainer.querySelector('#whatif-single-panel');
  const mixPanel = modalContainer.querySelector('#whatif-mix-panel');

  assert.ok(tabSingleBtn, 'Tab single button must exist');
  assert.ok(tabMixBtn, 'Tab mix button must exist');
  assert.ok(singlePanel, 'Single panel must exist');
  assert.ok(mixPanel, 'Mix panel must exist');

  whatIfModalInstance.switchTab('mix');
  assert.strictEqual(singlePanel.style.display, 'none');
  assert.strictEqual(mixPanel.style.display, 'block');

  const sumABadge = modalContainer.querySelector('#cmp-a-sum');
  const sumBBadge = modalContainer.querySelector('#cmp-b-sum');
  assert.ok(sumABadge, '#cmp-a-sum badge must exist');
  assert.ok(sumBBadge, '#cmp-b-sum badge must exist');

  whatIfModalInstance.addCmpRow('a', 'แผน A', 20);
  assert.strictEqual(whatIfModalInstance.updateCmpSum('a') >= 20, true);

  console.log('✓ DIY Blended Portfolio calculation engine and UI integration verified');

  // Test 4: PinModal Component Mounting & Pin Management
  console.log('[Test 4] Verifying PinModal component rendering and management...');
  const { PinModal, renderPinModal, escapeHtml } = await import('../src/components/PinModal.js');
  
  assert.strictEqual(
    escapeHtml('<script>alert("xss") & \'foo\'</script>'),
    '&lt;script&gt;alert(&quot;xss&quot;) &amp; &#39;foo&#39;&lt;/script&gt;',
    'escapeHtml should properly escape HTML entities'
  );
  
  const mockSummary = {
    plans: {
      'แผนเชิงรุก 35': { latestNav: 36.5238, color: '#2196F3' },
      'แผนทองคำ': { latestNav: 20.1500, color: '#FFC107' }
    }
  };

  const pinModalInstance = renderPinModal(modalContainer, {
    summaryData: mockSummary,
    defaultPlan: 'แผนเชิงรุก 35'
  });

  const pinModalEl = modalContainer.querySelector('#pin-modal');
  assert.ok(pinModalEl, '#pin-modal must exist');

  const pinPlanSelect = modalContainer.querySelector('#pin-plan-select');
  const pinNavInput = modalContainer.querySelector('#pin-nav-input');
  const pinNoteInput = modalContainer.querySelector('#pin-note-input');
  const addPinBtn = modalContainer.querySelector('#btn-add-pin');

  assert.ok(pinPlanSelect, 'Pin plan select must exist');
  assert.ok(pinNavInput, 'Pin NAV input must exist');
  assert.ok(pinNoteInput, 'Pin Note input must exist');
  assert.ok(addPinBtn, 'Add Pin button must exist');

  // Test adding pin via PinModal method
  pinPlanSelect.value = 'แผนเชิงรุก 35';
  pinNavInput.value = '37.0000';
  pinNoteInput.value = 'แนวต้าน';
  pinModalInstance.handleAddPin();

  const currentPins = pinService.getPinsForPlan('แผนเชิงรุก 35');
  assert.ok(currentPins.length >= 1, 'Pin should be added to pinService');
  assert.strictEqual(currentPins[currentPins.length - 1].value, 37.0);

  // Check pin distance calculation
  const diffPct = pinModalInstance.calculateDistance(37.0, 36.5238);
  assert.ok(diffPct.includes('+'), 'Distance for 37.0 vs 36.5238 should be positive %');

  // Check pin note HTML sanitization in renderPinList
  pinPlanSelect.value = 'แผนเชิงรุก 35';
  pinNavInput.value = '38.0000';
  pinNoteInput.value = '<img src=x onerror=alert(1)>';
  pinModalInstance.handleAddPin();
  const listEl = modalContainer.querySelector('#pinned-items-list');
  assert.ok(listEl.innerHTML.includes('&lt;img src=x onerror=alert(1)&gt;'), 'Pin note must be escaped in DOM');
  assert.ok(!listEl.innerHTML.includes('<img src=x onerror=alert(1)>'), 'Raw unescaped HTML tag must not exist in DOM');

  console.log('✓ PinModal inputs, list and distance calculations verified');

  // Test 5: Integration with ChartView Y-Axis Annotations
  console.log('[Test 5] Verifying ChartView price pin annotations...');
  const { ChartView } = await import('../src/components/ChartView.js');
  const chartWrapper = new MockElement('div');

  const chartInstance = new ChartView(chartWrapper, {
    chartData: { dates: ['2023-01-01', '2023-01-02'], series: [{ name: 'แผนเชิงรุก 35', data: [36.0, 36.5] }] },
    historyData: [{ date: '2023-01-01', plans: { 'แผนเชิงรุก 35': 36.0 } }, { date: '2023-01-02', plans: { 'แผนเชิงรุก 35': 36.5 } }],
    summaryData: mockSummary,
    activePlans: ['แผนเชิงรุก 35'],
    ApexCharts: MockApexCharts
  });

  await chartInstance.init();
  assert.ok(chartInstance.chart, 'ApexCharts instance should be created');

  // Check that annotations are generated for active plan
  const annotations = chartInstance.getAnnotations();
  assert.ok(Array.isArray(annotations.yaxis), 'annotations.yaxis must be an array');
  const activePin = annotations.yaxis.find(a => a.y === 37.0);
  assert.ok(activePin, 'Annotation for 37.0 must be present in chart annotations');
  assert.strictEqual(activePin.strokeDashArray, 4);
  assert.ok(activePin.label.text.includes('37.0000') || activePin.label.text.includes('37'));

  // Test pins-changed reactive update on chart
  pinService.addPin('แผนเชิงรุก 35', 38.0, 'เป้าหมายใหม่');
  // Dispatch pins-changed
  document.dispatchEvent(new CustomEvent('pins-changed', {
    detail: { planKey: 'แผนเชิงรุก 35', pins: pinService.getPinsForPlan('แผนเชิงรุก 35') }
  }));

  const updatedAnnotations = chartInstance.getAnnotations();
  assert.ok(updatedAnnotations.yaxis.some(a => a.y === 38.0), 'New pin 38.0 should be reflected in chart annotations');
  console.log('✓ ChartView annotations integration and pins-changed listener verified');

  // Test 6: Action buttons in PlanSelector and modals.css inclusion
  console.log('[Test 6] Verifying action buttons in PlanSelector and main.css inclusion...');
  const selectorContainer = new MockElement('div');
  const { renderPlanSelector } = await import('../src/components/PlanSelector.js');
  renderPlanSelector(selectorContainer);

  const whatIfBtn = selectorContainer.querySelector('#btn-open-whatif');
  const pinsBtn = selectorContainer.querySelector('#btn-open-pins');
  assert.ok(whatIfBtn, 'PlanSelector must contain #btn-open-whatif');
  assert.ok(pinsBtn, 'PlanSelector must contain #btn-open-pins');

  // Verify modals.css exists and is imported in main.css
  const mainCssPath = path.resolve('src/styles/main.css');
  const mainCssContent = fs.readFileSync(mainCssPath, 'utf8');
  assert.ok(mainCssContent.includes('modals.css'), 'main.css must import modals.css');

  console.log('✓ PlanSelector action buttons and modals.css inclusion verified');

  console.log('\nALL TASK 9 TESTS PASSED SUCCESSFULLY!');
}

runTests().catch(err => {
  console.error('\n❌ Test Failure:', err);
  process.exit(1);
});
