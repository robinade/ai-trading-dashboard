import { useMemo } from 'react';
import { obj, useFile, type J } from '../lib/data';

const bare = (s: string) => s.replace(/\.K[SQ]$/, '');

/** Symbol to display name, taken from the live quotes. Falls back to the code itself. */
export function useNames(): (s: string) => string {
  const live = useFile('live.json');
  return useMemo(() => {
    const m = new Map<string, string>();
    for (const src of [obj(live.data?.toss?.quotes), obj(live.data?.effective_quotes)])
      for (const [k, q] of Object.entries(src) as [string, J][]) if (typeof q?.name === 'string' && q.name) m.set(bare(k), q.name);
    return (s: string) => {
      if (typeof s !== 'string') return String(s ?? '-');
      if (s === 'CASH' || s === '') return '현금';
      const code = bare(s);
      const nm = m.get(code);
      return nm && nm !== code ? `${nm} (${code})` : code;
    };
  }, [live.data]);
}

export function useCodes(): (t: string) => string[] {
  const live = useFile('live.json');
  return useMemo(() => {
    const list = Object.entries(obj(live.data?.effective_quotes)).map(([k, q]: [string, J]) => [k.toLowerCase(), String(q?.name ?? '').toLowerCase()]);
    return (t: string) => (t.length < 2 ? [] : list.filter(([k, nm]) => nm !== k && nm.includes(t)).map(([k]) => k).slice(0, 6));
  }, [live.data]);
}
