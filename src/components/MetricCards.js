/**
 * MetricCards Component
 * Renders 5 reactive KPI summary cards for the selected GPF investment plan:
 * 1. Latest NAV with 1D change
 * 2. YTD Return
 * 3. 1-Year Return
 * 4. CAGR (3-Year & 5-Year Annualized)
 * 5. ATH / ATL Historical Range
 */

const THAI_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

/**
 * Format ISO date string (YYYY-MM-DD) to Thai Buddhist Era date
 * e.g. "2026-11-11" -> "11 พ.ย. 2569"
 */
export function formatThaiDate(isoDate) {
  if (!isoDate || typeof isoDate !== 'string') return '-';
  const parts = isoDate.split('-');
  if (parts.length < 3) return isoDate;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1;
  const day = parseInt(parts[2], 10);
  const bYear = year > 2400 ? year : year + 543;
  return `${day} ${THAI_MONTHS[month] || ''} ${bYear}`;
}

export function formatNav(value) {
  if (value == null || isNaN(value)) return '-';
  return Number(value).toFixed(4);
}

export function formatPct(value, showPlus = true) {
  if (value == null || isNaN(value)) return '-';
  const num = Number(value);
  const sign = num > 0 && showPlus ? '+' : '';
  return `${sign}${num.toFixed(2)}%`;
}

export function formatChange(value) {
  if (value == null || isNaN(value)) return '-';
  const num = Number(value);
  const sign = num > 0 ? '+' : '';
  return `${sign}${num.toFixed(4)} ฿`;
}

export class MetricCards {
  constructor(container, options = {}) {
    this.container = typeof container === 'string' ? document.querySelector(container) : container;
    this.summaryData = options.summaryData || null;
    this.activePlanKey = options.activePlanKey || 'แผนเชิงรุก 35';
    this.render();
  }

  setPlan(planKey) {
    if (!this.summaryData?.plans?.[planKey]) {
      console.warn(`[MetricCards] Plan not found: ${planKey}`);
      return;
    }
    this.activePlanKey = planKey;
    this.render();
  }

  setData(summaryData, planKey) {
    this.summaryData = summaryData;
    if (planKey) this.activePlanKey = planKey;
    this.render();
  }

  render() {
    if (!this.container) return;

    const plan = this.summaryData?.plans?.[this.activePlanKey];
    if (!plan) {
      this.container.innerHTML = `
        <div class="metric-cards-empty">
          <p>กำลังโหลดข้อมูลสถิติหรือไม่มีข้อมูลแผน ${this.activePlanKey}</p>
        </div>
      `;
      return;
    }

    const latestDate = this.summaryData.latestDate || '';
    const thaiDate = formatThaiDate(latestDate);
    
    // 1D Change
    const hasChange = plan.change != null && !isNaN(plan.change);
    const isUp = hasChange && Number(plan.change) >= 0;
    const arrow = !hasChange ? '' : (isUp ? '▲' : '▼');
    const trendClass = !hasChange ? 'trend-neutral' : (isUp ? 'trend-up' : 'trend-down');

    // YTD Return: Handle null explicitly without false profit badge
    const ytdVal = plan.returns?.YTD;
    const hasYtd = ytdVal != null && !isNaN(ytdVal);
    const ytdIsUp = hasYtd && Number(ytdVal) >= 0;
    const ytdTrendClass = !hasYtd ? 'trend-neutral' : (ytdIsUp ? 'trend-up' : 'trend-down');
    const ytdBadgeClass = !hasYtd ? 'badge-neutral' : ytdTrendClass;
    const ytdBadgeText = !hasYtd ? '-' : (ytdIsUp ? '▲ กำไร' : '▼ ขาดทุน');

    // 1Y Return: Handle null explicitly
    const oneYearVal = plan.returns?.['1Y'];
    const has1Y = oneYearVal != null && !isNaN(oneYearVal);
    const oneYearIsUp = has1Y && Number(oneYearVal) >= 0;
    const oneYearTrendClass = !has1Y ? 'trend-neutral' : (oneYearIsUp ? 'trend-up' : 'trend-down');
    const oneYearBadgeClass = !has1Y ? 'badge-neutral' : oneYearTrendClass;
    const oneYearBadgeText = !has1Y ? '-' : (oneYearIsUp ? '▲ บวกรอบปี' : '▼ ลบรอบปี');

    // CAGR (3Y / 5Y)
    const cagr3Y = plan.returns?.['3Y_annualized'];
    const cagr5Y = plan.returns?.['5Y_annualized'];
    const cum3Y = plan.returns?.['3Y_cumulative'];
    const cum5Y = plan.returns?.['5Y_cumulative'];
    const cagr3YClass = cagr3Y == null ? 'trend-neutral' : (cagr3Y >= 0 ? 'trend-up' : 'trend-down');
    const cagr5YClass = cagr5Y == null ? 'trend-neutral' : (cagr5Y >= 0 ? 'trend-up' : 'trend-down');

    // ATH / ATL
    const athNav = formatNav(plan.ath?.nav);
    const athDate = formatThaiDate(plan.ath?.date);
    const atlNav = formatNav(plan.atl?.nav);
    const atlDate = formatThaiDate(plan.atl?.date);

    this.container.innerHTML = `
      <div class="metric-cards-grid animate-fade-in">
        <!-- 1. Latest NAV Card -->
        <div class="metric-card card-latest-nav">
          <div class="card-header">
            <span class="card-title">NAV ล่าสุด</span>
            <span class="plan-badge" style="--plan-color: ${plan.color}">
              <span class="plan-color-dot" style="background-color: ${plan.color}"></span>
              <span class="plan-name-tag">${plan.key}</span>
            </span>
          </div>
          <div class="card-body">
            <div class="metric-main-value">
              <span class="nav-number">${formatNav(plan.latestNav)}</span>
              <span class="nav-unit">฿/หน่วย</span>
            </div>
            <div class="metric-change-row ${trendClass}">
              ${arrow ? `<span class="trend-arrow">${arrow}</span>` : ''}
              <span class="change-amount">${formatChange(plan.change)}</span>
              <span class="change-pct">(${formatPct(plan.changePct)})</span>
            </div>
          </div>
          <div class="card-footer">
            <span class="nav-date-label">ข้อมูล ณ วันที่:</span>
            <span class="nav-date-val">${thaiDate}</span>
          </div>
        </div>

        <!-- 2. YTD Return Card -->
        <div class="metric-card card-ytd">
          <div class="card-header">
            <span class="card-title">ผลตอบแทนปีนี้ (YTD)</span>
            <span class="badge ${ytdBadgeClass}">
              ${ytdBadgeText}
            </span>
          </div>
          <div class="card-body">
            <div class="metric-main-value ${ytdTrendClass}">
              ${formatPct(ytdVal)}
            </div>
            <div class="metric-sub-text">
              <span>ผลตอบแทนสะสมตั้งแต่ต้นปี 2569</span>
            </div>
          </div>
          <div class="card-footer">
            <span class="period-label">เทียบกับสิ้นปี 2568</span>
          </div>
        </div>

        <!-- 3. 1-Year Return Card -->
        <div class="metric-card card-1y">
          <div class="card-header">
            <span class="card-title">ผลตอบแทน 1 ปี (1Y)</span>
            <span class="badge ${oneYearBadgeClass}">
              ${oneYearBadgeText}
            </span>
          </div>
          <div class="card-body">
            <div class="metric-main-value ${oneYearTrendClass}">
              ${formatPct(oneYearVal)}
            </div>
            <div class="metric-sub-text">
              <span>ผลตอบแทนย้อนหลัง 12 เดือนเต็ม</span>
            </div>
          </div>
          <div class="card-footer">
            <span class="period-label">อัตราผลตอบแทนรอบ 1 ปี</span>
          </div>
        </div>

        <!-- 4. CAGR Card (3Y / 5Y) -->
        <div class="metric-card card-cagr">
          <div class="card-header">
            <span class="card-title">ผลตอบแทนเฉลี่ยต่อปี (CAGR)</span>
            <span class="badge badge-info">รายปี (Annualized)</span>
          </div>
          <div class="card-body">
            <div class="cagr-dual-row">
              <div class="cagr-item">
                <span class="cagr-label">3 ปีเฉลี่ย:</span>
                <span class="cagr-val ${cagr3YClass}">
                  ${cagr3Y != null ? formatPct(cagr3Y) : '-'}
                </span>
              </div>
              <div class="cagr-divider"></div>
              <div class="cagr-item">
                <span class="cagr-label">5 ปีเฉลี่ย:</span>
                <span class="cagr-val ${cagr5YClass}">
                  ${cagr5Y != null ? formatPct(cagr5Y) : '-'}
                </span>
              </div>
            </div>
            <div class="metric-sub-text cagr-cumulative">
              <span>สะสม 3 ปี: ${formatPct(cum3Y)} | 5 ปี: ${formatPct(cum5Y)}</span>
            </div>
          </div>
          <div class="card-footer">
            <span class="period-label">ผลตอบแทนแบบทบต้น</span>
          </div>
        </div>

        <!-- 5. ATH / ATL Historical Card -->
        <div class="metric-card card-ath-atl">
          <div class="card-header">
            <span class="card-title">ราคาสูงสุด-ต่ำสุด (ATH / ATL)</span>
            <span class="badge badge-range">สถิติตลอดกาล</span>
          </div>
          <div class="card-body ath-atl-body">
            <div class="ath-row">
              <div class="ath-label-group">
                <span class="ath-tag tag-ath">ATH สูงสุด</span>
                <span class="ath-val">${athNav} ฿</span>
              </div>
              <span class="ath-date">(${athDate})</span>
            </div>
            <div class="atl-row">
              <div class="atl-label-group">
                <span class="atl-tag tag-atl">ATL ต่ำสุด</span>
                <span class="atl-val">${atlNav} ฿</span>
              </div>
              <span class="atl-date">(${atlDate})</span>
            </div>
          </div>
          <div class="card-footer">
            <span class="period-label">สถิติสะสม ${this.summaryData.totalTradingDays || '-'} วันทำการ</span>
          </div>
        </div>
      </div>
    `;
  }
}

export function renderMetricCards(container, options) {
  return new MetricCards(container, options);
}

export default {
  MetricCards,
  renderMetricCards,
  formatThaiDate,
  formatNav,
  formatPct,
  formatChange,
};
