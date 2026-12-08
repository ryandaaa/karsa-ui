import { EDGE_REGIONS } from '../data/karsaData';
import { escapeHtml as esc, rowIconButtonHtml } from '../lib/icons';
import {
  addApiKey,
  addDelivery,
  addEndpoint,
  getState,
  redeliverItem,
  removeEndpoint,
  resetDemoWorkspace,
  restoreEndpoint,
  revokeApiKey,
  subscribe,
  updateEndpointStatus,
  updateSettings
} from './store';
import { navigateInstant } from './router';

export type ThemeChoice = 'system' | 'light' | 'dark';

const THEME_STORAGE_KEY = 'karsa-color-scheme';
const darkMedia = window.matchMedia('(prefers-color-scheme: dark)');

export function getStoredThemeChoice(): ThemeChoice {
  try {
    const val = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'dark') return val;
  } catch {
    // ignore
  }
  return 'system';
}

export function setThemeChoice(choice: ThemeChoice) {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (choice === 'system') {
    try {
      window.localStorage.removeItem(THEME_STORAGE_KEY);
    } catch {}
    meta?.setAttribute('content', 'light dark');
  } else {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, choice);
    } catch {}
    meta?.setAttribute('content', choice);
  }
  syncThemeIndicators();
}

export function syncThemeIndicators() {
  const choice = getStoredThemeChoice();
  const osDark = darkMedia.matches;
  const effectiveTheme = choice === 'system' ? (osDark ? 'dark' : 'light') : choice;
  const sysLabel = osDark ? 'Currently dark' : 'Currently light';

  for (const hint of document.querySelectorAll<HTMLElement>('[data-system-theme-hint]')) {
    hint.textContent = sysLabel;
  }

  for (const el of document.querySelectorAll<HTMLElement>('[data-theme-choice]')) {
    const val = el.dataset.themeChoice;
    const active = el.hasAttribute('data-effective-theme') ? val === effectiveTheme : val === choice;
    if (el.getAttribute('role') === 'menuitemradio') {
      el.setAttribute('aria-checked', active ? 'true' : 'false');
    } else {
      el.setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }
}

export function showToast(title: string, description?: string, undoAction?: () => void) {
  const region = document.getElementById('toast-region');
  if (!region) return;

  const durationMs = 4500;
  region.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'toast-card';
  card.style.setProperty('--toast-duration', `${durationMs}ms`);

  let dismissed = false;
  let timerId = 0;
  const dismiss = () => {
    if (dismissed || !card.isConnected) return;
    dismissed = true;
    if (timerId) window.clearTimeout(timerId);
    card.classList.add('toast-leaving');
    window.setTimeout(() => card.remove(), 160);
  };

  const textWrap = document.createElement('div');
  const titleEl = document.createElement('div');
  titleEl.className = 'toast-title';
  titleEl.textContent = title;
  textWrap.appendChild(titleEl);

  if (description) {
    const descEl = document.createElement('div');
    descEl.className = 'toast-desc';
    descEl.textContent = description;
    textWrap.appendChild(descEl);
  }

  const actionsWrap = document.createElement('div');
  actionsWrap.style.cssText = 'display:flex; align-items:center; gap:10px; flex-shrink:0;';

  if (undoAction) {
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.className = 'btn btn-ghost btn-compact';
    undoBtn.style.textDecoration = 'underline';
    undoBtn.style.textUnderlineOffset = '3px';
    undoBtn.textContent = 'Undo';
    undoBtn.addEventListener('click', () => {
      undoAction();
      dismiss();
    });
    actionsWrap.appendChild(undoBtn);
  }

  const closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'icon-btn';
  closeBtn.style.width = '24px';
  closeBtn.style.height = '24px';
  closeBtn.setAttribute('aria-label', 'Dismiss notification');
  closeBtn.innerHTML =
    '<svg width="12" height="12" viewBox="0 0 14 14" fill="none" aria-hidden="true"><path d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg>';
  closeBtn.addEventListener('click', dismiss);
  actionsWrap.appendChild(closeBtn);

  const progressTrack = document.createElement('div');
  progressTrack.className = 'toast-progress';
  progressTrack.setAttribute('aria-hidden', 'true');
  const progressFill = document.createElement('div');
  progressFill.className = 'toast-progress-fill';
  progressTrack.appendChild(progressFill);

  card.appendChild(textWrap);
  card.appendChild(actionsWrap);
  card.appendChild(progressTrack);
  region.appendChild(card);

  timerId = window.setTimeout(dismiss, durationMs);
}

const copyFeedbackTimers = new WeakMap<HTMLElement, number>();

function markCopiedFeedback(btn: HTMLElement) {
  const prev = copyFeedbackTimers.get(btn);
  if (prev) window.clearTimeout(prev);
  btn.removeAttribute('data-copied');
  void btn.offsetWidth;
  btn.setAttribute('data-copied', '');
  copyFeedbackTimers.set(
    btn,
    window.setTimeout(() => {
      btn.removeAttribute('data-copied');
      copyFeedbackTimers.delete(btn);
    }, 1800)
  );
}

export async function copyToClipboard(text: string, label = 'Copied to clipboard') {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  showToast(label, text.length > 42 ? `${text.slice(0, 42)}...` : text);
}

let confirmResolve: ((ok: boolean) => void) | null = null;

export function askConfirm(title: string, desc: string, acceptLabel = 'Delete'): Promise<boolean> {
  const dlg = document.getElementById('confirm-dialog') as HTMLDialogElement | null;
  if (!dlg) return Promise.resolve(false);

  const titleEl = document.getElementById('confirm-title');
  const descEl = document.getElementById('confirm-desc');
  const acceptBtn = document.getElementById('confirm-accept-btn');
  if (titleEl) titleEl.textContent = title;
  if (descEl) descEl.textContent = desc;
  if (acceptBtn) acceptBtn.textContent = acceptLabel;

  dlg.returnValue = '';
  dlg.showModal();
  return new Promise((resolve) => {
    confirmResolve = resolve;
  });
}

function positionPopoverFallback(trigger: HTMLElement, popover: HTMLElement) {
  if (CSS.supports('position-area', 'block-end')) return;
  const rect = trigger.getBoundingClientRect();
  popover.style.position = 'fixed';
  popover.style.inset = 'auto';
  popover.style.margin = '0';
  const popRect = popover.getBoundingClientRect();
  const topBelow = rect.bottom + 6;
  const fitsBelow = topBelow + popRect.height < window.innerHeight - 8;
  const top = fitsBelow ? topBelow : Math.max(8, rect.top - popRect.height - 6);
  const left = Math.min(Math.max(8, rect.left), window.innerWidth - popRect.width - 8);
  popover.style.top = `${top}px`;
  popover.style.left = `${left}px`;
}

export function setCustomSelectValue(wrapId: string, value: string) {
  const wrap = document.querySelector<HTMLElement>(`[data-custom-select="${wrapId}"]`);
  if (!wrap) return;
  const options = wrap.querySelectorAll<HTMLButtonElement>('[role="option"]');
  const labelTarget = wrap.querySelector<HTMLElement>('[data-select-value-label]');
  for (const opt of options) {
    const match = opt.dataset.value === value;
    opt.setAttribute('aria-selected', match ? 'true' : 'false');
    const checkSvg = opt.querySelector('svg');
    if (checkSvg) checkSvg.style.opacity = match ? '1' : '0';
    if (match && labelTarget) {
      labelTarget.textContent = opt.dataset.label ?? opt.textContent ?? value;
    }
  }
  wrap.dataset.selectedValue = value;
}

export function getCustomSelectValue(wrapId: string): string {
  const wrap = document.querySelector<HTMLElement>(`[data-custom-select="${wrapId}"]`);
  if (!wrap) return '';
  if (wrap.dataset.selectedValue) return wrap.dataset.selectedValue;
  const selected = wrap.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');
  return selected?.dataset.value ?? '';
}

export function bindCustomSelectsAndMenus(root: ParentNode = document) {
  // Bind custom popover select dropdowns
  for (const wrap of root.querySelectorAll<HTMLElement>('[data-custom-select]')) {
    if (wrap.dataset.bound === 'true') continue;
    wrap.dataset.bound = 'true';

    const trigger = wrap.querySelector<HTMLButtonElement>('[data-select-trigger]');
    const popover = wrap.querySelector<HTMLElement>('[data-select-popover]');
    const listbox = wrap.querySelector<HTMLElement>('[role="listbox"]');
    if (!trigger || !popover || !listbox) continue;

    const options = () => [...listbox.querySelectorAll<HTMLButtonElement>('[role="option"]')];

    popover.addEventListener('toggle', (e) => {
      const open = (e as ToggleEvent).newState === 'open';
      trigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (open) {
        positionPopoverFallback(trigger, popover);
        const active = options().find((o) => o.getAttribute('aria-selected') === 'true') ?? options()[0];
        active?.focus({ preventScroll: true });
      }
    });

    trigger.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!popover.matches(':popover-open')) popover.showPopover({ source: trigger } as ShowPopoverOptions);
      }
    });

    listbox.addEventListener('keydown', (e) => {
      const list = options();
      const idx = list.indexOf(document.activeElement as HTMLButtonElement);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        list[(idx + 1) % list.length]?.focus({ preventScroll: true });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        list[(idx - 1 + list.length) % list.length]?.focus({ preventScroll: true });
      } else if (e.key === 'Home') {
        e.preventDefault();
        list[0]?.focus({ preventScroll: true });
      } else if (e.key === 'End') {
        e.preventDefault();
        list[list.length - 1]?.focus({ preventScroll: true });
      } else if (e.key === 'Tab') {
        popover.hidePopover();
      }
    });

    for (const opt of options()) {
      opt.addEventListener('click', () => {
        const val = opt.dataset.value ?? '';
        const lbl = opt.dataset.label ?? val;
        setCustomSelectValue(wrap.dataset.customSelect || '', val);
        popover.hidePopover();
        trigger.focus({ preventScroll: true });
        window.dispatchEvent(
          new CustomEvent('karsa:select-change', {
            detail: { id: wrap.dataset.customSelect, filterKey: wrap.dataset.filterKey, value: val, label: lbl }
          })
        );
      });
    }
  }

  // Fallback for focusgroup="menu" when browser lacks native focusGroup
  if (!('focusGroup' in HTMLElement.prototype)) {
    for (const group of root.querySelectorAll<HTMLElement>('[focusgroup~="menu"]')) {
      if (group.dataset.fgBound === 'true') continue;
      group.dataset.fgBound = 'true';
      group.setAttribute('role', 'menu');
      for (const btn of group.querySelectorAll<HTMLButtonElement>('button:not([role])')) {
        btn.setAttribute('role', 'menuitem');
      }
      group.addEventListener('keydown', (event) => {
        if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
        const items = [...group.querySelectorAll<HTMLButtonElement>('button')].filter(
          (item) => !item.disabled && item.getAttribute('aria-disabled') !== 'true'
        );
        const curr = items.indexOf(document.activeElement as HTMLButtonElement);
        if (curr < 0) return;
        const next =
          event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? items.length - 1
              : (curr + (event.key === 'ArrowUp' ? -1 : 1) + items.length) % items.length;
        event.preventDefault();
        items[next]?.focus({ preventScroll: true });
      });
    }
  }
}

export function openNewEndpointDrawer() {
  const dlg = document.getElementById('new-endpoint-drawer') as HTMLDialogElement | null;
  if (!dlg) return;
  const st = getState();
  setCustomSelectValue('drawer-region-select', st.defaultRegion);
  const retryBtn = document.getElementById('new-ep-retry-switch');
  retryBtn?.setAttribute('aria-checked', st.autoRetry ? 'true' : 'false');
  clearNewEndpointErrors();
  dlg.showModal();
}

function clearNewEndpointErrors() {
  const urlInput = document.getElementById('ep-url-input') as HTMLInputElement | null;
  const urlGroup = document.getElementById('ep-url-group');
  const urlErr = document.getElementById('ep-url-error');
  if (urlInput && urlGroup && urlErr) {
    urlInput.removeAttribute('aria-invalid');
    urlGroup.removeAttribute('data-invalid');
    urlErr.hidden = true;
    urlErr.textContent = '';
  }

  const timeoutInput = document.getElementById('ep-timeout-input') as HTMLInputElement | null;
  const timeoutErr = document.getElementById('ep-timeout-error');
  if (timeoutInput && timeoutErr) {
    timeoutInput.removeAttribute('aria-invalid');
    timeoutErr.hidden = true;
    timeoutErr.textContent = '';
  }
}

export function openEndpointDetailDrawer(endpointId: string) {
  const st = getState();
  const ep = st.endpoints.find((item) => item.id === endpointId);
  const dlg = document.getElementById('endpoint-detail-drawer') as HTMLDialogElement | null;
  if (!ep || !dlg) return;

  dlg.dataset.endpointId = ep.id;
  const titleEl = document.getElementById('detail-ep-title');
  const urlEl = document.getElementById('detail-ep-url');
  const bodyEl = document.getElementById('detail-ep-body');
  const toggleBtn = document.getElementById('detail-ep-toggle-status-btn');

  if (titleEl) titleEl.textContent = ep.path;
  if (urlEl) urlEl.textContent = ep.url;
  if (toggleBtn) toggleBtn.textContent = ep.status === 'Paused' ? 'Resume endpoint' : 'Pause endpoint';

  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="two-col-equal">
        <div class="panel panel-pad">
          <div class="field-hint">Current status</div>
          <div style="margin-top:6px;" class="status-text ${ep.status.toLowerCase()}">${ep.status}</div>
        </div>
        <div class="panel panel-pad">
          <div class="field-hint">p95 latency (${ep.region})</div>
          <div style="margin-top:6px; font-weight:600; font-variant-numeric:tabular-nums;">${ep.p95Ms} ms</div>
        </div>
      </div>

      <div class="field">
        <div class="field-head">
          <span class="field-label">Signing secret</span>
          <span class="field-hint">Verifies X-Karsa-Signature</span>
        </div>
        <div style="display:flex; align-items:center; gap:8px;">
          <input type="text" readonly class="input-control" style="font-family:var(--font-mono); font-size:12px; background:var(--surface-rail);" value="${ep.secretMasked}" aria-label="Endpoint signing secret" />
          ${rowIconButtonHtml({
            icon: 'copy',
            label: 'Copy endpoint signing secret',
            title: 'Copy secret',
            attrs: { 'data-copy-text': ep.secretMasked }
          })}
        </div>
      </div>

      <div class="field">
        <div class="field-head">
          <span class="field-label">Subscribed events</span>
          <span class="field-hint">${ep.events.length} active</span>
        </div>
        <div class="events-box">
          ${ep.events
            .map(
              (ev) => `<div class="event-row"><span class="endpoint-path">${ev}</span></div>`
            )
            .join('')}
        </div>
      </div>

      <div class="panel panel-pad" style="display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div class="control-name">24h request volume</div>
          <div class="control-desc">Last triggered ${ep.lastTriggered}</div>
        </div>
        <strong style="font-size:16px; font-variant-numeric:tabular-nums;">${ep.volume24h.toLocaleString()}</strong>
      </div>
    `;
  }

  dlg.showModal();
}

export function openDeliveryDrawer(deliveryId: string) {
  const st = getState();
  const item = st.deliveries.find((d) => d.id === deliveryId);
  const dlg = document.getElementById('delivery-detail-drawer') as HTMLDialogElement | null;
  if (!item || !dlg) return;

  dlg.dataset.deliveryId = item.id;
  const titleEl = document.getElementById('delivery-detail-title');
  const subEl = document.getElementById('delivery-detail-sub');
  const bodyEl = document.getElementById('delivery-detail-body');
  const metaEl = document.getElementById('delivery-detail-meta');

  if (titleEl) titleEl.textContent = item.event;
  if (subEl) subEl.textContent = `${item.endpointPath} (${item.region})`;
  if (metaEl) metaEl.textContent = `HTTP ${item.httpCode} · ${item.durationMs} ms · ${item.timestamp}`;

  if (bodyEl) {
    const jsonStr = JSON.stringify(item.payload, null, 2);
    bodyEl.innerHTML = `
      <div class="two-col-equal">
        <div class="panel panel-pad">
          <div class="field-hint">Delivery outcome</div>
          <div style="margin-top:6px;" class="status-text ${item.status.toLowerCase()}">${item.statusLabel}</div>
        </div>
        <div class="panel panel-pad">
          <div class="field-hint">HTTP response</div>
          <div style="margin-top:6px; font-weight:600; font-variant-numeric:tabular-nums;">${item.httpCode} (${item.durationMs} ms)</div>
        </div>
      </div>

      <div class="field">
        <div class="field-head">
          <span class="field-label">JSON payload</span>
          ${rowIconButtonHtml({
            icon: 'copy',
            label: 'Copy delivery JSON payload',
            title: 'Copy JSON',
            attrs: { 'data-copy-text': jsonStr }
          })}
        </div>
        <pre class="code-block">${jsonStr}</pre>
      </div>
    `;
  }

  dlg.showModal();
}

export function openNewApiKeyDrawer() {
  const dlg = document.getElementById('new-apikey-drawer') as HTMLDialogElement | null;
  const nameInput = document.getElementById('key-name-input') as HTMLInputElement | null;
  const errEl = document.getElementById('key-name-error');
  if (!dlg) return;
  if (nameInput) {
    nameInput.value = '';
    nameInput.removeAttribute('aria-invalid');
  }
  if (errEl) {
    errEl.hidden = true;
    errEl.textContent = '';
  }
  dlg.showModal();
}

const KARSA_TOKEN_CSS_SNIPPET = `:root {
  color-scheme: light dark;
  --radius-micro: 4px;
  --radius-control: 6px;
  --radius-surface: 8px;
  --radius-pill: 9999px;

  --surface-canvas: light-dark(#F7F7F9, #09090B);
  --surface-rail: light-dark(#F3F3F6, #0E0E12);
  --surface-panel: light-dark(#FFFFFF, #141418);
  --border-hairline: light-dark(#E4E4EB, #26262F);
  --border-control: light-dark(#92929F, #62626E);
  --ink-primary: light-dark(#111113, #F4F4F6);
  --ink-secondary: light-dark(#585863, #A1A1AC);
  --accent-solid: #C93E17;
  --accent-ink: light-dark(#C93E17, #F0643C);
}`;

function buildTestDeliveryPreviewJson(): string {
  const st = getState();
  const endpointPath = getCustomSelectValue('test-del-endpoint-select') || '/v1/webhooks/orders';
  const eventType = getCustomSelectValue('test-del-event-select') || 'order.created';
  const ep = st.endpoints.find((item) => item.path === endpointPath);
  return JSON.stringify(
    {
      id: `evt_test_${eventType.replace(/[^a-z0-9]+/gi, '_')}`,
      event: eventType,
      endpoint: endpointPath,
      region: ep?.region ?? st.defaultRegion,
      workspace: st.workspaceName,
      test_mode: true
    },
    null,
    2
  );
}

function updateTestDeliveryPreview() {
  const pre = document.getElementById('test-del-preview');
  if (pre) pre.textContent = buildTestDeliveryPreviewJson();
}

export function openTestDeliveryDrawer() {
  const dlg = document.getElementById('test-delivery-drawer') as HTMLDialogElement | null;
  if (!dlg) return;
  updateTestDeliveryPreview();
  dlg.showModal();
}

export function openRegionDetailDrawer(regionId: string) {
  const dlg = document.getElementById('region-detail-drawer') as HTMLDialogElement | null;
  if (!dlg) return;
  const region = EDGE_REGIONS.find((r) => r.region === regionId) ?? EDGE_REGIONS[0];
  const routed = getState().endpoints.filter((e) => e.region === region.region);

  const titleEl = document.getElementById('region-detail-title');
  const subEl = document.getElementById('region-detail-sub');
  const bodyEl = document.getElementById('region-detail-body');
  const metaEl = document.getElementById('region-detail-meta');

  if (titleEl) titleEl.textContent = region.region;
  if (subEl) subEl.textContent = `${region.city} edge cluster · ${region.sharePct}% of workspace volume`;
  if (metaEl) metaEl.textContent = `${region.status} · ${routed.length} routed endpoint${routed.length === 1 ? '' : 's'}`;

  if (bodyEl) {
    const medW = Math.min(88, Math.round((region.medianMs / 160) * 100));
    const p95L = Math.min(94, Math.round((region.p95Ms / 160) * 100));
    const epRows =
      routed.length > 0
        ? routed
            .map(
              (ep) => `
          <div class="event-row" style="justify-content:space-between; gap:10px;">
            <span class="endpoint-path">${esc(ep.path)}</span>
            ${rowIconButtonHtml({
              icon: 'eye',
              label: `Inspect ${ep.path}`,
              title: 'Inspect endpoint',
              attrs: { 'data-region-ep-inspect': ep.id }
            })}
          </div>`
            )
            .join('')
        : '<div class="event-row"><span class="muted-cell">No workspace endpoints pinned to this region.</span></div>';

    bodyEl.innerHTML = `
      <div class="two-col-equal">
        <div class="panel panel-pad">
          <div class="field-hint">Median (p50)</div>
          <div style="margin-top:6px; font-weight:600; font-size:20px; font-variant-numeric:tabular-nums;">${region.medianMs} ms</div>
        </div>
        <div class="panel panel-pad">
          <div class="field-hint">Tail latency (p95)</div>
          <div style="margin-top:6px; font-weight:600; font-size:20px; font-variant-numeric:tabular-nums;">${region.p95Ms} ms</div>
        </div>
      </div>

      <div class="panel panel-pad">
        <div class="panel-head">
          <span class="field-label">Latency headroom</span>
          <span class="status-text ${region.status === 'Degraded' ? 'degraded' : 'active'}"><span>${esc(region.status)}</span></span>
        </div>
        <div class="dist-track" aria-hidden="true">
          <div class="dist-fill" style="width:${medW}%;"></div>
          <div class="dist-marker" style="left:${p95L}%;"></div>
        </div>
        <div class="dist-legend">
          <span class="legend-left">p50: ${region.medianMs} ms</span>
          <span class="legend-right"><span class="legend-swatch" aria-hidden="true"></span><span>p95: ${region.p95Ms} ms</span></span>
        </div>
      </div>

      <div class="field">
        <div class="field-head">
          <span class="field-label">Routed endpoints</span>
          <span class="field-hint">${routed.length} active</span>
        </div>
        <div class="events-box">${epRows}</div>
      </div>
    `;

    for (const btn of bodyEl.querySelectorAll<HTMLButtonElement>('[data-region-ep-inspect]')) {
      btn.addEventListener('click', () => {
        const epId = btn.dataset.regionEpInspect || '';
        dlg.close();
        openEndpointDetailDrawer(epId);
      });
    }
  }

  dlg.showModal();
}

export function openTokenExportDrawer(focusToken?: string) {
  const dlg = document.getElementById('token-export-drawer') as HTMLDialogElement | null;
  if (!dlg) return;

  const titleEl = document.getElementById('token-export-title');
  const bodyEl = document.getElementById('token-export-body');

  if (titleEl) titleEl.textContent = focusToken ? `Token ${focusToken}` : 'Export Tokens';

  if (bodyEl) {
    const activeVal = focusToken
      ? getComputedStyle(document.documentElement).getPropertyValue(focusToken).trim() || 'var(' + focusToken + ')'
      : '';
    const focusedBlock = focusToken
      ? `
      <div class="panel panel-pad">
        <div class="field-head">
          <span class="field-label">Active token value</span>
          ${rowIconButtonHtml({
            icon: 'copy',
            label: `Copy var(${focusToken})`,
            title: 'Copy CSS var',
            attrs: { 'data-copy-text': `var(${focusToken})` }
          })}
        </div>
        <div style="margin-top:8px; display:flex; align-items:center; justify-content:space-between; gap:12px;">
          <span class="inline-code">${esc(focusToken)}</span>
          <span class="endpoint-path">${esc(activeVal)}</span>
        </div>
      </div>`
      : '';

    bodyEl.innerHTML = `
      ${focusedBlock}
      <div class="field">
        <div class="field-head">
          <span class="field-label">CSS variable bundle</span>
          <span class="field-hint">4px / 6px / 8px radius scale</span>
        </div>
        <pre id="token-export-pre" class="code-block">${esc(KARSA_TOKEN_CSS_SNIPPET)}</pre>
      </div>
    `;
  }

  dlg.dataset.exportCss = KARSA_TOKEN_CSS_SNIPPET;
  dlg.showModal();
}

export function openApiKeyDetailDrawer(keyId: string) {
  const dlg = document.getElementById('apikey-detail-drawer') as HTMLDialogElement | null;
  const item = getState().apiKeys.find((k) => k.id === keyId);
  if (!dlg || !item) return;

  dlg.dataset.keyId = item.id;
  dlg.dataset.keyName = item.name;
  const titleEl = document.getElementById('apikey-detail-title');
  const subEl = document.getElementById('apikey-detail-sub');
  const bodyEl = document.getElementById('apikey-detail-body');

  if (titleEl) titleEl.textContent = item.name;
  if (subEl) subEl.textContent = `Prefix ${item.prefix} · Created ${item.created}`;

  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="two-col-equal">
        <div class="panel panel-pad">
          <div class="field-hint">Credential state</div>
          <div style="margin-top:6px;" class="status-text active"><span>Active</span></div>
        </div>
        <div class="panel panel-pad">
          <div class="field-hint">Last used</div>
          <div style="margin-top:6px; font-weight:600;">${esc(item.lastUsed)}</div>
        </div>
      </div>

      <div class="field">
        <div class="field-head">
          <span class="field-label">Key prefix</span>
          ${rowIconButtonHtml({
            icon: 'copy',
            label: `Copy key prefix ${item.prefix}`,
            title: 'Copy prefix',
            attrs: { 'data-copy-text': item.prefix }
          })}
        </div>
        <input type="text" readonly class="input-control" style="font-family:var(--font-mono); font-size:12px; background:var(--surface-rail);" value="${esc(item.prefix)}" aria-label="API key prefix" />
      </div>

      <div class="field">
        <span class="field-label">Granted scopes</span>
        <div class="events-box">
          ${item.scope
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
            .map((s) => `<div class="event-row"><span class="endpoint-path">${esc(s)}</span></div>`)
            .join('')}
        </div>
      </div>
    `;
  }

  dlg.showModal();
}

export function openSettingsAuditDrawer() {
  const dlg = document.getElementById('settings-audit-drawer') as HTMLDialogElement | null;
  if (!dlg) return;

  const st = getState();
  const manifest = JSON.stringify(
    {
      workspaceName: st.workspaceName,
      defaultRegion: st.defaultRegion,
      autoRetry: st.autoRetry,
      strictTls: st.strictTls,
      themeChoice: getStoredThemeChoice(),
      endpointCount: st.endpoints.length,
      deliveryCount: st.deliveries.length,
      apiKeyCount: st.apiKeys.length
    },
    null,
    2
  );

  dlg.dataset.manifestJson = manifest;
  const bodyEl = document.getElementById('settings-audit-body');
  if (bodyEl) {
    bodyEl.innerHTML = `
      <div class="two-col-equal">
        <div class="panel panel-pad">
          <div class="field-hint">Default region</div>
          <div style="margin-top:6px; font-weight:600;" class="endpoint-path">${esc(st.defaultRegion)}</div>
        </div>
        <div class="panel panel-pad">
          <div class="field-hint">Color scheme</div>
          <div style="margin-top:6px; font-weight:600;">${esc(getStoredThemeChoice())}</div>
        </div>
      </div>

      <div class="field">
        <div class="field-head">
          <span class="field-label">Active configuration JSON</span>
          <span class="field-hint">Read-only snapshot</span>
        </div>
        <pre class="code-block">${esc(manifest)}</pre>
      </div>
    `;
  }

  dlg.showModal();
}

function renderCommandPaletteResults(query: string) {
  const container = document.getElementById('cmd-palette-results');
  if (!container) return;

  const q = query.trim().toLowerCase();
  const routes = [
    { label: 'Go to Overview', sub: 'Request volume & latency dashboard', action: 'route', target: '/' },
    { label: 'Go to Endpoints', sub: 'Manage signed webhook destinations', action: 'route', target: '/endpoints' },
    { label: 'Go to Deliveries', sub: 'Inspect webhook payloads & retries', action: 'route', target: '/deliveries' },
    { label: 'Go to Analytics', sub: 'Edge latency by region', action: 'route', target: '/analytics' },
    { label: 'Go to Components', sub: 'Interactive specimen sheet', action: 'route', target: '/components' },
    { label: 'Go to Tokens', sub: 'Colors, radius scale, and typography', action: 'route', target: '/tokens' },
    { label: 'Go to API Keys', sub: 'Workspace credentials', action: 'route', target: '/api-keys' },
    { label: 'Go to Settings', sub: 'Workspace defaults & color scheme', action: 'route', target: '/settings' },
    { label: 'Action: New Endpoint', sub: 'Open floating endpoint drawer', action: 'new-ep', target: '' },
    { label: 'Theme: Light', sub: 'Pin light appearance', action: 'theme', target: 'light' },
    { label: 'Theme: Dark', sub: 'Pin dark appearance', action: 'theme', target: 'dark' },
    { label: 'Theme: System', sub: 'Follow OS preference', action: 'theme', target: 'system' }
  ];

  const epEntries = getState().endpoints.map((ep) => ({
    label: ep.path,
    sub: `${ep.status} · ${ep.region} · ${ep.p95Ms} ms`,
    action: 'ep-detail',
    target: ep.id
  }));

  const matches = [...routes, ...epEntries].filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.sub.toLowerCase().includes(q)
  );

  if (matches.length === 0) {
    container.innerHTML = `<div style="padding:18px; text-align:center; color:var(--ink-muted); font-size:13px;">No matching routes or endpoints.</div>`;
    return;
  }

  container.innerHTML = matches
    .slice(0, 9)
    .map(
      (item, idx) => `
      <button type="button" class="menu-item" data-cmd-action="${item.action}" data-cmd-target="${item.target}" data-cmd-idx="${idx}">
        <span style="font-weight:500;">${item.label}</span>
        <span class="field-hint">${item.sub}</span>
      </button>
    `
    )
    .join('');

  for (const btn of container.querySelectorAll<HTMLButtonElement>('[data-cmd-action]')) {
    btn.addEventListener('click', () => {
      const dlg = document.getElementById('command-palette-dialog') as HTMLDialogElement | null;
      dlg?.close();
      const action = btn.dataset.cmdAction;
      const target = btn.dataset.cmdTarget || '';
      if (action === 'route') void navigateInstant(target);
      if (action === 'new-ep') openNewEndpointDrawer();
      if (action === 'ep-detail') openEndpointDetailDrawer(target);
      if (action === 'theme') setThemeChoice(target as ThemeChoice);
    });
  }
}

export function openCommandPalette() {
  const dlg = document.getElementById('command-palette-dialog') as HTMLDialogElement | null;
  const input = document.getElementById('cmd-palette-input') as HTMLInputElement | null;
  if (!dlg || !input) return;
  input.value = '';
  renderCommandPaletteResults('');
  dlg.showModal();
  input.focus();
}

export function syncTabIndicators(animate = true) {
  for (const bar of document.querySelectorAll<HTMLElement>('.tabs-bar[role="tablist"]')) {
    const activeTab = bar.querySelector<HTMLElement>('.tab-btn[aria-selected="true"]');
    let indicator = bar.querySelector<HTMLElement>('.tab-indicator');

    if (!activeTab) {
      if (indicator) indicator.style.opacity = '0';
      continue;
    }

    if (!indicator) {
      indicator = document.createElement('span');
      indicator.className = 'tab-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      bar.appendChild(indicator);
    }

    const firstInit = !bar.classList.contains('has-indicator');
    if (firstInit || !animate) {
      bar.classList.remove('has-indicator');
    }

    indicator.style.transform = `translateX(${activeTab.offsetLeft}px)`;
    indicator.style.width = `${activeTab.offsetWidth}px`;

    if (firstInit || !animate) {
      void indicator.offsetWidth;
      bar.classList.add('has-indicator');
    }
  }
}

export function syncShellState() {
  const st = getState();
  const shell = document.getElementById('app-shell');
  const collapseBtn = document.getElementById('sidebar-collapse-btn');
  const resizeHandle = document.getElementById('sidebar-resize-handle');
  const width = Math.min(340, Math.max(188, Math.round(st.sidebarWidth || 236)));
  if (shell) {
    shell.dataset.collapsed = st.sidebarCollapsed ? 'true' : 'false';
    shell.style.setProperty('--sidebar-width', `${width}px`);
  }
  collapseBtn?.setAttribute('aria-expanded', st.sidebarCollapsed ? 'false' : 'true');
  resizeHandle?.setAttribute('aria-valuenow', String(width));

  for (const el of document.querySelectorAll<HTMLElement>('[data-workspace-name]')) {
    el.textContent = st.workspaceName;
  }
  for (const el of document.querySelectorAll<HTMLElement>('[data-account-name]')) {
    el.textContent = st.accountName;
  }
}

export function initStandaloneUI() {
  syncThemeIndicators();

  darkMedia.addEventListener('change', syncThemeIndicators);
  window.addEventListener('storage', (e) => {
    if (e.key === THEME_STORAGE_KEY) syncThemeIndicators();
  });

  // Invoker commands fallback for browsers without HTMLButtonElement.prototype.commandForElement
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', (event) => {
      const btn = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button[command][commandfor]') : null;
      if (!btn) return;
      const target = document.getElementById(btn.getAttribute('commandfor') || '');
      if (!target) return;
      const cmd = btn.getAttribute('command');
      if (cmd === 'show-modal' && target instanceof HTMLDialogElement) {
        target.showModal();
      } else if (cmd === 'close' && target instanceof HTMLDialogElement) {
        target.close();
      } else if (cmd === 'toggle-popover') {
        target.togglePopover({ source: btn } as ShowPopoverOptions);
      }
    });
  }

  // Fallback light-dismiss for <dialog closedby="any">
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const outside = (e: PointerEvent, dlg: HTMLDialogElement) => {
      const r = dlg.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    for (const dlg of document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dlg.addEventListener('pointerdown', (e) => {
        pressedOutside = outside(e, dlg);
      });
      dlg.addEventListener('pointerup', (e) => {
        if (pressedOutside && outside(e, dlg)) dlg.close();
      });
    }
  }

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const themeBtn = target.closest<HTMLElement>('[data-theme-choice]');
    if (!themeBtn) return;
    const choice = themeBtn.dataset.themeChoice as ThemeChoice;
    setThemeChoice(choice);
    const accountPopover = document.getElementById('account-menu-popover');
    if (accountPopover?.matches(':popover-open')) {
      accountPopover.hidePopover();
    }
  });
}

export function initGlobalUI() {
  initStandaloneUI();
  syncShellState();
  bindCustomSelectsAndMenus(document);

  subscribe(syncShellState);

  window.addEventListener('resize', () => syncTabIndicators(false));
  document.fonts?.ready?.then(() => syncTabIndicators(false));

  // Always clear stale dialog.returnValue on close
  for (const dlg of document.querySelectorAll<HTMLDialogElement>('dialog')) {
    dlg.addEventListener('close', () => {
      if (dlg.id === 'confirm-dialog' && confirmResolve) {
        const confirmed = dlg.returnValue === 'confirm';
        const fn = confirmResolve;
        confirmResolve = null;
        fn(confirmed);
      }
      dlg.returnValue = '';
      if (dlg.id === 'mobile-nav-dialog') {
        document.getElementById('mobile-menu-trigger')?.setAttribute('aria-expanded', 'false');
      }
    });
  }

  document.getElementById('mobile-menu-trigger')?.addEventListener('click', () => {
    document.getElementById('mobile-menu-trigger')?.setAttribute('aria-expanded', 'true');
  });

  // Sidebar collapse & drag resize
  document.getElementById('sidebar-collapse-btn')?.addEventListener('click', () => {
    updateSettings({ sidebarCollapsed: !getState().sidebarCollapsed });
    window.setTimeout(() => syncTabIndicators(false), 180);
  });

  const resizeHandle = document.getElementById('sidebar-resize-handle');
  const shellEl = document.getElementById('app-shell');
  if (resizeHandle && shellEl) {
    let dragging = false;
    let startX = 0;
    let startWidth = getState().sidebarWidth || 236;
    let currentWidth = startWidth;

    const applyWidth = (w: number) => {
      currentWidth = Math.min(340, Math.max(188, Math.round(w)));
      shellEl.style.setProperty('--sidebar-width', `${currentWidth}px`);
      resizeHandle.setAttribute('aria-valuenow', String(currentWidth));
    };

    resizeHandle.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || shellEl.dataset.collapsed === 'true') return;
      e.preventDefault();
      dragging = true;
      startX = e.clientX;
      startWidth = getState().sidebarWidth || 236;
      currentWidth = startWidth;
      shellEl.dataset.resizing = 'true';
      document.body.style.userSelect = 'none';
      document.body.style.cursor = 'col-resize';
      resizeHandle.setPointerCapture(e.pointerId);
    });

    resizeHandle.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      applyWidth(startWidth + (e.clientX - startX));
    });

    const endResize = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      delete shellEl.dataset.resizing;
      document.body.style.userSelect = '';
      document.body.style.cursor = '';
      if (resizeHandle.hasPointerCapture(e.pointerId)) {
        resizeHandle.releasePointerCapture(e.pointerId);
      }
      updateSettings({ sidebarWidth: currentWidth });
      syncTabIndicators(false);
    };

    resizeHandle.addEventListener('pointerup', endResize);
    resizeHandle.addEventListener('pointercancel', endResize);

    resizeHandle.addEventListener('dblclick', () => {
      applyWidth(236);
      updateSettings({ sidebarWidth: 236 });
      syncTabIndicators(false);
    });

    resizeHandle.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        applyWidth((getState().sidebarWidth || 236) - 12);
        updateSettings({ sidebarWidth: currentWidth });
        syncTabIndicators(false);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        applyWidth((getState().sidebarWidth || 236) + 12);
        updateSettings({ sidebarWidth: currentWidth });
        syncTabIndicators(false);
      } else if (e.key === 'Home') {
        e.preventDefault();
        applyWidth(236);
        updateSettings({ sidebarWidth: 236 });
        syncTabIndicators(false);
      }
    });
  }

  // Account menu popover sync & actions
  const accountTrigger = document.getElementById('account-menu-trigger');
  const accountPopover = document.getElementById('account-menu-popover');
  accountPopover?.addEventListener('toggle', (e) => {
    const open = (e as ToggleEvent).newState === 'open';
    accountTrigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && accountTrigger && accountPopover) {
      positionPopoverFallback(accountTrigger, accountPopover);
    }
  });

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;

    const copyBtn = target.closest<HTMLElement>('[data-copy-text]');
    if (copyBtn) {
      const txt = copyBtn.dataset.copyText || '';
      markCopiedFeedback(copyBtn);
      void copyToClipboard(txt);
      return;
    }

    const newEpTrigger = target.closest('[data-open-new-endpoint]');
    if (newEpTrigger) {
      openNewEndpointDrawer();
    }
  });

  document.getElementById('reset-demo-btn')?.addEventListener('click', () => {
    resetDemoWorkspace();
    accountPopover?.hidePopover();
    showToast('Sample data restored', 'All endpoints and settings reset to default.');
  });

  // Command palette triggers, notifications, mobile theme toggle & shortcuts
  document.getElementById('cmd-palette-trigger')?.addEventListener('click', openCommandPalette);
  document.getElementById('mobile-cmd-trigger')?.addEventListener('click', openCommandPalette);

  document.getElementById('mobile-theme-cycle-btn')?.addEventListener('click', () => {
    const choice = getStoredThemeChoice();
    const effectiveDark = choice === 'dark' || (choice === 'system' && darkMedia.matches);
    setThemeChoice(effectiveDark ? 'light' : 'dark');
  });

  const notifPopover = document.getElementById('notif-popover') as HTMLElement | null;
  const notifTrigger = document.getElementById('notif-bell-trigger');
  notifPopover?.addEventListener('toggle', (e) => {
    const open = (e as ToggleEvent).newState === 'open';
    notifTrigger?.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open && notifTrigger) {
      positionPopoverFallback(notifTrigger, notifPopover);
    }
  });

  document.getElementById('notif-mark-read-btn')?.addEventListener('click', () => {
    for (const dot of document.querySelectorAll<HTMLElement>('[data-notif-dot]')) {
      dot.hidden = true;
    }
    notifPopover?.hidePopover();
    showToast('Notifications cleared', 'All alerts marked as read.');
  });

  for (const row of document.querySelectorAll<HTMLButtonElement>('[data-notif-route]')) {
    row.addEventListener('click', () => {
      const route = row.dataset.notifRoute || '/deliveries';
      notifPopover?.hidePopover();
      void navigateInstant(route);
    });
  }

  document.getElementById('cmd-palette-input')?.addEventListener('input', (e) => {
    renderCommandPaletteResults((e.target as HTMLInputElement).value);
  });

  document.addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openCommandPalette();
      return;
    }
    const activeTag = (document.activeElement as HTMLElement | null)?.tagName;
    const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
    if (e.key === '/' && !isTyping && !document.querySelector('dialog[open]')) {
      const filterInput = document.querySelector<HTMLInputElement>('[data-page-filter-input]');
      if (filterInput) {
        e.preventDefault();
        filterInput.focus();
      }
    }
  });

  // New Endpoint Floating Drawer Form Validation & Submission
  const newEpForm = document.getElementById('new-endpoint-form') as HTMLFormElement | null;
  const epUrlInput = document.getElementById('ep-url-input') as HTMLInputElement | null;
  const epUrlGroup = document.getElementById('ep-url-group');
  const epUrlErr = document.getElementById('ep-url-error');
  const epTimeoutInput = document.getElementById('ep-timeout-input') as HTMLInputElement | null;
  const epTimeoutErr = document.getElementById('ep-timeout-error');
  const epRetrySwitch = document.getElementById('new-ep-retry-switch');

  epRetrySwitch?.addEventListener('click', () => {
    const next = epRetrySwitch.getAttribute('aria-checked') !== 'true';
    epRetrySwitch.setAttribute('aria-checked', next ? 'true' : 'false');
  });

  const updateEventCount = () => {
    if (!newEpForm) return;
    const all = newEpForm.querySelectorAll<HTMLInputElement>('input[name="events"]');
    const checked = [...all].filter((el) => el.checked).length;
    const lbl = document.getElementById('ep-event-count');
    if (lbl) lbl.textContent = `${checked} of ${all.length} selected`;
  };
  newEpForm?.addEventListener('change', updateEventCount);

  const validateUrlField = (): boolean => {
    if (!epUrlInput || !epUrlGroup || !epUrlErr) return true;
    const val = epUrlInput.value.trim();
    let ok = true;
    let msg = '';
    if (!val) {
      ok = false;
      msg = 'Destination URL is required.';
    } else {
      try {
        const parsed = new URL(val);
        if (parsed.protocol !== 'https:') {
          ok = false;
          msg = 'Destination URL must use https://.';
        }
      } catch {
        ok = false;
        msg = 'Enter a valid URL (for example https://api.karsa.dev/v1/hook).';
      }
    }
    if (!ok) {
      epUrlInput.setAttribute('aria-invalid', 'true');
      epUrlGroup.setAttribute('data-invalid', 'true');
      epUrlErr.textContent = msg;
      epUrlErr.hidden = false;
    } else {
      epUrlInput.removeAttribute('aria-invalid');
      epUrlGroup.removeAttribute('data-invalid');
      epUrlErr.hidden = true;
    }
    return ok;
  };

  const validateTimeoutField = (): boolean => {
    if (!epTimeoutInput || !epTimeoutErr) return true;
    const n = Number(epTimeoutInput.value.trim());
    const ok = Number.isInteger(n) && n >= 1 && n <= 30;
    if (!ok) {
      epTimeoutInput.setAttribute('aria-invalid', 'true');
      epTimeoutErr.textContent = 'Max timeout is 30 seconds (enter 1 to 30).';
      epTimeoutErr.hidden = false;
    } else {
      epTimeoutInput.removeAttribute('aria-invalid');
      epTimeoutErr.hidden = true;
    }
    return ok;
  };

  epUrlInput?.addEventListener('blur', () => {
    if (epUrlInput.dataset.touched === 'true') validateUrlField();
  });
  epUrlInput?.addEventListener('input', () => {
    epUrlInput.dataset.touched = 'true';
    if (epUrlInput.getAttribute('aria-invalid') === 'true') validateUrlField();
  });

  epTimeoutInput?.addEventListener('blur', () => {
    if (epTimeoutInput.dataset.touched === 'true') validateTimeoutField();
  });
  epTimeoutInput?.addEventListener('input', () => {
    epTimeoutInput.dataset.touched = 'true';
    if (epTimeoutInput.getAttribute('aria-invalid') === 'true') validateTimeoutField();
  });

  document.getElementById('new-ep-reset-btn')?.addEventListener('click', () => {
    if (epUrlInput) epUrlInput.value = 'https://api.karsa.dev/v1/webhooks/checkout';
    if (epTimeoutInput) epTimeoutInput.value = '15';
    setCustomSelectValue('drawer-region-select', getState().defaultRegion);
    epRetrySwitch?.setAttribute('aria-checked', 'true');
    if (newEpForm) {
      const checks = newEpForm.querySelectorAll<HTMLInputElement>('input[name="events"]');
      checks.forEach((c, i) => {
        c.checked = i < 3;
      });
    }
    updateEventCount();
    clearNewEndpointErrors();
  });

  newEpForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const validUrl = validateUrlField();
    const validTimeout = validateTimeoutField();
    if (!validUrl) {
      epUrlInput?.focus();
      return;
    }
    if (!validTimeout) {
      epTimeoutInput?.focus();
      return;
    }
    const events = [...newEpForm.querySelectorAll<HTMLInputElement>('input[name="events"]:checked')].map(
      (c) => c.value
    );
    const created = addEndpoint({
      url: epUrlInput?.value.trim() || 'https://api.karsa.dev/v1/webhooks/custom',
      region: getCustomSelectValue('drawer-region-select') || 'eu-west-1',
      timeoutSec: Number(epTimeoutInput?.value.trim() || '15'),
      autoRetry: epRetrySwitch?.getAttribute('aria-checked') === 'true',
      events: events.length > 0 ? events : ['order.created']
    });
    (document.getElementById('new-endpoint-drawer') as HTMLDialogElement | null)?.close();
    showToast('Endpoint created', `${created.path} routed to ${created.region}.`, () => {
      removeEndpoint(created.id);
    });
  });

  // Endpoint Detail Drawer actions
  document.getElementById('detail-ep-toggle-status-btn')?.addEventListener('click', () => {
    const dlg = document.getElementById('endpoint-detail-drawer') as HTMLDialogElement | null;
    const id = dlg?.dataset.endpointId;
    if (!id) return;
    const ep = getState().endpoints.find((item) => item.id === id);
    if (!ep) return;
    const next = ep.status === 'Paused' ? 'Active' : 'Paused';
    updateEndpointStatus(id, next);
    openEndpointDetailDrawer(id);
    showToast(`Endpoint ${next.toLowerCase()}`, ep.path);
  });

  document.getElementById('detail-ep-delete-btn')?.addEventListener('click', async () => {
    const dlg = document.getElementById('endpoint-detail-drawer') as HTMLDialogElement | null;
    const id = dlg?.dataset.endpointId;
    if (!id) return;
    const ep = getState().endpoints.find((item) => item.id === id);
    if (!ep) return;
    const ok = await askConfirm(
      'Delete endpoint?',
      `${ep.path} will stop receiving signed events immediately.`
    );
    if (!ok) return;
    const removed = removeEndpoint(id);
    dlg?.close();
    if (removed) {
      showToast('Endpoint deleted', removed.path, () => restoreEndpoint(removed));
    }
  });

  // Delivery Inspector Redeliver action
  document.getElementById('delivery-redeliver-btn')?.addEventListener('click', () => {
    const dlg = document.getElementById('delivery-detail-drawer') as HTMLDialogElement | null;
    const id = dlg?.dataset.deliveryId;
    if (!id) return;
    redeliverItem(id);
    openDeliveryDrawer(id);
    showToast('Payload redelivered', 'Upstream responded with HTTP 200 OK.');
  });

  // Create API Key Drawer
  const newKeyForm = document.getElementById('new-apikey-form') as HTMLFormElement | null;
  newKeyForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('key-name-input') as HTMLInputElement | null;
    const err = document.getElementById('key-name-error');
    const name = input?.value.trim() || '';
    if (!name) {
      if (input && err) {
        input.setAttribute('aria-invalid', 'true');
        err.textContent = 'Enter a descriptive key label.';
        err.hidden = false;
        input.focus();
      }
      return;
    }
    const scope = getCustomSelectValue('new-key-scope-select') || 'endpoints:write, deliveries:read';
    const created = addApiKey(name, scope);
    (document.getElementById('new-apikey-drawer') as HTMLDialogElement | null)?.close();
    showToast('API key created', `${created.name} (${created.prefix})`);
  });

  // Send Test Event Drawer
  window.addEventListener('karsa:select-change', (ev) => {
    const detail = (ev as CustomEvent).detail;
    if (detail?.id === 'test-del-endpoint-select' || detail?.id === 'test-del-event-select') {
      updateTestDeliveryPreview();
    }
  });

  document.getElementById('test-delivery-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const st = getState();
    const endpointPath =
      getCustomSelectValue('test-del-endpoint-select') || st.endpoints[0]?.path || '/v1/webhooks/orders';
    const event = getCustomSelectValue('test-del-event-select') || 'order.created';
    const region = st.endpoints.find((item) => item.path === endpointPath)?.region ?? st.defaultRegion;
    const created = addDelivery({ endpointPath, event, region });
    (document.getElementById('test-delivery-drawer') as HTMLDialogElement | null)?.close();
    showToast('Test event delivered', `${created.event} -> ${created.endpointPath} (HTTP ${created.httpCode})`);
  });

  // Token Export Drawer copy button
  document.getElementById('token-export-copy-btn')?.addEventListener('click', () => {
    const dlg = document.getElementById('token-export-drawer') as HTMLDialogElement | null;
    const cssText = dlg?.dataset.exportCss || KARSA_TOKEN_CSS_SNIPPET;
    copyToClipboard(cssText, 'CSS tokens copied');
  });

  // API Key Detail Drawer revoke button
  document.getElementById('apikey-detail-revoke-btn')?.addEventListener('click', async () => {
    const dlg = document.getElementById('apikey-detail-drawer') as HTMLDialogElement | null;
    const id = dlg?.dataset.keyId;
    const name = dlg?.dataset.keyName || 'API key';
    if (!id) return;
    const ok = await askConfirm('Revoke API key?', `"${name}" will immediately stop authenticating requests.`, 'Revoke');
    if (!ok) return;
    revokeApiKey(id);
    dlg?.close();
    showToast('API key revoked', name);
  });

  // Settings Manifest Drawer copy button
  document.getElementById('settings-manifest-copy-btn')?.addEventListener('click', () => {
    const dlg = document.getElementById('settings-audit-drawer') as HTMLDialogElement | null;
    const jsonText = dlg?.dataset.manifestJson;
    if (jsonText) copyToClipboard(jsonText, 'Workspace manifest copied');
  });
}
