import { arr, obj, type J } from './data';
import { n } from './format';

/** One spelling per company: exchange suffixes dropped, share classes written with a dash. */
export const codeOf = (s: J): string => (typeof s === 'string' ? s.trim().replace(/\.K[SQ]$/, '').replace(/^([A-Z]+)\.([A-Z])$/, '$1-$2') : '');

/**
 * Korean names plus the pattern that recognises the company in Korean news text. The feeds only carry tickers for US stocks.
 * Patterns exclude look-alikes, such as 메타버스 for 메타 or 카카오뱅크 for 카카오.
 */
const NAMES: [code: string, ko: string, re: RegExp][] = [
  ['AAPL', '애플', /애플(?!망고|파이|민트)/],
  ['MSFT', '마이크로소프트', /마이크로소프트/],
  ['NVDA', '엔비디아', /엔비디아/],
  ['AMZN', '아마존', /아마존(?!\s?(강|우림|열대|밀림))/],
  ['GOOGL', '알파벳(구글)', /구글|알파벳(?=\s|\()/],
  ['META', '메타', /(?<![가-힣])메타(?=[\s,.·'"’”(]|[은는이가의와도]\s|$)|메타플랫폼/],
  ['BRK-B', '버크셔 해서웨이', /버크셔/],
  ['JPM', 'JP모건', /JP\s?모[건간]/i],
  ['V', '비자', /비자카드|비자\(V\)|\bVisa\b/],
  ['JNJ', '존슨앤드존슨', /존슨앤드?존슨|존슨앤드 존슨|J&J/],
  ['PG', 'P&G', /P&G|프록터/],
  ['KO', '코카콜라', /코카콜라/],
  ['PEP', '펩시코', /펩시/],
  ['XOM', '엑슨모빌', /엑[슨손]\s?모빌/],
  ['CVX', '셰브론', /[셰쉐]브론/],
  ['UNH', '유나이티드헬스', /유나이티드\s?헬스/],
  ['HD', '홈디포', /홈디포/],
  ['COST', '코스트코', /코스트코/],
  ['WMT', '월마트', /월마트/],
  ['LLY', '일라이릴리', /일라이\s?릴리/],
  ['MRK', '머크', /(?<![가-힣])머크/],
  ['AVGO', '브로드컴', /브로드컴/],
  ['ORCL', '오라클', /오라클/],
  ['ADBE', '어도비', /어도비/],
  ['CRM', '세일즈포스', /세일즈포스/],
  ['NKE', '나이키', /나이키/],
  ['DIS', '디즈니', /디즈니/],
  ['MCD', '맥도날드', /맥도날드/],
  ['CAT', '캐터필러', /캐터필러/],
  ['BAC', '뱅크오브아메리카', /뱅크\s?오브\s?아메리카|BofA/],
  ['005930', '삼성전자', /삼성전자(?!서비스|판매)|삼전(?=[\s,])/],
  ['000660', 'SK하이닉스', /하이닉스/],
  ['005490', 'POSCO홀딩스', /(포스코|POSCO)\s?홀딩스|포스코그룹/],
  ['207940', '삼성바이오로직스', /삼성바이오로직스|삼바(?=[\s,])/],
  ['005380', '현대차', /현대차(?!증권)|현대자동차/],
  ['000270', '기아', /(?<![가-힣])기아(?!\s?(타이거즈|대책|문제))(?=[\s,.·'"’”(]|[은는이가의와도차]|$)/],
  ['035420', '네이버', /네이버(?!\s?(웹툰|카페|블로그|지도))|NAVER/],
  ['035720', '카카오', /카카오(?!뱅크|페이|게임즈|모빌리티|엔터|톡|헬스|VX)/],
  ['105560', 'KB금융', /KB금융/],
  ['055550', '신한지주', /신한지주|신한금융(?!투자)/],
  ['068270', '셀트리온', /셀트리온/],
  ['051910', 'LG화학', /LG화학/],
  ['006400', '삼성SDI', /삼성\s?SDI/],
  ['012330', '현대모비스', /현대모비스/],
  ['028260', '삼성물산', /삼성물산/],
  ['066570', 'LG전자', /LG전자/],
  ['003550', 'LG', /㈜\s?LG|\(주\)\s?LG|LG그룹/],
  ['032830', '삼성생명', /삼성생명/],
  ['017670', 'SK텔레콤', /SK텔레콤|SKT(?![A-Za-z])/],
  ['015760', '한국전력', /한국전력(?!기술|거래소)|한전(?!KPS|\s?KPS|KDN|기술|원자력)/],
];
// Listed as pairs because an object would move six-digit codes without a leading zero to the front.
const KNOWN = new Map(NAMES.map(([code, ko, re]) => [code, { ko, re }]));
export const koName = (code: string): string | undefined => KNOWN.get(code)?.ko;
export const knownCodes = [...KNOWN.keys()];

export interface Plan { id: string; who: string; type: string; score: number | null; weight: number | null; date?: string; buy: boolean; raw: J }
export interface Hold { id: string; who: string; pos: J }
export interface Fill { id: string; who: string; live: boolean; window?: string; row: J }
export interface Signal { seat: string; text: string; raw: J }
/** A rule that ranked this company near the top without picking it. */
export interface Near { seat: string; rank: number; score: number | null }
export interface Pick { seat: string; name: string; pick: J; universe?: string }

export interface Stock {
  code: string;
  market: 'us' | 'kr';
  cur: string;
  name: string;
  en?: string;
  etf: boolean;
  sector?: string;
  industry?: string;
  last: number | null;
  change: number | null;
  source?: string;
  asOf?: string;
  toss?: J;
  fund?: J;
  cap: number | null;
  /** Index memberships by display name, such as S&P 500 or KOSDAQ 150. */
  indexes: string[];
  signals: Signal[];
  near: Near[];
  /** Last completed daily bar. */
  close?: J;
  /** Adoption tier of the rules behind today's pick, with size and stop limits. */
  tier?: J;
  /** The multi-analyst record, for companies the ensemble ranked. */
  view?: J;
  /** This company's record in stocks.json, once that file is published. */
  extra?: J;
  plans: Plan[];
  holds: Hold[];
  live: Fill[];
  tests: Fill[];
}

const CODE = /^(\d[\dA-Z]{5}|[A-Z]{1,5}([.-][A-Z])?)(\.K[SQ])?$/;
export const isCode = (s: J): s is string => typeof s === 'string' && CODE.test(s) && s !== 'CASH';
export const marketOf = (code: string): 'us' | 'kr' => (/^\d/.test(code) ? 'kr' : 'us');

const INDEXES: [string, RegExp][] = [['S&P 500', /^(s&?p|spx|snp)_?500$|^s&p500|^spx$|^sp500/], ['나스닥 100', /nasdaq_?100|^ndx|^qqq|나스닥/], ['KOSPI 200', /kospi_?200|코스피/], ['KOSDAQ 150', /kosdaq_?150|코스닥/]];
export const INDEX_NAMES = INDEXES.map(([name]) => name);

/** Memberships may come as a list, a single name, or flags such as { sp500: true }. */
export function indexesOf(x: J): string[] {
  const v = x?.indices ?? x?.indexes ?? x?.index ?? x?.index_membership ?? x?.membership ?? x?.universes;
  const raw = Array.isArray(v) ? v : typeof v === 'string' ? v.split(/[,|/+]/) : Object.entries(obj(v)).filter(([, on]) => on).map(([k]) => k);
  const names = raw.filter((r: J) => typeof r === 'string' && r.trim()).map((r: string) => {
    const key = r.trim().toLowerCase().replace(/[\s-]+/g, '_');
    return INDEXES.find(([, re]) => re.test(key))?.[0] ?? r.trim();
  });
  return [...new Set<string>(names)];
}

const NO_SIGNAL = /^(none|no|cash|hold|flat|false|n\/a|-)?$/i;
/**
 * Rules that chose a company today. stocks.json lists seats under picked_by per universe, and the tier record names the
 * ranking rules. A plain list or a map keyed by seat is read too.
 */
export function signalsOf(x: J): Signal[] {
  const v = x?.trader_signals ?? x?.signals;
  const tierRules = arr(x?.tier?.rules).map((seat): Signal => ({ seat: String(seat), text: '', raw: null }));
  if (v?.picked_by) {
    const seats = new Set(Object.values(obj(v.picked_by)).flatMap((l) => arr(l).map((r) => String(typeof r === 'string' ? r : (r?.seat ?? r?.rule ?? '')))));
    for (const r of tierRules) seats.add(r.seat);
    return [...seats].filter(Boolean).sort().map((seat) => ({ seat, text: '', raw: null }));
  }
  const list: [string, J][] = Array.isArray(v) ? v.map((r) => [String(r?.trader ?? r?.strategy ?? r?.seat ?? r?.id ?? ''), r]) : Object.entries(obj(v)).filter(([k]) => /^[A-Z]+\d+$/.test(k));
  const own = list.flatMap(([seat, r]) => {
    const said = r && typeof r === 'object' ? (r.signal ?? r.action ?? r.side ?? (r.active === false ? 'none' : 'signal')) : r;
    if (said === null || said === undefined || said === false || said === 0 || NO_SIGNAL.test(String(said))) return [];
    return [{ seat, text: typeof said === 'string' && said !== 'signal' ? said : '', raw: r }];
  });
  return [...own, ...tierRules.filter((r) => !own.some((o) => o.seat === r.seat))];
}

export function nearOf(x: J): Near[] {
  const best = new Map<string, Near>();
  for (const list of Object.values(obj(x?.signals?.top_candidate_for)))
    for (const r of arr(list)) if (r?.seat && (!best.has(r.seat) || r.rank < best.get(r.seat)!.rank)) best.set(r.seat, { seat: String(r.seat), rank: Number(r.rank), score: n(r.score) });
  return [...best.values()].sort((a, b) => a.rank - b.rank);
}

const time = (v: J) => (typeof v === 'string' ? Date.parse(/T.*([+-]\d\d:|Z)/.test(v) ? v : v.replace(' ', 'T') + (v.length > 10 ? '+09:00' : '')) || 0 : 0);

/**
 * Day change of a quote. Feeds often leave it out, so it is worked out from daily bars: against the last close once a newer
 * session has begun, against the close before it otherwise.
 */
export function changeOf(quote: J, close: J, market: string): number | null {
  const given = n(quote?.change_pct);
  if (given !== null) return given;
  const last = n(quote?.last);
  if (last === null) return n(close?.day_change_pct);
  // A US session ends the next morning in Korea.
  const ended = time(`${close?.date}T15:30:00+09:00`) + (market === 'us' ? 14.5 * 3600e3 : 4.5 * 3600e3);
  const base = n(time(quote?.timestamp) > ended ? close?.close : close?.prev_close);
  return base ? (last / base - 1) * 100 : null;
}

const etfOf = (code: string, group: J, fund: J, extra: J): boolean => {
  if (KNOWN.has(code)) return false;
  const u = extra?.universe ?? extra?.type;
  if (typeof u === 'string') return /etf/i.test(u);
  if (typeof extra?.is_etf === 'boolean') return extra.is_etf;
  if (typeof fund?.is_etf === 'boolean') return fund.is_etf;
  if (typeof group === 'string') return !/stock/.test(group);
  // stocks.json lists companies, so a record there is one unless something above says otherwise.
  return !extra;
};

/** stocks.json records keyed by company code, whether the file lists them or maps them. */
export function stockRecords(file: J): Map<string, J> {
  const out = new Map<string, J>();
  const put = (code: string, v: J) => code && v && typeof v === 'object' && !Array.isArray(v) && out.set(code, { ...obj(out.get(code)), ...v });
  const walk = (v: J, depth: number) => {
    if (Array.isArray(v)) return v.forEach((x) => typeof (x?.symbol ?? x?.code ?? x?.ticker) === 'string' && put(codeOf(x.symbol ?? x.code ?? x.ticker), x));
    if (!v || typeof v !== 'object' || depth > 3) return;
    for (const [k, x] of Object.entries(v) as [string, J][]) {
      if (CODE.test(k) && x && typeof x === 'object' && !Array.isArray(x)) put(codeOf(k), x);
      else if (['stocks', 'symbols', 'markets', 'us', 'kr', 'items'].includes(k)) walk(x, depth + 1);
    }
  };
  walk(file, 0);
  return out;
}

export function buildStocks(live: J, league: J, file: J, views?: Map<string, J>): Map<string, Stock> {
  const out = new Map<string, Stock>();
  const toss = new Map<string, J>(Object.entries(obj(live?.toss?.quotes)).map(([k, v]) => [codeOf(k), v]));
  const eff = new Map<string, J>(Object.entries(obj(live?.effective_quotes)).map(([k, v]) => [codeOf(k), v]));
  const fund = new Map<string, J>(['us', 'kr'].flatMap((m) => Object.entries(obj(league?.fundamentals?.[m]?.symbols)).map(([k, v]): [string, J] => [codeOf(k), v])));
  const extra = stockRecords(file);
  for (const code of new Set([...knownCodes, ...extra.keys(), ...toss.keys(), ...eff.keys(), ...fund.keys()])) {
    if (!code) continue;
    const [e, f, x] = [eff.get(code), fund.get(code), extra.get(code)];
    const market = marketOf(code);
    const feed = toss.get(code);
    const own = x?.toss_quote ?? x?.toss ?? x?.quote;
    // Both files carry quotes and are written by different jobs, so the later one wins.
    const later = own && time(own.timestamp) > Math.max(time(feed?.timestamp), time(e?.as_of));
    const t = later || !feed ? (own ? { ...obj(feed), ...own } : feed) : feed;
    const q = later || (!e && t) ? t : { last: e?.last ?? t?.last, change_pct: e?.change_pct ?? t?.change_pct, timestamp: e?.as_of ?? t?.timestamp };
    const close = x?.latest_close;
    const feedName = [x?.name_kr, x?.name_ko, x?.name, t?.name, e?.name].find((s) => typeof s === 'string' && s && codeOf(s) !== code);
    out.set(code, {
      code, market, cur: market === 'kr' ? 'KRW' : 'USD',
      name: koName(code) ?? feedName ?? code,
      en: [f?.shortName, x?.name_en, x?.name].find((s) => typeof s === 'string' && /^[\x20-\x7e]+$/.test(s))?.trim(),
      etf: etfOf(code, t?.group, f, x),
      sector: f?.sector ?? x?.sector ?? undefined, industry: f?.industry ?? x?.industry ?? undefined,
      last: n(q?.last) ?? n(close?.close) ?? n(x?.price) ?? n(x?.last) ?? n(x?.close),
      change: changeOf(q, close, market) ?? n(x?.change_pct),
      source: later || (!e && t) ? 'toss' : (e?.source ?? undefined), asOf: q?.last !== undefined && q?.last !== null ? (q.timestamp ?? undefined) : (close?.date ?? x?.as_of ?? undefined),
      close, tier: x?.tier ?? undefined, view: views?.get(code), near: nearOf(x),
      cap: n(f?.marketCap) ?? n(x?.market_cap) ?? n(x?.marketCap), indexes: indexesOf(x), signals: signalsOf(x),
      toss: t, fund: f, extra: x, plans: [], holds: [], live: [], tests: [],
    });
  }
  const whoIs = new Map<string, string>(arr(league?.personas).map((p) => [String(p?.id), String(p?.name_kr ?? p?.id)]));
  // The daily jobs run one after another. While stocks.json is ahead of the league file, its orders, holdings and fills are the current ones.
  const ahead = extra.size > 0 && time(file?.generated_from?.toss_quotes) > time(live?.sources?.toss?.updated_at);
  for (const p of arr(league?.personas)) {
    const [id, who] = [String(p?.id ?? ''), String(p?.name_kr ?? p?.id ?? '')];
    for (const m of ['us', 'kr']) {
      const mk = obj(p?.markets?.[m]);
      const a = obj(mk.account);
      const held = new Set<string>();
      for (const pos of arr(a.positions)) {
        held.add(codeOf(pos?.symbol));
        out.get(codeOf(pos?.symbol))?.holds.push({ id, who, pos });
      }
      for (const o of arr(a.pending)) {
        const one = (sym: J, weight: number | null) => {
          const code = codeOf(sym);
          const buy = o?.type === 'BUY' || (o?.type === 'REBALANCE' && !!weight && !held.has(code));
          out.get(code)?.plans.push({ id, who, type: String(o?.type ?? ''), score: n(o?.score), weight, date: o?.signal_date, buy, raw: o });
        };
        if (o?.target_weights && typeof o.target_weights === 'object') for (const [s, w] of Object.entries(o.target_weights)) one(s, n(w));
        else one(o?.symbol, null);
      }
      for (const row of arr(a.ledger)) out.get(codeOf(row?.symbol))?.live.push({ id, who, live: true, row });
      for (const [window, sc] of Object.entries(obj(mk.backtest?.runs)))
        for (const row of arr((sc as J)?.baseline?.ledger)) out.get(codeOf(row?.symbol))?.tests.push({ id, who, live: false, window, row });
    }
  }
  for (const s of out.values()) {
    const p = s.extra?.personas;
    if (!p || (league && !ahead)) continue;
    const by = (r: J) => ({ id: String(r?.persona ?? ''), who: whoIs.get(String(r?.persona)) ?? String(r?.name_kr ?? r?.persona ?? '') });
    const [plans, holds] = [s.plans, s.holds];
    s.holds = arr(p.holding).map((r) => ({ ...by(r), pos: { ...obj(holds.find((h) => h.id === r?.persona)?.pos), ...r } }));
    s.plans = arr(p.pending_orders).map((r) => plans.find((o) => o.id === r?.persona && o.type === r?.type) ?? { ...by(r), type: String(r?.type ?? ''), score: n(r?.score), weight: n(r?.weight), date: r?.signal_date, buy: /BUY|REBALANCE/.test(r?.type ?? ''), raw: r });
    s.live = arr(p.trades).map((row) => ({ ...by(row), live: true, row }));
  }
  return out;
}

const people = (xs: { id: string }[]) => new Set(xs.map((x) => x.id)).size;
export const buyers = (s: Stock) => people(s.plans.filter((p) => p.buy));
export const holders = (s: Stock) => people(s.holds);
/** How much is going on with a company now. Orders, holdings and trader signals count the same. */
export const heat = (s: Stock) => people([...s.plans, ...s.holds]) + s.signals.length + (s.tier ? 1 : 0);

/** Busiest companies first, then the largest. */
export const byHeat = (a: Stock, b: Stock) => heat(b) - heat(a) || (b.cap ?? 0) - (a.cap ?? 0);

/** The companies worth a tile when a market has more than fit: half for the largest, half for the busiest, in the list's own order. */
export function featured(list: Stock[], size: number): Stock[] {
  if (list.length <= size) return list;
  const big = [...list].sort((a, b) => (b.cap ?? 0) - (a.cap ?? 0) || Number(KNOWN.has(b.code)) - Number(KNOWN.has(a.code)));
  const busy = list.filter(heat).sort(byHeat);
  const keep = new Set([...big.slice(0, Math.ceil(size / 2)), ...busy, ...big]);
  const top = new Set([...keep].slice(0, size));
  return list.filter((s) => top.has(s));
}

/** Companies whose name, English name or code matches, best match first. */
export function findStocks(list: Stock[], text: string): Stock[] {
  const squash = (v: string) => v.toLowerCase().replace(/[\s.&-]/g, '');
  const q = squash(text);
  if (!q) return list;
  const rank = (s: Stock) => {
    const [name, code, en] = [squash(s.name), squash(s.code), squash(s.en ?? '')];
    return code === q || name === q ? 0 : name.startsWith(q) ? 1 : code.startsWith(q) ? 2 : en.startsWith(q) ? 3 : name.includes(q) ? 4 : en.includes(q) ? 5 : -1;
  };
  return list.map((s) => ({ s, r: rank(s) })).filter((x) => x.r >= 0).sort((a, b) => a.r - b.r).map((x) => x.s);
}

/**
 * Companies a news item is about: tickers the feed attached first, then names found in the text.
 * Companies outside NAMES are matched by full name, longest first, so 에코프로비엠 does not also count as 에코프로.
 * Their names must have four letters or more, because short ones (대상, 한화) are also everyday words or group names.
 */
export function mentions(x: { title: string; text?: string; tags: string[] }, more: [code: string, name: string][] = []): string[] {
  const tags = new Set(x.tags.map(codeOf));
  const text = `${x.title}\n${x.text ?? ''}\n${x.tags.join('\n')}`;
  const out = knownCodes.filter((c) => tags.has(c) || KNOWN.get(c)!.re.test(text));
  let rest = text;
  for (const [code, name] of more) {
    const at = rest.includes(name);
    if (at) rest = rest.replaceAll(name, ' ');
    if (at || tags.has(code)) out.push(code);
  }
  return out;
}

export function newsNames(stocks: Map<string, Stock>): [string, string][] {
  return [...stocks.values()].filter((s) => !s.etf && !KNOWN.has(s.code)).map((s): [string, string] => [s.code, /[가-힣]/.test(s.name) && s.name.length >= 4 ? s.name : '\0']).sort((a, b) => b[1].length - a[1].length);
}

export interface Day { d: string; v: number }
const DAY = /^\d{4}-?\d{2}-?\d{2}/;
const dayOf = (v: J) => (typeof v === 'string' && DAY.test(v) ? v.slice(0, 10).replace(/^(\d{4})(\d{2})(\d{2}).*/, '$1-$2-$3') : '');

/** Daily closes for one company in stocks_history.json. Accepts rows, [date, close] pairs, date maps and parallel arrays. */
export function historyOf(file: J, code: string): Day[] {
  const find = (v: J, depth: number): J => {
    if (!v || typeof v !== 'object' || depth > 3) return undefined;
    if (Array.isArray(v)) return v.find((x) => codeOf(x?.symbol ?? x?.code ?? x?.ticker) === code);
    for (const [k, x] of Object.entries(v)) if (codeOf(k) === code) return x;
    for (const k of ['stocks', 'symbols', 'history', 'markets', 'us', 'kr', 'items']) {
      const hit = find(v[k], depth + 1);
      if (hit) return hit;
    }
  };
  const read = (v: J, depth = 0): Day[] => {
    if (Array.isArray(v))
      return v.map((r) => (Array.isArray(r) ? { d: dayOf(r[0]), v: n(r.at(r.length >= 5 ? 4 : 1)) } : { d: dayOf(r?.date ?? r?.timestamp ?? r?.d), v: n(r?.close ?? r?.adj_close ?? r?.c) })).filter((x): x is Day => !!x.d && !!x.v);
    if (!v || typeof v !== 'object' || depth > 2) return [];
    const [dates, closes] = [v.dates ?? v.date, v.closes ?? v.close];
    if (Array.isArray(dates) && Array.isArray(closes)) return dates.map((d: J, i: number) => ({ d: dayOf(d), v: n(closes[i]) })).filter((x): x is Day => !!x.d && !!x.v);
    const map = Object.entries(v).filter(([k]) => DAY.test(k)).map(([k, x]) => ({ d: dayOf(k), v: n((x as J)?.close ?? x) })).filter((x): x is Day => !!x.v);
    if (map.length) return map;
    for (const k of ['bars', 'daily', 'candles', 'candles_1d', 'history', 'prices', 'closes', 'rows']) {
      const got = read(v[k], depth + 1);
      if (got.length) return got;
    }
    return [];
  };
  return read(find(file, 0)).sort((a, b) => a.d.localeCompare(b.d));
}

/**
 * Prices known for a company, oldest first. A stored history is used on its own. Without one, the few daily closes a feed
 * keeps are joined with fill prices on the days before them.
 */
export function pricePoints(s: Stock, candles: J[], history: Day[] = []): Day[] {
  const byDay = new Map<string, number[]>();
  const add = (d: J, v: J) => {
    const x = n(v);
    if (typeof d === 'string' && d && x) byDay.set(d.slice(0, 10), [...(byDay.get(d.slice(0, 10)) ?? []), x]);
  };
  if (history.length < 20)
    for (const { row } of [...s.tests, ...s.live]) {
      if (row?.side) add(row.date, row.price);
      else (add(row?.entry_date, row?.entry_price), add(row?.exit_date, row?.exit_price));
    }
  const days = new Map([...byDay].map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length]));
  for (const h of history) days.set(h.d, h.v);
  for (const c of candles) {
    const v = n(c?.close);
    const d = String(c?.timestamp ?? c?.date ?? '').slice(0, 10);
    if (v && d) days.set(d, v);
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([d, v]) => ({ d, v }));
}
