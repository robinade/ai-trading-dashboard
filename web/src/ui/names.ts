import { useMemo } from 'react';
import { arr, obj, useFile, type J } from '../lib/data';
import { href } from '../lib/router';
import { buildStocks, codeOf, historyOf, isCode, knownCodes, koName, newsNames, stockRecords, type Day, type Stock } from '../lib/stocks';
import { mergeNews, type NewsItem } from './News';

/** Every name the data gives a symbol, with the Korean company name winning. */
function useNameMap(): Map<string, string> {
  const live = useFile('live.json');
  const file = useStocksFile();
  return useMemo(() => {
    const m = new Map<string, string>();
    for (const src of [obj(live.data?.toss?.quotes), obj(live.data?.effective_quotes)])
      for (const [k, q] of Object.entries(src) as [string, J][]) if (typeof q?.name === 'string' && q.name) m.set(codeOf(k), q.name);
    for (const [k, x] of stockRecords(file.data)) {
      const nm = x.name_kr ?? x.name_ko ?? x.name;
      if (typeof nm === 'string' && nm) m.set(k, nm);
    }
    for (const c of knownCodes) m.set(c, koName(c)!);
    return m;
  }, [live.data, file.data]);
}

/** Symbol to display name with its code. */
export function useNames(): (s: string) => string {
  const m = useNameMap();
  return useMemo(() => (s: string) => {
    if (typeof s !== 'string') return String(s ?? '-');
    if (s === 'CASH' || s === '') return '현금';
    const code = codeOf(s);
    const nm = m.get(code);
    return nm && nm !== code ? `${nm} (${code})` : code;
  }, [m]);
}

export function useCodes(): (t: string) => string[] {
  const m = useNameMap();
  return useMemo(() => {
    const list = [...m].map(([k, nm]) => [k.toLowerCase(), nm.toLowerCase()]);
    return (t: string) => (t.length < 2 ? [] : list.filter(([k, nm]) => nm !== k && nm.includes(t)).map(([k]) => k).slice(0, 6));
  }, [m]);
}

export const isSymbol = isCode;
export const stockHref = (s: string) => href(['stocks', codeOf(s)]);

/** These files join the published list later, so they are only requested once index.json names them. */
function useListedFile(name: string) {
  const index = useFile('index.json');
  const listed = arr(index.data?.files).some((f) => f?.path === name);
  return { file: useFile(name, listed), listed };
}
export const useStocksFile = () => useListedFile('stocks.json').file;

/** Stored daily closes. Only company pages ask for this file, and it covers only some companies. */
export function useHistory(code: string): { days: Day[]; status: 'none' | 'loading' | 'error' | 'ready' } {
  const { file, listed } = useListedFile('stocks_history.json');
  const days = useMemo(() => historyOf(file.data, code), [file.data, code]);
  return { days, status: !listed ? 'none' : file.status === 'idle' ? 'loading' : file.status };
}

let newsMemo: { key: J[]; list: NewsItem[] } | null = null;
/** All news, with the companies each item mentions. */
export function useNews(): NewsItem[] {
  const { stocks, live } = useStocks(true);
  if (!newsMemo || newsMemo.key[0] !== live.data || newsMemo.key[1] !== stocks) newsMemo = { key: [live.data, stocks], list: mergeNews(live.data, newsNames(stocks)) };
  return newsMemo.list;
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
