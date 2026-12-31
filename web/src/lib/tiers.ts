import { arr, obj, type J } from './data';
import { n } from './format';

export const TIERS = ['adopted', 'probation', 'rejected'] as const;
export const TIER_KO: Record<string, string> = { adopted: '정식', probation: '수습', rejected: '탈락' };
export const tierText = (t: J): string => TIER_KO[String(t)] ?? (t ? String(t) : '-');

const SEAT_KO: Record<string, string> = { Trend: '추세', Breakout: '돌파', Reversal: '반전', Momentum: '모멘텀', 'Mean Reversion': '평균 회귀', 'Relative Strength': '상대 강도' };

/** MOM120_21 TOP5 R20 MKT reads as: 120-session momentum skipping the last 21, top 5, rebalanced every 20, only in an up market. */
export function ruleText(name: J): string {
  const s = String(name ?? '');
  if (SEAT_KO[s]) return SEAT_KO[s];
  const m = /^(MOM|RS)(\d+)(?:_(\d+))? TOP(\d+) R(\d+)( MKT)?$/.exec(s);
  if (!m) return s;
  return `${m[2]}세션 ${m[1] === 'RS' ? '상대 강도' : '수익률'}${m[3] ? `(최근 ${m[3]}세션 제외)` : ''} 상위 ${m[4]}곳, ${m[5]}세션마다 교체${m[6] ? ', 시장이 약하면 현금' : ''}`;
}

const CHECKS: [RegExp, string][] = [[/^profit$/, '수익'], [/^ex-largest-winner$/, '최대 수익 거래를 뺀 수익'], [/^3x costs$/, '비용 3배 수익'], [/^MDD$/, '최대 낙폭'], [/^(total )?(positions|trades)$/, '거래 수']];
/** "holdout 3x costs -0.27% <= 0" in Korean. Anything that does not fit the pattern is shown as written. */
export function failText(f: J): string {
  const m = /^(qualification|holdout) (.+?) (-?[\d./]+%?) (<=|>=|<|>) (-?[\d.]+%?)$/.exec(String(f));
  const what = m && CHECKS.find(([re]) => re.test(m[2]))?.[1];
  if (!m || !what) return String(f);
  return `${m[1] === 'holdout' ? '홀드아웃' : '예선'} ${what} ${m[3]}${m[2] === 'MDD' ? ` (한도 ${m[5]})` : ''}`;
}

export interface Rule { id: string; name: string; tier: string; type: string; picks: string[]; asCash: boolean; size: number | null; stop: number | null; holdout: number | null; luck: number | null; fails: string[]; raw: J }

/** Rules of one market with today's picks, best tier first. Either half of the data may be missing. */
export function rulesOf(file: J, m: string): Rule[] {
  const policy = obj(file?.policy?.markets?.[m]?.rules);
  const today = obj(file?.markets?.[m]?.tier_candidates?.rules);
  const lists = obj(file?.markets?.[m]?.rule_tiers ?? file?.policy?.markets?.[m]?.tiers);
  const ids = [...new Set([...Object.keys(policy), ...Object.keys(today), ...Object.values(lists).flatMap((l) => arr(l).map(String))])];
  const order = (t: string) => (TIERS as readonly string[]).indexOf(t) + 1 || 9;
  return ids
    .map((id): Rule => {
      const [p, d] = [obj(policy[id]), obj(today[id])];
      return {
        id, name: String(p.name ?? d.name ?? ''), type: String(p.type ?? d.type ?? ''),
        tier: String(p.tier ?? d.tier ?? Object.keys(lists).find((t) => arr(lists[t]).includes(id)) ?? ''),
        picks: arr(d.picks).map(String), asCash: d.market_filter_ok === false,
        size: n(p.max_position_pct_of_equity ?? d.max_position_pct_of_equity), stop: n(p.stop_pct ?? d.stop_pct),
        holdout: n(p.holdout_profit_pct), luck: n(p.dsr_after_fix), fails: arr(p.elimination_failures).map(String), raw: { ...d, ...p },
      };
    })
    .sort((a, b) => order(a.tier) - order(b.tier) || (b.holdout ?? -999) - (a.holdout ?? -999));
}
