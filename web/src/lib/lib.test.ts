import { describe, expect, it } from 'vitest';
import { cell, money, pct } from './format';
import { baselineLines, dsr, lessonLines, luckSharpe, mdSections, mdTables } from './parse';
import { at, decodeAt, encodeAt, indexFile, query } from './search';
import { buildStocks, codeOf, knownCodes, mentions, pricePoints, stockRecords } from './stocks';
import { niceScale } from '../ui/Chart';

describe('format', () => {
  it('respects schema units', () => {
    expect(cell('drawdown_pct', 4).text).toBe('4.00%');
    expect(cell('net_return_on_cost', 0.04).text).toBe('+4.00%');
    expect(cell('stop_pct', 0.04, { fraction: true }).text).toBe('4.00%');
    expect(cell('stop_pct', 4).text).toBe('4.00%');
    expect(cell('equity', 1e8, { cur: 'KRW' }).text).toBe('100,000,000원');
    expect(money(-12.5, 'USD')).toBe('-$12.50');
    expect(pct(-0.0001, true)).toBe('0.00%');
  });
  it('survives missing and odd values', () => {
    for (const v of [null, undefined, '', NaN, 'n/a']) expect(typeof cell('equity', v).text).toBe('string');
  });
});

describe('markdown parsing', () => {
  it('reads tables with escaped pipes and skips fenced code', () => {
    const t = mdTables('## 표\n| id | 값 |\n|---|---:|\n| `a` | x \\| y |\n\n```\n| no | no |\n|---|---|\n```');
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({ heading: '표', columns: ['id', '값'], rows: [{ id: '`a`', 값: 'x | y' }] });
  });
  it('splits sections', () => {
    expect(mdSections('intro\n# A\none\n## B\ntwo').map((s) => s.heading)).toEqual(['', 'A', 'B']);
  });
  it('reads weekly lesson lines and baselines', () => {
    const l = lessonLines('- [2027-01-04~2027-01-08] 미국 팀 +1.20% | T5 기준 +0.50% (+0.70%p) | 보유유지 SPY +2.00% (-0.80%p) | 현금 0% (+1.20%p) → 수익은 났지만 기준 미달');
    expect(l[0]).toMatchObject({ market: '미국', team: 1.2, t5: 0.5, hold: 2, verdict: '수익은 났지만 기준 미달' });
    expect(baselineLines('- 미국 예선: T5 +6.342% vs SPY 보유유지 +71.694% · 미국 미공개: T5 +2.450% vs SPY +11.836%')).toEqual([
      { market: '미국', window: '예선', t5: 6.342, bench: 'SPY', hold: 71.694 },
      { market: '미국', window: '미공개', t5: 2.45, bench: 'SPY', hold: 11.836 },
    ]);
  });
});

it('luck bar reproduces the numbers documented in experiments.md', () => {
  expect(luckSharpe(1, 299)).toBe(0);
  expect(dsr(0.0412, 299, 1)).toBeCloseTo(0.76, 2);
  expect(dsr(0.0412, 299, 38)).toBeCloseTo(0.07, 2);
});

describe('search', () => {
  const data = { a: { 'x/y.md': { title: '문서', markdown: '# 문서\n본문 손절\n## 둘\n끝', extra: 7 } }, rows: [{ symbol: '005930', net_pnl: 12, deep: { note: '숨은 값' } }], n: null, list: ['하나'] };
  const e = indexFile('t.json', data);
  it('finds every leaf, including unknown fields', () => {
    for (const q of ['손절', '끝', '7', '005930', 'net_pnl', '숨은', '하나']) expect(query(e, q, () => []).length, q).toBeGreaterThan(0);
    expect(query(e, '삼성', () => ['005930'])).toHaveLength(1);
  });
  it('round-trips paths that contain slashes', () => {
    const hit = query(e, '손절', () => [])[0];
    expect(at(data, decodeAt(encodeAt(hit.path)))).toBe(data.a['x/y.md']);
  });
});

it('axis scale covers the data', () => {
  for (const [lo, hi] of [[-3.2, 11.7], [0, 0], [1e8, 1e8], [-0.001, 0.002]]) {
    const s = niceScale(lo, hi, 5);
    expect(s.lo).toBeLessThanOrEqual(lo + 1e-9);
    expect(s.hi).toBeGreaterThanOrEqual(hi - 1e-9);
    expect(s.hi).toBeGreaterThan(s.lo);
  }
});

describe('companies', () => {
  const item = (title: string, tags: string[] = []) => mentions({ title, tags });
  it('covers 30 US and 20 Korean companies, Samsung first among the Korean ones', () => {
    expect(knownCodes.filter((c) => !/^\d/.test(c))).toHaveLength(30);
    expect(knownCodes.filter((c) => /^\d/.test(c))).toHaveLength(20);
    expect(knownCodes.find((c) => /^\d/.test(c))).toBe('005930');
  });
  it('writes every spelling of a code the same way', () => {
    expect(['005930.KS', 'BRK.B', 'BRK-B', 'V', null].map(codeOf)).toEqual(['005930', 'BRK-B', 'BRK-B', 'V', '']);
  });
  it('finds companies by ticker and by name without matching look-alikes', () => {
    expect(item('반도체 수출 증가', ['000660'])).toEqual(['000660']);
    expect(item('삼성전자와 SK하이닉스 실적')).toEqual(['005930', '000660']);
    expect(item('카카오뱅크, 메타버스, 기아 타이거즈, 비자 발급, LG에너지솔루션, 현대차증권')).toEqual([]);
    expect(item('메타, 엔비디아 칩 구매')).toEqual(['NVDA', 'META']);
  });
  it('collects orders, holdings and trades, and accepts stocks.json as a list or a map', () => {
    const league = { personas: [{ id: 'a', name_kr: '가', markets: { kr: { account: { positions: [{ symbol: '005930.KS' }], pending: [{ type: 'BUY', symbol: '000660.KS', score: 1 }, { type: 'REBALANCE', target_weights: { '005930.KS': 0.1, '068270.KS': 0.2 } }] }, backtest: { runs: { holdout: { baseline: { ledger: [{ symbol: '005930.KS', entry_date: '2026-01-02', entry_price: 10, exit_date: '2026-01-05', exit_price: 12 }] } } } } } } }] };
    const m = buildStocks({ toss: { quotes: { '069500': { name: 'KODEX 200', group: 'kr_etf' } } } }, league, { stocks: [{ symbol: '005930.KS', note: 'x' }] });
    expect(m.get('069500')!.etf).toBe(true);
    expect(m.get('000660')!.plans[0].buy).toBe(true);
    expect(m.get('005930')!.plans[0].buy).toBe(false);
    expect(m.get('068270')!.plans[0].buy).toBe(true);
    expect(m.get('005930')!.extra.note).toBe('x');
    expect(pricePoints(m.get('005930')!, [{ timestamp: '2026-01-05T00:00', close: 11 }])).toEqual([{ d: '2026-01-02', v: 10 }, { d: '2026-01-05', v: 11 }]);
    expect(stockRecords({ markets: { us: { AAPL: { last: 1 } } } }).get('AAPL')).toEqual({ last: 1 });
    for (const bad of [null, {}, [], 'x', { stocks: 3 }]) expect(buildStocks(bad, bad, bad).size).toBe(50);
  });
});
