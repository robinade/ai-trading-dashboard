import { codeOf, isCode } from './stocks';
import type { J } from './data';
import { isDoc } from './data';
import { mdSections } from './parse';
import { href, type Query } from './router';

export type Path = (string | number)[];
export interface Entry {
  file: string;
  path: Path;
  title: string;
  text: string;
  hay: string;
  /** Documents rank above records, records above long daily series. */
  weight: number;
}

const isScalar = (v: J) => v === null || typeof v !== 'object';
const isScalarList = (v: J) => Array.isArray(v) && v.length < 200 && v.every(isScalar);
const SERIES = new Set(['daily', 'equity_curve', 'curve', 'qualification', 'holdout', 'signals_log', 'candles_1d', 'source_files', 'excluded_files']);

function nameOf(v: J, path: Path): string {
  for (const k of ['title', 'title_ko', 'name_kr', 'name', 'heading', 'slug', 'attempt_id', 'symbol', 'seat', 'id', 'query', 'path', 'date', 'signal_date'])
    if (typeof v?.[k] === 'string' && v[k]) return v[k];
  return String(path[path.length - 1] ?? '');
}

/** Flatten one file into searchable entries. Every key and value in the file ends up in exactly one entry. */
export function indexFile(file: string, data: J): Entry[] {
  const out: Entry[] = [];
  const add = (path: Path, title: string, text: string, weight: number) => {
    if (text.trim() || title) out.push({ file, path, title, text, hay: `${title} ${path.join(' ')} ${text}`.toLowerCase(), weight });
  };
  const walk = (v: J, path: Path) => {
    if (isScalar(v)) return add(path, String(path.at(-1) ?? file), v === null ? '' : String(v), 2);
    if (isScalarList(v)) return add(path, String(path.at(-1) ?? file), v.join(', '), 2);
    // Price tables hold thousands of number rows, so each table is one entry.
    if (Array.isArray(v) && v.length > 20 && v.every(isScalarList)) return add(path, String(path.at(-1) ?? file), v.map((r) => r.join(' ')).join('; '), 0);
    if (Array.isArray(v)) return v.forEach((x, i) => walk(x, [...path, i]));
    const doc = isDoc(v);
    if (doc) {
      const t = v.title || v.path || String(path.at(-1));
      for (const s of mdSections(v.markdown)) add(path, s.heading && s.heading !== t ? `${t} / ${s.heading}` : t, s.markdown, 4);
    }
    const own: string[] = [];
    for (const [k, x] of Object.entries(v)) {
      if (doc && (k === 'markdown' || k === 'tables' || k === 'sections')) continue;
      if (isScalar(x)) own.push(`${k}: ${x ?? ''}`);
      else if (isScalarList(x)) own.push(`${k}: ${(x as J[]).join(', ')}`);
      else walk(x, [...path, k]);
    }
    if (own.length) add(path, nameOf(v, path), own.join(' · '), path.some((p) => SERIES.has(String(p))) && !v.result ? 0 : 2);
  };
  walk(data, []);
  return out;
}

export function query(entries: Entry[], q: string, codesFor: (t: string) => string[]): Entry[] {
  const terms = q.toLowerCase().split(/\s+/).filter(Boolean).map((t) => [t, ...codesFor(t)]);
  if (!terms.length) return [];
  const hits: { e: Entry; s: number }[] = [];
  for (const e of entries) {
    if (!terms.every((alts) => alts.some((t) => e.hay.includes(t)))) continue;
    const title = e.title.toLowerCase();
    hits.push({ e, s: e.weight + terms.reduce((a, alts) => a + (alts.some((t) => title.includes(t)) ? 4 : 0), 0) });
  }
  return hits.sort((a, b) => b.s - a.s).map((h) => h.e);
}

export const encodeAt = (path: Path) => path.map((p) => encodeURIComponent(p)).join('/');
export const decodeAt = (s: string): Path => s.split('/').filter(Boolean).map((p) => decodeURIComponent(p));
export const rawHref = (file: string, path: Path = []) => href(['data', file], { at: encodeAt(path) || null });

export function at(data: J, path: Path): J {
  let v = data;
  for (const p of path) {
    if (v === null || typeof v !== 'object') return undefined;
    v = v[p as never];
  }
  return v;
}

/** The page that presents a given spot of a file. Returns null when only the raw explorer covers it. */
export function pageFor(file: string, path: Path, data: J): string | null {
  const [a, b, c, d] = path.map(String);
  const m = path.includes('kr') || path.includes('KR') ? 'kr' : path.includes('us') || path.includes('US') ? 'us' : undefined;
  const to = (p: Path, q?: Query) => href(p, q);
  switch (file) {
    case 'accounts.json':
      return to(['accounts'], { m, a: a === 't5' ? 't5' : undefined });
    case 'signals.json':
      if (path.includes('tier_candidates') || path.includes('policy')) return to(['candidates'], { m });
      if (a === 'stock_universes') return to(['signals'], { m, u: d === 'broad_combined' ? d : undefined, t: path[4] === 'strategies' ? String(path[5]) : undefined });
      return to(['signals'], { m, u: 'etf', t: c === 'strategies' ? d : undefined });
    case 'stocks_history.json':
    case 'stocks.json': {
      if (a === 'policy' || path.includes('tier_candidates') || path.includes('rule_tiers')) return to(['candidates'], { m });
      let at = data;
      for (const k of path) {
        at = at?.[k];
        const code = [codeOf(k), codeOf(at?.symbol ?? at?.ticker ?? at?.code)].find(isCode);
        if (code) return to(['stocks', code]);
      }
      return to(['stocks']);
    }
    case 'analysts.json': {
      const code = codeOf(data?.[a]?.[b]?.[c]?.[d]?.symbol);
      return isCode(code) ? to(['stocks', code]) : to(['candidates']);
    }
    case 'decisions.json':
      return to(['meetings'], { tab: 'decisions' });
    case 'meetings.json': {
      if (a === 'transcripts') return to(['meetings'], { tab: 'transcripts' });
      return to(['meetings'], { d: a === 'briefs' ? data?.briefs?.[Number(b)]?.date : undefined });
    }
    case 'league.json': {
      if (a === 'personas') return to(['league', data?.personas?.[Number(b)]?.id ?? ''], { m });
      const tab: Record<string, string> = {
        membership: 'status', membership_note: 'status', archived: 'status', daily_brief: 'briefs', weekly_review: 'briefs', daily_brief_history: 'briefs',
        weekly_review_history: 'briefs', evolution_log: 'rules', evolution_rules: 'rules', scoring_rules: 'rules', rules: 'rules', fundamentals: 'data', data_meta: 'data',
      };
      return to(['league'], { m, tab: tab[a] });
    }
    case 'learning.json': {
      if (a === 'research') return to(['learning'], { tab: ({ inbox: 'inbox', experiments: 'experiments', attempts: 'attempts' } as Record<string, string>)[b] ?? 'files' });
      return to(['learning'], { tab: a === 'lessons' ? undefined : 'rules' });
    }
    case 'live.json': {
      const tab: Record<string, string> = { newsboy: 'news', toss: 'quotes', effective_quotes: 'quotes', quote_source_counts: 'quotes', live_context: 'sources', sources: 'sources' };
      if (a === 'mockinvest') return to(['live'], { tab: /news/.test(b ?? '') ? undefined : b === 'disclosures' ? 'disclosures' : b === 'site_quotes' ? 'quotes' : 'market' });
      return to(['live'], { tab: tab[a] === 'news' ? undefined : tab[a] });
    }
    case 'backtests.json':
      if (a === 'assumptions' || a === 'engine') return to(['backtests'], { tab: 'assumptions' });
      if (a === 'stock_universes') return to(['backtests'], { m, u: d === 'broad_combined' ? d : undefined, tab: path[4] === 'strategies' ? 'strategy' : undefined, t: path[4] === 'strategies' ? String(path[5]) : undefined, w: path.includes('holdout') ? 'holdout' : undefined, s: path.includes('stressed') ? 'stressed' : undefined });
      if (c === 'strategies') return to(['backtests'], { m, u: 'etf', tab: 'strategy', t: d, w: path.includes('holdout') ? 'holdout' : undefined, s: path.includes('stressed') ? 'stressed' : undefined });
      return to(['backtests'], { m, u: 'etf', tab: c === 'report' || c === 'data_meta' ? 'report' : undefined });
    case 'team.json':
      if (a === 'skills') return to(['team'], { tab: 'skills', s: data?.skills?.[Number(b)]?.slug });
      return to(['team'], { tab: a?.startsWith('protocol') ? 'protocol' : /skill|source_rep/.test(a ?? '') ? 'mapping' : undefined });
    case 'docs.json':
      return to(['docs'], { p: b });
    case 'extras.json':
      return to(['docs'], { p: b ? `extras:${b}` : undefined });
    case 'meta.json':
      return to(['data'], { tab: 'status' });
    default:
      return null;
  }
}
