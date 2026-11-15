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
