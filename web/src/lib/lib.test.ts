import { describe, expect, it } from 'vitest';
import { cell, money, pct } from './format';
import { baselineLines, dsr, lessonLines, luckSharpe, mdSections, mdTables } from './parse';
import { at, decodeAt, encodeAt, indexFile, query } from './search';
import { buildStocks, codeOf, featured, findStocks, historyOf, indexesOf, isCode, knownCodes, mentions, newsNames, pricePoints, signalsOf, stockRecords } from './stocks';
import { rankingOf, spoke, viewsByCode, voicesOf } from './ensemble';
import { rowsOf, universeOf, universesIn } from './universe';
import { mergeShards } from './shards';
import { stopOf } from '../ui/AccountView';
import { failText, ruleText, rulesOf } from './tiers';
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

describe('large universe', () => {
  const file = { stocks: Array.from({ length: 870 }, (_, i) => ({ symbol: i < 520 ? `Q${String.fromCharCode(65 + (i % 26), 65 + Math.floor(i / 26))}` : `${500000 + i}.KS`, name: i === 600 ? '에코프로비엠' : i === 601 ? '에코프로' : i === 602 ? '대상' : `회사${i}번`, price: 10, market_cap: i, indices: [i < 520 ? 'SP500' : 'KOSPI200'], signals: i === 3 ? { T1: 'BUY', T2: null, T3: 'none' } : null })) };
  const map = buildStocks({}, {}, file);
  const list = [...map.values()].filter((s) => !s.etf);

  it('builds every company and picks a bounded set of tiles, active ones first', () => {
    expect(list.length).toBe(920);
    const tiles = featured(list.filter((s) => s.market === 'us'), 30);
    expect(tiles).toHaveLength(30);
    expect(tiles.some((s) => s.signals.length === 1)).toBe(true);
  });
  it('finds companies by name or code, exact first', () => {
    expect(findStocks(list, '에코프로').map((s) => s.name)).toEqual(['에코프로', '에코프로비엠']);
    expect(findStocks(list, 'brk.b')[0].code).toBe('BRK-B');
  });
  it('reads index names and signals in several shapes', () => {
    expect(indexesOf({ indices: ['sp500', 'NASDAQ-100'] })).toEqual(['S&P 500', '나스닥 100']);
    expect(indexesOf({ index: 'KOSDAQ150' })).toEqual(['KOSDAQ 150']);
    expect(indexesOf({ universes: { kospi_200: true, sp500: false } })).toEqual(['KOSPI 200']);
    expect(signalsOf({ signals: [{ trader: 'T2', signal: 'BUY' }, { trader: 'T3', signal: 'CASH' }] }).map((s) => s.seat)).toEqual(['T2']);
  });
  it('matches long names before their prefixes and skips short everyday words', () => {
    const say = (title: string) => mentions({ title, tags: [] }, newsNames(map)).map((c) => map.get(c)!.name);
    expect(say('에코프로비엠 급등')).toEqual(['에코프로비엠']);
    expect(say('전 국민 대상 지원금')).toEqual([]);
  });
  it('accepts KRX codes with letters', () => {
    expect(isCode('0126Z0')).toBe(true);
    expect(isCode('0126Z0.KS')).toBe(true);
    expect(isCode('2026-12')).toBe(false);
  });
  it('reads history in several shapes and returns nothing for names without one', () => {
    const want = [{ d: '2026-12-29', v: 1 }, { d: '2026-12-30', v: 2 }];
    expect(historyOf({ stocks: { AAPL: [{ date: '2026-12-30', close: 2 }, { date: '2026-12-29', close: 1 }] } }, 'AAPL')).toEqual(want);
    expect(historyOf({ kr: { '005930.KS': { dates: ['2026-12-29', '2026-12-30'], closes: [1, 2] } } }, '005930')).toEqual(want);
    expect(historyOf({ AAPL: { '2026-12-29': 1, '2026-12-30': 2 } }, 'AAPL')).toEqual(want);
    expect(historyOf({ stocks: { AAPL: [] } }, 'MSFT')).toEqual([]);
  });
});

describe('stocks.json as published', () => {
  const rec = {
    symbol: 'ACN', market: 'us', universe: 'broad', name_kr: 'Accenture', indices: 'S&P 500+Nasdaq-100', sector: 'Technology',
    latest_close: { date: '2026-12-30', close: 100, prev_close: 98, day_change_pct: 2.04 },
    toss_quote: { last: 101, change: null, change_pct: null, timestamp: '2026-12-31T16:00:00+09:00', currency: 'USD' },
    signals: { signal_date: '2026-12-30', picked_by: { broad: ['XS1'], broad_combined: [] }, top_candidate_for: { broad: [{ seat: 'T6', rank: 3, score: 0.2 }], broad_combined: [] } },
    personas: { holding: [], pending_orders: [], trades: [] },
    tier: { tier: 'probation', rules: ['XS1'], rank: 1 },
  };
  const file = { generated_from: { toss_quotes: '2026-12-31T16:10:00+09:00' }, markets: { us: { stocks: [rec, { ...rec, symbol: 'IBM', tier: null, signals: { signal_date: 'x', picked_by: { broad: [], broad_combined: [] }, top_candidate_for: {} } }] } } };
  const map = buildStocks({}, {}, file);

  it('counts only the rules that picked the company', () => {
    expect(map.get('ACN')!.signals.map((s) => s.seat)).toEqual(['XS1']);
    expect(map.get('ACN')!.near).toEqual([{ seat: 'T6', rank: 3, score: 0.2 }]);
    expect(map.get('IBM')!.signals).toEqual([]);
    expect(map.get('IBM')!.tier).toBeFalsy();
  });
  it('is a company in both indexes with a price and a computed change', () => {
    const s = map.get('ACN')!;
    expect([s.etf, s.last, indexesOf(rec)]).toEqual([false, 101, ['S&P 500', '나스닥 100']]);
    expect(s.change).not.toBeNull();
  });
  it('reads column-shaped bars', () => {
    const h = { markets: { us: { stocks: [{ symbol: 'ACN', bars: { format: 'columns', columns: ['date', 'open', 'high', 'low', 'close', 'volume'], rows: [['2026-12-29', 1, 2, 1, 98, 5], ['2026-12-30', 1, 2, 1, 100, 5]] } }] } } };
    expect(historyOf(h, 'ACN')).toEqual([{ d: '2026-12-29', v: 98 }, { d: '2026-12-30', v: 100 }]);
  });
  it('joins policy and today, best tier first, and survives missing halves', () => {
    const f = { policy: { markets: { us: { rules: { T1: { name: 'Trend', tier: 'rejected', holdout_profit_pct: 47 }, XS1: { tier: 'probation', stop_pct: 8 } } } } }, markets: { us: { tier_candidates: { rules: { XS1: { picks: ['ACN'] } } }, rule_tiers: { adopted: [], probation: ['XS1'], rejected: ['T1', 'T9'] } } } };
    expect(rulesOf(f, 'us').map((r) => [r.id, r.tier])).toEqual([['XS1', 'probation'], ['T1', 'rejected'], ['T9', 'rejected']]);
    expect(rulesOf({}, 'kr')).toEqual([]);
  });
  it('explains rule names and failures, and leaves unknown text alone', () => {
    expect(ruleText('MOM120_21 TOP5 R20 MKT')).toBe('120세션 수익률(최근 21세션 제외) 상위 5곳, 20세션마다 교체, 시장이 약하면 현금');
    expect(ruleText('RS60 TOP5 R20')).toBe('60세션 상대 강도 상위 5곳, 20세션마다 교체');
    expect(failText('holdout 3x costs -0.27% <= 0')).toBe('홀드아웃 비용 3배 수익 -0.27%');
    expect(failText('qualification MDD 17.55/18.45% > 15%')).toBe('예선 최대 낙폭 17.55/18.45% (한도 15%)');
    expect(failText('something new')).toBe('something new');
  });
});

describe('ensemble and universes', () => {
  const file = { markets: { us: { candidates: [
    { rank: 2, symbol: 'VLO', ensemble_score: 0.6 },
    { rank: 1, symbol: 'FOX', ensemble_score: 0.61, analysts: { sentiment: { signal: 'neutral', score: 0, available: false }, technical: { signal: 'bullish', score: 0.8, available: true }, macro: { score: 0.1 } } },
    { rank: 3 },
  ] }, kr: null } };
  it('ranks, skips broken rows and keeps unknown families', () => {
    expect(rankingOf(file, 'us').map((r) => r.symbol)).toEqual(['FOX', 'VLO']);
    expect(rankingOf(file, 'kr')).toEqual([]);
    expect(voicesOf(rankingOf(file, 'us')[0]).map(([k, v]) => [k, spoke(v)])).toEqual([['technical', true], ['sentiment', false], ['macro', true]]);
    expect(buildStocks({}, {}, { stocks: [{ symbol: 'FOX' }] }, viewsByCode(file)).get('FOX')!.view.rank).toBe(1);
  });
  it('offers company universes first and falls back to ETFs in older files', () => {
    const d = { markets: { us: { strategies: {} } }, stock_universes: { markets: { us: { broad_combined: { strategies: {} }, broad: { strategies: { T1: {} } }, tier_candidates: {} } } } };
    expect(universesIn(d, 'us').map(([k]) => k)).toEqual(['broad', 'broad_combined', 'etf']);
    expect(universesIn({ markets: { us: {} } }, 'us').map(([k]) => k)).toEqual(['etf']);
    expect(universeOf(d, 'us', 'broad').strategies).toEqual({ T1: {} });
  });
  it('reads column tables', () => {
    expect(rowsOf({ format: 'columns', dates: ['a', 'b'], equity: [1, 2] })).toEqual([{ date: 'a', equity: 1 }, { date: 'b', equity: 2 }]);
    expect(rowsOf({ format: 'columns', columns: ['x', 'y'], rows: [[1, 2]] })).toEqual([{ x: 1, y: 2 }]);
    expect(rowsOf(undefined)).toEqual([]);
  });
});

describe('shards and team positions', () => {
  it('merges every fragment kind in order', () => {
    const frag = (kind: string, path: (string | number)[], value?: unknown) => ({ kind, path, value });
    expect(mergeShards([
      { fragments: [frag('object', []), frag('object', ['m']), frag('array', ['m', 'rows']), frag('string', ['text'])] },
      { fragments: [frag('append', ['m', 'rows'], [1, 2]), frag('append', ['text'], 'ab'), frag('value', ['m', 'x'], { y: 1 })] },
      { fragments: [frag('append', ['m', 'rows'], [3]), frag('append', ['text'], 'c'), frag('value', ['m', 'rows', 0], 9)] },
    ])).toEqual({ m: { rows: [9, 2, 3], x: { y: 1 } }, text: 'abc' });
    expect(() => mergeShards([{ fragments: [frag('new', [])] }])).toThrow();
  });
  it('finds a stop price or works it out', () => {
    expect(stopOf({ stop: 95, entry_price: 100, stop_pct: 4 })).toBe(95);
    expect(stopOf({ entry_price: 100, stop_pct: 8 })).toBe(92);
    expect(stopOf({ entry_price: 100, stop_pct: 0.04 })).toBe(96);
    expect(stopOf({})).toBeNull();
  });
});
