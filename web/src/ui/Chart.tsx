import { useEffect, useId, useMemo, useRef, useState, type PointerEvent } from 'react';

export interface Point {
  d: string;
  v: number | null | undefined;
}
export interface Series {
  id: string;
  label: string;
  color?: string;
  points: Point[];
  dash?: boolean;
  /** Extra text for the readout, such as the money amount behind a percentage. */
  note?: (i: number) => string;
}

// Red and blue are reserved for gains and losses, so categorical colours stay away from both.
export const PALETTE = ['#0a6b4f', '#d99400', '#7a4fb5', '#e06d2f', '#1f98ad', '#bb4488', '#7f8f14', '#6b4a2e', '#5b6b7a', '#38b27a', '#b79b5b', '#9a7fd1'];

export function useWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T>(null);
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    setW(el.clientWidth);
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, w];
}

export function niceScale(lo: number, hi: number, count: number): { lo: number; hi: number; step: number } {
  if (!Number.isFinite(lo) || !Number.isFinite(hi)) return { lo: 0, hi: 1, step: 0.5 };
  if (hi - lo < 1e-9) {
    const pad = Math.abs(hi) > 1000 ? Math.abs(hi) * 0.01 : 1;
    lo -= pad;
    hi += pad;
  }
  const raw = (hi - lo) / count;
  const p = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * p).find((x) => x >= raw - 1e-12)!;
  return { lo: Math.floor(lo / step + 1e-9) * step, hi: Math.ceil(hi / step - 1e-9) * step, step };
}

const day = (d: string) => Date.parse(d.length <= 10 ? d + 'T00:00:00Z' : d);
const RANGES: [string, number][] = [['전체', 0], ['1년', 365], ['3개월', 92], ['1개월', 31]];

export interface Mark {
  d: string;
  v: number;
  up: boolean;
  text: string;
}

interface Props {
  series: Series[];
  /** Buys (pointing up) and sells (pointing down) placed on the price they were filled at. */
  marks?: Mark[];
  height?: number;
  fmt?: (v: number) => string;
  axis?: (v: number) => string;
  zero?: boolean;
  fill?: boolean;
  label?: string;
}

/** Line chart drawn on graph paper: every major square is one axis step. */
export function Chart({ series, marks = [], height = 300, fmt = (v) => String(v), axis, zero, fill, label = '추이 그래프' }: Props) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const [range, setRange] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const clip = useId();
  const B = 24;

  const data = useMemo(() => {
    const clean = series.map((s, i) => ({ ...s, color: s.color ?? PALETTE[i % PALETTE.length], points: s.points.filter((p) => p?.d && typeof p.v === 'number' && Number.isFinite(p.v)) as { d: string; v: number }[] }));
    const last = Math.max(...clean.flatMap((s) => (s.points.length ? [day(s.points.at(-1)!.d)] : [])));
    const from = range ? last - range * 864e5 : -Infinity;
    const cut = clean.map((s) => ({ ...s, points: s.points.filter((p) => day(p.d) >= from) }));
    const dates = [...new Set(cut.flatMap((s) => s.points.map((p) => p.d)))].sort();
    const dots = marks.filter((k) => day(k.d) >= from && Number.isFinite(k.v));
    const vals = [...cut.flatMap((s) => s.points.map((p) => p.v)), ...dots.map((k) => k.v)];
    const all = new Set(clean.flatMap((s) => s.points.map((p) => p.d)));
    const span = all.size > 1 ? last - Math.min(...[...all].map(day)) : 0;
    return { cut, dates, dots, lo: Math.min(...vals), hi: Math.max(...vals), span: span / 864e5, maps: cut.map((s) => new Map(s.points.map((p) => [p.d, p.v]))) };
  }, [series, marks, range]);

  if (!series.some((s) => s.points.length)) return <p className="empty">그릴 기록이 아직 없습니다.</p>;

  const { cut, dates, maps } = data;
  const rows = height < 170 ? 3 : 5;
  const sc = niceScale(zero ? Math.min(0, data.lo) : data.lo, zero ? Math.max(0, data.hi) : data.hi, rows);
  const n = Math.round((sc.hi - sc.lo) / sc.step);
  const H = height - B - 6;
  const cellPx = H / n;
  const ax = axis ?? fmt;
  const L = Math.max(36, ...Array.from({ length: n + 1 }, (_, i) => ax(sc.hi - i * sc.step).length * 7.6 + 12));
  const W = Math.max(10, w - L - 2);
  const t0 = day(dates[0] ?? '2026-01-01');
  const t1 = day(dates.at(-1) ?? '2026-01-02');
  const one = dates.length < 2;
  const x = (d: string) => (one ? L + W / 2 : L + ((day(d) - t0) / (t1 - t0)) * W);
  const y = (v: number) => 6 + H - ((v - sc.lo) / (sc.hi - sc.lo)) * H;
  const gridX = [];
  for (let gx = L; gx <= L + W + 0.5; gx += cellPx) gridX.push(gx);
  const labelEvery = Math.max(1, Math.ceil(92 / cellPx));

  const move = (e: PointerEvent<SVGSVGElement>) => {
    const px = e.clientX - e.currentTarget.getBoundingClientRect().left;
    if (one) return setHover(0);
    const t = t0 + ((px - L) / W) * (t1 - t0);
    let a = 0;
    let b = dates.length - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (day(dates[m]) < t) a = m;
      else b = m;
    }
    setHover(Math.abs(day(dates[a]) - t) < Math.abs(day(dates[b]) - t) ? a : b);
  };
  const hi = hover !== null && hover < dates.length ? hover : null;
  const at = dates[hi ?? dates.length - 1];
  const minor = cellPx / 5;

  return (
    <figure className="chart">
      <div className="chart-top">
        <span className="chart-date">{at}</span>
        {data.span > 100 && (
          <label className="chart-range">
            기간{' '}
            <select value={range} onChange={(e) => (setRange(Number(e.target.value)), setHover(null))}>
              {RANGES.filter(([, v]) => v < data.span).map(([t, v]) => (
                <option key={v} value={v}>
                  {t}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div ref={ref} style={{ height }}>
        {w > 0 && (
          <svg width={w} height={height} role="img" aria-label={label} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}>
            <defs>
              <pattern id={clip} x={L} y={6} width={minor} height={minor} patternUnits="userSpaceOnUse">
                <path d={`M${minor} 0H0V${minor}`} className="grid-minor" fill="none" />
              </pattern>
            </defs>
            <rect x={L} y={6} width={W} height={H} className="paper" />
            <rect x={L} y={6} width={W} height={H} fill={`url(#${clip})`} />
            {Array.from({ length: n + 1 }, (_, i) => (
              <g key={i}>
                <line x1={L} x2={L + W} y1={6 + i * cellPx} y2={6 + i * cellPx} className="grid-major" />
                <text x={L - 7} y={6 + i * cellPx + 4} textAnchor="end">
                  {ax(sc.hi - i * sc.step)}
                </text>
              </g>
            ))}
            {gridX.map((gx, i) => (
              <g key={i}>
                <line x1={gx} x2={gx} y1={6} y2={6 + H} className="grid-major" />
                {!one && i % labelEvery === 0 && gx < L + W - 40 && (
                  <text x={gx} y={height - 6}>
                    {new Date(t0 + ((gx - L) / W) * (t1 - t0)).toISOString().slice(data.span > 200 && !range ? 2 : 5, data.span > 200 && !range ? 7 : 10)}
                  </text>
                )}
              </g>
            ))}
            {sc.lo < 0 && sc.hi > 0 && <line x1={L} x2={L + W} y1={y(0)} y2={y(0)} className="zero" />}
            {cut.map((s) => {
              if (!s.points.length) return null;
              if (s.points.length === 1) return <circle key={s.id} cx={x(s.points[0].d)} cy={y(s.points[0].v)} r={5} fill={s.color} />;
              const d = s.points.map((p, i) => `${i ? 'L' : 'M'}${x(p.d).toFixed(1)} ${y(p.v).toFixed(1)}`).join('');
              return (
                <g key={s.id}>
                  {fill && <path d={`${d}L${x(s.points.at(-1)!.d)} ${y(0)}L${x(s.points[0].d)} ${y(0)}Z`} fill={s.color} opacity={0.16} />}
                  <path d={d} fill="none" stroke={s.color} strokeWidth={2} strokeLinejoin="round" strokeDasharray={s.dash ? '6 4' : undefined} />
                </g>
              );
            })}
            {data.dots.map((k, i) => (
              <path key={i} className={k.up ? 'mark buy' : 'mark sell'} d={k.up ? 'M0 1L5 10H-5Z' : 'M0 -1L5 -10H-5Z'} transform={`translate(${x(k.d).toFixed(1)} ${y(k.v).toFixed(1)})`} />
            ))}
            {hi !== null && (
              <>
                <line x1={x(at)} x2={x(at)} y1={6} y2={6 + H} className="cursor" />
                {cut.map((s, i) => (maps[i].has(at) ? <circle key={s.id} cx={x(at)} cy={y(maps[i].get(at)!)} r={3.5} fill={s.color} stroke="#fff" /> : null))}
              </>
            )}
          </svg>
        )}
      </div>
      <figcaption className="legend">
        {cut.map((s, i) => {
          const v = maps[i].get(at) ?? (hi === null ? s.points.at(-1)?.v : undefined);
          return (
            <span key={s.id}>
              <i style={{ background: s.color }} />
              {s.label} <b>{v === undefined ? '-' : fmt(v)}</b>
            </span>
          );
        })}
      </figcaption>
      {marks.length > 0 && (
        <p className="mark-read" aria-live="off">
          {data.dots.filter((k) => k.d === at).slice(0, 5).map((k, i) => <span key={i}>{k.text}</span>)}
        </p>
      )}
      {one && <p className="hint">기록이 하루치뿐이라 점 하나로 표시됩니다. 다음 세션부터 선이 이어집니다.</p>}
    </figure>
  );
}

/** Small multiple used in persona grids. */
export function Spark({ points, color = '#0a6b4f', height = 72, base }: { points: Point[]; color?: string; height?: number; base?: number }) {
  const v = points.map((p) => p.v).filter((x): x is number => typeof x === 'number');
  if (v.length < 2) return <div className="spark" style={{ height }} />;
  const lo = Math.min(...v, base ?? Infinity);
  const hi = Math.max(...v, base ?? -Infinity);
  const y = (a: number) => 38 - ((a - lo) / (hi - lo || 1)) * 36;
  return (
    <svg className="spark" viewBox="0 0 100 40" preserveAspectRatio="none" style={{ height }} aria-hidden>
      {base !== undefined && <line x1="0" x2="100" y1={y(base)} y2={y(base)} className="zero" vectorEffect="non-scaling-stroke" />}
      <path d={v.map((a, i) => `${i ? 'L' : 'M'}${((i / (v.length - 1)) * 100).toFixed(2)} ${y(a).toFixed(2)}`).join('')} fill="none" stroke={color} strokeWidth="1.8" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}

/** Horizontal bars around zero, for comparing a few percentages. */
export function Bars({ items, fmt, max }: { items: { label: string; v: number | null | undefined; color?: string; note?: string; href?: string }[]; fmt: (v: number) => string; max?: number }) {
  const m = max ?? Math.max(1e-9, ...items.map((i) => Math.abs(i.v ?? 0)));
  const neg = items.some((i) => (i.v ?? 0) < 0);
  return (
    <div className="bars">
      {items.map((i) => (
        <div key={i.label} className="bar-row">
          <span className="bar-label">{i.href ? <a href={i.href}>{i.label}</a> : i.label}</span>
          <span className={`bar-track ${neg ? 'mid' : ''}`}>
            {typeof i.v === 'number' && (
              <i style={{ width: `${(Math.abs(i.v) / m) * (neg ? 50 : 100)}%`, background: i.color ?? (i.v < 0 ? 'var(--down)' : 'var(--up)'), [neg && i.v < 0 ? 'right' : 'left']: neg ? '50%' : 0 }} />
            )}
          </span>
          <span className="bar-value">{typeof i.v === 'number' ? fmt(i.v) : (i.note ?? '-')}</span>
        </div>
      ))}
    </div>
  );
}
