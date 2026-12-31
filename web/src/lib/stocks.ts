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
  /** This company's record in stocks.json, once that file is published. */
  extra?: J;
  plans: Plan[];
  holds: Hold[];
  live: Fill[];
  tests: Fill[];
}

const etfOf = (code: string, group: J, fund: J, extra: J): boolean => {
  if (KNOWN.has(code)) return false;
  const u = extra?.universe ?? extra?.type;
  if (typeof u === 'string') return /etf/i.test(u);
  if (typeof extra?.is_etf === 'boolean') return extra.is_etf;
  if (typeof fund?.is_etf === 'boolean') return fund.is_etf;
  return !(typeof group === 'string' && /stock/.test(group));
};

/** stocks.json records keyed by company code, whether the file lists them or maps them. */
export function stockRecords(file: J): Map<string, J> {
  const out = new Map<string, J>();
  const put = (code: string, v: J) => code && v && typeof v === 'object' && !Array.isArray(v) && out.set(code, { ...obj(out.get(code)), ...v });
  const walk = (v: J, depth: number) => {
    if (Array.isArray(v)) return v.forEach((x) => typeof x?.symbol === 'string' && put(codeOf(x.symbol), x));
    if (!v || typeof v !== 'object' || depth > 3) return;
    for (const [k, x] of Object.entries(v) as [string, J][]) {
      if (/^(\d{6}|[A-Z]{1,5}([.-][A-Z])?)(\.K[SQ])?$/.test(k) && x && typeof x === 'object' && !Array.isArray(x)) put(codeOf(k), x);
      else if (['stocks', 'symbols', 'markets', 'us', 'kr', 'items'].includes(k)) walk(x, depth + 1);
    }
  };
  walk(file, 0);
  return out;
}

export function buildStocks(live: J, league: J, file: J): Map<string, Stock> {
  const out = new Map<string, Stock>();
  const toss = new Map<string, J>(Object.entries(obj(live?.toss?.quotes)).map(([k, v]) => [codeOf(k), v]));
  const eff = new Map<string, J>(Object.entries(obj(live?.effective_quotes)).map(([k, v]) => [codeOf(k), v]));
  const fund = new Map<string, J>(['us', 'kr'].flatMap((m) => Object.entries(obj(league?.fundamentals?.[m]?.symbols)).map(([k, v]): [string, J] => [codeOf(k), v])));
  const extra = stockRecords(file);
  for (const code of new Set([...knownCodes, ...extra.keys(), ...toss.keys(), ...eff.keys(), ...fund.keys()])) {
    if (!code) continue;
    const [t, e, f, x] = [toss.get(code), eff.get(code), fund.get(code), extra.get(code)];
    const market = /^\d/.test(code) ? 'kr' : 'us';
    const feedName = [x?.name_kr, x?.name_ko, x?.name, t?.name, e?.name].find((s) => typeof s === 'string' && s && codeOf(s) !== code);
    out.set(code, {
      code, market, cur: market === 'kr' ? 'KRW' : 'USD',
      name: koName(code) ?? feedName ?? code,
      en: typeof f?.shortName === 'string' ? f.shortName.trim() : undefined,
      etf: etfOf(code, t?.group, f, x),
      sector: f?.sector ?? undefined, industry: f?.industry ?? undefined,
      last: n(e?.last) ?? n(t?.last), change: n(e?.change_pct) ?? n(t?.change_pct), source: e?.source ?? undefined, asOf: e?.as_of ?? t?.timestamp ?? undefined,
      toss: t, fund: f, extra: x, plans: [], holds: [], live: [], tests: [],
    });
  }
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
  return out;
}

/** Companies a news item is about: tickers the feed attached first, then names found in the text. */
export function mentions(x: { title: string; text?: string; tags: string[] }): string[] {
  const tags = new Set(x.tags.map(codeOf));
  const text = `${x.title}\n${x.text ?? ''}\n${x.tags.join('\n')}`;
  return knownCodes.filter((c) => tags.has(c) || KNOWN.get(c)!.re.test(text));
}

/** Prices known for a company, oldest first: daily closes where a feed has them, fill prices on the days between. */
export function pricePoints(s: Stock, candles: J[]): { d: string; v: number }[] {
  const byDay = new Map<string, number[]>();
  const add = (d: J, v: J) => {
    const x = n(v);
    if (typeof d === 'string' && d && x) byDay.set(d.slice(0, 10), [...(byDay.get(d.slice(0, 10)) ?? []), x]);
  };
  for (const { row } of [...s.tests, ...s.live]) {
    if (row?.side) add(row.date, row.price);
    else (add(row?.entry_date, row?.entry_price), add(row?.exit_date, row?.exit_price));
  }
  const days = new Map([...byDay].map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length]));
  for (const c of candles) {
    const v = n(c?.close);
    const d = String(c?.timestamp ?? c?.date ?? '').slice(0, 10);
    if (v && d) days.set(d, v);
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([d, v]) => ({ d, v }));
}
