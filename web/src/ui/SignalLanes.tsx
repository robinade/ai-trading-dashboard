import { useMemo, useState, type PointerEvent } from 'react';
import { arr, obj, type J } from '../lib/data';
import { PALETTE, useWidth } from './Chart';
import { useNames } from './names';

export const SEATS = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6'];

/** One pick per session and strategy, newest record winning when a date was recorded more than once. */
export function pickHistory(strategy: J): Map<string, string> {
  const h = obj(strategy?.history);
  const m = new Map<string, string>();
  const put = (rows: J, key: string) => arr(rows).forEach((r) => r?.[key] && typeof r.pick === 'string' && m.set(r[key], r.pick));
  put(h.backtest?.qualification, 'signal_date');
  put(h.backtest?.holdout, 'signal_date');
  put(h.paper, 'date');
  put(h.team, 'date');
  put(h.signals_log, 'signal_date');
  if (Array.isArray(strategy?.history)) put(strategy.history, 'signal_date');
  const l = strategy?.latest;
  if (l?.date && l.pick) m.set(l.date, l.pick);
  return m;
}

/** Every session's pick as a coloured cell. Blank paper means cash; hatching means the strategy never ran that window. */
export function SignalLanes({ market, seats, lane = 22, last = 0 }: { market: J; seats?: string[]; lane?: number; last?: number }) {
  const names = useNames();
  const [ref, w] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const strategies = obj(market?.strategies);
  const ids = seats ?? Object.keys(strategies);
  const { maps, dates, symbols } = useMemo(() => {
    const maps = ids.map((id) => pickHistory(strategies[id]));
    let dates = [...new Set(maps.flatMap((m) => [...m.keys()]))].sort();
    if (last) dates = dates.slice(-last);
    const freq = new Map<string, number>();
    maps.forEach((m) => dates.forEach((d) => m.has(d) && m.get(d) !== 'CASH' && freq.set(m.get(d)!, (freq.get(m.get(d)!) ?? 0) + 1)));
    return { maps, dates, symbols: [...freq].sort((a, b) => b[1] - a[1]).map(([s]) => s) };
  }, [market, ids.join(), last]);
  const colour = (s: string) => PALETTE[symbols.indexOf(s) % PALETTE.length];
  if (!dates.length) return <p className="empty">신호 기록이 아직 없습니다.</p>;
  const L = 30;
  const W = Math.max(10, w - L);
  const cw = W / dates.length;
  const gap = 4;
  const H = ids.length * (lane + gap);
  const i = hover ?? dates.length - 1;
  const move = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left - L;
    setHover(Math.max(0, Math.min(dates.length - 1, Math.floor(px / cw))));
  };
  return (
    <figure className="lanes">
      <div ref={ref}>
        {w > 0 && (
          <svg width={w} height={H + 20} role="img" aria-label={`${ids.join(', ')} 신호 이력 ${dates.length}세션`} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}>
            <defs>
              <pattern id="hatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" className="hatch" />
              </pattern>
            </defs>
            {ids.map((id, row) => {
              const y = row * (lane + gap);
              const runs: { a: number; b: number; p?: string }[] = [];
              dates.forEach((d, k) => {
                const p = maps[row].get(d);
                const r = runs.at(-1);
                if (r && r.p === p) r.b = k;
                else runs.push({ a: k, b: k, p });
              });
              return (
                <g key={id}>
                  <text x={0} y={y + lane / 2 + 5}>{id}</text>
                  <rect x={L} y={y} width={W} height={lane} className="lane-bg" />
                  {runs.map((r) =>
                    r.p === 'CASH' ? null : (
                      <rect key={r.a} x={L + r.a * cw} y={y} width={Math.max(0.6, (r.b - r.a + 1) * cw - (cw > 6 ? 1 : 0))} height={lane} fill={r.p ? colour(r.p) : 'url(#hatch)'} />
                    ),
                  )}
                </g>
              );
            })}
            {hover !== null && <line x1={L + (i + 0.5) * cw} x2={L + (i + 0.5) * cw} y1={0} y2={H} className="cursor" />}
            <text x={L} y={H + 14}>{dates[0]}</text>
            <text x={w} y={H + 14} textAnchor="end">{dates.at(-1)}</text>
          </svg>
        )}
      </div>
      <figcaption>
        <p className="lanes-read">
          <b>{dates[i]}</b>
          {ids.map((id, k) => (
            <span key={id}>
              {id} {maps[k].has(dates[i]) ? names(maps[k].get(dates[i])!) : '기록 없음'}
            </span>
          ))}
        </p>
        <p className="legend">
          {symbols.map((s) => (
            <span key={s}>
              <i style={{ background: colour(s) }} />
              {names(s)}
            </span>
          ))}
          <span>
            <i className="cash" />
            현금
          </span>
          {ids.some((_, k) => dates.some((d) => !maps[k].has(d))) && (
            <span>
              <i className="none" />
              예선 탈락 등으로 기록 없음
            </span>
          )}
        </p>
      </figcaption>
    </figure>
  );
}
