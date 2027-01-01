import type { J } from './data';

export type Cur = 'USD' | 'KRW' | string | null | undefined;
export type Tone = 'up' | 'down' | undefined;
export interface Ctx {
  cur?: Cur;
  /** Config objects store ratios such as stop_pct as fractions (0.04 = 4%). */
  fraction?: boolean;
  names?: (s: string) => string;
}

export const isNil = (v: J) => v === null || v === undefined || v === '';
export const EMPTY = '-';

export const n = (v: J): number | null => {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return null;
};

export function num(v: J, d = 2): string {
  const x = n(v);
  return x === null ? (isNil(v) ? EMPTY : String(v)) : x.toLocaleString('ko-KR', { maximumFractionDigits: d });
}

export function pct(v: J, sign = false, d = 2): string {
  const x = n(v);
  if (x === null) return isNil(v) ? EMPTY : String(v);
  const r = Math.abs(x) < 0.5 / 10 ** d ? 0 : x;
  return (sign && r > 0 ? '+' : '') + r.toLocaleString('ko-KR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
}

export function money(v: J, cur: Cur, sign = false): string {
  const x = n(v);
  if (x === null) return isNil(v) ? EMPTY : String(v);
  const s = x < 0 ? '-' : sign && x > 0 ? '+' : '';
  const a = Math.abs(x);
  if (cur === 'KRW') return `${s}${a.toLocaleString('ko-KR', { maximumFractionDigits: 0 })}원`;
  const body = a.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return cur === 'USD' ? `${s}$${body}` : s + body;
}

export function when(v: J): string {
  if (typeof v !== 'string') return isNil(v) ? EMPTY : String(v);
  const m = v.match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/);
  return m ? `${m[1]} ${m[2]}` : v;
}

export const tone = (v: J): Tone => {
  const x = n(v);
  return x === null || Math.abs(x) < 1e-9 ? undefined : x > 0 ? 'up' : 'down';
};

export const bytes = (v: J) => {
  const x = n(v);
  if (x === null) return EMPTY;
  return x >= 1e6 ? `${(x / 1e6).toFixed(1)} MB` : x >= 1e3 ? `${(x / 1e3).toFixed(1)} KB` : `${x} B`;
};

const ENUM: Record<string, string> = {
  SURVIVED: '생존', FIRED: '탈락', 'INSUFFICIENT EVIDENCE': '증거 부족', CASH: '현금', BUY: '매수', SELL: '매도',
  HOLD: '유지', 'HOLD/CASH': '유지 또는 현금', REBALANCE: '리밸런싱', INITIALIZE: '계좌 개설', 'NO HIRE': '채용 없음',
  ok: '정상', partial: '일부 오류', error: '오류', missing: '없음', not_initialized: '아직 개설 전', unchanged: '변화 없음',
  qualification: '예선', holdout: '홀드아웃', 'qualification+holdout': '예선과 홀드아웃', baseline: '기본 비용', stressed: '비용 3배',
  us: '미국', kr: '한국', US: '미국', KR: '한국',
  time_exit_open: '보유 기간 만료, 시가 청산', stop_intraday: '장중 손절', stop_gap_open: '갭 하락 손절', window_end_close: '구간 종료 청산',
  quant_zscore_reverted: 'z점수 회귀', value_reverted_50sma: '50일선 회귀', rebalance_trim: '리밸런싱 축소', rebalance_exit: '리밸런싱 청산',
  turtle_10d_low_exit: '10일 저가 이탈', contrarian_target_50sma: '50일선 목표 도달', pivot_trend_broken: '추세 이탈',
  thesis_exit_200sma: '200일선 논지 이탈', macro_trend_exit: '매크로 추세 이탈',
  trend: '추세', contrarian: '역발상', growth: '성장', macro: '매크로', barbell: '바벨', quant: '퀀트', risk_parity: '리스크 패리티',
  value_proxy: '가치', mean_reversion: '평균회귀', fixed: '고정 손절', thesis_only: '논지 이탈 때만', trailing: '추적 손절', atr: 'ATR 손절',
  panic_derisk: '낙폭 때 축소', buy_more: '낙폭 때 추가 매수', normal: '평소대로', all: '전체 종목', etfs_only: 'ETF만',
  idea: '아이디어', queued: '대기', testing: '시험 중', adopted: '채택', rejected: '기각', 'forward-testing': '전진 검증 중',
  historical_seat: '기존 전략', historical_persona: '페르소나', experiment: '실험', persona_mutation: '페르소나 변이',
  toss: '토스', mockinvest: '모의투자 사이트',
  us_etf: '미국 ETF', kr_etf: '국내 ETF', league_us_stock: '리그 미국 주식', league_kr_stock: '리그 국내 주식',
  off: '휴장 또는 마감', day: '데이마켓', regular: '정규장', pre: '프리마켓', post: '애프터마켓', after: '애프터마켓',
  eco: '경제', pol: '정치·정책',
  'Information Technology': '기술', 'Health Care': '헬스케어', Financials: '금융', Telecommunications: '통신', 'Consumer Discretionary': '경기소비재', 'Consumer Staples': '필수소비재', Materials: '소재',
  Technology: '기술', 'Consumer Cyclical': '경기소비재', 'Communication Services': '커뮤니케이션', 'Financial Services': '금융', Healthcare: '헬스케어',
  'Consumer Defensive': '필수소비재', Energy: '에너지', Industrials: '산업재', 'Basic Materials': '소재', Utilities: '유틸리티', 'Real Estate': '부동산',
  probation: '수습', bullish: '강세', neutral: '중립', bearish: '약세', signal_entry: '신호에 따라 매수', single_pick: '한 종목 선택', cross_sectional: '순위 상위 묶음', broad: '개별 기업', broad_combined: '기업과 ETF 함께',
  paper: '논문', github_repo: 'GitHub 저장소', product: '제품 발표', news: '뉴스', x_post: 'X 글',
};
const ENUM_KEYS = new Set([
  'status', 'side', 'action', 'type', 'pick', 'outcome', 'final_status', 'window', 'market', 'style', 'stop_style', 'dd_behavior',
  'universe_filter', 'exit_reason', 'reason', 'kind', 'source', 'group', 'backtest_status', 'pending_action', 'next_signal', 't5_signal',
  'sector', 'position', 'category', 'universe', 'source_type', 'decision', 'hired', 'pending_summary', 'risk_verdict', 'scenario', 'original_leader', 'positions',
]);
export const enumText = (v: J): string => (typeof v === 'string' ? (ENUM[v] ?? v) : v === true ? '예' : v === false ? '아니오' : isNil(v) ? EMPTY : String(v));

const MONEY = new Set([
  'equity', 'cash', 'initial_capital', 'starting_capital', 'capital', 'peak_equity', 'market_value', 'fees', 'fee', 'cash_after', 'entry_fee',
  'exit_fee', 'cost_basis', 'baseline_fees', 'stressed_fees', 'ending_cash', 'price', 'entry_price', 'exit_price', 'stop', 'close', 'last',
  'last_close', 'prev_close', 'prev_daily_close', 'open', 'high', 'low',
]);
const MONEY_SIGNED = new Set([
  'unrealized_pnl', 'net_profit', 'realized_pnl', 'cash_change', 'gross_pnl', 'net_pnl', 'baseline_net', 'largest_winner_net', 'adjusted_net',
  'stressed_net', 'baseline_gross', 'change',
]);
const FRACTION = new Set([
  'net_return_on_cost', 'cost_base', 'cost_stress', 'cost_per_side', 'current_dd', 'STOP_PCT', 'SIZE_FRACTION', 'MAX_DD', 'size_fraction',
  'returnOnEquity', 'profitMargins', 'operatingMargins', 'revenueGrowth', 'earningsGrowth', 'hit_rate',
]);
const FRACTION_IN_CONFIG = new Set(['stop_pct', 'atr_risk_pct', 'trailing_pct', 'dd_trigger_pct', 'pyramid_trigger_pct']);
const PERCENT_PLAIN = new Set(['dividendYield', 'debtToEquity']);
const SYMBOL = new Set(['symbol', 'pick', 'position', 'pending_symbol', 'next_signal', 't5_signal', 'benchmark']);
const signedPct = (k: string) => /return|profit|change|minus|winner_pct|Growth|_on_cost/.test(k);

export interface Cell {
  text: string;
  tone?: Tone;
  right?: boolean;
}

/** Format one scalar by its schema field name. Unknown names fall back to a plain rendering. */
export function cell(key: string, v: J, ctx: Ctx = {}): Cell {
  if (isNil(v)) return { text: EMPTY };
  if (typeof v === 'boolean') return { text: v ? '예' : '아니오' };
  const x = n(v);
  if (typeof v === 'number' && x !== null) {
    if (FRACTION.has(key) || (ctx.fraction && FRACTION_IN_CONFIG.has(key))) {
      const s = signedPct(key);
      const small = Math.abs(x) < 0.01 && /cost_/.test(key);
      return { text: pct(x * 100, s, small ? 3 : 2), tone: s ? tone(x) : undefined, right: true };
    }
    if (key.endsWith('_pct') || PERCENT_PLAIN.has(key)) {
      const s = signedPct(key);
      return { text: pct(x, s), tone: s ? tone(x) : undefined, right: true };
    }
    if (key.endsWith('_pct_points')) return { text: pct(x, true) + 'p', tone: tone(x), right: true };
    if (MONEY_SIGNED.has(key)) return { text: money(x, ctx.cur, true), tone: tone(x), right: true };
    if (MONEY.has(key)) return { text: money(x, ctx.cur), right: true };
    if (key === 'bytes' || key === 'total_bytes') return { text: bytes(x), right: true };
    if (key === 'big') return { text: x ? '중요' : '일반' };
    return { text: num(x, Math.abs(x) < 1 ? 4 : 2), right: true };
  }
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T/.test(s)) return { text: when(s) };
  if (ENUM_KEYS.has(key) && ENUM[s]) return { text: ENUM[s] };
  if (SYMBOL.has(key) && ctx.names) return { text: ctx.names(s) };
  if (key === 'positions' && ctx.names) return { text: s.split(',').map((p) => ctx.names!(p.trim())).join(', ') };
  return { text: s };
}
