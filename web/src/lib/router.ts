import { useSyncExternalStore } from 'react';

export interface Route {
  path: string[];
  q: URLSearchParams;
}

function parse(): Route {
  const raw = typeof location === 'undefined' ? '' : location.hash.replace(/^#\/?/, '');
  const [p, qs = ''] = raw.split('?');
  const decode = (s: string) => {
    try {
      return decodeURIComponent(s);
    } catch {
      return s;
    }
  };
  return { path: p.split('/').filter(Boolean).map(decode), q: new URLSearchParams(qs) };
}

let current = parse();
let hash = typeof location === 'undefined' ? '' : location.hash;
const subs = new Set<() => void>();

function sync() {
  if (location.hash === hash) return;
  const before = current.path.join('/');
  hash = location.hash;
  current = parse();
  const moved = current.path.join('/') !== before;
  // Only an entry that was open before carries a key, so its presence means back or forward.
  const seen: number | undefined = history.state?.key;
  if (moved || !seen) key = seen ?? stamp();
  if (moved && !seen) window.scrollTo(0, 0);
  subs.forEach((s) => s());
  if (moved && seen) requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo(0, spots.get(seen) ?? 0)));
}

/** Scroll position of each history entry, so going back to a long list returns to the same row. */
const spots = new Map<number, number>();
let key = 0;
function stamp(): number {
  const k = Date.now() + Math.random();
  history.replaceState({ key: k }, '');
  return k;
}
if (typeof window !== 'undefined') {
  history.scrollRestoration = 'manual';
  key = history.state?.key ?? stamp();
  window.addEventListener('scroll', () => spots.set(key, window.scrollY), { passive: true });
  window.addEventListener('hashchange', sync);
}

export function useRoute(): Route {
  return useSyncExternalStore(
    (cb) => {
      subs.add(cb);
      return () => void subs.delete(cb);
    },
    () => current,
  );
}

export type Query = Record<string, string | number | null | undefined>;

export function href(path: (string | number)[], q?: Query): string {
  const s = new URLSearchParams();
  for (const [k, v] of Object.entries(q ?? {})) if (v !== null && v !== undefined && v !== '') s.set(k, String(v));
  const qs = s.toString();
  return '#/' + path.map((p) => encodeURIComponent(p)).join('/') + (qs ? '?' + qs : '');
}

/** Change query values without adding a history entry. */
export function setQuery(patch: Query) {
  const q = Object.fromEntries(current.q) as Query;
  history.replaceState(history.state, '', href(current.path, { ...q, ...patch }));
  sync();
}

export function useParam(key: string, fallback: string): [string, (v: string) => void] {
  const r = useRoute();
  return [r.q.get(key) ?? fallback, (v) => setQuery({ [key]: v === fallback ? null : v })];
}

export function go(url: string) {
  location.hash = url;
}
