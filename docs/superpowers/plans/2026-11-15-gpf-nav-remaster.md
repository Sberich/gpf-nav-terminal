# GPF NAV Dashboard & Data Engine Remaster (Phase 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build an isolated, high-performance, automated GPF NAV tracking system and modern dashboard with direct CSV ingestion from Google Sheet NAVDash, pre-computed JSON layers, Excel/CSV exports, and an unbundled modular frontend on Cloudflare Pages.

**Architecture:** A decoupled architecture where Python automation in GitHub Actions ingests live daily NAV records, computes return analytics and synchronized chart data into static JSON files under `public/data/` and generates Excel/CSV files under `public/export/`. A modular Vite + Vanilla JS frontend renders interactive multi-series ApexCharts and KPIs, served via Cloudflare Edge CDN with sub-100ms response times.

**Tech Stack:** Python 3 (openpyxl, requests/urllib), Node.js (v24.x), Vite, Vanilla ES6 Modules, ApexCharts, Flatpickr, GitHub Actions, Cloudflare Pages.

**Spec:** [docs/superpowers/specs/2026-11-15-gpf-nav-remaster-design.md](../specs/2026-11-15-gpf-nav-remaster-design.md)

## Global Constraints
- Target workspace directory: `c:\Users\TNKPTP\Documents\GPF-Remaster`. Never touch or modify `c:\Users\TNKPTP\Documents\GPF1`.
- Upstream Sheet ID: `1HRDD4uzIiFlyKZ_kPMU2FLlR8uY7NCcWjhH7PYK2qWw`, GID: `1097910969` (`NAVDash`).
- Target plans: All 15 official GPF plans categorized into 4 asset classes.
- Historical data retention: All 2,394 existing rows (from 04/01/2017) must be preserved with 100% data parity.
- Excel sorting: "Newest First" (วันล่าสุดอยู่บนสุด) with frozen header row and 4 decimal places formatting.
- Chart synchronization: Unified timestamp timeline across all series for shared tooltips.

## Review Focus
1. **Empty/Holiday Dates:** GPF market closures or non-trading days must not create duplicate or corrupt rows; the pipeline must cleanly skip days with identical timestamps.
2. **Missing Plan Data in New Years:** When older plans (or recently added plans like วายุภักษ์ / เกษียณสบายใจ 2569) have null values prior to inception date, calculations must gracefully handle `null` without throwing `NaN`.
3. **Date Format Variations:** Google Sheet date strings (`DD/MM/YYYY`, `YYYY-MM-DD`, Thai Buddhist Era years `> 2500`) must be normalized reliably into ISO `YYYY-MM-DD`.
4. **Excel Formatting Failure:** If `openpyxl` generates an invalid sheet XML, Excel will complain on open; the export script must validate the generated workbook by re-reading it.
5. **Mobile Viewport Overflow:** Large 15-plan legends and tables must wrap or scroll smoothly without horizontal page break on 360px mobile screens.

---

### Task 1: Workspace Scaffolding & Historical Data Seeder

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/scripts/seed_history.py`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/public/data/nav_history.json`
- Test: `c:/Users/TNKPTP/Documents/GPF-Remaster/tests/test_seed.py`

**Interfaces:**
- Produces: `public/data/nav_history.json` containing `[ { "date": "YYYY-MM-DD", "plans": { [planName]: number | null } } ]` sorted chronologically.

- [ ] **Step 1: Write test for historical seeder**
  Create `tests/test_seed.py` asserting that `seed_history.py` parses a sample CSV, normalizes Buddhist/Gregorian dates to `YYYY-MM-DD`, extracts all 15 plans, and writes valid sorted JSON.
- [ ] **Step 2: Run test to verify it fails**
  Run: `python tests/test_seed.py`
  Expected: FAIL (file or function not found)
- [ ] **Step 3: Implement `seed_history.py`**
  Fetch Google Sheet CSV (`gid=1097910969`), parse rows, convert numbers to float, normalize dates, sort chronologically, and save to `public/data/nav_history.json`.
- [ ] **Step 4: Run test to verify it passes**
  Run: `python tests/test_seed.py`
  Expected: PASS
- [ ] **Step 5: Execute seeder and verify record count**
  Run: `python scripts/seed_history.py`
  Expected: Generates `public/data/nav_history.json` with >= 2,394 entries.

---

### Task 2: Data Parity Verification Script

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/scripts/verify_parity.py`
- Test: `c:/Users/TNKPTP/Documents/GPF-Remaster/tests/test_verify_parity.py`

**Interfaces:**
- Consumes: `public/data/nav_history.json` and live Google Sheet CSV.
- Produces: Boolean exit code (0 for 100% parity, 1 for discrepancy report).

- [ ] **Step 1: Write test for parity checker**
  Create `tests/test_verify_parity.py` asserting that the parity comparator detects simulated row/column mismatches and passes on identical data.
- [ ] **Step 2: Run test to verify it fails**
  Run: `python tests/test_verify_parity.py`
  Expected: FAIL
- [ ] **Step 3: Implement `verify_parity.py`**
  Read live Google Sheet CSV row-by-row, match dates against `public/data/nav_history.json`, compare every plan value with `abs(v1 - v2) < 1e-4`, report any discrepancies.
- [ ] **Step 4: Run test to verify it passes**
  Run: `python tests/test_verify_parity.py`
  Expected: PASS
- [ ] **Step 5: Run live parity verification against Google Sheet**
  Run: `python scripts/verify_parity.py`
  Expected: Output `✅ 100% Parity Verified: 2394 rows and 15 plans match exactly.`

---

### Task 3: Ingestion Pipeline & Analytics Engine

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/scripts/update_nav.py`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/public/data/nav_summary.json`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/public/data/nav_chart.json`
- Test: `c:/Users/TNKPTP/Documents/GPF-Remaster/tests/test_analytics.py`

**Interfaces:**
- Consumes: `public/data/nav_history.json` and live upstream CSV.
- Produces: Updated `public/data/nav_history.json`, `public/data/nav_summary.json`, `public/data/nav_chart.json`.

- [ ] **Step 1: Write test for metrics and chart downsampler**
  Create `tests/test_analytics.py` testing:
  - 1D, 1M, 3M, 6M, 1Y, YTD percentage return calculations.
  - 3Y and 5Y cumulative and annualized CAGR calculations.
  - Shared-date timeline downsampling preserving synchronized timestamps.
- [ ] **Step 2: Run test to verify it fails**
  Run: `python tests/test_analytics.py`
  Expected: FAIL
- [ ] **Step 3: Implement `update_nav.py`**
  - Check latest date from upstream; if new, append to `nav_history.json`.
  - Calculate summary metrics per plan and save `public/data/nav_summary.json`.
  - Generate synchronized `public/data/nav_chart.json` (max 2,000 unified dates).
- [ ] **Step 4: Run test to verify it passes**
  Run: `python tests/test_analytics.py`
  Expected: PASS
- [ ] **Step 5: Run pipeline locally to generate summary and chart JSON**
  Run: `python scripts/update_nav.py`
  Expected: `nav_summary.json` and `nav_chart.json` generated under `public/data/`.

---

### Task 4: Excel (.xlsx) & CSV Export Generator

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/scripts/generate_exports.py`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/public/export/gpf_nav_history.xlsx`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/public/export/gpf_nav_history.csv`
- Test: `c:/Users/TNKPTP/Documents/GPF-Remaster/tests/test_exports.py`

**Interfaces:**
- Consumes: `public/data/nav_history.json` and `public/data/nav_summary.json`.
- Produces: `public/export/gpf_nav_history.xlsx` and `public/export/gpf_nav_history.csv`.

- [ ] **Step 1: Write test for export files**
  Create `tests/test_exports.py` validating that:
  - CSV contains headers with all 15 plans and row 2 has the newest date.
  - Excel file has 2 sheets (`ภาพรวมและผลตอบแทน` and `ประวัติราคา NAV`), frozen header, formatted decimals.
- [ ] **Step 2: Run test to verify it fails**
  Run: `python tests/test_exports.py`
  Expected: FAIL
- [ ] **Step 3: Implement `generate_exports.py`**
  Use `openpyxl` and Python `csv` module to construct the formatted Excel workbook and CSV file sorted newest first. Integrate call into `update_nav.py`.
- [ ] **Step 4: Run test to verify it passes**
  Run: `python tests/test_exports.py`
  Expected: PASS
- [ ] **Step 5: Generate exports and verify file size and readability**
  Run: `python scripts/generate_exports.py`
  Expected: Files exist in `public/export/` and open cleanly.

---

### Task 5: GitHub Actions Daily Scheduled Workflow

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/.github/workflows/update-nav.yml`
- Test: `c:/Users/TNKPTP/Documents/GPF-Remaster/tests/test_workflow_syntax.py`

**Interfaces:**
- Runs: Python scripts Mon–Fri at 19:30 ICT (12:30 UTC).
- Produces: Git commit and push of updated `public/data/*` and `public/export/*`.

- [ ] **Step 1: Write syntax and step validation test**
  Create `tests/test_workflow_syntax.py` validating that `.github/workflows/update-nav.yml` is valid YAML, has `workflow_dispatch`, valid cron expression `30 12 * * 1-5`, and correct python steps.
- [ ] **Step 2: Run test to verify it fails**
  Run: `python tests/test_workflow_syntax.py`
  Expected: FAIL
- [ ] **Step 3: Implement `.github/workflows/update-nav.yml`**
  Create workflow with checkout, setup-python, install openpyxl, run `scripts/update_nav.py`, run `scripts/generate_exports.py`, commit changes if modified.
- [ ] **Step 4: Run test to verify it passes**
  Run: `python tests/test_workflow_syntax.py`
  Expected: PASS

---

### Task 6: Frontend Project Setup & Theme Architecture

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/package.json`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/vite.config.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/index.html`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/styles/variables.css`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/styles/main.css`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/components/Header.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/main.js`

**Interfaces:**
- Produces: Running Vite dev server and production bundle with dark/light theme switching.

- [ ] **Step 1: Initialize `package.json` and install dependencies**
  Configure Vite, ApexCharts, and Flatpickr dependencies. Run `npm install`.
- [ ] **Step 2: Implement styling system (`variables.css` and `main.css`)**
  Define color tokens for dark/light themes, typography (Sarabun font), button styles, responsive container layout.
- [ ] **Step 3: Implement `Header.js`**
  Header bar displaying GPF logo badge, project title, theme toggle button (moon/sun), and export dropdown button.
- [ ] **Step 4: Wire `main.js` and `index.html`**
  Mount header and layout root, test theme toggling with `localStorage` persistence.
- [ ] **Step 5: Verify build succeeds**
  Run: `npm run build`
  Expected: Vite builds `dist/` with zero errors.

---

### Task 7: Metric Summary Cards & Plan Selector Component

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/services/navService.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/components/MetricCards.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/components/PlanSelector.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/styles/components.css`

**Interfaces:**
- Consumes: `public/data/nav_summary.json`.
- Produces: Reactive KPI summary grid and 15-plan category selector with show/hide toggle callbacks.

- [ ] **Step 1: Implement `navService.js`**
  Asynchronous methods: `fetchSummary()`, `fetchChartData()`, and `fetchFullHistory()`.
- [ ] **Step 2: Implement `MetricCards.js`**
  Renders KPI cards: Active Plan NAV, 1-Day Change (฿ and %), YTD Return, 1-Year Return, and ATH/ATL badge.
- [ ] **Step 3: Implement `PlanSelector.js`**
  Renders pills grouped by asset class (Active, Fixed Income, Equity, Specialized) with colored indicators and multi-select capability.
- [ ] **Step 4: Mount into `main.js` and test interaction**
  Mount components and verify plan selection updates active state cleanly.
- [ ] **Step 5: Verify build succeeds**
  Run: `npm run build`
  Expected: PASS

---

### Task 8: Interactive Multi-Series ApexCharts Component

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/components/ChartView.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/styles/chart.css`

**Interfaces:**
- Consumes: `navService.fetchChartData()` and active plans set from `PlanSelector`.
- Produces: Interactive chart with time range selector (1M, 3M, 6M, 1Y, 3Y, 5Y, ALL, YTD), shared tooltip, and dark/light theme styling.

- [ ] **Step 1: Implement `ChartView.js` container and controls**
  Render time range pill buttons (1M, 3M, 6M, 1Y, 3Y, 5Y, ALL, YTD) and chart DOM node.
- [ ] **Step 2: Initialize ApexCharts instance**
  Configure line series, synchronized timestamps, Thai date formatting on X-axis, currency formatting on Y-axis, shared tooltip, and theme support.
- [ ] **Step 3: Implement dynamic range slicing and plan filtering**
  When range button or plan toggles change, update chart series smoothly via `chart.updateSeries()`.
- [ ] **Step 4: Test responsiveness and theme switching**
  Verify chart re-renders cleanly on window resize and theme change.
- [ ] **Step 5: Verify build succeeds**
  Run: `npm run build`
  Expected: PASS

---

### Task 9: Client-Side Price Pinning & What-If Calculator

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/services/pinService.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/components/PinModal.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/components/WhatIfModal.js`

**Interfaces:**
- Consumes: `public/data/nav_history.json` for What-If backtesting; `localStorage` for Price Pins.
- Produces: Horizontal price alert annotation lines on chart and What-If simulation modal comparing investment returns between plans.

- [ ] **Step 1: Implement `pinService.js`**
  Get, add, remove target price pins stored in `localStorage` under key `gpf_pinned_levels_v1`.
- [ ] **Step 2: Add price annotation lines to `ChartView.js`**
  Read active pins and render ApexCharts Y-axis annotations with delete/edit controls.
- [ ] **Step 3: Implement `WhatIfModal.js`**
  Modal allowing user to pick start date, initial capital, monthly contribution, and compare outcome between 2 plans using exact historical values.
- [ ] **Step 4: Verify build succeeds**
  Run: `npm run build`
  Expected: PASS

---

### Task 10: Export Modal, PWA Offline Service Worker & Final Deployment Verification

**Files:**
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/src/components/ExportModal.js`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/public/manifest.json`
- Create: `c:/Users/TNKPTP/Documents/GPF-Remaster/public/sw.js`
- Copy assets: `favicon.svg`, `icon.png` from `GPF1` to `GPF-Remaster/public/`

**Interfaces:**
- Produces: One-click Excel/CSV download modal, PWA installation manifest, offline caching service worker.

- [ ] **Step 1: Implement `ExportModal.js`**
  Dropdown/modal with direct download links to `/export/gpf_nav_history.xlsx` and `/export/gpf_nav_history.csv` with file size and update timestamp info.
- [ ] **Step 2: Setup PWA Manifest & Service Worker**
  Create `manifest.json` with app title `GPF NAV Remaster` and `sw.js` caching static assets and data files for offline access.
- [ ] **Step 3: Copy brand assets safely**
  Copy `favicon.svg` and `icon.png` from `GPF1` to `GPF-Remaster/public/` without modifying originals.
- [ ] **Step 4: Run full end-to-end production build and test preview**
  Run: `npm run build && npm run preview`
  Verify that app loads in browser under 100ms, downloads Excel cleanly, switches themes, and passes all checks.
- [ ] **Step 5: Run end-to-end verification script**
  Run parity verification and export verification scripts to guarantee 100% data fidelity.
