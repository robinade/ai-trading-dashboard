export interface MdTable {
  heading: string;
  columns: string[];
  rows: Record<string, string>[];
}
export interface MdSection {
  heading: string;
  level: number;
  markdown: string;
}

/** Drop inline markdown so a table cell or heading can be used as plain text. */
export const plain = (s: string) =>
  s.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').replace(/<!--[\s\S]*?-->/g, '').trim();

const splitRow = (line: string) =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split(/(?<!\\)\|/).map((c) => c.replace(/\\\|/g, '|').trim());

export function mdTables(md: unknown): MdTable[] {
  if (typeof md !== 'string') return [];
  const lines = md.split('\n');
  const out: MdTable[] = [];
  let heading = '';
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^\s*```/.test(l)) fence = !fence;
    if (fence) continue;
    const h = l.match(/^#{1,6}\s+(.*)/);
    if (h) heading = plain(h[1]);
    if (l.trim().startsWith('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(lines[i + 1] ?? '')) {
      const columns = splitRow(l).map(plain);
      const rows: Record<string, string>[] = [];
      i += 2;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        const cells = splitRow(lines[i]);
        rows.push(Object.fromEntries(columns.map((c, j) => [c, cells[j] ?? ''])));
        i++;
      }
      i--;
      out.push({ heading, columns, rows });
    }
  }
  return out;
}

export function mdSections(md: unknown): MdSection[] {
  if (typeof md !== 'string') return [];
  const out: MdSection[] = [];
  let cur: MdSection = { heading: '', level: 0, markdown: '' };
  let fence = false;
  for (const l of md.split('\n')) {
    if (/^\s*```/.test(l)) fence = !fence;
    const h = fence ? null : l.match(/^(#{1,6})\s+(.*)/);
    if (h) {
      if (cur.heading || cur.markdown.trim()) out.push(cur);
      cur = { heading: plain(h[2]), level: h[1].length, markdown: '' };
    } else cur.markdown += l + '\n';
  }
  if (cur.heading || cur.markdown.trim()) out.push(cur);
  return out;
}

export interface Lesson {
  period: string;
  market: string;
  team: number;
  t5: number;
  hold: number;
  verdict: string;
  line: string;
}
const P = '([+-]?[\\d.,]+)%';

/** Weekly lines written by relative_score.py: "- [start~end] market team x% | T5 기준 x% (..) | 보유유지 .. x% (..) | 현금 .. → verdict". */
export function lessonLines(md: unknown): Lesson[] {
  if (typeof md !== 'string') return [];
  const out: Lesson[] = [];
  const f = (s: string) => Number(s.replace(/,/g, ''));
  for (const raw of md.split('\n')) {
    const line = plain(raw);
    const m = line.match(new RegExp(`^-\\s*\\[([^\\]]+)\\]\\s*(\\S+)\\s+팀\\s*${P}.*?T5 기준\\s*${P}.*?보유유지[^|]*?${P}[^→]*(?:→|->)\\s*(.+)$`));
    if (m) out.push({ period: m[1], market: m[2], team: f(m[3]), t5: f(m[4]), hold: f(m[5]), verdict: m[6].trim(), line });
  }
  return out;
}

export interface Baseline {
  market: string;
  window: string;
  t5: number;
  bench: string;
  hold: number;
}
export function baselineLines(md: unknown): Baseline[] {
  if (typeof md !== 'string') return [];
  const re = new RegExp(`(미국|한국)\\s*(예선|미공개)\\s*:\\s*T5\\s*${P}\\s*vs\\s*(.+?)\\s*(?:보유유지\\s*)?${P}`, 'g');
  return [...md.matchAll(re)].map((m) => ({ market: m[1], window: m[2], t5: Number(m[3]), bench: m[4].replace(/\s*보유유지$/, ''), hold: Number(m[5]) }));
}

function normCdf(x: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(x));
  const d = 0.3989422804014327 * Math.exp((-x * x) / 2);
  const p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x >= 0 ? 1 - p : p;
}
function normInv(p: number): number {
  let lo = -8;
  let hi = 8;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (normCdf(mid) < p) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

/** Best daily Sharpe expected from luck alone after `trials` attempts of `nObs` days (Bailey and Lopez de Prado). */
export function luckSharpe(trials: number, nObs: number): number {
  if (trials <= 1 || nObs < 3) return 0;
  const g = 0.5772156649;
  return ((1 - g) * normInv(1 - 1 / trials) + g * normInv(1 - 1 / (trials * Math.E))) / Math.sqrt(nObs - 1);
}
/** Deflated Sharpe ratio: the chance that a daily Sharpe beats the luck bar. */
export function dsr(sr: number, nObs: number, trials: number, skew = 0, kurt = 3): number {
  const den = Math.sqrt(Math.max(1e-9, 1 - skew * sr + ((kurt - 1) / 4) * sr * sr));
  return normCdf(((sr - luckSharpe(trials, nObs)) * Math.sqrt(nObs - 1)) / den);
}
/** Daily Sharpe a normal-looking strategy needs for DSR >= 0.95. */
export const neededSharpe = (trials: number, nObs: number) => luckSharpe(trials, nObs) + 1.6449 / Math.sqrt(nObs - 1);
