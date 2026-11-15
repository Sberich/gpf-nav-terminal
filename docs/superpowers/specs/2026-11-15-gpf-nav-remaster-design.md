# Design Document: GPF NAV Dashboard & Data Engine Remaster (Phase 1)

- **Date:** 2026-11-15
- **Author:** Antigravity Assistant & TNKPTP
- **Status:** Approved (Incorporating Builder Architecture Review)
- **Target Project Directory:** `c:\Users\TNKPTP\Documents\GPF-Remaster`

---

## 1. Intent and Why

The existing GPF NAV tracking system in `c:\Users\TNKPTP\Documents\GPF1` powers the live dashboard at `https://gpfnav.pages.dev/`. It serves three coupled functionalities:
1. **Project 1:** Public NAV Data & Interactive Charts (backed by Google Sheet `NAVDash` and Google Apps Script `Code.js`).
2. **Project 2:** Personal Investment Portfolio (`MyPort`, `Statement`, `PortSnapshots`).
3. **Project 3:** GPF Robo-Wealth & Rebalancing Simulator (`MockPort`, `AuthDevices`).

### Problems in Current System
- **Single monolithic frontend (`index.html`):** 2,380+ lines (208 KB) mixing CSS, HTML templates, ApexCharts logic, What-If calculations, and event handlers into one file.
- **Backend latency and limitations:** Google Apps Script incurs 2–5s cold start latency, cache size limits (100KB requiring chunked cache workarounds), and limited compute capacity.
- **High coupling risk:** Two other dependent projects rely on the current Google Sheet / Apps Script endpoints. Modifying them in-place risks breaking dependent workflows.

### Objective
Remaster **Phase 1 (Project 1: NAV Dashboard & Ingestion Engine)** as a completely independent, modern, high-performance system using **GitHub Actions + Cloudflare Pages**. Run it in parallel with zero impact on the legacy system until 100% verified and approved.

---

## 2. Goals, Non-Goals, and Anti-Goals

### Goals
1. **100% Zero-Risk Isolation:** Establish a standalone project directory (`GPF-Remaster`) completely decoupled from `GPF1`. The legacy system and its 2 dependent projects continue running untouched.
2. **Bulletproof Dual Ingestion Pipeline:**
   - **Primary Sync Source:** Ingest daily updates from Google Sheet `NAVDash` (via public CSV export). This completely bypasses the Imperva Incapsula WAF block protecting GPF's web server while leveraging Google Apps Script's whitelisted cloud fetch.
   - **Fallback/Direct Ingress:** Direct GPF API integration maintained as an alternative module.
3. **Full Historical Data Preservation:** Migrate all 2,394 existing records (from 04/01/2017 to present) from the Google Sheet `NAVDash` with 100% parity verification.
4. **Pre-computed High-Performance Data Layers (under `public/` for Vite/Cloudflare):**
   - `public/data/nav_history.json`: Complete chronological dataset for accurate client-side What-If computations.
   - `public/data/nav_chart.json`: Optimized multi-series data with synchronized shared dates so tooltips and crosshairs work seamlessly across all plans.
   - `public/data/nav_summary.json`: Pre-calculated metrics (Latest NAV, daily change %, 1M/3M/6M/1Y/3Y/5Y/YTD returns, All-Time High/Low).
   - `public/export/gpf_nav_history.xlsx` & `.csv`: Ready-to-download Excel spreadsheet sorted "Newest First" (วันล่าสุดอยู่บนสุด), with professional formatting, frozen header, zebra striping, and a dedicated "ภาพรวมและผลตอบแทน (Summary)" tab.
5. **Clean Modular Frontend Architecture:**
   - Decouple `index.html` into modular styles, services, and UI components using Vite + Vanilla JS/CSS.
   - Sub-100ms load time from Cloudflare Edge CDN.
   - Preserve all existing core features: ApexCharts interactive visualization, timeframe toggles (1M, 3M, 6M, 1Y, 3Y, 5Y, ALL, YTD), plan show/hide filters, What-If analysis modal, Price Pinning (via `localStorage`), and PWA offline support.
   - Add a prominent "ดาวน์โหลด Excel / CSV" button directly on the dashboard.

### Non-Goals
- Migrating or altering Phase 2 (Personal Portfolio: `MyPort`, `Statement`) during this phase.
- Migrating or altering Phase 3 (Robo-Wealth: `MockPort`, `AuthDevices`, PIN) during this phase.
- Altering the existing Google Sheet or Google Apps Script.

### Anti-Goals
- Modifying files inside `c:\Users\TNKPTP\Documents\GPF1`.
- Replacing the live production domain (`gpfnav.pages.dev`) before Phase 1 is fully tested, validated, and approved.
- Requiring manual data entry or dual-entry for NAV records.

---

## 3. Constraints & Technical Boundaries

- **Upstream Data Source:**
  - Google Sheet ID: `1HRDD4uzIiFlyKZ_kPMU2FLlR8uY7NCcWjhH7PYK2qWw`
  - GID: `1097910969` (`NAVDash`)
  - Export URL: `https://docs.google.com/spreadsheets/d/1HRDD4uzIiFlyKZ_kPMU2FLlR8uY7NCcWjhH7PYK2qWw/export?format=csv&gid=1097910969`
  - WAF Note: The GPF web portal employs Imperva Incapsula which blocks raw data center requests. Using the Google Sheet CSV export provides 100% reliability without requiring headless browser stealth proxies.
- **Platform & Runtime:** Windows development environment. Python 3 and Node.js (v24.x) are installed and available.
- **Hosting & Infrastructure:** Free-tier Cloudflare Pages (unlimited static requests) and GitHub Actions (scheduled cron).
- **Safety Protocol:** Every step must be verified with automated parity tests against the original Google Sheet data before deployment.

---

## 4. Approaches Considered & Selected

| Approach | Description | Trade-offs | Decision |
| :--- | :--- | :--- | :--- |
| **A. In-Place Refactoring of `GPF1`** | Edit existing `index.html` and `Code.js` directly. | High risk of breaking existing 2 projects; hard to rollback. | **Rejected** |
| **B. Parallel Isolated Remaster with Dual-Source Sync (Selected)** | Clone Project 1 into `GPF-Remaster`, sync daily from Google Sheet `NAVDash` via GitHub Actions, deploy to a parallel Cloudflare Pages project. | 100% safe, completely avoids Incapsula WAF blocks, zero manual double-entry, and preserves existing system untouched. | **Selected & Approved** |

---

## 5. Technical Specifications

### A. Data Organization & Plan Categorization
The 15 GPF investment plans are organized into logical asset classes:
1. **Active Allocation Plans (แผนเชิงรุก):**
   - แผนเชิงรุก 20 (`UNIT_COST5`)
   - แผนเชิงรุก 35 (`UNIT_COST2`)
   - แผนเชิงรุก 65 (`UNIT_COST6`)
   - แผนเชิงรุก 75 (`UNIT_COST13`)
2. **Fixed Income & Money Market (ตลาดเงินและตราสารหนี้):**
   - แผนเงินฝากและตราสารหนี้ระยะสั้น (`UNIT_COST4`)
   - แผนตราสารหนี้ (`UNIT_COST3`)
   - แผนตราสารหนี้ต่างประเทศ (`UNIT_COST11`)
3. **Equities & Real Estate (หุ้นและอสังหาริมทรัพย์):**
   - แผนหุ้นไทย (`UNIT_COST7`)
   - แผนหุ้นต่างประเทศ (`UNIT_COST9`)
   - แผนกองทุนอสังหาริมทรัพย์ไทย (`UNIT_COST8`)
4. **Specialized & Target Date (แผนพิเศษและทางเลือก):**
   - แผนทองคำ (`UNIT_COST12`)
   - แผนกองทุนรวมวายุภักษ์ (`UNIT_COST14`)
   - แผนการลงทุนตามหลักชะรีอะฮ์ (`UNIT_COST16`)
   - แผนลงทุนพื้นฐานทั่วไป (`UNIT_COST1`)
   - แผนเกษียณสบายใจ 2569 (`UNIT_COST15`)

### B. Ingestion Pipeline (`scripts/update_nav.py`)
1. **Fetch & Ingest:** Reads live CSV from Google Sheet `NAVDash` (or GPF API if whitelisted).
2. **Validate & Deduplicate:** Parses dates into standard ISO `YYYY-MM-DD`, verifies columns.
3. **Compute Metrics (`public/data/nav_summary.json`):**
   - 1D, 1M, 3M, 6M, 1Y, YTD: Cumulative % return.
   - 3Y, 5Y: Both Cumulative % and Annualized (CAGR % p.a.).
   - Baseline: Latest preceding trading day for holidays/weekends; previous year end for YTD.
   - All-Time High (ATH) and All-Time Low (ATL).
4. **Synchronized Timeline for Chart (`public/data/nav_chart.json`):**
   - Preserves synchronized timestamp index across all 15 plans to support ApexCharts shared tooltip and multi-series comparison.
   - For short ranges (1M, 3M, 6M, 1Y), frontend slices exact points from `nav_history.json`.
5. **Excel & CSV Export Generation (`public/export/`):**
   - `gpf_nav_history.xlsx`:
     - Sheet 1: `ภาพรวมและผลตอบแทน` (Clean KPI table with return metrics).
     - Sheet 2: `ประวัติราคา NAV` (Date + 15 plan columns, formatted with 4 decimal places, frozen top row, sorted newest first).
   - `gpf_nav_history.csv`: Raw tabular CSV format.

### C. GitHub Actions Automation (`.github/workflows/update-nav.yml`)
- **Schedule:** Cron `30 12 * * 1-5` (19:30 Thai Time, Monday to Friday).
- **Manual Trigger:** `workflow_dispatch` enabled for on-demand execution.
- **Commit Strategy:** Automatically commits updated data files under `public/data/` and `public/export/`.

### D. Frontend Architecture
- **Directory Structure:**
  ```text
  GPF-Remaster/
  ├── .github/workflows/update-nav.yml
  ├── public/
  │   ├── data/
  │   │   ├── nav_history.json
  │   │   ├── nav_chart.json
  │   │   └── nav_summary.json
  │   ├── export/
  │   │   ├── gpf_nav_history.xlsx
  │   │   └── gpf_nav_history.csv
  │   ├── favicon.svg
  │   ├── icon.png
  │   ├── manifest.json
  │   └── sw.js
  ├── scripts/
  │   ├── seed_history.py
  │   ├── update_nav.py
  │   └── verify_parity.py
  ├── src/
  │   ├── components/
  │   │   ├── Header.js
  │   │   ├── MetricCards.js
  │   │   ├── PlanSelector.js
  │   │   ├── ChartView.js
  │   │   ├── PinModal.js
  │   │   └── WhatIfModal.js
  │   ├── services/
  │   │   ├── navService.js
  │   │   ├── pinService.js
  │   │   └── exportService.js
  │   ├── styles/
  │   │   ├── variables.css
  │   │   ├── main.css
  │   │   └── components.css
  │   └── main.js
  ├── index.html
  ├── package.json
  └── vite.config.js
  ```
- **Performance Budget:** Initial HTML/CSS/JS payload < 100 KB (excluding ApexCharts vendor bundle).
- **Edge Deployment:** Connects seamlessly to Cloudflare Pages for instant global CDN delivery.

---

## 6. Safety & Parity Verification Protocol

The automated script `scripts/verify_parity.py` ensures 100% precision:
1. Compares all 2,394 rows and 15 plan columns between original Sheet and `nav_history.json`.
2. Validates that 100% of values match with zero discrepancies.
3. Tests Excel file integrity with `openpyxl`.

---

## 7. Migration & Rollout Plan

1. **Step 1:** Initialize `GPF-Remaster` directory and setup project scaffolding.
2. **Step 2:** Seed historical data from Google Sheet `NAVDash` and run parity verification.
3. **Step 3:** Implement Ingestion Engine & Excel Export Generator (`scripts/update_nav.py`).
4. **Step 4:** Implement Modular Frontend with modern UI, ApexCharts, and Export button.
5. **Step 5:** Deploy preview build to a separate Cloudflare Pages project for side-by-side user testing.
6. **Step 6:** Monitor parallel daily runs for 1–2 weeks alongside legacy `GPF1`.
7. **Step 7:** Once verified 100% stable, user can switch custom domain (if desired) and proceed to Phase 2.
