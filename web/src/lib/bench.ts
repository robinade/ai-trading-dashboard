import { arr, obj, type J } from './data';

// Toss exports only the last few daily candles, so the close on the day the paper accounts opened is pinned here.
const OPENING_CLOSE: Record<string, number> = { 'SPY 2026-12-29': 736.27, '069500 2026-12-30': 79720 };

export interface Hold {
  v: number | null;
  why: string;
}

/** Buy-and-hold return of the market benchmark from the account's first record to its latest one. */
export function holdReturn(m: string, acc: J, meta: J, live: J): Hold {
  const sym = String(meta?.markets?.[m]?.benchmark ?? '').replace(/\.K[SQ]$/, '');
  const curve = arr(acc?.equity_curve);
  const start = curve[0]?.date;
  const end = curve.at(-1)?.date;
  if (!sym || !start || !end) return { v: null, why: '계좌 기록 없음' };
  const candles = arr(obj(live?.toss?.quotes)[sym]?.candles_1d);
  const close = (d: string): number | undefined => {
    const c = candles.find((x) => String(x?.timestamp ?? '').startsWith(d))?.close;
    return typeof c === 'number' ? c : OPENING_CLOSE[`${sym} ${d}`];
  };
  const a = close(start);
  const b = close(end);
  if (!a || !b) return { v: null, why: '시세 범위 밖' };
  return { v: (b / a - 1) * 100, why: `${start}부터 ${end}까지 ${sym} 종가 기준` };
}
