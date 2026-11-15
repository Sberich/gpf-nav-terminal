/**
 * Interactive Multi-Series ApexCharts Component
 * Displays GPF NAV historical trends with timeframe range filtering,
 * synchronized timeline, custom tooltip, active plan filtering, and theme reactivity.
 */

import navService, { fetchChartData, fetchFullHistory, fetchSummary } from '../services/navService.js';
import pinService from '../services/pinService.js';

export const TIMEFRAMES = ['1M', '3M', '6M', 'YTD', '1Y', '3Y', '5Y', 'ALL'];

export const RANGE_DELTAS = {
  '1M': 30,
  '3M': 91,
  '6M': 182,
  '1Y': 365,
  '3Y': 1095,
  '5Y': 1826
};

export const THAI_MONTHS_SHORT = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];

export const DEFAULT_PLAN_COLORS = {
  'แผนเชิงรุก 20': '#00BCD4',
  'แผนเชิงรุก 35': '#2196F3',
  'แผนเชิงรุก 65': '#E91E63',
  'แผนเชิงรุก 75': '#8BC34A',
  'แผนเงินฝากและตราสารหนี้ระยะสั้น': '#607D8B',
  'แผนตราสารหนี้': '#FF9800',
  'แผนตราสารหนี้ต่างประเทศ': '#009688',
  'แผนหุ้นไทย': '#F44336',
  'แผนหุ้นต่างประเทศ': '#9C27B0',
  'แผนกองทุนอสังหาริมทรัพย์ไทย': '#FF5722',
  'แผนทองคำ': '#FFC107',
  'แผนกองทุนรวมวายุภักษ์': '#3F51B5',
  'แผนการลงทุนตามหลักชะรีอะฮ์': '#FF6F00',
  'แผนลงทุนพื้นฐานทั่วไป': '#4CAF50',
  'แผนเกษียณสบายใจ 2569': '#FF6F00'
};

/**
 * Safely parse date string or Date object into a UTC Date
 */
export function parseDateUTC(dateInput) {
  if (dateInput instanceof Date) return dateInput;
  if (typeof dateInput === 'string') {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateInput);
    if (match) {
      return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
    }
  }
  return new Date(dateInput);
}

/**
 * Format a Date object to YYYY-MM-DD
 */
export function formatISODate(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Calculate cutoff date for a given timeframe relative to a reference date.
 * Returns null for 'ALL'.
 */
export function calculateCutoffDate(timeframe, refDateInput) {
  if (timeframe === 'ALL') return null;
  const ref = parseDateUTC(refDateInput);
  if (isNaN(ref.getTime())) return null;

  if (timeframe === 'YTD') {
    return new Date(Date.UTC(ref.getUTCFullYear(), 0, 1));
  }

  const days = RANGE_DELTAS[timeframe];
  if (days != null) {
    return new Date(ref.getTime() - days * 86400000);
  }

  return null;
}

/**
 * Get plan color from summaryData or default palette
 */
export function getPlanColor(planName, summaryData = null) {
  if (summaryData?.plans?.[planName]?.color) {
    return summaryData.plans[planName].color;
  }
  return DEFAULT_PLAN_COLORS[planName] || '#388bfd';
}

/**
 * Slice and transform series data based on selected timeframe, active plans,
 * and data resolution requirements (history for <= 1Y, chart for > 1Y).
 */
export function sliceSeriesData({
  timeframe = '1Y',
  activePlans = ['แผนเชิงรุก 35'],
  historyData = null,
  chartData = null,
  summaryData = null,
  referenceDate = null
}) {
  const activeList = Array.isArray(activePlans)
    ? activePlans
    : Array.from(activePlans || ['แผนเชิงรุก 35']);
  
  const finalActivePlans = activeList.length > 0 ? activeList : ['แผนเชิงรุก 35'];

  // Determine reference date (fallback to dataset's latest date)
  let refDate = referenceDate ? parseDateUTC(referenceDate) : null;
  if (!refDate || isNaN(refDate.getTime())) {
    if (historyData && historyData.length > 0) {
      refDate = parseDateUTC(historyData[historyData.length - 1].date);
    } else if (chartData?.dates && chartData.dates.length > 0) {
      refDate = parseDateUTC(chartData.dates[chartData.dates.length - 1]);
    } else {
      refDate = new Date();
    }
  }

  const cutoff = calculateCutoffDate(timeframe, refDate);
  const cutoffStr = cutoff ? formatISODate(cutoff) : null;

  // Slicing logic:
  // <= 1Y (1M, 3M, 6M, YTD, 1Y) -> use historyData (100% exact daily resolution)
  // > 1Y (3Y, 5Y, ALL) -> use chartData (downsampled 2,000 points)
  const isShortRange = ['1M', '3M', '6M', 'YTD', '1Y'].includes(timeframe);
  const useHistory = isShortRange && Boolean(historyData && historyData.length > 0);

  if (useHistory) {
    const filtered = cutoffStr
      ? historyData.filter(d => d.date >= cutoffStr)
      : historyData;

    const series = finalActivePlans.map(planName => {
      const data = filtered.map(row => {
        const ts = parseDateUTC(row.date).getTime();
        const val = row.plans ? row.plans[planName] ?? null : null;
        return [ts, val];
      });
      return {
        name: planName,
        data
      };
    });

    const colors = series.map(s => getPlanColor(s.name, summaryData));

    return {
      source: 'history',
      timeframe,
      series,
      colors
    };
  }

  // Use chartData fallback
  if (chartData && chartData.dates) {
    const startIdx = cutoffStr
      ? chartData.dates.findIndex(d => d >= cutoffStr)
      : 0;
    const validStartIdx = startIdx === -1 ? 0 : startIdx;
    const slicedDates = chartData.dates.slice(validStartIdx);
    const timestamps = slicedDates.map(d => parseDateUTC(d).getTime());

    const series = finalActivePlans.map(planName => {
      const raw = chartData.series?.find(s => s.name === planName);
      const rawData = raw ? raw.data.slice(validStartIdx) : [];
      const data = timestamps.map((ts, i) => [ts, rawData[i] ?? null]);
      return {
        name: planName,
        data
      };
    });

    const colors = series.map(s => getPlanColor(s.name, summaryData));

    return {
      source: 'chart',
      timeframe,
      series,
      colors
    };
  }

  return {
    source: 'empty',
    timeframe,
    series: [],
    colors: []
  };
}

let _ApexChartsClass = null;

/**
 * Dynamic loader for ApexCharts with testing mock injection support
 */
export async function loadApexCharts(injected = null) {
  if (injected) {
    _ApexChartsClass = injected;
    return _ApexChartsClass;
  }
  if (_ApexChartsClass) return _ApexChartsClass;
  if (typeof window !== 'undefined' && window.ApexCharts) {
    _ApexChartsClass = window.ApexCharts;
    return _ApexChartsClass;
  }
  try {
    const mod = await import('apexcharts');
    _ApexChartsClass = mod.default || mod;
    return _ApexChartsClass;
  } catch {
    return null;
  }
}

/**
 * Build ApexCharts options configuration
 */
export function buildApexOptions({
  series = [],
  colors = [],
  themeMode = 'dark',
  annotations = null
}) {
  const isDark = themeMode === 'dark';
  const textColor = isDark ? '#8b949e' : '#57606a';
  const borderColor = isDark ? '#30363d' : '#d0d7de';

  return {
    chart: {
      type: 'line',
      height: 450,
      animations: {
        enabled: true,
        easing: 'easeinout',
        speed: 600,
        dynamicAnimation: {
          enabled: true,
          speed: 350
        }
      },
      toolbar: {
        show: false
      },
      fontFamily: 'Sarabun, sans-serif',
      background: 'transparent'
    },
    series,
    colors,
    annotations: annotations || { yaxis: [] },
    stroke: {
      curve: 'smooth',
      width: 2.5
    },
    xaxis: {
      type: 'datetime',
      labels: {
        style: {
          colors: textColor,
          fontFamily: 'Sarabun, sans-serif',
          fontSize: '12px'
        },
        formatter: (val, timestamp) => {
          const ts = timestamp || val;
          if (!ts) return '';
          const d = new Date(ts);
          if (isNaN(d.getTime())) return String(val);
          const day = d.getUTCDate();
          const month = THAI_MONTHS_SHORT[d.getUTCMonth()];
          const yearBE = (d.getUTCFullYear() + 543) % 100;
          return `${day} ${month} ${yearBE}`;
        }
      },
      axisBorder: {
        color: borderColor
      },
      axisTicks: {
        color: borderColor
      }
    },
    yaxis: {
      labels: {
        style: {
          colors: textColor,
          fontFamily: 'Sarabun, sans-serif',
          fontSize: '12px'
        },
        formatter: (val) => {
          if (val == null || isNaN(val)) return '';
          return Number(val).toFixed(2);
        }
      },
      tooltip: {
        enabled: true
      }
    },
    tooltip: {
      shared: true,
      intersect: false,
      theme: isDark ? 'dark' : 'light',
      custom: function({ series: srs, seriesIndex, dataPointIndex, w }) {
        if (!w || !w.globals) return '';
        const ts = w.globals.seriesX?.[0]?.[dataPointIndex] || w.globals.categoryLabels?.[dataPointIndex];
        let dateHeader = 'ข้อมูล NAV';
        if (ts) {
          const d = new Date(ts);
          if (!isNaN(d.getTime())) {
            const day = d.getUTCDate();
            const month = THAI_MONTHS_SHORT[d.getUTCMonth()];
            const yearBE = d.getUTCFullYear() + 543;
            dateHeader = `${day} ${month} ${yearBE}`;
          }
        }

        let rowsHtml = '';
        const names = w.globals.seriesNames || [];
        const clrs = w.globals.colors || [];

        names.forEach((name, i) => {
          const val = srs?.[i]?.[dataPointIndex];
          const color = clrs[i] || '#388bfd';
          const displayVal = val != null && !isNaN(val) ? Number(val).toFixed(4) : '-';
          rowsHtml += `
            <div class="chart-tooltip-row">
              <span class="chart-tooltip-dot" style="background-color: ${color}"></span>
              <span class="chart-tooltip-name">${name}:</span>
              <span class="chart-tooltip-val">${displayVal}</span>
            </div>
          `;
        });

        return `
          <div class="chart-custom-tooltip">
            <div class="chart-tooltip-header">${dateHeader}</div>
            <div class="chart-tooltip-body">${rowsHtml}</div>
          </div>
        `;
      }
    },
    legend: {
      show: false
    },
    grid: {
      borderColor,
      strokeDashArray: 3,
      xaxis: {
        lines: {
          show: false
        }
      },
      yaxis: {
        lines: {
          show: true
        }
      }
    },
    theme: {
      mode: isDark ? 'dark' : 'light'
    }
  };
}

/**
 * ChartView Component
 */
export class ChartView {
  constructor(container, options = {}) {
    this.container = typeof container === 'string'
      ? (typeof document !== 'undefined' ? document.querySelector(container) : null)
      : container;

    this.options = options;
    this.chartData = options.chartData || null;
    this.historyData = options.historyData || null;
    this.summaryData = options.summaryData || null;
    this.activePlans = new Set(options.activePlans || ['แผนเชิงรุก 35']);
    this.currentTimeframe = options.defaultTimeframe || '1Y';
    this.currentTheme = options.theme || (typeof document !== 'undefined' && document.documentElement?.getAttribute('data-theme')) || 'dark';

    this.chart = null;
    this.ApexCharts = options.ApexCharts || null;
    this._handleClick = this._handleClick.bind(this);
    this._handlePinsChanged = this._handlePinsChanged.bind(this);
  }

  /**
   * Load required datasets and initialize the chart view
   */
  async init() {
    if (!this.container) return;

    // Load datasets if not provided
    try {
      if (!this.chartData) {
        this.chartData = await fetchChartData();
      }
      if (!this.historyData) {
        this.historyData = await fetchFullHistory();
      }
      if (!this.summaryData) {
        this.summaryData = await fetchSummary();
      }
    } catch (err) {
      console.warn('[ChartView] Failed to fetch one or more datasets:', err);
    }

    this.renderSkeleton();
    await this.mountChart();
  }

  /**
   * Render component shell and range filter toolbar
   */
  renderSkeleton() {
    if (!this.container) return;

    const btnsHtml = TIMEFRAMES.map(tf => {
      const isActive = tf === this.currentTimeframe;
      return `<button class="timeframe-btn ${isActive ? 'is-active' : ''}" data-timeframe="${tf}">${tf}</button>`;
    }).join('');

    this.container.innerHTML = `
      <div class="chart-wrapper">
        <div class="chart-header">
          <div class="chart-title-area">
            <h3 class="chart-title">เปรียบเทียบมูลค่าหน่วยลงทุน (NAV)</h3>
            <span class="chart-subtitle">แสดงข้อมูลแนวโน้มย้อนหลังตามช่วงเวลา</span>
          </div>
          <div class="chart-toolbar">
            <div class="timeframe-group" role="group" aria-label="ช่วงเวลาแสดงผล">
              ${btnsHtml}
            </div>
          </div>
        </div>
        <div class="chart-render-area" id="apexcharts-area"></div>
      </div>
    `;

    // Add click listeners to timeframe buttons
    const btnElements = this.container.querySelectorAll
      ? this.container.querySelectorAll('.timeframe-btn')
      : [];
    
    if (btnElements && btnElements.length > 0) {
      btnElements.forEach(btn => {
        btn.addEventListener('click', this._handleClick);
      });
    }
  }

  _handleClick(e) {
    const btn = e.target.closest ? e.target.closest('.timeframe-btn') : e.target;
    if (!btn) return;
    const timeframe = btn.dataset?.timeframe || btn.getAttribute?.('data-timeframe');
    if (timeframe && TIMEFRAMES.includes(timeframe)) {
      this.setTimeframe(timeframe);
    }
  }

  /**
   * Retrieve Y-axis annotations for active plans based on stored pins
   */
  getAnnotations() {
    const yaxis = [];
    const activeList = Array.from(this.activePlans);
    for (const planName of activeList) {
      const pins = pinService.getPinsForPlan(planName);
      const color = getPlanColor(planName, this.summaryData);
      for (const pin of pins) {
        const noteStr = pin.note ? ` (${pin.note})` : '';
        yaxis.push({
          y: pin.value,
          borderColor: color,
          strokeDashArray: 4,
          label: {
            text: `📌 ${planName} ${pin.value.toFixed(4)}${noteStr}`,
            borderColor: color,
            style: {
              color: '#ffffff',
              background: color,
              fontSize: '11px',
              fontWeight: 600,
              fontFamily: 'Sarabun, sans-serif'
            }
          }
        });
      }
    }
    return { yaxis };
  }

  /**
   * Mount ApexCharts instance
   */
  async mountChart() {
    if (!this.ApexCharts) {
      this.ApexCharts = await loadApexCharts(this.options.ApexCharts);
    }

    if (!this.ApexCharts) {
      console.warn('[ChartView] ApexCharts library not available');
      return;
    }

    const renderArea = this.container.querySelector
      ? this.container.querySelector('#apexcharts-area')
      : null;

    if (!renderArea) return;

    const sliced = sliceSeriesData({
      timeframe: this.currentTimeframe,
      activePlans: this.activePlans,
      historyData: this.historyData,
      chartData: this.chartData,
      summaryData: this.summaryData,
      referenceDate: this.options.referenceDate
    });

    const options = buildApexOptions({
      series: sliced.series,
      colors: sliced.colors,
      themeMode: this.currentTheme,
      annotations: this.getAnnotations()
    });

    this.chart = new this.ApexCharts(renderArea, options);
    if (typeof this.chart.render === 'function') {
      await this.chart.render();
    }

    if (typeof document !== 'undefined') {
      document.addEventListener('pins-changed', this._handlePinsChanged);
    }
  }

  _handlePinsChanged() {
    this.updateAnnotations();
  }

  updateAnnotations() {
    if (!this.chart || typeof this.chart.updateOptions !== 'function') return;
    const annotations = this.getAnnotations();
    this.chart.updateOptions({ annotations }, false, true);
  }

  /**
   * Switch active timeframe range
   */
  setTimeframe(newTimeframe) {
    if (!TIMEFRAMES.includes(newTimeframe) || this.currentTimeframe === newTimeframe) {
      return;
    }

    this.currentTimeframe = newTimeframe;

    // Update active button classes
    const btns = this.container.querySelectorAll
      ? this.container.querySelectorAll('.timeframe-btn')
      : [];
    
    if (btns && btns.length > 0) {
      btns.forEach(btn => {
        const tf = btn.dataset?.timeframe || btn.getAttribute?.('data-timeframe');
        if (tf === newTimeframe) {
          btn.classList.add('is-active');
        } else {
          btn.classList.remove('is-active');
        }
      });
    }

    this.updateChartData();
  }

  /**
   * Update active plans filter
   */
  updateActivePlans(activePlansInput) {
    if (!activePlansInput) return;
    const planArray = Array.isArray(activePlansInput)
      ? activePlansInput
      : Array.from(activePlansInput);

    this.activePlans = new Set(planArray.length > 0 ? planArray : ['แผนเชิงรุก 35']);
    this.updateChartData();
  }

  /**
   * Re-slice data and update ApexCharts series & colors
   */
  updateChartData() {
    if (!this.chart) return;

    const sliced = sliceSeriesData({
      timeframe: this.currentTimeframe,
      activePlans: this.activePlans,
      historyData: this.historyData,
      chartData: this.chartData,
      summaryData: this.summaryData,
      referenceDate: this.options.referenceDate
    });

    if (typeof this.chart.updateOptions === 'function') {
      this.chart.updateOptions({
        colors: sliced.colors,
        annotations: this.getAnnotations()
      }, false, true);
    }
    if (typeof this.chart.updateSeries === 'function') {
      this.chart.updateSeries(sliced.series, true);
    }
  }

  /**
   * Update theme (dark / light)
   */
  setTheme(themeMode) {
    if (!themeMode || this.currentTheme === themeMode) return;
    this.currentTheme = themeMode;

    if (!this.chart || typeof this.chart.updateOptions !== 'function') return;

    const isDark = themeMode === 'dark';
    const textColor = isDark ? '#8b949e' : '#57606a';
    const borderColor = isDark ? '#30363d' : '#d0d7de';

    this.chart.updateOptions({
      theme: {
        mode: isDark ? 'dark' : 'light'
      },
      grid: {
        borderColor
      },
      xaxis: {
        labels: {
          style: {
            colors: textColor
          }
        },
        axisBorder: {
          color: borderColor
        },
        axisTicks: {
          color: borderColor
        }
      },
      yaxis: {
        labels: {
          style: {
            colors: textColor
          }
        }
      },
      tooltip: {
        theme: isDark ? 'dark' : 'light'
      }
    }, false, true);
  }

  /**
   * Clean up chart and event listeners
   */
  destroy() {
    if (this.container && this.container.querySelectorAll) {
      const btns = this.container.querySelectorAll('.timeframe-btn');
      if (btns && btns.length > 0) {
        btns.forEach(btn => {
          btn.removeEventListener('click', this._handleClick);
        });
      }
    }

    if (this.chart && typeof this.chart.destroy === 'function') {
      this.chart.destroy();
    }
    this.chart = null;

    if (typeof document !== 'undefined' && this._handlePinsChanged) {
      document.removeEventListener('pins-changed', this._handlePinsChanged);
    }
  }
}

/**
 * Functional factory helper
 */
export function renderChartView(container, options = {}) {
  const instance = new ChartView(container, options);
  instance.init();
  return instance;
}

export default {
  ChartView,
  renderChartView,
  calculateCutoffDate,
  sliceSeriesData,
  buildApexOptions,
  getPlanColor,
  loadApexCharts,
  TIMEFRAMES,
  RANGE_DELTAS,
  DEFAULT_PLAN_COLORS
};
