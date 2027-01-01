import { arr, type J } from '../lib/data';
import { money } from '../lib/format';

/** The few daily candles the quote feed keeps, drawn small enough for a table cell. */
export function Candles({ c, cur }: { c: J[]; cur: string }) {
  const rows = [...arr(c)].filter((x) => ['open', 'high', 'low', 'close'].every((k) => typeof x?.[k] === 'number')).sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
  if (!rows.length) return <>-</>;
  const lo = Math.min(...rows.map((r) => r.low));
  const hi = Math.max(...rows.map((r) => r.high));
  const y = (v: number) => 34 - ((v - lo) / (hi - lo || 1)) * 32;
  return (
    <svg className="candles" width={rows.length * 13} height={36} role="img" aria-label={`일봉 ${rows.length}개`}>
      {rows.map((r, i) => (
        <g key={i} className={r.close >= r.open ? 'up' : 'down'}>
          <title>{`${String(r.timestamp).slice(0, 10)} 시가 ${money(r.open, cur)} 고가 ${money(r.high, cur)} 저가 ${money(r.low, cur)} 종가 ${money(r.close, cur)}`}</title>
          <line x1={i * 13 + 6} x2={i * 13 + 6} y1={y(r.high)} y2={y(r.low)} />
          <rect x={i * 13 + 2} width={8} y={Math.min(y(r.open), y(r.close))} height={Math.max(1.5, Math.abs(y(r.open) - y(r.close)))} />
        </g>
      ))}
    </svg>
  );
}
