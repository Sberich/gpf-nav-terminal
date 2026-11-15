/**
 * Header Component
 * Renders logo badge, title, subtitle, live indicator, export button, and theme toggle.
 */

const SUN_ICON = `
<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="12" cy="12" r="5"></circle>
  <line x1="12" y1="1" x2="12" y2="3"></line>
  <line x1="12" y1="21" x2="12" y2="23"></line>
  <line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line>
  <line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line>
  <line x1="1" y1="12" x2="3" y2="12"></line>
  <line x1="21" y1="12" x2="23" y2="12"></line>
  <line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line>
  <line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>
</svg>
`;

const MOON_ICON = `
<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path>
</svg>
`;

const DOWNLOAD_ICON = `
<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
  <polyline points="7 10 12 15 17 10"></polyline>
  <line x1="12" y1="15" x2="12" y2="3"></line>
</svg>
`;

const WHATIF_ICON = `
<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <rect x="4" y="2" width="16" height="20" rx="2"></rect>
  <line x1="8" y1="6" x2="16" y2="6"></line>
  <line x1="16" y1="14" x2="16" y2="18"></line>
  <path d="M16 10h.01"></path>
  <path d="M12 10h.01"></path>
  <path d="M8 10h.01"></path>
  <path d="M12 14h.01"></path>
  <path d="M8 14h.01"></path>
  <path d="M12 18h.01"></path>
  <path d="M8 18h.01"></path>
</svg>
`;

const PIN_ICON = `
<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
  <line x1="12" y1="17" x2="12" y2="22"></line>
  <path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"></path>
</svg>
`;

export function renderHeader(container) {
  if (!container) return;

  const currentTheme = document.documentElement.getAttribute('data-theme') || 'dark';

  const headerHtml = `
    <header class="app-header">
      <div class="header-container">
        <div class="header-brand">
          <div class="logo-badge" title="กองทุนบำเหน็จบำนาญข้าราชการ">GPF</div>
          <div class="title-group">
            <h1 class="logo-title">GPF NAV Dashboard</h1>
            <div class="logo-sub-row">
              <span class="logo-sub">กองทุนบำเหน็จบำนาญข้าราชการ</span>
              <span class="live-badge">
                <span class="live-dot"></span>
                <span>LIVE</span>
              </span>
            </div>
          </div>
        </div>

        <div class="header-actions">
          <button id="btn-open-whatif" class="btn-action" title="จำลองผลตอบแทนเปรียบเทียบ (What-If)">
            ${WHATIF_ICON}
            <span class="btn-text">จำลองผลตอบแทน</span>
          </button>

          <button id="btn-open-pins" class="btn-action" title="ปักหมุดระดับราคาเป้าหมาย">
            ${PIN_ICON}
            <span class="btn-text">ปักหมุดราคา</span>
          </button>

          <button id="btn-export-modal" class="btn-action" title="ดาวน์โหลดข้อมูล Excel / CSV">
            ${DOWNLOAD_ICON}
            <span class="btn-text">ดาวน์โหลดข้อมูล</span>
          </button>

          <button id="theme-toggle" class="btn-icon" aria-label="Toggle theme" title="สลับโหมดหน้าจอ (มืด/สว่าง)">
            ${currentTheme === 'dark' ? SUN_ICON : MOON_ICON}
          </button>
        </div>
      </div>
    </header>
  `;

  container.insertAdjacentHTML('afterbegin', headerHtml);

  // Setup What-If Modal Button Listener
  const whatIfBtn = document.getElementById('btn-open-whatif') || container.querySelector?.('#btn-open-whatif');
  if (whatIfBtn) {
    whatIfBtn.addEventListener('click', () => {
      const whatIfEvent = new CustomEvent('open-whatif-modal', { bubbles: true });
      document.dispatchEvent(whatIfEvent);
      window.dispatchEvent(whatIfEvent);
    });
  }

  // Setup Pin Modal Button Listener
  const pinBtn = document.getElementById('btn-open-pins') || container.querySelector?.('#btn-open-pins');
  if (pinBtn) {
    pinBtn.addEventListener('click', () => {
      const pinEvent = new CustomEvent('open-pin-modal', { bubbles: true });
      document.dispatchEvent(pinEvent);
      window.dispatchEvent(pinEvent);
    });
  }

  // Setup Export Modal Button Listener
  const exportBtn = document.getElementById('btn-export-modal');
  if (exportBtn) {
    exportBtn.addEventListener('click', () => {
      const exportEvent = new CustomEvent('open-export-modal', { bubbles: true });
      document.dispatchEvent(exportEvent);
      window.dispatchEvent(exportEvent);
    });
  }

  // Setup Theme Toggle Listener
  const themeBtn = document.getElementById('theme-toggle');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const activeTheme = document.documentElement.getAttribute('data-theme') || 'dark';
      const targetTheme = activeTheme === 'dark' ? 'light' : 'dark';

      document.documentElement.setAttribute('data-theme', targetTheme);
      localStorage.setItem('theme', targetTheme);

      // In dark theme, show sun to switch to light; in light theme, show moon
      themeBtn.innerHTML = targetTheme === 'dark' ? SUN_ICON : MOON_ICON;
    });
  }
}

export default {
  renderHeader,
};
