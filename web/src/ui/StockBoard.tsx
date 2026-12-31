import { money, pct, tone } from '../lib/format';
import { buyers, holders, type Stock } from '../lib/stocks';
import { stockHref } from './names';

const people = (xs: { id: string }[]) => new Set(xs.map((x) => x.id)).size;

/** What personas and traders are doing with a company right now, in a few characters. */
export function activity(s: Stock): string {
  const sell = people(s.plans.filter((p) => p.type === 'SELL'));
  return [holders(s) && `보유 ${holders(s)}명`, buyers(s) && `매수 대기 ${buyers(s)}명`, sell && `매도 대기 ${sell}명`, s.signals.length && `신호 ${s.signals.map((g) => g.seat).join(' ')}`].filter(Boolean).join(', ');
}

/** One graph-paper square per company. The tint follows the day's move and is full strength at 4%. */
export function StockBoard({ list }: { list: Stock[] }) {
  return (
    <ul className="board">
      {list.map((s) => {
        const t = tone(s.change);
        const depth = Math.min(1, Math.abs(s.change ?? 0) / 4) * 15;
        const act = activity(s);
        return (
          <li key={s.code} style={t && { background: `color-mix(in srgb, var(--${t}) ${depth.toFixed(1)}%, var(--sheet))` }} className={act ? 'busy' : ''}>
            <a href={stockHref(s.code)}>
              <b>{s.name}</b>
              <span className="board-price">{s.last === null ? '시세 없음' : money(s.last, s.cur)}</span>
              <span className={`board-move ${t ?? ''}`}>{pct(s.change, true)}</span>
              {act && <span className="board-act">{act}</span>}
            </a>
          </li>
        );
      })}
    </ul>
  );
}
