import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

const ROOT_DIR = path.resolve('.');

console.log('--- Testing Task 10: Export Modal, PWA Offline Service Worker & Final Deployment ---');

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
    this.href = '';
    this.download = '';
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
    if (name === 'href') this.href = String(value);
    if (name === 'download') this.download = String(value);
    if (name === 'style') {
      const parts = String(value).split(';');
      for (const part of parts) {
        const [k, v] = part.split(':').map(s => s.trim());
        if (k && v) {
          const camel = k.replace(/-([a-z])/g, (_, l) => l.toUpperCase());
          this.style[camel] = v;
        }
      }
    }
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
    if (name === 'href') return this.href || null;
    if (name === 'download') return this.download || null;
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
    if (position === 'afterbegin') {
      this.innerHTML = html + (this.innerHTML || '');
    } else if (position === 'beforeend') {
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

function registerMockEl(id, el) {
  el.id = id;
  elementRegistry.set(id, el);
  return el;
}

async function runTests() {
  // Test 1: ExportModal Component Existence and Exports
  console.log('[Test 1] Verifying ExportModal.js component export and creation...');
  const exportModalModule = await import('../src/components/ExportModal.js');
  assert.ok(exportModalModule.ExportModal, 'ExportModal class must be exported');
  assert.ok(exportModalModule.renderExportModal, 'renderExportModal function must be exported');

  const container = new MockElement('div');
  registerMockEl('modals-container', container);

  const instance = exportModalModule.renderExportModal(container);
  assert.ok(instance, 'renderExportModal should return an instance');

  const modalEl = container.querySelector('#export-modal');
  assert.ok(modalEl, '#export-modal element must be rendered into container');
  assert.strictEqual(modalEl.style.display, 'none', 'Modal should initially be hidden');

  // Verify Header Elements
  assert.ok(container.innerHTML.includes('ดาวน์โหลดตารางข้อมูล NAV'), 'Header must contain title: ดาวน์โหลดตารางข้อมูล NAV');
  const closeBtn = modalEl.querySelector('#btn-close-export-modal');
  assert.ok(closeBtn, 'Close button #btn-close-export-modal must exist');

  // Verify Excel (.xlsx) Option
  assert.ok(container.innerHTML.includes('.xlsx'), 'Must include .xlsx download option');
  const xlsxLink = modalEl.querySelector('#btn-download-xlsx') || modalEl.querySelector('a[href*=".xlsx"]');
  assert.ok(xlsxLink, 'Must have a link or button for downloading .xlsx');
  assert.ok(xlsxLink.getAttribute('href').includes('/export/gpf_nav_history.xlsx'), 'XLSX link must point to /export/gpf_nav_history.xlsx');
  assert.ok(container.innerHTML.includes('2 แผ่นงาน'), 'Excel features must mention 2 แผ่นงาน');
  assert.ok(container.innerHTML.includes('สรุปผลตอบแทน'), 'Excel features must mention สรุปผลตอบแทน');
  assert.ok(container.innerHTML.includes('ตรึงหัวตาราง'), 'Excel features must mention ตรึงหัวตาราง');
  assert.ok(container.innerHTML.includes('4 ตำแหน่ง'), 'Excel features must mention 4 ตำแหน่ง');

  // Verify CSV (.csv) Option
  assert.ok(container.innerHTML.includes('.csv'), 'Must include .csv download option');
  const csvLink = modalEl.querySelector('#btn-download-csv') || modalEl.querySelector('a[href*=".csv"]');
  assert.ok(csvLink, 'Must have a link or button for downloading .csv');
  assert.ok(csvLink.getAttribute('href').includes('/export/gpf_nav_history.csv'), 'CSV link must point to /export/gpf_nav_history.csv');
  assert.ok(container.innerHTML.includes('UTF-8') || container.innerHTML.includes('BOM'), 'CSV features must mention UTF-8 / BOM');
  assert.ok(container.innerHTML.includes('15 แผน'), 'CSV features must mention 15 แผน');

  // Test Open / Close State
  instance.open();
  assert.strictEqual(modalEl.style.display, 'flex', 'open() must display the modal');
  assert.strictEqual(instance.isOpen, true, 'isOpen flag should be true');

  instance.close();
  assert.strictEqual(modalEl.style.display, 'none', 'close() must hide the modal');
  assert.strictEqual(instance.isOpen, false, 'isOpen flag should be false');

  // Test Event dispatch 'open-export-modal'
  document.dispatchEvent(new CustomEvent('open-export-modal', { bubbles: true }));
  assert.strictEqual(modalEl.style.display, 'flex', 'open-export-modal event must open the modal');

  // Test Close button click
  closeBtn.click();
  assert.strictEqual(modalEl.style.display, 'none', 'Clicking close button must hide the modal');

  console.log('✓ ExportModal DOM structure and interactions passed');

  // Test 2: PWA Assets (icons, manifest.json, sw.js)
  console.log('[Test 2] Verifying PWA assets in public/...');
  const iconPngPath = path.join(ROOT_DIR, 'public', 'icon.png');
  const faviconPngPath = path.join(ROOT_DIR, 'public', 'favicon.png');
  const faviconSvgPath = path.join(ROOT_DIR, 'public', 'favicon.svg');
  const manifestPath = path.join(ROOT_DIR, 'public', 'manifest.json');
  const swPath = path.join(ROOT_DIR, 'public', 'sw.js');

  assert.ok(fs.existsSync(iconPngPath), 'public/icon.png must exist');
  assert.ok(fs.existsSync(faviconPngPath), 'public/favicon.png must exist');
  assert.ok(fs.existsSync(faviconSvgPath), 'public/favicon.svg must exist');
  assert.ok(fs.existsSync(manifestPath), 'public/manifest.json must exist');
  assert.ok(fs.existsSync(swPath), 'public/sw.js must exist');

  // Verify manifest.json schema
  const manifestRaw = fs.readFileSync(manifestPath, 'utf8');
  const manifest = JSON.parse(manifestRaw);
  assert.strictEqual(manifest.name, 'GPF NAV Dashboard', 'Manifest name must be GPF NAV Dashboard');
  assert.strictEqual(manifest.short_name, 'GPF NAV', 'Manifest short_name must be GPF NAV');
  assert.ok(manifest.start_url, 'Manifest must have start_url');
  assert.strictEqual(manifest.display, 'standalone', 'Manifest display must be standalone');
  assert.strictEqual(manifest.background_color, '#0d1117', 'Manifest background_color must be #0d1117');
  assert.strictEqual(manifest.theme_color, '#161b22', 'Manifest theme_color must be #161b22');
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.length > 0, 'Manifest must specify icons');

  // Verify sw.js service worker implementation
  const swContent = fs.readFileSync(swPath, 'utf8');
  assert.ok(swContent.includes('gpf-nav-v1') || swContent.includes('CACHE_NAME'), 'sw.js must define cache versioning');
  assert.ok(swContent.includes('install'), 'sw.js must handle install event');
  assert.ok(swContent.includes('activate'), 'sw.js must handle activate event');
  assert.ok(swContent.includes('fetch'), 'sw.js must handle fetch event');
  assert.ok(swContent.includes('/data/') || swContent.includes('.json'), 'sw.js should handle json data caching');
  assert.ok(swContent.includes('ignoreSearch: true'), 'sw.js should match dynamic cache with ignoreSearch: true');

  console.log('✓ PWA assets and Service Worker verified');

  // Test 3: index.html PWA tags
  console.log('[Test 3] Verifying index.html PWA meta and link tags...');
  const htmlContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  assert.ok(htmlContent.includes('rel="manifest"') || htmlContent.includes("rel='manifest'"), 'index.html must link manifest.json');
  assert.ok(htmlContent.includes('name="theme-color"') || htmlContent.includes("name='theme-color'"), 'index.html must have theme-color meta tag');
  assert.ok(htmlContent.includes('#161b22'), 'theme-color meta tag content should be #161b22');
  assert.ok(htmlContent.includes('apple-mobile-web-app-capable'), 'index.html must include apple-mobile-web-app-capable');
  assert.ok(htmlContent.includes('apple-touch-icon'), 'index.html must link apple-touch-icon');
  console.log('✓ index.html PWA tags verified');

  // Test 4: main.js ExportModal and SW Registration
  console.log('[Test 4] Verifying src/main.js mounts ExportModal and registers sw.js...');
  const mainJsContent = fs.readFileSync(path.join(ROOT_DIR, 'src/main.js'), 'utf8');
  assert.ok(mainJsContent.includes('ExportModal'), 'main.js must import ExportModal');
  assert.ok(mainJsContent.includes('renderExportModal') || mainJsContent.includes('new ExportModal'), 'main.js must mount ExportModal');
  assert.ok(mainJsContent.includes('serviceWorker') && mainJsContent.includes('/sw.js'), 'main.js must register service worker /sw.js');
  console.log('✓ main.js ExportModal and Service Worker integration verified');

  // Test 5: Production build dist/ artifacts verification
  console.log('[Test 5] Verifying dist/ production build artifacts...');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'index.html')), 'dist/index.html must exist');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'manifest.json')), 'dist/manifest.json must exist');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'sw.js')), 'dist/sw.js must exist');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'icon.png')), 'dist/icon.png must exist');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'favicon.png')), 'dist/favicon.png must exist');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'favicon.svg')), 'dist/favicon.svg must exist');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'export', 'gpf_nav_history.xlsx')), 'dist/export/gpf_nav_history.xlsx must exist');
  assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'export', 'gpf_nav_history.csv')), 'dist/export/gpf_nav_history.csv must exist');
  console.log('✓ dist/ production build artifacts verified');

  console.log('\nALL TASK 10 UNIT TESTS PASSED SUCCESSFULLY!');
}

runTests().catch(err => {
  console.error('\n❌ Test Failure:', err);
  process.exit(1);
});
