import './styles/variables.css';
import './styles/main.css';
import { renderHeader } from './components/Header.js';
import navService, { fetchSummary } from './services/navService.js';
import { MetricCards, renderMetricCards } from './components/MetricCards.js';
import { PlanSelector, renderPlanSelector } from './components/PlanSelector.js';

let metricCardsInstance = null;
let planSelectorInstance = null;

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
 * Fetch NAV summary and mount interactive MetricCards and PlanSelector components
 */
async function initComponents() {
  const metricCardsContainer = document.getElementById('metric-cards-container');
  const planSelectorContainer = document.getElementById('plan-selector-container');

  try {
    const summaryData = await fetchSummary();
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

    // Connect plan-change event listener to update MetricCards
    document.addEventListener('plan-change', (event) => {
      const { primaryPlan } = event.detail || {};
      if (primaryPlan && metricCardsInstance) {
        metricCardsInstance.setPlan(primaryPlan);
      }
    });
  } catch (err) {
    console.error('[GPF Dashboard] Failed to load summary data:', err);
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
};
