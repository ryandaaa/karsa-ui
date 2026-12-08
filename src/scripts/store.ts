import {
  INITIAL_API_KEYS,
  INITIAL_DELIVERIES,
  INITIAL_ENDPOINTS,
  type ApiKeyItem,
  type DeliveryItem,
  type EndpointItem,
  type EndpointStatus
} from '../data/karsaData';

export interface WorkspaceState {
  workspaceName: string;
  accountName: string;
  accountEmail: string;
  defaultRegion: string;
  autoRetry: boolean;
  strictTls: boolean;
  timeframe: '7D' | '30D' | '90D';
  sidebarCollapsed: boolean;
  sidebarWidth: number;
  endpoints: EndpointItem[];
  deliveries: DeliveryItem[];
  apiKeys: ApiKeyItem[];
}

const STORAGE_KEY = 'karsa-ui-state-v1';

const defaultState = (): WorkspaceState => ({
  workspaceName: 'Karsa',
  accountName: 'Ryanda',
  accountEmail: 'ryanda@karsa.dev',
  defaultRegion: 'eu-west-1',
  autoRetry: true,
  strictTls: false,
  timeframe: '30D',
  sidebarCollapsed: false,
  sidebarWidth: 236,
  endpoints: structuredClone(INITIAL_ENDPOINTS),
  deliveries: structuredClone(INITIAL_DELIVERIES),
  apiKeys: structuredClone(INITIAL_API_KEYS)
});

function loadState(): WorkspaceState {
  if (typeof window === 'undefined') return defaultState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaultState();
    const parsed = JSON.parse(raw) as Partial<WorkspaceState>;
    const rawW = typeof parsed.sidebarWidth === 'number' ? parsed.sidebarWidth : 236;
    const sidebarWidth = Math.min(340, Math.max(188, Math.round(rawW)));
    return {
      ...defaultState(),
      ...parsed,
      sidebarWidth,
      endpoints: Array.isArray(parsed.endpoints) ? parsed.endpoints : structuredClone(INITIAL_ENDPOINTS),
      deliveries: Array.isArray(parsed.deliveries) ? parsed.deliveries : structuredClone(INITIAL_DELIVERIES),
      apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : structuredClone(INITIAL_API_KEYS)
    };
  } catch {
    return defaultState();
  }
}

let state: WorkspaceState = loadState();
const listeners = new Set<() => void>();

export function getState(): WorkspaceState {
  return state;
}

function saveAndNotify() {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  for (const listener of listeners) {
    listener();
  }
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function updateSettings(
  patch: Partial<
    Pick<
      WorkspaceState,
      'workspaceName' | 'accountName' | 'accountEmail' | 'defaultRegion' | 'autoRetry' | 'strictTls' | 'timeframe' | 'sidebarCollapsed' | 'sidebarWidth'
    >
  >
) {
  state = { ...state, ...patch };
  saveAndNotify();
}

export function addEndpoint(input: {
  url: string;
  region: string;
  timeoutSec: number;
  autoRetry: boolean;
  events: string[];
}): EndpointItem {
  let path = '/v1/webhooks/custom';
  try {
    const u = new URL(input.url);
    path = u.pathname && u.pathname !== '/' ? u.pathname : '/v1/webhooks/custom';
  } catch {
    path = input.url.startsWith('/') ? input.url : '/v1/webhooks/custom';
  }

  const hex = Math.random().toString(16).slice(2, 10);
  const created: EndpointItem = {
    id: `ep-${Date.now()}`,
    path,
    url: input.url,
    status: 'Active',
    region: input.region,
    p95Ms: 36,
    volume24h: 0,
    lastTriggered: 'Just created',
    timeoutSec: input.timeoutSec,
    autoRetry: input.autoRetry,
    secretMasked: `whsec_${hex}71b0...e42d`,
    events: input.events
  };
  state = { ...state, endpoints: [created, ...state.endpoints] };
  saveAndNotify();
  return created;
}

export function removeEndpoint(id: string): EndpointItem | null {
  const target = state.endpoints.find((ep) => ep.id === id) ?? null;
  if (!target) return null;
  state = { ...state, endpoints: state.endpoints.filter((ep) => ep.id !== id) };
  saveAndNotify();
  return target;
}

export function restoreEndpoint(item: EndpointItem) {
  if (state.endpoints.some((ep) => ep.id === item.id)) return;
  state = { ...state, endpoints: [item, ...state.endpoints] };
  saveAndNotify();
}

export function updateEndpointStatus(id: string, status: EndpointStatus) {
  state = {
    ...state,
    endpoints: state.endpoints.map((ep) => (ep.id === id ? { ...ep, status } : ep))
  };
  saveAndNotify();
}

export function toggleEndpointAutoRetry(id: string) {
  state = {
    ...state,
    endpoints: state.endpoints.map((ep) => (ep.id === id ? { ...ep, autoRetry: !ep.autoRetry } : ep))
  };
  saveAndNotify();
}

export function redeliverItem(id: string) {
  state = {
    ...state,
    deliveries: state.deliveries.map((d) =>
      d.id === id
        ? { ...d, status: 'Active', statusLabel: 'Delivered', httpCode: 200, durationMs: 41, timestamp: 'Just now' }
        : d
    )
  };
  saveAndNotify();
}

export function addDelivery(input: { endpointPath: string; event: string; region: string }): DeliveryItem {
  const created: DeliveryItem = {
    id: `del-${Date.now()}`,
    endpointPath: input.endpointPath,
    event: input.event,
    status: 'Active',
    statusLabel: 'Delivered',
    httpCode: 200,
    durationMs: 37,
    region: input.region,
    timestamp: 'Just now',
    payload: {
      id: `evt_${Date.now().toString(36).toUpperCase()}`,
      type: input.event,
      created_at: new Date().toISOString(),
      source: 'test_simulator',
      data: { region: input.region, verified: true }
    }
  };
  state = { ...state, deliveries: [created, ...state.deliveries] };
  saveAndNotify();
  return created;
}

export function addApiKey(name: string, scope: string): ApiKeyItem {
  const prefix = Math.random().toString(16).slice(2, 6);
  const suffix = Math.random().toString(16).slice(2, 6);
  const key: ApiKeyItem = {
    id: `key-${Date.now()}`,
    name,
    prefix: `krs_live_${prefix}...${suffix}`,
    scope,
    created: 'Dec 7, 2026',
    lastUsed: 'Never'
  };
  state = { ...state, apiKeys: [key, ...state.apiKeys] };
  saveAndNotify();
  return key;
}

export function revokeApiKey(id: string) {
  state = {
    ...state,
    apiKeys: state.apiKeys.filter((k) => k.id !== id)
  };
  saveAndNotify();
}

export function resetDemoWorkspace() {
  state = defaultState();
  saveAndNotify();
}
