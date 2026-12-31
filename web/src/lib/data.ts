import { useEffect, useSyncExternalStore } from 'react';

export type J = any;

export const BASE = 'https://raw.githubusercontent.com/robinade/ai-trading-dashboard/main/data/';
export const REPO = 'https://github.com/robinade/ai-trading-dashboard';
const CACHE = 'monun-data-v1';
const RECHECK_MS = 5 * 60 * 1000;

export const KNOWN_FILES = [
  'meta.json', 'accounts.json', 'signals.json', 'decisions.json', 'meetings.json', 'league.json',
  'learning.json', 'live.json', 'backtests.json', 'team.json', 'docs.json', 'extras.json',
  'stocks.json', 'stocks_history.json',
];

export interface FileState {
  status: 'idle' | 'loading' | 'ready' | 'error';
  data?: J;
  error?: string;
  /** Bytes received so far and expected total while loading. */
  got?: number;
  total?: number;
  /** cache: unchanged since the last visit. saved: network failed, older copy shown. */
  from?: 'network' | 'cache' | 'saved';
}

const IDLE: FileState = { status: 'idle' };
const store = new Map<string, FileState>();
const inflight = new Map<string, Promise<void>>();
const loadedSha = new Map<string, string | null>();
const listeners = new Set<() => void>();
let indexCheckedAt = 0;

function set(name: string, s: FileState) {
  store.set(name, s);
  listeners.forEach((l) => l());
}
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};

async function sha256(buf: BufferSource): Promise<string | null> {
  try {
    const d = await crypto.subtle.digest('SHA-256', buf);
    return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
  } catch {
    return null;
  }
}

async function openCache(): Promise<Cache | null> {
  try {
    return await caches.open(CACHE);
  } catch {
    return null;
  }
}
const cacheKey = (name: string, sha: string) => `${BASE}${name}?sha=${sha}`;

async function savedCopy(name: string, sha?: string | null): Promise<string | null> {
  const c = await openCache();
  if (!c) return null;
  try {
    if (sha) return (await (await c.match(cacheKey(name, sha)))?.text()) ?? null;
    const hit = await c.match(BASE + name, { ignoreSearch: true });
    return hit ? await hit.text() : null;
  } catch {
    return null;
  }
}

async function saveCopy(name: string, sha: string, text: string) {
  const c = await openCache();
  if (!c) return;
  try {
    await c.delete(BASE + name, { ignoreSearch: true });
    await c.put(cacheKey(name, sha), new Response(text, { headers: { 'content-type': 'application/json' } }));
  } catch {
    // Storage full or blocked: the site works without the saved copy.
  }
}

async function download(url: string, onBytes?: (n: number) => void): Promise<{ text: string; sha: string | null }> {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  let buf: Uint8Array<ArrayBuffer>;
  if (res.body && onBytes) {
    const reader = res.body.getReader();
    const parts: Uint8Array[] = [];
    let n = 0;
    let last = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      parts.push(value);
      n += value.length;
      if (n - last > 120_000) {
        last = n;
        onBytes(n);
      }
    }
    buf = new Uint8Array(n);
    let o = 0;
    for (const p of parts) {
      buf.set(p, o);
      o += p.length;
    }
  } else {
    buf = new Uint8Array(await res.arrayBuffer());
  }
  return { text: new TextDecoder().decode(buf), sha: await sha256(buf) };
}

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

async function loadIndex() {
  indexCheckedAt = Date.now();
  try {
    const { text, sha } = await download(BASE + 'index.json');
    const data = JSON.parse(text);
    await saveCopy('index.json', sha ?? 'none', text);
    set('index.json', { status: 'ready', data, from: 'network' });
  } catch (e) {
    if (store.get('index.json')?.status === 'ready') return;
    const old = await savedCopy('index.json');
    if (old) set('index.json', { status: 'ready', data: JSON.parse(old), from: 'saved' });
    else set('index.json', { status: 'error', error: message(e) });
  }
}

export function indexEntry(name: string): J | undefined {
  const files = store.get('index.json')?.data?.files;
  return Array.isArray(files) ? files.find((f: J) => f?.path === name) : undefined;
}

async function loadData(name: string) {
  if (!store.has('index.json') || store.get('index.json')?.status === 'loading') await ensure('index.json');
  const entry = indexEntry(name);
  const want: string | null = entry?.sha256 ?? null;
  const prev = store.get(name);
  const isJson = name.endsWith('.json');
  const parse = (t: string) => (isJson ? JSON.parse(t) : t);
  try {
    if (want) {
      const hit = await savedCopy(name, want);
      if (hit) {
        loadedSha.set(name, want);
        set(name, { status: 'ready', data: parse(hit), from: 'cache' });
        return;
      }
    }
    const progress = (got: number) => {
      if (!prev?.data) set(name, { status: 'loading', got, total: entry?.bytes });
    };
    let r = await download(BASE + name, progress);
    // The CDN caches each file separately for a few minutes, so right after a push the index can be newer than the file.
    if (want && r.sha && r.sha !== want) r = await download(`${BASE}${name}?v=${want.slice(0, 12)}`, progress).catch(() => r);
    const data = parse(r.text);
    loadedSha.set(name, r.sha);
    set(name, { status: 'ready', data, from: 'network' });
    if (want && r.sha === want) await saveCopy(name, want, r.text);
  } catch (e) {
    if (prev?.data !== undefined) {
      set(name, { ...prev, status: 'ready' });
      return;
    }
    const old = await savedCopy(name);
    if (old) set(name, { status: 'ready', data: parse(old), from: 'saved' });
    else set(name, { status: 'error', error: message(e) });
  }
}

export function ensure(name: string, force = false): Promise<void> {
  const cur = store.get(name);
  if (!force && cur?.status === 'ready') return Promise.resolve();
  const running = inflight.get(name);
  if (running) return running;
  if (!cur?.data) set(name, { status: 'loading' });
  const p = (name === 'index.json' ? loadIndex() : loadData(name)).finally(() => inflight.delete(name));
  inflight.set(name, p);
  return p;
}

export const peek = (name: string): FileState => store.get(name) ?? IDLE;

export function useFile(name: string, enabled = true): FileState {
  const s = useSyncExternalStore(subscribe, () => store.get(name) ?? IDLE);
  useEffect(() => {
    if (enabled) void ensure(name);
  }, [name, enabled]);
  return s;
}

/** True once a request has shown that the file is not published, as opposed to a network failure. */
export const isMissing = (s: FileState) => s.status === 'error' && /\b404\b/.test(s.error ?? '');

export function useStore(): Map<string, FileState> {
  useSyncExternalStore(subscribe, () => [...store.values()].filter((s) => s.status === 'ready').length);
  return store;
}

/** Re-read index.json and refresh only the files whose checksum changed. */
export async function recheck(force = false) {
  if (!force && Date.now() - indexCheckedAt < RECHECK_MS) return;
  await ensure('index.json', true);
  for (const [name, s] of [...store]) {
    if (name === 'index.json' || s.status !== 'ready') continue;
    const want = indexEntry(name)?.sha256;
    if (want && want !== loadedSha.get(name)) void ensure(name, true);
  }
}

export function startAutoRefresh() {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void recheck();
  });
  setInterval(() => {
    if (document.visibilityState === 'visible') void recheck();
  }, RECHECK_MS);
}

/** Every data file: the published list first, then anything this app expects that the list lacks. */
export function allFiles(): string[] {
  const files = store.get('index.json')?.data?.files;
  const listed: string[] = Array.isArray(files) ? files.map((f: J) => f?.path).filter((p: J) => typeof p === 'string') : [];
  return [...new Set([...listed, ...KNOWN_FILES, 'index.json'])];
}

export const obj = (v: J): Record<string, J> => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const arr = (v: J): J[] => (Array.isArray(v) ? v : []);
export const isDoc = (v: J): boolean => !!v && typeof v === 'object' && typeof v.markdown === 'string';
