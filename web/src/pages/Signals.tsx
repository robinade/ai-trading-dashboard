import { useMemo } from 'react';
import { arr, obj, useFile, type J } from '../lib/data';
import { num, when } from '../lib/format';
import { href, useParam } from '../lib/router';
import { universesIn, universeOf } from '../lib/universe';
import { rawHref } from '../lib/search';
import { Empty, MARKETS, PageHead, Section, Seg, Stats, WithFile } from '../ui/bits';
import { Bars, PALETTE } from '../ui/Chart';
import { useNames } from '../ui/names';
import { pickHistory, SignalLanes } from '../ui/SignalLanes';
import { RuleTiers, Tier } from '../ui/Tiers';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';

export function Signals() {
  const s = useFile('signals.json');
  const [m, setM] = useParam('m', 'us');
  const [t, setT] = useParam('t', 'T5');
  const [want, setU] = useParam('u', 'broad');
  const [span, setSpan] = useParam('span', '0');
  const names = useNames();
  const groups = universesIn(s.data, m);
  const u = groups.some(([k]) => k === want) ? want : (groups[0]?.[0] ?? 'etf');
  return (
    <>
      <PageHead title="신호">완료된 일봉으로 계산한 다음 세션 진입 후보입니다. 개별 기업, 기업과 ETF, ETF를 따로 계산합니다. 현금은 조건을 만족한 종목이 없다는 뜻입니다.</PageHead>
      <div className="tools sticky">
        <Seg label="시장" value={m} onChange={setM} options={MARKETS} />
        {groups.length > 1 && <Seg label="대상" value={u} onChange={setU} options={groups} />}
        {u === 'etf' && <Seg label="기간" value={span} onChange={setSpan} options={[['0', '전체'], ['250', '최근 250세션'], ['60', '최근 60세션']]} />}
      </div>
      <WithFile file="signals.json" s={s}>
        {(d) => {
          const M = universeOf(d, m, u);
          const st = obj(M.strategies);
          const info = Object.fromEntries(arr(d.strategies).map((x) => [x?.id, x]));
          const cur = st[t] ? t : Object.keys(st)[0];
          return (
            <>
              <Section title={`최신 신호 (${M.as_of ?? '-'})`} aside={<a href={href(['candidates'])}>개별 기업 후보와 규칙 등급</a>} data={st}>
                <div className="scroll">
                  <table className="signal-now">
                    <thead>
                      <tr>
                        <th>전략</th>
                        <th>선택</th>
                        <th className="r">점수</th>
                        {u !== 'etf' && <><th className="r">조건을 채운 곳</th><th>등급</th></>}
                        <th>규칙</th>
                        <th>기록 시각</th>
                        <th>기록 출처</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(Object.entries(st) as [string, J][]).map(([id, x]) => (
                        <tr key={id} className={id === cur ? 'on' : ''}>
                          <th>
                            <a href={href(['signals'], { m, t: id, span, u: want === 'broad' ? undefined : want })}>
                              {id} {x?.name ?? info[id]?.name}
                            </a>
                          </th>
                          <td className={x?.latest?.pick && x.latest.pick !== 'CASH' ? 'has-pick' : 'quiet'}>{x?.latest?.pick ? names(x.latest.pick) : '-'}</td>
                          <td className="r">{num(x?.latest?.score, 4)}</td>
                          {u !== 'etf' && <><td className="r">{num(x?.latest?.eligible_count)}</td><td><Tier t={x?.latest?.team_proposal_status} /></td></>}
                          <td className="wide">{info[id]?.description}</td>
                          <td>{when(x?.latest?.recorded_at)}</td>
                          <td>{x?.latest?.source ?? '-'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
              {u === 'broad' && (
                <Section title="T1부터 T6, XS1부터 XS4까지 오늘 고른 기업" data={d.stock_universes}>
                  <RuleTiers file={d.stock_universes} m={m} />
                </Section>
              )}
              {u !== 'etf' && cur && (
                <>
                  <div className="tools">
                    <Seg label="전략" value={cur} onChange={setT} options={Object.keys(st).map((x) => [x, x])} />
                  </div>
                  <Section title={`${cur} ${info[cur]?.name ?? ''} 상위 후보`} data={st[cur]}>
                    <p className="lede">{info[cur]?.description}</p>
                    <Top x={obj(st[cur])} m={m} />
                  </Section>
                </>
              )}
              {u === 'etf' && <Section title="세션마다 고른 종목" data={M}>
                <SignalLanes market={M} lane={30} last={Number(span)} />
              </Section>}
              {u === 'etf' && cur && (
                <>
              <div className="tools">
                <Seg label="전략" value={cur} onChange={setT} options={Object.keys(st).map((x) => [x, x])} />
              </div>
              <Section title={`${cur} ${st[cur]?.name ?? ''} 이력`} data={st[cur]}>
                <p className="lede">{info[cur]?.description}</p>
                <One key={m + cur} s={st[cur]} m={m} />
              </Section>
                </>
              )}
              {M.saved_latest_snapshot && <Section title="저장된 스냅샷" data={M.saved_latest_snapshot}>
                <p className="hint">신호 생성기가 파일로 남긴 원본입니다. 위 최신 신호보다 오래됐을 수 있습니다. 후보별 점수까지 볼 수 있습니다.</p>
                <Value v={M.saved_latest_snapshot} />
              </Section>}
              <Rest data={M} shown={['as_of', 'strategies', 'saved_latest_snapshot', 'universe', 'symbols', 'symbol_names_kr']} />
              <Rest data={d} shown={['strategies', 'markets', 'stock_universes']} />
              <p className="hint"><a href={rawHref('signals.json', u === 'etf' ? ['markets', m] : ['stock_universes', 'markets', m, u])}>이 시장의 원본 신호 데이터</a></p>
            </>
          );
        }}
      </WithFile>
    </>
  );
}

/** Today's ranking inside one strategy, for the company universes, which have no long history yet. */
function Top({ x, m }: { x: J; m: string }) {
  const l = obj(x.latest);
  const ctx = { cur: m === 'kr' ? 'KRW' : 'USD' };
  return (
    <div className="stack">
      {arr(l.top_candidates).length ? <Table rows={arr(l.top_candidates)} ctx={ctx} cols={['rank', 'symbol', 'score', 'close', 'day_change_pct', 'ret_3d_pct', 'ret_10d_pct', 'ret_20d_pct']} hide={['name_kr', 'kind']} sort={['rank', 1]} caption="상위 후보" /> : <Empty>오늘 조건을 채운 종목이 없습니다.</Empty>}
      {arr(x.history).length > 0 && <><h3>신호 생성 기록</h3><Table rows={arr(x.history)} cols={['signal_date', 'pick', 'score', 'top3', 'generated_at_kst']} hide={['universe', 'seat']} sort={['generated_at_kst', -1]} page={10} caption="신호 생성" /></>}
      <Rest data={l} shown={['date', 'recorded_at', 'pick', 'pick_name_kr', 'pick_kind', 'score', 'eligible_count', 'team_proposal_status', 'top_candidates', 'universe', 'source']} />
      <Rest data={x} shown={['id', 'name', 'latest', 'history']} />
    </div>
  );
}

function One({ s, m }: { s: J; m: string }) {
  const names = useNames();
  const hist = useMemo(() => [...pickHistory(s)].map(([date, pick]) => ({ date, pick })), [s]);
  const freq = useMemo(() => {
    const f = new Map<string, number>();
    hist.forEach((h) => f.set(h.pick, (f.get(h.pick) ?? 0) + 1));
    return [...f].sort((a, b) => b[1] - a[1]);
  }, [hist]);
  const cash = freq.find(([k]) => k === 'CASH')?.[1] ?? 0;
  const h = obj(s?.history);
  return (
    <div className="stack">
      <Stats items={[['기록 세션', num(hist.length)], ['종목을 고른 세션', num(hist.length - cash)], ['현금이었던 비율', hist.length ? `${((cash / hist.length) * 100).toFixed(1)}%` : '-']]} />
      <div className="split">
        <div>
          <h3>고른 횟수</h3>
          <Bars fmt={(v) => `${v}세션`} items={freq.map(([k, v], i) => ({ label: names(k), v, color: k === 'CASH' ? '#b9cfc3' : PALETTE[i % PALETTE.length] }))} />
        </div>
        <div>
          <h3>날짜별 선택</h3>
          <Table rows={hist} cols={['date', 'pick']} sort={['date', -1]} page={12} caption="날짜별 선택" />
        </div>
      </div>
      <h3>신호 생성 기록</h3>
      <Table rows={arr(h.signals_log)} cols={['signal_date', 'pick', 'score', 'generated_at_kst']} sort={['generated_at_kst', -1]} caption="신호 생성" />
      <div className="split">
        <div>
          <h3>T5 기준 계좌가 기록한 신호</h3>
          <Table rows={arr(h.paper)} sort={['date', -1]} caption="T5 계좌 신호" />
        </div>
        <div>
          <h3>팀 계좌가 기록한 신호</h3>
          <Table rows={arr(h.team)} sort={['date', -1]} caption="팀 계좌 신호" />
        </div>
      </div>
      <div className="split">
        <div>
          <h3>예선 신호</h3>
          <Table rows={arr(h.backtest?.qualification)} sort={['signal_date', -1]} page={10} caption="예선 신호" />
        </div>
        <div>
          <h3>홀드아웃 신호</h3>
          <Table rows={arr(h.backtest?.holdout)} sort={['signal_date', -1]} page={10} caption="홀드아웃 신호" />
        </div>
      </div>
      <Rest data={h} shown={['signals_log', 'paper', 'team', 'backtest']} />
      <Rest data={s} shown={['id', 'name', 'latest', 'history']} />
      <p className="hint">
        <a href={href(['backtests'], { m, tab: 'strategy', t: s?.id })}>이 전략의 백테스트 보기</a>
      </p>
    </div>
  );
}
