import './styles/variables.css';
import './styles/main.css';
import { renderHeader } from './components/Header.js';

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

let initialized = false;
function bootstrap() {
  if (initialized) return;
  initialized = true;
  initTheme();
  initLayout();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
