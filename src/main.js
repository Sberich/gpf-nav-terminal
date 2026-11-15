import './styles/variables.css';
import './styles/main.css';
import { renderHeader } from './components/Header.js';
import navService, { fetchSummary, fetchChartData, fetchFullHistory } from './services/navService.js';
import { MetricCards, renderMetricCards } from './components/MetricCards.js';
import { PlanSelector, renderPlanSelector } from './components/PlanSelector.js';
import { ChartView, renderChartView } from './components/ChartView.js';
import { WhatIfModal, renderWhatIfModal } from './components/WhatIfModal.js';
import { PinModal, renderPinModal } from './components/PinModal.js';
import { ExportModal, renderExportModal } from './components/ExportModal.js';

let metricCardsInstance = null;
let planSelectorInstance = null;
let chartViewInstance = null;
let whatIfModalInstance = null;
let pinModalInstance = null;
let exportModalInstance = null;

/**
 * Initialize Application Theme from localStorage (defaults to dark)
 */
function initTheme() {
  const savedTheme = localStorage.getItem('theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
}

/**
 * Initialize Main DOM Layout Skeleton
 */
function initLayout() {
  const app = document.getElementById('app');
  if (!app) {
    console.error('Root element #app not found');
    return;
  }

  // Clear existing children to prevent duplicate mounting
  app.innerHTML = '';

  // Create Header
  renderHeader(app);

  // Create Main Content Skeleton with required placeholders
  const mainContent = document.createElement('main');
  mainContent.className = 'main-content';
  mainContent.innerHTML = `
    <section id="metric-cards-container"></section>
    <section id="plan-selector-container"></section>
    <section id="chart-container"></section>
  `;
  app.appendChild(mainContent);

  // Modals Container for Export / Pin / What-If modals
  const modalsContainer = document.createElement('div');
  modalsContainer.id = 'modals-container';
  app.appendChild(modalsContainer);
}

/**
 * Register PWA Service Worker for offline resilience
 */
function registerServiceWorker() {
  if (import.meta.env.PROD && typeof window !== 'undefined' && 'serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .then((registration) => {
          console.log('[GPF PWA] Service Worker registered with scope:', registration.scope);
        })
        .catch((error) => {
          console.warn('[GPF PWA] Service Worker registration failed:', error);
        });
    });
  }
}

/**
 * Fetch NAV data and mount interactive MetricCards, PlanSelector, ChartView, and Modals
 */
async function initComponents() {
  const metricCardsContainer = document.getElementById('metric-cards-container');
  const planSelectorContainer = document.getElementById('plan-selector-container');
  const chartContainer = document.getElementById('chart-container');

  try {
    const [summaryData, chartData, historyData] = await Promise.all([
      fetchSummary(),
      fetchChartData(),
      fetchFullHistory()
    ]);

    const defaultPlan = 'แผนเชิงรุก 35';

    if (metricCardsContainer) {
      metricCardsInstance = renderMetricCards(metricCardsContainer, {
        summaryData,
        activePlanKey: defaultPlan
      });
    }

    if (planSelectorContainer) {
      planSelectorInstance = renderPlanSelector(planSelectorContainer, {
        summaryData,
        defaultPlan,
        activePlans: [defaultPlan]
      });
    }

    if (chartContainer) {
      chartViewInstance = renderChartView(chartContainer, {
        chartData,
        historyData,
        summaryData,
        activePlans: [defaultPlan],
        defaultTimeframe: '1Y'
      });
    }

    const modalsContainer = document.getElementById('modals-container');
    if (modalsContainer) {
      whatIfModalInstance = renderWhatIfModal(modalsContainer, {
        historyData,
        summaryData,
        defaultPlanA: defaultPlan,
        defaultPlanB: 'แผนหุ้นต่างประเทศ'
      });

      pinModalInstance = renderPinModal(modalsContainer, {
        summaryData,
        defaultPlan
      });

      exportModalInstance = renderExportModal(modalsContainer);
    }

    // Connect plan-change event listener to update MetricCards and ChartView
    document.addEventListener('plan-change', (event) => {
      const { primaryPlan, activePlans } = event.detail || {};
      if (primaryPlan && metricCardsInstance) {
        metricCardsInstance.setPlan(primaryPlan);
      }
      if (activePlans && chartViewInstance) {
        chartViewInstance.updateActivePlans(activePlans);
      }
    });

    // Theme reactivity for ChartView
    const themeBtn = document.getElementById('theme-toggle');
    if (themeBtn) {
      themeBtn.addEventListener('click', () => {
        // Theme toggle updates document attribute; get target theme
        const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
        if (chartViewInstance) {
          chartViewInstance.setTheme(currentTheme);
        }
      });
    }

    if (typeof MutationObserver !== 'undefined') {
      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === 'attributes' && m.attributeName === 'data-theme') {
            const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';
            if (chartViewInstance) {
              chartViewInstance.setTheme(currentTheme);
            }
          }
        }
      });
      observer.observe(document.documentElement, {
        attributes: true,
        attributeFilter: ['data-theme']
      });
    }
  } catch (err) {
    console.error('[GPF Dashboard] Failed to load data:', err);
    if (metricCardsContainer) {
      metricCardsContainer.innerHTML = `
        <div class="metric-cards-empty">
          <p>เกิดข้อผิดพลาดในการโหลดข้อมูล: ${err.message}</p>
        </div>
      `;
    }
  }
}

let initialized = false;
async function bootstrap() {
  if (initialized) return;
  initialized = true;
  initTheme();
  initLayout();
  registerServiceWorker();
  await initComponents();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}

export {
  bootstrap,
  metricCardsInstance,
  planSelectorInstance,
  chartViewInstance,
  whatIfModalInstance,
  pinModalInstance,
  exportModalInstance,
  registerServiceWorker,
};
