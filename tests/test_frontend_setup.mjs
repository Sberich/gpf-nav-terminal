import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert';

const ROOT_DIR = path.resolve('.');

console.log('--- Testing Task 6: Frontend Project Setup & Theme Architecture ---');

// 1. package.json tests
console.log('[Test 1] Verifying package.json...');
const pkgRaw = fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8');
const pkg = JSON.parse(pkgRaw);

assert.strictEqual(pkg.name, 'gpf-nav-remaster', 'Package name must be gpf-nav-remaster');
assert.strictEqual(pkg.type, 'module', 'Package type must be module');
assert.ok(pkg.scripts.dev, 'Script dev must exist');
assert.ok(pkg.scripts.build, 'Script build must exist');
assert.ok(pkg.scripts.preview, 'Script preview must exist');
assert.ok(pkg.scripts.test, 'Script test must exist');
assert.ok(pkg.dependencies.apexcharts, 'Dependency apexcharts must exist');
assert.ok(pkg.dependencies.flatpickr, 'Dependency flatpickr must exist');
assert.ok(pkg.devDependencies.vite, 'DevDependency vite must exist');
console.log('✓ package.json passed');

// 2. vite.config.js tests
console.log('[Test 2] Verifying vite.config.js...');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'vite.config.js')), 'vite.config.js must exist');
const viteConfigContent = fs.readFileSync(path.join(ROOT_DIR, 'vite.config.js'), 'utf8');
assert.ok(viteConfigContent.includes('defineConfig'), 'vite.config.js must call defineConfig');
console.log('✓ vite.config.js passed');

// 3. index.html tests
console.log('[Test 3] Verifying index.html...');
const htmlContent = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
assert.ok(htmlContent.includes('<title>GPF NAV Dashboard</title>'), 'HTML title must be GPF NAV Dashboard');
assert.ok(htmlContent.includes('family=Sarabun:wght@400;500;600;700'), 'Google Fonts Sarabun must be linked');
assert.ok(htmlContent.includes('<div id="app"></div>'), 'Mount element #app must exist');
assert.ok(htmlContent.includes('src="/src/main.js"'), 'Script entry src="/src/main.js" must exist');
console.log('✓ index.html passed');

// 4. variables.css tests
console.log('[Test 4] Verifying src/styles/variables.css...');
const cssVars = fs.readFileSync(path.join(ROOT_DIR, 'src/styles/variables.css'), 'utf8');

const darkTokens = [
  '--bg: #0d1117;',
  '--bg2: #161b22;',
  '--bg3: #1c2330;',
  '--border: #30363d;',
  '--text: #e6edf3;',
  '--muted: #8b949e;',
  '--accent: #388bfd;',
  '--up: #3fb950;',
  '--down: #f85149;',
  "--font: 'Sarabun', sans-serif;"
];

const lightTokens = [
  '--bg: #f6f8fa;',
  '--bg2: #ffffff;',
  '--bg3: #f3f4f6;',
  '--border: #d0d7de;',
  '--text: #24292f;',
  '--muted: #57606a;',
  '--accent: #0969da;',
  '--up: #1a7f37;',
  '--down: #d1242f;'
];

for (const token of darkTokens) {
  assert.ok(cssVars.includes(token), `Dark theme token missing: ${token}`);
}

for (const token of lightTokens) {
  assert.ok(cssVars.includes(token), `Light theme token missing: ${token}`);
}
console.log('✓ variables.css tokens passed');

// 5. main.css tests
console.log('[Test 5] Verifying src/styles/main.css...');
const mainCss = fs.readFileSync(path.join(ROOT_DIR, 'src/styles/main.css'), 'utf8');
assert.ok(mainCss.includes("import './variables.css'"), 'main.css must import variables.css');
assert.ok(mainCss.includes('.app-header'), 'main.css must style .app-header');
assert.ok(mainCss.includes('.main-content'), 'main.css must style .main-content');
assert.ok(mainCss.includes('#metric-cards-container'), 'main.css must target placeholders');
console.log('✓ main.css passed');

// 6. Header.js & main.js tests
console.log('[Test 6] Verifying src/components/Header.js & src/main.js structure...');
const headerJs = fs.readFileSync(path.join(ROOT_DIR, 'src/components/Header.js'), 'utf8');
assert.ok(headerJs.includes('renderHeader'), 'Header.js must export renderHeader');
assert.ok(headerJs.includes('btn-export-modal'), 'Header.js must contain #btn-export-modal');
assert.ok(headerJs.includes('open-export-modal'), 'Header.js must dispatch open-export-modal event');
assert.ok(headerJs.includes('theme-toggle'), 'Header.js must contain #theme-toggle');
assert.ok(headerJs.includes('data-theme'), 'Header.js must handle data-theme attribute');

const mainJs = fs.readFileSync(path.join(ROOT_DIR, 'src/main.js'), 'utf8');
assert.ok(mainJs.includes('metric-cards-container'), 'main.js must create #metric-cards-container');
assert.ok(mainJs.includes('plan-selector-container'), 'main.js must create #plan-selector-container');
assert.ok(mainJs.includes('chart-container'), 'main.js must create #chart-container');
assert.ok(mainJs.includes('modals-container'), 'main.js must create #modals-container');
assert.ok(mainJs.includes('initTheme'), 'main.js must initialize theme');
console.log('✓ Header.js and main.js passed');

// 7. dist/ production build verification
console.log('[Test 7] Verifying dist/ build artifacts...');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'index.html')), 'dist/index.html must exist');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'assets')), 'dist/assets directory must exist');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'data', 'nav_history.json')), 'dist/data/nav_history.json must exist');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'data', 'nav_chart.json')), 'dist/data/nav_chart.json must exist');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'data', 'nav_summary.json')), 'dist/data/nav_summary.json must exist');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'export', 'gpf_nav_history.xlsx')), 'dist/export/gpf_nav_history.xlsx must exist');
assert.ok(fs.existsSync(path.join(ROOT_DIR, 'dist', 'export', 'gpf_nav_history.csv')), 'dist/export/gpf_nav_history.csv must exist');
console.log('✓ dist/ artifacts verified');

console.log('ALL FRONTEND ARCHITECTURE TESTS PASSED SUCCESSFULLY!');
