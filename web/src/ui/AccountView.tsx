import { arr, obj, type J } from '../lib/data';
import { rowsOf } from '../lib/universe';
import { n, enumText, money, num, pct, tone, type Cur } from '../lib/format';
import { rawHref, type Path } from '../lib/search';
import { Chart } from './Chart';
import { Empty, Fold, Stats } from './bits';
import { useNames } from './names';
import { Table } from './Table';
import { Rest, Value } from './Value';

export const asReturn = (curve: J, capital: number) => rowsOf(curve).map((p) => ({ d: p?.date, v: typeof p?.equity === 'number' && capital ? (p.equity / capital - 1) * 100 : null }));
export const asDrawdown = (rows: J) => arr(rows).map((p) => ({ d: p?.date, v: typeof p?.drawdown_pct === 'number' ? -p.drawdown_pct : null }));
/** Backtest files carry equity only, so the drawdown line is derived from it. */
export function drawdownOf(curve: J) {
  let peak = -Infinity;
  return rowsOf(curve).map((p) => {
    if (typeof p?.equity !== 'number') return { d: p?.date, v: null };
    peak = Math.max(peak, p.equity);
    return { d: p.date, v: (p.equity / peak - 1) * 100 };
  });
}
/** The stop price of a position, worked out from the entry when only a percentage is stored. */
export function stopOf(p: J): number | null {
  const given = n(p?.stop) ?? n(p?.stop_price);
  if (given !== null) return given;
  const [entry, gap] = [n(p?.entry_price), n(p?.stop_pct)];
  return entry !== null && gap !== null ? entry * (1 - (gap < 1 ? gap : gap / 100)) : null;
}
export const signed = (v: number) => pct(v, true);

export function pendingText(p: J, names: (s: string) => string): string {
  if (p === null || p === undefined) return '계획 없음';
  if (Array.isArray(p)) {
    if (!p.length) return '유지 또는 현금';
    return p.map((o) => (o?.target_weights ? `리밸런싱 ${Object.keys(o.target_weights).length}종목` : `${enumText(o?.type ?? o?.action ?? o?.side)} ${names(o?.symbol ?? '')}`)).join(', ');
  }
  if (!p.action || p.action === 'CASH') return '현금 보유';
  return `${enumText(p.action)}${p.symbol ? ' ' + names(p.symbol) : ''}`;
}

const SHOWN = ['initialized', 'market', 'currency', 'note', 'state', 'as_of', 'initial_capital', 'equity', 'cash', 'cash_pct', 'positions', 'pending', 'equity_curve', 'daily', 'ledger', 'returns', 'drawdown'];

export function AccountView({ acc, name, file, at }: { acc: J; name: string; file: string; at: Path }) {
  const names = useNames();
  const a = obj(acc);
  const cur: Cur = a.currency;
  const r = obj(a.returns);
  const dd = obj(a.drawdown);
  const ctx = { cur };
  const capital = a.initial_capital ?? 0;
  if (!a.initialized)
    return (
      <div>
        <Empty>{a.note ?? '아직 개설되지 않은 계좌입니다.'}</Empty>
        <Stats items={[['시작 자본', money(a.initial_capital, cur)]]} />
        <Rest data={a} shown={['initialized', 'market', 'currency', 'note', 'initial_capital', ...SHOWN.filter((k) => a[k] === null || (Array.isArray(a[k]) && !a[k].length))]} ctx={ctx} />
      </div>
    );
  return (
    <div className="stack">
      <Stats
        items={[
          ['평가액', money(a.equity, cur)],
          ['누적 수익률', pct(r.cumulative_return_pct, true), tone(r.cumulative_return_pct)],
          ['현재 낙폭', pct(dd.current_pct)],
          ['최대 낙폭', pct(dd.max_pct)],
          ['현금', `${money(a.cash, cur)} (${pct(a.cash_pct, false, 1)})`],
          ['다음 세션', pendingText(a.pending, names)],
        ]}
      />
      <div className="split">
        <div>
          <h3>누적 수익률</h3>
          <Chart zero series={[{ id: 'eq', label: name, points: asReturn(a.equity_curve, capital) }]} fmt={signed} label={`${name} 누적 수익률`} />
        </div>
        <div>
          <h3>고점 대비 낙폭</h3>
          <Chart zero fill series={[{ id: 'dd', label: '낙폭', color: '#7a4fb5', points: asDrawdown(dd.curve) }]} fmt={(v) => pct(v)} label={`${name} 낙폭`} />
        </div>
      </div>
      <div>
        <h3>보유 종목</h3>
        {arr(a.positions).length ? <Table rows={a.positions} ctx={ctx} cols={['symbol', 'shares', 'entry_date', 'entry_price', 'last_close', 'market_value', 'unrealized_pnl', 'weight_pct', { k: 'stop', label: '손절가', right: true, get: stopOf, render: (p) => money(stopOf(p), cur) }]} caption="보유 종목" /> : <Empty>지금은 보유한 종목이 없습니다. 자본 전부가 현금입니다.</Empty>}
      </div>
      <div>
        <h3>다음 세션 예정 주문</h3>
        {Array.isArray(a.pending) ? <Table rows={a.pending} ctx={ctx} cols={['type', 'symbol', 'score', 'signal_date']} caption="예정 주문" /> : <Value v={a.pending} ctx={ctx} />}
      </div>
      <div>
        <h3>수익 지표</h3>
        <Value v={{ ...r, ...Object.fromEntries(Object.entries(dd).filter(([k]) => k !== 'curve')) }} ctx={ctx} />
      </div>
      <div>
        <h3>체결 원장</h3>
        <Table rows={arr(a.ledger)} ctx={ctx} cols={['date', 'side', 'symbol', 'price', 'shares', 'net_pnl', 'reason']} sort={['date', -1]} caption="체결" />
      </div>
      <div>
        <h3>일별 기록</h3>
        <Table rows={arr(a.daily)} ctx={ctx} cols={['date', 'equity', 'cumulative_return_pct', 'drawdown_pct', 'cash']} sort={['date', -1]} caption="일별" />
      </div>
      <Fold title={`계좌 상태 원본 (기준일 ${a.as_of ?? '-'}, 처리 ${num(a.state?.session ?? a.state?.sessions_processed)}세션)`}>
        <Value v={a.state} ctx={ctx} />
      </Fold>
      <Rest data={a} shown={SHOWN} ctx={ctx} />
      <p className="hint">
        <a href={rawHref(file, at)}>이 계좌의 원본 데이터 보기</a>
      </p>
    </div>
  );
}
