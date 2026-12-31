import { useMemo } from 'react';
import { arr, obj, useFile, type J } from '../lib/data';
import { href } from '../lib/router';
import { buildStocks, codeOf, knownCodes, koName, type Stock } from '../lib/stocks';

/** Symbol to display name: the Korean company name first, then whatever the quotes call it, then the code. */
export function useNames(): (s: string) => string {
  const live = useFile('live.json');
  return useMemo(() => {
    const m = new Map<string, string>();
    for (const src of [obj(live.data?.toss?.quotes), obj(live.data?.effective_quotes)])
      for (const [k, q] of Object.entries(src) as [string, J][]) if (typeof q?.name === 'string' && q.name) m.set(codeOf(k), q.name);
    return (s: string) => {
      if (typeof s !== 'string') return String(s ?? '-');
      if (s === 'CASH' || s === '') return '현금';
      const code = codeOf(s);
      const nm = koName(code) ?? m.get(code);
      return nm && nm !== code ? `${nm} (${code})` : code;
    };
  }, [live.data]);
}

export function useCodes(): (t: string) => string[] {
  const live = useFile('live.json');
  return useMemo(() => {
    const list = [...knownCodes.map((c) => [c, koName(c)!]), ...Object.entries(obj(live.data?.effective_quotes)).map(([k, q]: [string, J]) => [codeOf(k), String(q?.name ?? '')])].map(([k, nm]) => [k.toLowerCase(), nm.toLowerCase()]);
    return (t: string) => (t.length < 2 ? [] : [...new Set(list.filter(([k, nm]) => nm !== k && nm.includes(t)).map(([k]) => k))].slice(0, 6));
  }, [live.data]);
}

export const isSymbol = (s: J): s is string => typeof s === 'string' && /^(\d{6}(\.K[SQ])?|[A-Z]{1,5}([.-][A-Z])?)$/.test(s) && s !== 'CASH';
export const stockHref = (s: string) => href(['stocks', codeOf(s)]);

/** The file joins the published list later, so it is only requested once index.json names it. */
export function useStocksFile() {
  const index = useFile('index.json');
  const listed = arr(index.data?.files).some((f) => f?.path === 'stocks.json');
  return useFile('stocks.json', listed);
}

let memo: { key: J[]; map: Map<string, Stock> } | null = null;

/** Every company and ETF with its quote, persona orders, holdings and trades. Shared by all pages. */
export function useStocks(wait = false): { stocks: Map<string, Stock>; live: J; league: J; leagueReady: boolean } {
  const live = useFile('live.json');
  const file = useStocksFile();
  const league = useFile('league.json', !wait || live.status === 'ready' || live.status === 'error');
  const key = [live.data, league.data, file.data];
  if (!memo || memo.key.some((k, i) => k !== key[i])) memo = { key, map: buildStocks(...(key as [J, J, J])) };
  return { stocks: memo.map, live, league, leagueReady: league.status === 'ready' };
}
