<div align="center">

<h1>karsa-ui</h1>

<p>Webhook routing telemetry console and design system built with static Astro, instant prefetch navigation, and top-layer native dialogs.</p>

<p>
  <a href="https://karsa.ryanda.my.id">Live Console</a>
  ·
  <a href="#routes">Routes</a>
  ·
  <a href="#development">Development</a>
  ·
  <a href="#deployment">Deployment</a>
</p>

<br />

<img src="./docs/preview-light.png" alt="Karsa Console overview in light mode" width="900" />

</div>

---

## Overview

`karsa-ui` implements an operational webhook console (`Overview`, `Endpoints`, `Deliveries`, `Analytics`, `API Keys`, `Settings`) paired with an interactive UI specification and token reference (`Components`, `Tokens`). State persists locally in `localStorage` so creating endpoints, sending test deliveries, revoking API keys, toggling delivery settings, switching themes, and resizing the left sidebar remain interactive across routes without a backend.

## Highlights

- **Instant SPA swaps:** Prefetches static HTML routes and swaps page contents at `0ms` while preserving sidebar scroll position and global controls (`src/scripts/router.ts`).
- **Motion discipline:** Route switches and table filter updates render immediately (`0ms`), while tab indicator underlines glide cleanly (`180ms`) and toasts include an entry transition with a live `4.5s` countdown progress bar.
- **Native top-layer surfaces:** Inspect drawers, endpoint forms, confirmation prompts, and notification popovers use native `<dialog>` and `popover` APIs without mid-close geometry flicker (`src/components/Drawers.astro`).
- **Resizable navigation rail:** Desktop left sidebar supports pointer drag resizing (`188px` to `340px`), keyboard adjustments (`ArrowLeft`, `ArrowRight`, `Home`), double-click reset (`236px`), and persisted width (`src/scripts/ui.ts`, `src/scripts/store.ts`).
- **Borderless row actions:** Repeating table row actions render as lightweight icon-only buttons (`Eye`, `Braces`, `Copy` with check feedback, `Trash`) with accessible labels and tooltips (`src/lib/icons.ts`, `src/components/RowIconButton.astro`).
- **Light and Dark schemes:** Self-hosted `Onest Variable` and `JetBrains Mono Variable` fonts paired with `light-dark()` semantic tokens in `src/styles/tokens.css`.

<details>
<summary>Dark mode preview</summary>

<br />

<img src="./docs/preview-dark.png" alt="Karsa Console overview in dark mode" width="900" />

</details>

## Routes

| Route | Purpose |
| :--- | :--- |
| `/` | Throughput and retry telemetry chart, response latency distribution, delivery switches, filterable endpoint summary, and interactive **Live payload probe**. |
| `/endpoints` | Tabbed endpoint status directory (`All`, `Active`, `Degraded`, `Paused`), region filter, inspect drawer, and new endpoint creation form. |
| `/deliveries` | Webhook delivery attempts log with outcome tabs, payload JSON inspector drawer, and redeliver simulation. |
| `/analytics` | Edge cluster latency summary cards (`eu-west-1`, `us-east-1`, `ap-southeast-1`) and region inspector drawer. |
| `/components` | Live interactive catalog covering buttons, input validation, switches, checkboxes, sliding tabs, and state views. |
| `/tokens` | Color tokens, radius scale, typography specimens, and CSS variable export drawer. |
| `/api-keys` | Workspace credential table with key inspection, prefix copy feedback, confirmation-gated revocation, and key creation. |
| `/settings` | Workspace configuration form, theme selection, demo data reset, and JSON workspace manifest drawer. |

## Project Structure

```text
karsa-ui/
├── astro.config.mjs            # Static build and link prefetch settings
├── wrangler.jsonc              # Cloudflare Workers static assets & custom domain config
├── public/
│   └── avatar-ryanda.jpg
├── docs/
│   ├── preview-light.png
│   └── preview-dark.png
└── src/
    ├── components/             # CustomSelect, Drawers, MobileHeader, RowIconButton, Sidebar, StatusText, Switch, TopBar
    ├── data/karsaData.ts       # Seeded endpoints, deliveries, edge metrics, and timeframe series
    ├── layouts/AppLayout.astro
    ├── lib/icons.ts            # Shared SVG icon templates and row button HTML builder
    ├── pages/                  # Static route entrypoints
    ├── scripts/                # Reactive store, global UI handlers, page controllers, instant router
    └── styles/                 # Design tokens and layout styles
```

## Development

Requires Node.js and npm:

```bash
npm install
npm run dev
```

Build static assets into `dist/`:

```bash
npm run build
npm run preview
```

## Deployment

Configured for static asset deployment via Wrangler on Cloudflare Workers (`wrangler.jsonc`), mapped to `karsa.ryanda.my.id`:

```bash
npm run build
wrangler deploy
```
