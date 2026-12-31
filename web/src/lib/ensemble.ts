import { arr, obj, type J } from './data';
import { codeOf, isCode } from './stocks';

/** The five independent voices of the ensemble, in reading order. An unknown family is shown after them. */
export const FAMILIES: [id: string, short: string][] = [['technical', '기술'], ['fundamentals', '재무'], ['valuation', '밸류에이션'], ['personas', '투자자 8명'], ['sentiment', '뉴스 심리']];
export const familyName = (id: J): string => FAMILIES.find(([k]) => k === id)?.[1] ?? String(id ?? '-');

const SIGNALS: Record<string, string> = { bullish: '강세', neutral: '중립', bearish: '약세' };
export const viewText = (s: J): string => SIGNALS[String(s)] ?? (s ? String(s) : '-');
export const viewTone = (s: J): 'up' | 'down' | undefined => (s === 'bullish' ? 'up' : s === 'bearish' ? 'down' : undefined);

/** Families in reading order with their names, whatever the record holds. */
export function voicesOf(r: J): [id: string, view: J][] {
  const a = obj(r?.analysts);
  const known = FAMILIES.map(([k]) => k).filter((k) => a[k]);
  return [...known, ...Object.keys(a).filter((k) => !known.includes(k))].map((k) => [k, obj(a[k])]);
}

/** A family with nothing to go on reports a neutral zero, which is not an opinion. */
export const spoke = (v: J): boolean => !!v && v.available !== false && typeof v.score === 'number';

export const rankingOf = (file: J, m: string): J[] =>
  arr(file?.markets?.[m]?.candidates).filter((r) => isCode(codeOf(r?.symbol))).sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999));

export function viewsByCode(file: J): Map<string, J> {
  return new Map(Object.keys(obj(file?.markets)).flatMap((m) => rankingOf(file, m).map((r): [string, J] => [codeOf(r.symbol), r])));
}

/** The files write long family names inside sentences. */
export const plainReason = (s: J): string => String(s ?? '').replace(/\(T1~T6포함\)/g, '').replace(/ · /g, ', ');
