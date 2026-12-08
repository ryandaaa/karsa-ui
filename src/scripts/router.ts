interface CachedPage {
  title: string;
  page: string;
  mainHtml: string;
}

const pageCache = new Map<string, CachedPage>();
const inflight = new Map<string, Promise<CachedPage | null>>();

function normalizePath(urlLike: string): string {
  const url = new URL(urlLike, window.location.origin);
  let path = url.pathname;
  if (path.length > 1 && path.endsWith('/')) {
    path = path.slice(0, -1);
  }
  return path || '/';
}

function seedInitialCache() {
  const main = document.getElementById('app-main');
  if (!main) return;
  const key = normalizePath(window.location.href);
  pageCache.set(key, {
    title: document.title,
    page: main.dataset.page ?? 'overview',
    mainHtml: main.innerHTML
  });
}

async function fetchAndCache(path: string): Promise<CachedPage | null> {
  const normalized = normalizePath(path);
  const hit = pageCache.get(normalized);
  if (hit) return hit;

  const existingPromise = inflight.get(normalized);
  if (existingPromise) return existingPromise;

  const task = (async () => {
    try {
      const fetchUrl = normalized === '/' ? '/' : normalized;
      const res = await fetch(fetchUrl, { credentials: 'same-origin' });
      if (!res.ok) return null;
      const text = await res.text();
      const doc = new DOMParser().parseFromString(text, 'text/html');
      const nextMain = doc.getElementById('app-main');
      if (!nextMain) return null;
      const entry: CachedPage = {
        title: doc.title || 'Karsa',
        page: nextMain.dataset.page ?? 'overview',
        mainHtml: nextMain.innerHTML
      };
      pageCache.set(normalized, entry);
      return entry;
    } catch {
      return null;
    } finally {
      inflight.delete(normalized);
    }
  })();

  inflight.set(normalized, task);
  return task;
}

function updateActiveNavLinks(currentPath: string) {
  const target = normalizePath(currentPath);
  const links = document.querySelectorAll<HTMLAnchorElement>('a[data-nav-link]');
  for (const link of links) {
    const href = normalizePath(link.getAttribute('href') || '/');
    if (href === target) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function closeTransientOverlays() {
  for (const dlg of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) {
    dlg.close();
  }
  for (const pop of document.querySelectorAll<HTMLElement>('[popover]')) {
    if (pop.matches(':popover-open')) {
      pop.hidePopover();
    }
  }
}

function applySwap(path: string, entry: CachedPage, pushHistory: boolean) {
  const main = document.getElementById('app-main');
  if (!main) return;

  closeTransientOverlays();

  if (pushHistory && normalizePath(window.location.href) !== normalizePath(path)) {
    window.history.pushState({ path }, '', path);
  }

  document.title = entry.title;
  main.dataset.page = entry.page;
  main.innerHTML = entry.mainHtml;
  main.scrollTop = 0;

  updateActiveNavLinks(path);
  window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });

  window.dispatchEvent(new CustomEvent('karsa:navigate', { detail: { path, page: entry.page } }));
}

export async function navigateInstant(path: string, pushHistory = true) {
  const normalized = normalizePath(path);
  const cached = pageCache.get(normalized);
  if (cached) {
    applySwap(normalized, cached, pushHistory);
    return;
  }
  const fetched = await fetchAndCache(normalized);
  if (fetched) {
    applySwap(normalized, fetched, pushHistory);
  } else {
    window.location.href = path;
  }
}

export function prefetchAllRoutes() {
  const links = document.querySelectorAll<HTMLAnchorElement>('a[data-nav-link]');
  const paths = new Set<string>();
  for (const link of links) {
    const href = link.getAttribute('href');
    if (href && href.startsWith('/')) {
      paths.add(normalizePath(href));
    }
  }
  for (const p of paths) {
    void fetchAndCache(p);
  }
}

export function initInstantRouter() {
  seedInitialCache();
  updateActiveNavLinks(window.location.pathname);

  document.addEventListener('click', (event) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(target instanceof HTMLAnchorElement)) return;
    if (target.target && target.target !== '_self') return;
    if (target.hasAttribute('download') || target.dataset.noSpa !== undefined) return;

    const url = new URL(target.href, window.location.origin);
    if (url.origin !== window.location.origin) return;
    if (url.hash && normalizePath(url.pathname) === normalizePath(window.location.pathname)) return;

    event.preventDefault();
    void navigateInstant(url.pathname);
  });

  document.addEventListener('pointerenter', (event) => {
    const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!(target instanceof HTMLAnchorElement)) return;
    if (target.dataset.noSpa !== undefined) return;
    const url = new URL(target.href, window.location.origin);
    if (url.origin === window.location.origin) {
      void fetchAndCache(url.pathname);
    }
  }, true);

  window.addEventListener('popstate', () => {
    void navigateInstant(window.location.pathname, false);
  });

  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(() => prefetchAllRoutes(), { timeout: 600 });
  } else {
    setTimeout(() => prefetchAllRoutes(), 120);
  }
}
