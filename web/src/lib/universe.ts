import { arr, obj, type J } from './data';

/** Groups of symbols the strategies ran on. Companies come first. */
export const UNIVERSES: [id: string, label: string][] = [['broad', '개별 기업'], ['broad_combined', '기업과 ETF'], ['etf', 'ETF']];
export const universeName = (u: J): string => UNIVERSES.find(([k]) => k === u)?.[1] ?? String(u ?? '-');

/** One market of signals.json or backtests.json for a universe. ETF results stay at the top level of the file. */
export const universeOf = (d: J, m: string, u: string): J => obj(u === 'etf' ? d?.markets?.[m] : d?.stock_universes?.markets?.[m]?.[u]);

/** Universes this file has for a market, known ones first, so an older file with ETFs only still works. */
export function universesIn(d: J, m: string): [string, string][] {
  const has = [...Object.keys(obj(d?.stock_universes?.markets?.[m])).filter((u) => universeOf(d, m, u).strategies), ...(d?.markets?.[m] ? ['etf'] : [])];
  const known = UNIVERSES.map(([k]) => k);
  return [...known.filter((k) => has.includes(k)), ...has.filter((k) => !known.includes(k))].map((k) => [k, universeName(k)]);
}

/** Large tables arrive as columns to save space: { dates, equity } or { columns, rows }. */
export function rowsOf(v: J): J[] {
  if (Array.isArray(v)) return v;
  if (!v || typeof v !== 'object') return [];
  if (Array.isArray(v.columns) && Array.isArray(v.rows)) return v.rows.map((r: J) => (Array.isArray(r) ? Object.fromEntries(v.columns.map((c: J, i: number) => [c, r[i]])) : r));
  if (Array.isArray(v.dates)) {
    const cols = Object.keys(v).filter((k) => k !== 'dates' && Array.isArray(v[k]));
    return v.dates.map((date: J, i: number) => ({ date, ...Object.fromEntries(cols.map((k) => [k, v[k][i]])) }));
  }
  return arr(v);
}
