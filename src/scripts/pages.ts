import { EDGE_REGIONS, TIMEFRAME_DATA, type EndpointStatus } from '../data/karsaData';
import { rowIconButtonHtml } from '../lib/icons';
import {
  addDelivery,
  getState,
  revokeApiKey,
  subscribe,
  updateSettings
} from './store';
import {
  askConfirm,
  bindCustomSelectsAndMenus,
  getCustomSelectValue,
  openApiKeyDetailDrawer,
  openDeliveryDrawer,
  openEndpointDetailDrawer,
  openNewApiKeyDrawer,
  openRegionDetailDrawer,
  openSettingsAuditDrawer,
  openTestDeliveryDrawer,
  openTokenExportDrawer,
  setCustomSelectValue,
  showToast,
  syncTabIndicators,
  syncThemeIndicators
} from './ui';

function renderStatusHtml(status: EndpointStatus, label: string = status): string {
  const cls = status === 'Degraded' ? 'degraded' : status === 'Paused' ? 'paused' : 'active';
  const icon =
    status === 'Degraded'
      ? `<svg width="13.5" height="13.5" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 2.4L14 13H2L8 2.4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M8 6.3V9.3" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><circle cx="8" cy="11.2" r="0.7" fill="currentColor"/></svg>`
      : '';
  return `<span class="status-text ${cls}">${icon}<span>${label}</span></span>`;
}

function buildSmoothCurvePath(coords: Array<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M ${coords[0].x} ${coords[0].y}`;
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx.toFixed(1)} ${p0.y.toFixed(1)}, ${cx.toFixed(1)} ${p1.y.toFixed(1)}, ${p1.x.toFixed(1)} ${p1.y.toFixed(1)}`;
  }
  return d;
}

function initOverviewPage() {
  const st = getState();
  let activePointIndex: number | null = null;

  const renderChartAndMetrics = () => {
    const tf = TIMEFRAME_DATA[getState().timeframe];
    const totalEl = document.getElementById('ov-total');
    const deltaEl = document.getElementById('ov-delta');
    const compEl = document.getElementById('ov-comparison');
    const periodEl = document.getElementById('ov-period-label');
    const medianEl = document.getElementById('ov-median-ms');
    const p50LegendEl = document.getElementById('ov-p50-legend');
    const p95LegendEl = document.getElementById('ov-p95-legend');
    const fillBarEl = document.getElementById('ov-latency-fill');
    const markerEl = document.getElementById('ov-latency-marker');

    if (totalEl) totalEl.textContent = tf.total.toLocaleString();
    if (deltaEl) deltaEl.textContent = tf.delta;
    if (compEl) compEl.textContent = tf.comparisonLabel;
    if (periodEl) periodEl.textContent = tf.periodLabel;
    if (medianEl) medianEl.textContent = String(tf.medianMs);
    if (p50LegendEl) p50LegendEl.textContent = `p50: ${tf.medianMs} ms`;
    if (p95LegendEl) p95LegendEl.textContent = `p95: ${tf.p95Ms} ms`;

    const maxScale = 150;
    if (fillBarEl) fillBarEl.style.width = `${Math.min(90, Math.round((tf.medianMs / maxScale) * 100))}%`;
    if (markerEl) markerEl.style.left = `${Math.min(94, Math.round((tf.p95Ms / maxScale) * 100))}%`;

    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-timeframe-btn]')) {
      btn.setAttribute('aria-pressed', btn.dataset.timeframeBtn === tf.key ? 'true' : 'false');
    }

    const svgWrap = document.getElementById('ov-chart-wrap');
    if (!svgWrap) return;

    const idx = activePointIndex !== null && activePointIndex < tf.points.length ? activePointIndex : tf.peakIndex;
    const xStart = 36;
    const xEnd = 668;
    const yTop = 22;
    const yBottom = 172;
    const coords = tf.points.map((pt, i) => {
      const ratioX = tf.points.length > 1 ? i / (tf.points.length - 1) : 0;
      const x = xStart + ratioX * (xEnd - xStart);
      const y = yBottom - (pt.requests / tf.yMax) * (yBottom - yTop);
      return { x, y, pt };
    });
    const avgCoords = tf.points.map((pt, i) => {
      const ratioX = tf.points.length > 1 ? i / (tf.points.length - 1) : 0;
      const x = xStart + ratioX * (xEnd - xStart);
      const y = yBottom - (pt.avg7d / tf.yMax) * (yBottom - yTop);
      return { x, y };
    });
    const retryCoords = tf.points.map((pt, i) => {
      const ratioX = tf.points.length > 1 ? i / (tf.points.length - 1) : 0;
      const x = xStart + ratioX * (xEnd - xStart);
      const y = yBottom - (Math.min(tf.yMax * 0.45, pt.retries * 2.1) / tf.yMax) * (yBottom - yTop);
      return { x, y };
    });

    const linePath = buildSmoothCurvePath(coords);
    const areaPath = `${linePath} L ${xEnd} ${yBottom} L ${xStart} ${yBottom} Z`;
    const avgPath = buildSmoothCurvePath(avgCoords);
    const avgAreaPath = `${avgPath} L ${xEnd} ${yBottom} L ${xStart} ${yBottom} Z`;
    const retryPath = buildSmoothCurvePath(retryCoords);
    const retryAreaPath = `${retryPath} L ${xEnd} ${yBottom} L ${xStart} ${yBottom} Z`;

    const activeCoord = coords[idx];
    const activeAvgCoord = avgCoords[idx];
    const activeRetryCoord = retryCoords[idx];
    const tooltipLeftPct = Math.min(60, Math.max(8, (activeCoord.x / 680) * 100 - 27));

    const yPositions = [22, 72, 122, 172];
    const xCount = tf.xTicks.length;

    svgWrap.innerHTML = `
      <svg viewBox="0 0 680 214" role="img" aria-label="Delivered requests, 7d average, and retries over ${tf.periodLabel}" style="display:block; width:100%; height:auto; max-height:214px;">
        <defs>
          <linearGradient id="ovAreaMain" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--chart-wash)"/>
            <stop offset="65%" stop-color="var(--chart-wash-mid)"/>
            <stop offset="100%" stop-color="transparent"/>
          </linearGradient>
          <linearGradient id="ovAreaAvg" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--chart-avg-wash)"/>
            <stop offset="65%" stop-color="var(--chart-avg-wash-mid)"/>
            <stop offset="100%" stop-color="transparent"/>
          </linearGradient>
          <linearGradient id="ovAreaRetry" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="var(--chart-retry-wash)"/>
            <stop offset="65%" stop-color="var(--chart-retry-wash-mid)"/>
            <stop offset="100%" stop-color="transparent"/>
          </linearGradient>
        </defs>
        ${yPositions
          .map(
            (y, i) => `
          <line x1="${xStart}" y1="${y}" x2="${xEnd}" y2="${y}" stroke="${i === 3 ? 'var(--chart-baseline)' : 'var(--chart-grid)'}" stroke-width="1"/>
          <text x="0" y="${y + 4}" font-family="Onest Variable, Onest, sans-serif" font-size="11" fill="var(--ink-muted)">${tf.yTicks[i]}</text>
        `
          )
          .join('')}
        <path d="${areaPath}" fill="url(#ovAreaMain)"/>
        <path d="${avgAreaPath}" fill="url(#ovAreaAvg)"/>
        <path d="${retryAreaPath}" fill="url(#ovAreaRetry)"/>
        <path d="${avgPath}" fill="none" stroke="var(--chart-secondary)" stroke-width="1.6" stroke-dasharray="4 3" stroke-linecap="round" style="filter: drop-shadow(0 4px 5px var(--chart-glow-avg));"/>
        <path d="${linePath}" fill="none" stroke="var(--chart-stroke)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" style="filter: drop-shadow(0 5px 6px var(--chart-glow-main));"/>
        <path d="${retryPath}" fill="none" stroke="var(--accent-ink)" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" style="filter: drop-shadow(0 4px 5px var(--chart-glow-retry));"/>
        <line x1="${activeCoord.x.toFixed(1)}" y1="${yTop}" x2="${activeCoord.x.toFixed(1)}" y2="${yBottom}" stroke="var(--chart-ref-line)" stroke-width="1" stroke-dasharray="3 3"/>
        <circle cx="${activeCoord.x.toFixed(1)}" cy="${activeCoord.y.toFixed(1)}" r="4.8" fill="var(--chart-stroke)" stroke="var(--surface-panel)" stroke-width="2"/>
        <circle cx="${activeAvgCoord.x.toFixed(1)}" cy="${activeAvgCoord.y.toFixed(1)}" r="3.6" fill="var(--chart-secondary)" stroke="var(--surface-panel)" stroke-width="1.5"/>
        <circle cx="${activeRetryCoord.x.toFixed(1)}" cy="${activeRetryCoord.y.toFixed(1)}" r="3.6" fill="var(--accent-ink)" stroke="var(--surface-panel)" stroke-width="1.5"/>
        ${coords
          .map(
            (c, i) => `
          <rect
            x="${(c.x - 24).toFixed(1)}"
            y="14"
            width="48"
            height="164"
            fill="transparent"
            tabindex="0"
            role="button"
            aria-label="${c.pt.date}: ${c.pt.requests.toLocaleString()} delivered, ${c.pt.avg7d.toLocaleString()} 7d avg, ${c.pt.retries} retries"
            data-chart-idx="${i}"
            style="cursor:pointer;"
          />
        `
          )
          .join('')}
        ${tf.xTicks
          .map((lbl, i) => {
            const xPos = xStart + (i / Math.max(1, xCount - 1)) * (xEnd - xStart);
            const anchor = i === 0 ? 'start' : i === xCount - 1 ? 'end' : 'middle';
            return `<text x="${xPos.toFixed(1)}" y="200" font-family="Onest Variable, Onest, sans-serif" font-size="11" fill="var(--ink-muted)" text-anchor="${anchor}">${lbl}</text>`;
          })
          .join('')}
      </svg>
      <div class="chart-tooltip" style="left:${tooltipLeftPct.toFixed(1)}%;">
        <div class="tt-row" style="margin-top:0; margin-bottom:2px;">
          <span class="tt-date">${activeCoord.pt.date}</span>
          <span class="tt-sub">p95: ${activeCoord.pt.p95Ms} ms</span>
        </div>
        <div class="tt-row"><span style="color:var(--ink-secondary);">Delivered</span><strong>${activeCoord.pt.requests.toLocaleString()}</strong></div>
        <div class="tt-row"><span style="color:var(--ink-secondary);">7d avg</span><span>${activeCoord.pt.avg7d.toLocaleString()}</span></div>
        <div class="tt-row"><span style="color:var(--accent-ink);">Retries</span><span style="color:var(--accent-ink); font-weight:500;">${activeCoord.pt.retries.toLocaleString()}</span></div>
      </div>
    `;

    for (const hit of svgWrap.querySelectorAll<SVGRectElement>('[data-chart-idx]')) {
      const i = Number(hit.dataset.chartIdx);
      hit.addEventListener('pointerenter', () => {
        if (activePointIndex !== i) {
          activePointIndex = i;
          renderChartAndMetrics();
        }
      });
      hit.addEventListener('focus', () => {
        if (activePointIndex !== i) {
          activePointIndex = i;
          renderChartAndMetrics();
        }
      });
      hit.addEventListener('click', () => {
        activePointIndex = i;
        renderChartAndMetrics();
      });
    }
  };

  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-timeframe-btn]')) {
    btn.addEventListener('click', () => {
      const key = btn.dataset.timeframeBtn as '7D' | '30D' | '90D';
      activePointIndex = null;
      updateSettings({ timeframe: key });
    });
  }

  const autoRetrySwitch = document.getElementById('ov-switch-retry');
  const strictTlsSwitch = document.getElementById('ov-switch-tls');

  const syncControlSwitches = () => {
    const curr = getState();
    autoRetrySwitch?.setAttribute('aria-checked', curr.autoRetry ? 'true' : 'false');
    strictTlsSwitch?.setAttribute('aria-checked', curr.strictTls ? 'true' : 'false');
  };

  autoRetrySwitch?.addEventListener('click', () => {
    const next = !getState().autoRetry;
    updateSettings({ autoRetry: next });
    showToast('Policy updated', next ? 'Auto-retry enabled.' : 'Auto-retry paused.');
  });

  strictTlsSwitch?.addEventListener('click', () => {
    const next = !getState().strictTls;
    updateSettings({ strictTls: next });
    showToast('Policy updated', next ? 'Strict TLS verification enabled.' : 'Strict TLS verification disabled.');
  });

  // Table filtering
  const filterInput = document.getElementById('ov-filter-input') as HTMLInputElement | null;
  let statusFilter = 'All';
  let regionFilter = 'All';

  const renderTable = () => {
    const q = (filterInput?.value || '').trim().toLowerCase();
    const tbody = document.getElementById('ov-table-body');
    const tableWrap = document.getElementById('ov-table-wrapper');
    const emptyWrap = document.getElementById('ov-empty-state');
    if (!tbody || !tableWrap || !emptyWrap) return;

    const rows = getState().endpoints.filter((ep) => {
      const matchQuery = !q || ep.path.toLowerCase().includes(q) || ep.region.toLowerCase().includes(q);
      const matchStatus = statusFilter === 'All' || ep.status === statusFilter;
      const matchRegion = regionFilter === 'All' || ep.region === regionFilter;
      return matchQuery && matchStatus && matchRegion;
    });

    if (rows.length === 0) {
      tableWrap.hidden = true;
      emptyWrap.hidden = false;
      return;
    }

    tableWrap.hidden = false;
    emptyWrap.hidden = true;
    tbody.innerHTML = rows
      .map(
        (ep) => `
      <tr>
        <td data-label="Endpoint"><span class="endpoint-path">${ep.path}</span></td>
        <td data-label="Status">${renderStatusHtml(ep.status)}</td>
        <td data-label="p95 Latency" class="num">${ep.p95Ms} ms</td>
        <td data-label="24h Volume" class="num">${ep.volume24h.toLocaleString()}</td>
        <td data-label="Last Triggered" class="num">
          <div class="row-actions-inline">
            <span class="muted-cell">${ep.lastTriggered}</span>
            ${rowIconButtonHtml({
              icon: 'eye',
              label: `View ${ep.path} details`,
              title: 'View endpoint',
              attrs: { 'data-view-endpoint': ep.id }
            })}
          </div>
        </td>
      </tr>
    `
      )
      .join('');

    for (const btn of tbody.querySelectorAll<HTMLButtonElement>('[data-view-endpoint]')) {
      btn.addEventListener('click', () => {
        openEndpointDetailDrawer(btn.dataset.viewEndpoint || '');
      });
    }
  };

  filterInput?.addEventListener('input', renderTable);
  document.getElementById('ov-clear-filters-btn')?.addEventListener('click', () => {
    if (filterInput) filterInput.value = '';
    statusFilter = 'All';
    regionFilter = 'All';
    setCustomSelectValue('ov-status-filter', 'All');
    setCustomSelectValue('ov-region-filter', 'All');
    renderTable();
  });

  // Live payload probe card
  const renderProbeCard = (overrideStatus?: string) => {
    const selectedPath = getCustomSelectValue('ov-probe-endpoint-select') || '/v1/webhooks/orders';
    const ep =
      getState().endpoints.find((item) => item.path === selectedPath) ?? getState().endpoints[0];
    if (!ep) return;

    const eventName = ep.events[0] || 'order.created';
    const consoleEl = document.getElementById('ov-probe-console');
    const statusEl = document.getElementById('ov-probe-status');
    const regionEl = document.getElementById('ov-probe-region');

    if (consoleEl) {
      consoleEl.innerHTML = `
        <div class="probe-line"><span class="probe-method">POST</span> ${ep.url}</div>
        <div class="probe-line"><span class="probe-key">X-Karsa-Sig:</span> ${ep.secretMasked}</div>
        <div class="probe-line"><span class="probe-key">Body:</span> {"event":"${eventName}","ok":true}</div>
      `;
    }
    if (statusEl) {
      statusEl.textContent =
        overrideStatus ||
        (ep.status === 'Degraded'
          ? `Last probe: HTTP 504 · ${ep.p95Ms} ms`
          : `Last probe: HTTP 200 · ${ep.p95Ms} ms`);
    }
    if (regionEl) regionEl.textContent = ep.region;
  };

  document.getElementById('ov-probe-send-btn')?.addEventListener('click', () => {
    const selectedPath = getCustomSelectValue('ov-probe-endpoint-select') || '/v1/webhooks/orders';
    const ep =
      getState().endpoints.find((item) => item.path === selectedPath) ?? getState().endpoints[0];
    if (!ep) return;
    const ev = ep.events[0] || 'order.created';
    const created = addDelivery({ endpointPath: ep.path, event: ev, region: ep.region });
    renderProbeCard(`Last probe: HTTP ${created.httpCode} · ${created.durationMs} ms · Sent`);
    showToast('Test event delivered', `${created.event} -> ${created.endpointPath} (HTTP ${created.httpCode})`);
  });

  const onSelectChange = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    if (detail?.id === 'ov-status-filter') {
      statusFilter = detail.value;
      renderTable();
    } else if (detail?.id === 'ov-region-filter') {
      regionFilter = detail.value;
      renderTable();
    } else if (detail?.id === 'ov-probe-endpoint-select') {
      renderProbeCard();
    }
  };
  window.addEventListener('karsa:select-change', onSelectChange);

  renderChartAndMetrics();
  syncControlSwitches();
  renderTable();
  renderProbeCard();

  const unsub = subscribe(() => {
    renderChartAndMetrics();
    syncControlSwitches();
    renderTable();
    renderProbeCard();
  });

  return () => {
    unsub();
    window.removeEventListener('karsa:select-change', onSelectChange);
  };
}

function initEndpointsPage() {
  let activeTab = 'All';
  let regionFilter = 'All';
  const searchInput = document.getElementById('ep-search-input') as HTMLInputElement | null;

  const render = () => {
    const all = getState().endpoints;
    const q = (searchInput?.value || '').trim().toLowerCase();

    const countAll = all.length;
    const countActive = all.filter((e) => e.status === 'Active').length;
    const countDegraded = all.filter((e) => e.status === 'Degraded').length;
    const countPaused = all.filter((e) => e.status === 'Paused').length;

    const tabCounts: Record<string, string> = {
      All: `All (${countAll})`,
      Active: `Active (${countActive})`,
      Degraded: `Degraded (${countDegraded})`,
      Paused: `Paused (${countPaused})`
    };

    for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-ep-tab]')) {
      const k = tab.dataset.epTab || 'All';
      tab.textContent = tabCounts[k] ?? k;
      tab.setAttribute('aria-selected', k === activeTab ? 'true' : 'false');
    }
    syncTabIndicators();

    const filtered = all.filter((ep) => {
      const matchTab = activeTab === 'All' || ep.status === activeTab;
      const matchRegion = regionFilter === 'All' || ep.region === regionFilter;
      const matchQ = !q || ep.path.toLowerCase().includes(q) || ep.region.toLowerCase().includes(q);
      return matchTab && matchRegion && matchQ;
    });

    const wrap = document.getElementById('ep-table-wrapper');
    const tbody = document.getElementById('ep-table-body');
    const empty = document.getElementById('ep-empty-state');
    if (!wrap || !tbody || !empty) return;

    if (filtered.length === 0) {
      wrap.hidden = true;
      empty.hidden = false;
      return;
    }

    wrap.hidden = false;
    empty.hidden = true;
    tbody.innerHTML = filtered
      .map(
        (ep) => `
      <tr>
        <td data-label="Endpoint">
          <div class="endpoint-path">${ep.path}</div>
          <div class="field-hint">${ep.events.join(', ')}</div>
        </td>
        <td data-label="Status">${renderStatusHtml(ep.status)}</td>
        <td data-label="Region" class="muted-cell">${ep.region}</td>
        <td data-label="p95 Latency" class="num">${ep.p95Ms} ms</td>
        <td data-label="Timeout" class="num">${ep.timeoutSec}s</td>
        <td data-label="Actions" class="num">
          ${rowIconButtonHtml({
            icon: 'eye',
            label: `Inspect ${ep.path}`,
            title: 'Inspect endpoint',
            attrs: { 'data-view-endpoint': ep.id }
          })}
        </td>
      </tr>
    `
      )
      .join('');

    for (const btn of tbody.querySelectorAll<HTMLButtonElement>('[data-view-endpoint]')) {
      btn.addEventListener('click', () => {
        openEndpointDetailDrawer(btn.dataset.viewEndpoint || '');
      });
    }
  };

  for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-ep-tab]')) {
    tab.addEventListener('click', () => {
      activeTab = tab.dataset.epTab || 'All';
      render();
    });
  }

  searchInput?.addEventListener('input', render);
  document.getElementById('ep-clear-filters-btn')?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    activeTab = 'All';
    regionFilter = 'All';
    setCustomSelectValue('ep-region-filter', 'All');
    render();
  });

  const onSelect = (e: Event) => {
    const detail = (e as CustomEvent).detail;
    if (detail?.id === 'ep-region-filter') {
      regionFilter = detail.value;
      render();
    }
  };
  window.addEventListener('karsa:select-change', onSelect);

  render();
  const unsub = subscribe(render);
  return () => {
    unsub();
    window.removeEventListener('karsa:select-change', onSelect);
  };
}

function initDeliveriesPage() {
  let statusTab = 'All';
  const searchInput = document.getElementById('del-search-input') as HTMLInputElement | null;

  const render = () => {
    const q = (searchInput?.value || '').trim().toLowerCase();
    const list = getState().deliveries;

    for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-del-tab]')) {
      tab.setAttribute('aria-selected', tab.dataset.delTab === statusTab ? 'true' : 'false');
    }
    syncTabIndicators();

    const filtered = list.filter((d) => {
      const matchTab = statusTab === 'All' || d.statusLabel === statusTab;
      const matchQ =
        !q || d.endpointPath.toLowerCase().includes(q) || d.event.toLowerCase().includes(q);
      return matchTab && matchQ;
    });

    const wrap = document.getElementById('del-table-wrapper');
    const tbody = document.getElementById('del-table-body');
    const empty = document.getElementById('del-empty-state');
    if (!wrap || !tbody || !empty) return;

    if (filtered.length === 0) {
      wrap.hidden = true;
      empty.hidden = false;
      return;
    }

    wrap.hidden = false;
    empty.hidden = true;
    tbody.innerHTML = filtered
      .map(
        (d) => `
      <tr>
        <td data-label="Event"><span class="endpoint-path">${d.event}</span></td>
        <td data-label="Endpoint"><span class="endpoint-path">${d.endpointPath}</span></td>
        <td data-label="Outcome">${renderStatusHtml(d.status, d.statusLabel)}</td>
        <td data-label="Code" class="num">${d.httpCode}</td>
        <td data-label="Duration" class="num">${d.durationMs} ms</td>
        <td data-label="Inspect" class="num">
          <div class="row-actions-inline">
            <span class="muted-cell">${d.timestamp}</span>
            ${rowIconButtonHtml({
              icon: 'braces',
              label: `Inspect JSON payload for ${d.event}`,
              title: 'View JSON payload',
              attrs: { 'data-inspect-delivery': d.id }
            })}
          </div>
        </td>
      </tr>
    `
      )
      .join('');

    for (const btn of tbody.querySelectorAll<HTMLButtonElement>('[data-inspect-delivery]')) {
      btn.addEventListener('click', () => {
        openDeliveryDrawer(btn.dataset.inspectDelivery || '');
      });
    }
  };

  for (const tab of document.querySelectorAll<HTMLButtonElement>('[data-del-tab]')) {
    tab.addEventListener('click', () => {
      statusTab = tab.dataset.delTab || 'All';
      render();
    });
  }
  searchInput?.addEventListener('input', render);
  document.getElementById('del-clear-filters-btn')?.addEventListener('click', () => {
    if (searchInput) searchInput.value = '';
    statusTab = 'All';
    render();
  });
  document.getElementById('open-test-delivery-btn')?.addEventListener('click', openTestDeliveryDrawer);

  render();
  const unsub = subscribe(render);
  return () => unsub();
}

function initAnalyticsPage() {
  let selectedRegion = 'all';

  const render = () => {
    for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-an-region]')) {
      btn.setAttribute('aria-pressed', btn.dataset.anRegion === selectedRegion ? 'true' : 'false');
    }

    const regions =
      selectedRegion === 'all' ? EDGE_REGIONS : EDGE_REGIONS.filter((r) => r.region === selectedRegion);

    const listEl = document.getElementById('an-region-cards');
    if (listEl) {
      listEl.innerHTML = regions
        .map(
          (r) => `
        <div class="panel panel-pad" style="display:flex; flex-direction:column; gap:14px;">
          <div class="panel-head" style="margin-bottom:0;">
            <span class="panel-title endpoint-path">${r.region}</span>
            ${renderStatusHtml(r.status)}
          </div>
          <div style="display:flex; align-items:baseline; justify-content:space-between; gap:10px;">
            <span class="latency-num" style="font-size:24px;">${r.medianMs} <span class="latency-unit">ms</span></span>
            <span class="field-hint" style="font-variant-numeric:tabular-nums;">p95: ${r.p95Ms} ms</span>
          </div>
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; padding-top:10px; border-top:1px solid var(--border-soft);">
            <span class="field-hint">${r.city} · ${r.sharePct}% traffic</span>
            ${rowIconButtonHtml({
              icon: 'eye',
              label: `Inspect ${r.region} edge region`,
              title: 'Inspect region',
              attrs: { 'data-inspect-region': r.region }
            })}
          </div>
        </div>
      `
        )
        .join('');

      for (const btn of listEl.querySelectorAll<HTMLButtonElement>('[data-inspect-region]')) {
        btn.addEventListener('click', () => {
          openRegionDetailDrawer(btn.dataset.inspectRegion || 'eu-west-1');
        });
      }
    }
  };

  for (const btn of document.querySelectorAll<HTMLButtonElement>('.k-table [data-inspect-region]')) {
    btn.addEventListener('click', () => {
      openRegionDetailDrawer(btn.dataset.inspectRegion || 'eu-west-1');
    });
  }

  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-an-region]')) {
    btn.addEventListener('click', () => {
      selectedRegion = btn.dataset.anRegion || 'all';
      render();
    });
  }

  render();
  return () => {};
}

function initComponentsPage() {
  // Interactive Specimen tabs
  const tabs = [...document.querySelectorAll<HTMLButtonElement>('[data-spec-tab]')];
  const panels = [...document.querySelectorAll<HTMLElement>('[data-spec-panel]')];

  const selectTab = (key: string) => {
    for (const t of tabs) {
      t.setAttribute('aria-selected', t.dataset.specTab === key ? 'true' : 'false');
    }
    for (const p of panels) {
      p.hidden = p.dataset.specPanel !== key;
    }
    syncTabIndicators();
  };

  tabs.forEach((tab, idx) => {
    tab.addEventListener('click', () => selectTab(tab.dataset.specTab || 'overview'));
    tab.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        const next = tabs[(idx + 1) % tabs.length];
        next.focus();
        selectTab(next.dataset.specTab || 'overview');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        const prev = tabs[(idx - 1 + tabs.length) % tabs.length];
        prev.focus();
        selectTab(prev.dataset.specTab || 'overview');
      }
    });
  });

  // Live specimen switches
  for (const sw of document.querySelectorAll<HTMLButtonElement>('[data-specimen-switch]')) {
    sw.addEventListener('click', () => {
      const next = sw.getAttribute('aria-checked') !== 'true';
      sw.setAttribute('aria-checked', next ? 'true' : 'false');
    });
  }

  // Live specimen validation
  const secretInput = document.getElementById('spec-secret-input') as HTMLInputElement | null;
  const secretErr = document.getElementById('spec-secret-error');
  const validateSpecSecret = () => {
    if (!secretInput || !secretErr) return;
    const ok = secretInput.value.trim().length >= 32;
    if (ok) {
      secretInput.removeAttribute('aria-invalid');
      secretErr.hidden = true;
    } else {
      secretInput.setAttribute('aria-invalid', 'true');
      secretErr.hidden = false;
    }
  };
  secretInput?.addEventListener('input', validateSpecSecret);

  // Specimen button demos
  document.getElementById('spec-btn-save')?.addEventListener('click', () => {
    showToast('Changes saved', 'Button specimen triggered live toast.');
  });
  document.getElementById('spec-btn-toast')?.addEventListener('click', () => {
    showToast('Changes saved', 'Toast triggered from specimen control.');
  });
  document.getElementById('spec-btn-delete')?.addEventListener('click', async () => {
    const ok = await askConfirm('Delete specimen item?', 'Confirm modal dialog pattern using native <dialog>.');
    if (ok) showToast('Specimen confirmed', 'Destructive action accepted.');
  });
  document.getElementById('spec-btn-retry-alert')?.addEventListener('click', () => {
    showToast('Delivery retried', 'Re-queued failed webhook payload.');
  });

  // Interactive Data States Switcher (Ready / Empty / Updating / Error - NO SKELETON)
  const stateButtons = document.querySelectorAll<HTMLButtonElement>('[data-state-mode]');
  const stateViews = document.querySelectorAll<HTMLElement>('[data-state-view]');
  const setStateView = (mode: string) => {
    for (const b of stateButtons) {
      b.setAttribute('aria-pressed', b.dataset.stateMode === mode ? 'true' : 'false');
    }
    for (const v of stateViews) {
      v.hidden = v.dataset.stateView !== mode;
    }
  };
  for (const b of stateButtons) {
    b.addEventListener('click', () => setStateView(b.dataset.stateMode || 'empty'));
  }
  document.getElementById('spec-try-again-btn')?.addEventListener('click', () => {
    setStateView('ready');
    showToast('Metrics recovered', 'Connection re-established in 42 ms.');
  });

  return () => {};
}

function initApiKeysPage() {
  const render = () => {
    const tbody = document.getElementById('keys-table-body');
    const wrap = document.getElementById('keys-table-wrapper');
    const empty = document.getElementById('keys-empty-state');
    if (!tbody || !wrap || !empty) return;

    const keys = getState().apiKeys;
    if (keys.length === 0) {
      wrap.hidden = true;
      empty.hidden = false;
      return;
    }

    wrap.hidden = false;
    empty.hidden = true;
    tbody.innerHTML = keys
      .map(
        (k) => `
      <tr>
        <td data-label="Name" style="font-weight:500;">${k.name}</td>
        <td data-label="Prefix"><span class="inline-code">${k.prefix}</span></td>
        <td data-label="Scope" class="muted-cell">${k.scope}</td>
        <td data-label="Last Used" class="num muted-cell">${k.lastUsed}</td>
        <td data-label="Actions" class="num">
          <div class="row-actions">
            ${rowIconButtonHtml({
              icon: 'eye',
              label: `Inspect ${k.name}`,
              title: 'Inspect key',
              attrs: { 'data-inspect-key': k.id }
            })}
            ${rowIconButtonHtml({
              icon: 'copy',
              label: `Copy key prefix ${k.prefix}`,
              title: 'Copy prefix',
              attrs: { 'data-copy-text': k.prefix }
            })}
            ${rowIconButtonHtml({
              icon: 'trash',
              label: `Revoke ${k.name}`,
              title: 'Revoke key',
              danger: true,
              attrs: { 'data-revoke-key': k.id, 'data-revoke-name': k.name }
            })}
          </div>
        </td>
      </tr>
    `
      )
      .join('');

    for (const btn of tbody.querySelectorAll<HTMLButtonElement>('[data-inspect-key]')) {
      btn.addEventListener('click', () => {
        openApiKeyDetailDrawer(btn.dataset.inspectKey || '');
      });
    }

    for (const btn of tbody.querySelectorAll<HTMLButtonElement>('[data-revoke-key]')) {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.revokeKey || '';
        const name = btn.dataset.revokeName || 'API key';
        const ok = await askConfirm('Revoke API key?', `"${name}" will immediately stop authenticating requests.`, 'Revoke');
        if (!ok) return;
        revokeApiKey(id);
        showToast('API key revoked', name);
      });
    }
  };

  document.getElementById('open-new-key-btn')?.addEventListener('click', openNewApiKeyDrawer);
  document.getElementById('keys-empty-create-btn')?.addEventListener('click', openNewApiKeyDrawer);

  render();
  const unsub = subscribe(render);
  return () => unsub();
}

function initSettingsPage() {
  const st = getState();
  const nameInput = document.getElementById('set-workspace-name') as HTMLInputElement | null;
  const retrySwitch = document.getElementById('set-switch-retry');
  const tlsSwitch = document.getElementById('set-switch-tls');

  if (nameInput) nameInput.value = st.workspaceName;
  setCustomSelectValue('set-region-select', st.defaultRegion);
  retrySwitch?.setAttribute('aria-checked', st.autoRetry ? 'true' : 'false');
  tlsSwitch?.setAttribute('aria-checked', st.strictTls ? 'true' : 'false');
  syncThemeIndicators();

  retrySwitch?.addEventListener('click', () => {
    const next = retrySwitch.getAttribute('aria-checked') !== 'true';
    retrySwitch.setAttribute('aria-checked', next ? 'true' : 'false');
  });

  tlsSwitch?.addEventListener('click', () => {
    const next = tlsSwitch.getAttribute('aria-checked') !== 'true';
    tlsSwitch.setAttribute('aria-checked', next ? 'true' : 'false');
  });

  document.getElementById('settings-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const wsName = nameInput?.value.trim() || 'Karsa';
    const region = getCustomSelectValue('set-region-select') || 'eu-west-1';
    const autoRetry = retrySwitch?.getAttribute('aria-checked') === 'true';
    const strictTls = tlsSwitch?.getAttribute('aria-checked') === 'true';
    const created = updateSettings({ workspaceName: wsName, defaultRegion: region, autoRetry, strictTls });
    void created;
    showToast('Settings saved', `${wsName} defaults updated (${region}).`);
  });

  document.getElementById('open-settings-manifest-btn')?.addEventListener('click', openSettingsAuditDrawer);

  return () => {};
}

function initTokensPage() {
  document.getElementById('open-token-export-btn')?.addEventListener('click', () => {
    openTokenExportDrawer();
  });

  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-inspect-token]')) {
    btn.addEventListener('click', () => {
      openTokenExportDrawer(btn.dataset.inspectToken);
    });
  }

  return () => {};
}

let cleanupCurrentPage: (() => void) | null = null;

export function mountCurrentPage() {
  if (cleanupCurrentPage) {
    cleanupCurrentPage();
    cleanupCurrentPage = null;
  }

  const main = document.getElementById('app-main');
  if (!main) return;

  bindCustomSelectsAndMenus(main);
  syncThemeIndicators();

  const page = main.dataset.page || 'overview';
  if (page === 'overview') cleanupCurrentPage = initOverviewPage();
  else if (page === 'endpoints') cleanupCurrentPage = initEndpointsPage();
  else if (page === 'deliveries') cleanupCurrentPage = initDeliveriesPage();
  else if (page === 'analytics') cleanupCurrentPage = initAnalyticsPage();
  else if (page === 'components') cleanupCurrentPage = initComponentsPage();
  else if (page === 'tokens') cleanupCurrentPage = initTokensPage();
  else if (page === 'api-keys') cleanupCurrentPage = initApiKeysPage();
  else if (page === 'settings') cleanupCurrentPage = initSettingsPage();

  syncTabIndicators(false);
}

export function initPageController() {
  mountCurrentPage();
  window.addEventListener('karsa:navigate', mountCurrentPage);
}
