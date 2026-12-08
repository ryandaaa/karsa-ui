export type EndpointStatus = 'Active' | 'Degraded' | 'Paused';

export interface EndpointItem {
  id: string;
  path: string;
  url: string;
  status: EndpointStatus;
  region: string;
  p95Ms: number;
  volume24h: number;
  lastTriggered: string;
  timeoutSec: number;
  autoRetry: boolean;
  secretMasked: string;
  events: string[];
}

export interface DeliveryItem {
  id: string;
  endpointPath: string;
  event: string;
  status: 'Active' | 'Degraded' | 'Paused';
  statusLabel: 'Delivered' | 'Retrying' | 'Timed out';
  httpCode: number;
  durationMs: number;
  region: string;
  timestamp: string;
  payload: Record<string, unknown>;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  prefix: string;
  scope: string;
  created: string;
  lastUsed: string;
}

export interface SeriesPoint {
  date: string;
  requests: number;
  avg7d: number;
  retries: number;
  p95Ms: number;
}

export interface TimeframeSeries {
  key: '7D' | '30D' | '90D';
  periodLabel: string;
  comparisonLabel: string;
  total: number;
  delta: string;
  medianMs: number;
  p95Ms: number;
  yMax: number;
  yTicks: string[];
  xTicks: string[];
  peakIndex: number;
  points: SeriesPoint[];
}

export const INITIAL_ENDPOINTS: EndpointItem[] = [
  {
    id: 'ep-orders',
    path: '/v1/webhooks/orders',
    url: 'https://api.karsa.dev/v1/webhooks/orders',
    status: 'Active',
    region: 'eu-west-1',
    p95Ms: 42,
    volume24h: 54210,
    lastTriggered: '2m ago',
    timeoutSec: 15,
    autoRetry: true,
    secretMasked: 'whsec_9f2a8c4e71b0...e42d',
    events: ['order.created', 'order.refunded', 'invoice.failed']
  },
  {
    id: 'ep-auth',
    path: '/v1/auth/session',
    url: 'https://api.karsa.dev/v1/auth/session',
    status: 'Active',
    region: 'us-east-1',
    p95Ms: 39,
    volume24h: 48920,
    lastTriggered: '5m ago',
    timeoutSec: 10,
    autoRetry: true,
    secretMasked: 'whsec_4b19d20a8e31...90c1',
    events: ['session.issued', 'session.revoked']
  },
  {
    id: 'ep-billing',
    path: '/v1/billing/invoices',
    url: 'https://api.karsa.dev/v1/billing/invoices',
    status: 'Degraded',
    region: 'ap-southeast-1',
    p95Ms: 118,
    volume24h: 24180,
    lastTriggered: '14m ago',
    timeoutSec: 30,
    autoRetry: true,
    secretMasked: 'whsec_7e30f9a21c44...18ab',
    events: ['invoice.paid', 'invoice.failed']
  },
  {
    id: 'ep-ingest',
    path: '/v1/events/ingest',
    url: 'https://api.karsa.dev/v1/events/ingest',
    status: 'Paused',
    region: 'eu-west-1',
    p95Ms: 64,
    volume24h: 15580,
    lastTriggered: '1h ago',
    timeoutSec: 20,
    autoRetry: false,
    secretMasked: 'whsec_2c81ab770d91...5f3e',
    events: ['customer.deleted', 'order.created']
  }
];

export const INITIAL_DELIVERIES: DeliveryItem[] = [
  {
    id: 'del-9821',
    endpointPath: '/v1/webhooks/orders',
    event: 'order.created',
    status: 'Active',
    statusLabel: 'Delivered',
    httpCode: 200,
    durationMs: 38,
    region: 'eu-west-1',
    timestamp: '2m ago',
    payload: {
      id: 'evt_01JFK82X9B',
      type: 'order.created',
      created_at: '2026-12-07T14:25:10Z',
      data: { order_id: 'ord_48291', currency: 'USD', amount_cents: 12900 }
    }
  },
  {
    id: 'del-9820',
    endpointPath: '/v1/billing/invoices',
    event: 'invoice.failed',
    status: 'Degraded',
    statusLabel: 'Timed out',
    httpCode: 504,
    durationMs: 3012,
    region: 'ap-southeast-1',
    timestamp: '14m ago',
    payload: {
      id: 'evt_01JFK7V11A',
      type: 'invoice.failed',
      attempt: 3,
      error: 'TLS handshake timeout after 3000ms',
      data: { invoice_id: 'inv_9012', retry_scheduled: true }
    }
  },
  {
    id: 'del-9819',
    endpointPath: '/v1/auth/session',
    event: 'session.issued',
    status: 'Active',
    statusLabel: 'Delivered',
    httpCode: 200,
    durationMs: 34,
    region: 'us-east-1',
    timestamp: '19m ago',
    payload: {
      id: 'evt_01JFK7R82C',
      type: 'session.issued',
      created_at: '2026-12-07T14:08:02Z',
      data: { workspace_id: 'ws_karsa_core', method: 'passkey' }
    }
  },
  {
    id: 'del-9818',
    endpointPath: '/v1/events/ingest',
    event: 'customer.deleted',
    status: 'Paused',
    statusLabel: 'Retrying',
    httpCode: 429,
    durationMs: 64,
    region: 'eu-west-1',
    timestamp: '1h ago',
    payload: {
      id: 'evt_01JFK6M04Z',
      type: 'customer.deleted',
      attempt: 1,
      status: 'paused_by_workspace_policy'
    }
  }
];

export const INITIAL_API_KEYS: ApiKeyItem[] = [
  {
    id: 'key-prod',
    name: 'Production ingest runner',
    prefix: 'krs_live_8a91...4f02',
    scope: 'endpoints:write, deliveries:read',
    created: 'Nov 12, 2026',
    lastUsed: '2m ago'
  },
  {
    id: 'key-ci',
    name: 'CI schema verifier',
    prefix: 'krs_live_3c12...91b7',
    scope: 'endpoints:read',
    created: 'Nov 24, 2026',
    lastUsed: '4h ago'
  },
  {
    id: 'key-staging',
    name: 'Staging webhook relay',
    prefix: 'krs_test_5d44...02e8',
    scope: 'all:sandbox',
    created: 'Dec 1, 2026',
    lastUsed: '1d ago'
  }
];

export const TIMEFRAME_DATA: Record<'7D' | '30D' | '90D', TimeframeSeries> = {
  '7D': {
    key: '7D',
    periodLabel: 'Last 7 days',
    comparisonLabel: 'vs prior 7d',
    total: 36420,
    delta: '+4.2%',
    medianMs: 41,
    p95Ms: 96,
    yMax: 6500,
    yTicks: ['6.5k', '4.3k', '2.1k', '0'],
    xTicks: ['Dec 1', 'Dec 2', 'Dec 4', 'Dec 5', 'Dec 7'],
    peakIndex: 4,
    points: [
      { date: 'Dec 1', requests: 4680, avg7d: 4410, retries: 290, p95Ms: 43 },
      { date: 'Dec 2', requests: 4920, avg7d: 4540, retries: 340, p95Ms: 41 },
      { date: 'Dec 3', requests: 4510, avg7d: 4600, retries: 510, p95Ms: 45 },
      { date: 'Dec 4', requests: 5280, avg7d: 4790, retries: 310, p95Ms: 39 },
      { date: 'Dec 5', requests: 5890, avg7d: 5020, retries: 260, p95Ms: 38 },
      { date: 'Dec 6', requests: 5440, avg7d: 5190, retries: 410, p95Ms: 42 },
      { date: 'Dec 7', requests: 5700, avg7d: 5340, retries: 280, p95Ms: 40 }
    ]
  },
  '30D': {
    key: '30D',
    periodLabel: 'Last 30 days',
    comparisonLabel: 'vs prior 30d',
    total: 142890,
    delta: '+8.4%',
    medianMs: 48,
    p95Ms: 112,
    yMax: 6000,
    yTicks: ['6k', '4k', '2k', '0'],
    xTicks: ['Nov 1', 'Nov 8', 'Nov 15', 'Nov 22', 'Nov 30'],
    peakIndex: 7,
    points: [
      { date: 'Nov 1', requests: 1680, avg7d: 1940, retries: 210, p95Ms: 52 },
      { date: 'Nov 4', requests: 2140, avg7d: 2180, retries: 260, p95Ms: 49 },
      { date: 'Nov 8', requests: 2890, avg7d: 2610, retries: 410, p95Ms: 47 },
      { date: 'Nov 11', requests: 3420, avg7d: 3090, retries: 520, p95Ms: 46 },
      { date: 'Nov 14', requests: 3860, avg7d: 3560, retries: 310, p95Ms: 44 },
      { date: 'Nov 16', requests: 4410, avg7d: 3920, retries: 390, p95Ms: 45 },
      { date: 'Nov 17', requests: 4980, avg7d: 4280, retries: 480, p95Ms: 43 },
      { date: 'Nov 18', requests: 5412, avg7d: 4780, retries: 420, p95Ms: 42 },
      { date: 'Nov 22', requests: 4520, avg7d: 4710, retries: 610, p95Ms: 49 },
      { date: 'Nov 26', requests: 4860, avg7d: 4840, retries: 320, p95Ms: 47 },
      { date: 'Nov 30', requests: 5180, avg7d: 4960, retries: 260, p95Ms: 46 }
    ]
  },
  '90D': {
    key: '90D',
    periodLabel: 'Last 90 days',
    comparisonLabel: 'vs prior 90d',
    total: 412640,
    delta: '+14.1%',
    medianMs: 51,
    p95Ms: 124,
    yMax: 6500,
    yTicks: ['6.5k', '4.3k', '2.1k', '0'],
    xTicks: ['Sep 10', 'Oct 1', 'Oct 22', 'Nov 12', 'Dec 7'],
    peakIndex: 6,
    points: [
      { date: 'Sep 10', requests: 2940, avg7d: 2810, retries: 240, p95Ms: 58 },
      { date: 'Sep 24', requests: 3480, avg7d: 3240, retries: 390, p95Ms: 55 },
      { date: 'Oct 8', requests: 3920, avg7d: 3690, retries: 310, p95Ms: 52 },
      { date: 'Oct 22', requests: 4410, avg7d: 4150, retries: 480, p95Ms: 51 },
      { date: 'Nov 5', requests: 4890, avg7d: 4580, retries: 360, p95Ms: 49 },
      { date: 'Nov 18', requests: 5412, avg7d: 4990, retries: 420, p95Ms: 42 },
      { date: 'Nov 28', requests: 5980, avg7d: 5360, retries: 540, p95Ms: 45 },
      { date: 'Dec 7', requests: 5620, avg7d: 5480, retries: 290, p95Ms: 44 }
    ]
  }
};

export const EDGE_REGIONS = [
  { region: 'eu-west-1', city: 'Dublin', medianMs: 38, p95Ms: 84, sharePct: 46, status: 'Active' as const },
  { region: 'us-east-1', city: 'Virginia', medianMs: 41, p95Ms: 92, sharePct: 35, status: 'Active' as const },
  { region: 'ap-southeast-1', city: 'Singapore', medianMs: 74, p95Ms: 148, sharePct: 19, status: 'Degraded' as const }
];

export const AVAILABLE_EVENTS = [
  { name: 'order.created', desc: 'Fired immediately when an order is confirmed.' },
  { name: 'order.refunded', desc: 'Fired on full or partial payment reversal.' },
  { name: 'invoice.failed', desc: 'Fired after the final scheduled billing retry.' },
  { name: 'customer.deleted', desc: 'Fired when a customer record is permanently purged.' }
];
