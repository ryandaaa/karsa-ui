export type RowIconName = 'eye' | 'braces' | 'copy' | 'trash';

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const SVG_MAP: Record<RowIconName, string> = {
  eye: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M1.75 8s2.25-4.25 6.25-4.25S14.25 8 14.25 8 12 12.25 8 12.25 1.75 8 1.75 8Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/>
    <circle cx="8" cy="8" r="1.85" stroke="currentColor" stroke-width="1.5"/>
  </svg>`,
  braces: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M5.75 2.75C4.7 2.75 4.25 3.35 4.25 4.25v2.2c0 .75-.45 1.25-1.15 1.55.7.3 1.15.8 1.15 1.55v2.2c0 .9.45 1.5 1.5 1.5M10.25 2.75c1.05 0 1.5.6 1.5 1.5v2.2c0 .75.45 1.25 1.15 1.55-.7.3-1.15.8-1.15 1.55v2.2c0 .9-.45 1.5-1.5 1.5" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  copy: `<svg class="row-icon-default" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <rect x="5.5" y="5.5" width="7.75" height="7.75" rx="1.5" stroke="currentColor" stroke-width="1.5"/>
    <path d="M3.75 10.5H3.5a1.5 1.5 0 0 1-1.5-1.5V3.5A1.5 1.5 0 0 1 3.5 2H9a1.5 1.5 0 0 1 1.5 1.5v.25" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/>
  </svg>
  <svg class="row-icon-check" width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M3.25 8.5 6.4 11.65 12.75 4.75" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
  trash: `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
    <path d="M2.75 4.5h10.5M6 4.5V3.1a.9.9 0 0 1 .9-.9h2.2a.9.9 0 0 1 .9.9v1.4M12.25 4.5l-.6 8.1a1.2 1.2 0 0 1-1.2 1.15H5.55a1.2 1.2 0 0 1-1.2-1.15l-.6-8.1" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`
};

export function rowIconSvgHtml(name: RowIconName): string {
  return SVG_MAP[name];
}

export interface RowIconBtnOptions {
  icon: RowIconName;
  label: string;
  title?: string;
  danger?: boolean;
  attrs?: Record<string, string>;
}

/** Build a borderless icon-only table/row action button string for dynamic DOM views. */
export function rowIconButtonHtml({ icon, label, title, danger, attrs = {} }: RowIconBtnOptions): string {
  const cls = danger ? 'row-icon-btn is-danger' : 'row-icon-btn';
  const attrPairs = Object.entries(attrs)
    .map(([k, v]) => ` ${k}="${escapeHtml(v)}"`)
    .join('');
  const tip = title ?? label;
  return `<button type="button" class="${cls}" aria-label="${escapeHtml(label)}" title="${escapeHtml(tip)}"${attrPairs}>${SVG_MAP[icon]}</button>`;
}
