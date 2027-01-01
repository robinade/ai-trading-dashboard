import { arr, obj, type J } from '../lib/data';
import { money, n, num, pct, tone } from '../lib/format';
import { href } from '../lib/router';
import { asReturn, pendingText, signed, stopOf } from './AccountView';
import { Empty, MARKETS, Stats } from './bits';
import { Chart } from './Chart';
import { stockHref, useNames, useStocks } from './names';
import { codeOf } from '../lib/stocks';

/** Both markets of the team account side by side: equity, cash, open positions with entry and stop, and what comes next. */
export function TeamView({ team, limit, brief }: { team: J; limit?: J; brief?: boolean }) {
  return (
    <div className="split">
      {MARKETS.map(([m, t]) => {
        const a = obj(team?.markets?.[m]);
        return (
          <div key={m} className="stack tight">
            <h3>{t} <small>{a.as_of ? `기준일 ${a.as_of}` : ''}</small></h3>
            {a.initialized ? <Side a={a} m={m} limit={n(limit)} brief={brief} /> : <Empty>{a.note ?? '아직 개설되지 않은 계좌입니다.'}</Empty>}
          </div>
        );
      })}
    </div>
  );
}

function Side({ a, m, limit, brief }: { a: J; m: string; limit: number | null; brief?: boolean }) {
  const names = useNames();
  const { stocks } = useStocks(true);
  const cur = a.currency ?? (m === 'kr' ? 'KRW' : 'USD');
  const r = obj(a.returns);
  const held = arr(a.positions);
  const probation = n(arr(a.daily).at(-1)?.probation_pct);
  return (
    <>
      <Stats
        items={[
          ['평가액', money(a.equity, cur)],
          ['누적 수익률', pct(r.cumulative_return_pct, true), tone(r.cumulative_return_pct)],
          ['현금', pct(a.cash_pct, false, 1)],
          ...(probation === null ? [] : [['수습 비중', `${pct(probation, false, 1)}${limit === null ? '' : ` / ${num(limit)}%`}`] as [string, string]]),
        ]}
      />
      {!brief && arr(a.equity_curve).length > 1 && <Chart zero height={200} series={[{ id: 'eq', label: '팀 계좌', points: asReturn(a.equity_curve, a.initial_capital) }]} fmt={signed} label="팀 계좌 누적 수익률" />}
      {held.length ? (
        <div className="scroll">
          <table className="brief">
            <thead><tr><th>보유 종목</th><th className="r">비중</th><th className="r">진입가</th><th className="r">손절가</th><th className="r">현재가</th></tr></thead>
            <tbody>
              {held.map((p, i) => {
                const s = stocks.get(codeOf(p?.symbol));
                const [last, stop, entry] = [s?.last ?? n(p?.last_close), stopOf(p), n(p?.entry_price)];
                return (
                  <tr key={p?.symbol ?? i}>
                    <th><a href={stockHref(p?.symbol)}>{names(p?.symbol).replace(/ \([^()]*\)$/, '')}</a></th>
                    <td className="r">{pct(p?.weight_pct, false, 1)}</td>
                    <td className="r">{money(entry, cur)} <small>{p?.entry_date}</small></td>
                    <td className="r">{money(stop, cur)} {stop !== null && last ? <small>{pct((stop / last - 1) * 100, true, 1)}</small> : null}</td>
                    <td className="r">{money(last, cur)} {entry && last ? <span className={tone(last / entry - 1)}>{pct((last / entry - 1) * 100, true)}</span> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p>{arr(a.ledger).length ? '지금은 보유한 종목이 없습니다.' : `${a.state?.start_date ?? ''} 종가 기준으로 시작했고 아직 체결이 없습니다. 자본 전부가 현금입니다.`}</p>}
      <p>다음 세션: {arr(a.pending).length || !Array.isArray(a.pending) ? pendingText(a.pending, names) : '예정된 주문이 없습니다'} <a href={href(['meetings'], { tab: 'decisions' })}>회의 결정</a></p>
    </>
  );
}
