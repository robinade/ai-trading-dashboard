import { useMemo } from 'react';
import { arr, isDoc, obj, useFile, type J } from '../lib/data';
import { cell, enumText, num, pct, tone } from '../lib/format';
import { label } from '../lib/labels';
import { href, useParam } from '../lib/router';
import { rawHref } from '../lib/search';
import { asReturn, drawdownOf, signed } from '../ui/AccountView';
import { Empty, MARKETS, PageHead, Section, Seg, Stats, Status, Tabs, WithFile } from '../ui/bits';
import { Chart, PALETTE } from '../ui/Chart';
import { Doc } from '../ui/Markdown';
import { useNames } from '../ui/names';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';

const TABS: [string, string][] = [['summary', '탈락 검증과 생존'], ['strategy', '전략별 상세'], ['report', '보고서와 가격 자료'], ['assumptions', '가정과 엔진']];
const WINDOWS: [string, string][] = [['qualification', '예선'], ['holdout', '홀드아웃']];
const SCEN: [string, string][] = [['baseline', '기본 비용'], ['stressed', '비용 3배']];

export function Backtests() {
  const s = useFile('backtests.json');
  const [m, setM] = useParam('m', 'us');
  const [tab, setTab] = useParam('tab', 'summary');
  return (
    <>
      <PageHead title="백테스트">전략 여섯 개를 예선에서 거르고, 남은 전략만 한 번도 보지 않은 홀드아웃 구간에서 다시 시험했습니다.</PageHead>
      <Tabs value={tab} onChange={setTab} options={TABS} />
      <WithFile file="backtests.json" s={s}>
        {(d) => {
          const M = obj(d.markets?.[m]);
          const cap = d.engine?.MARKETS?.[m]?.capital ?? (m === 'kr' ? 1e8 : 1e5);
          return (
            <>
              {tab !== 'assumptions' && (
                <div className="tools sticky">
                  <Seg label="시장" value={m} onChange={setM} options={MARKETS} />
                </div>
              )}
              {tab === 'summary' && <Summary M={M} m={m} cap={cap} />}
              {tab === 'strategy' && <Strategy M={M} m={m} cap={cap} />}
              {tab === 'report' && (
                <>
                  <Section title="백테스트 보고서" data={M.report}>{isDoc(M.report) ? <Doc doc={M.report} file="backtests.json" at={['markets', m, 'report']} /> : <Empty>보고서가 아직 없습니다.</Empty>}</Section>
                  <Section title="가격 자료 정보" data={M.data_meta}><Value v={M.data_meta} /></Section>
                </>
              )}
              {tab === 'assumptions' && (
                <>
                  <Section title="결과를 보기 전에 고정한 가정" data={d.assumptions}>{isDoc(d.assumptions) ? <Doc doc={d.assumptions} hideTitle file="backtests.json" at={['assumptions']} /> : <Empty>가정 문서가 아직 없습니다.</Empty>}</Section>
                  <Section title="엔진 설정" data={d.engine}><Value v={d.engine} /></Section>
                </>
              )}
              <Rest data={M} shown={['market', 'currency', 'report', 'qualification', 'qualification_decisions', 'holdout', 'survivors', 'strategies', 'data_meta']} />
              <Rest data={d} shown={['assumptions', 'engine', 'markets']} />
            </>
          );
        }}
      </WithFile>
    </>
  );
}

function Summary({ M, m, cap }: { M: J; m: string; cap: number }) {
  const [w, setW] = useParam('w', 'qualification');
  const [sc, setSc] = useParam('s', 'baseline');
  const names = useNames();
  const st = Object.entries(obj(M.strategies)) as [string, J][];
  const cur = M.currency ?? (m === 'kr' ? 'KRW' : 'USD');
  const series = useMemo(() => st.map(([id, x], i) => ({ id, label: `${id} ${x?.name ?? ''}`, color: PALETTE[i % PALETTE.length], points: asReturn(x?.windows?.[w]?.scenarios?.[sc]?.equity_curve, cap) })).filter((x) => x.points.length), [M, w, sc]);
  const checks = (win: string) => {
    const ids = new Map<string, string>();
    st.forEach(([, x]) => arr(x?.windows?.[win]?.checks).forEach((c) => ids.set(c?.id, `${c?.label} ${c?.threshold ?? ''}`)));
    return [...ids];
  };
  return (
    <>
      <Section title="최종 결과" aside={<a href={href(['candidates'])}>개별 기업 규칙 등급</a>} data={M.survivors}>
        <Stats
          items={[
            ['최종 채용', M.survivors?.hired ? `${M.survivors.hired} ${M.strategies?.[M.survivors.hired]?.name ?? ''}` : enumText(M.holdout?.decision)],
            ['예선 통과', arr(M.survivors?.qualification).join(', ') || '없음'],
            ['홀드아웃 생존', arr(M.survivors?.holdout).join(', ') || '없음'],
            ['예선 1위', M.qualification?.original_leader ?? '-'],
          ]}
        />
      </Section>
      {WINDOWS.map(([win, t]) => (
        <Section key={win} title={`${t} 탈락 검증`} data={st}>
          <div className="scroll">
            <table className="matrix">
              <thead><tr><th>전략</th>{checks(win).map(([id, l]) => <th key={id}>{l}</th>)}<th>판정</th></tr></thead>
              <tbody>
                {st.map(([id, x]) => {
                  const W = x?.windows?.[win];
                  return (
                    <tr key={id}>
                      <th><a href={href(['backtests'], { m, tab: 'strategy', t: id, w: win })}>{id} {x?.name}</a></th>
                      {checks(win).map(([cid]) => {
                        const c = arr(W?.checks).find((y) => y?.id === cid);
                        if (!c) return <td key={cid} className="quiet">진출 못 함</td>;
                        const v = /trades/.test(cid) ? `${num(c.value)}건` : /drawdown/.test(cid) ? pct(c.value) : cell('net_pnl', c.value, { cur }).text;
                        return <td key={cid} className={c.passed ? 'pass' : 'fail'}><b aria-label={c.passed ? '통과' : '탈락'}>{c.passed ? '○' : '✕'}</b> {v}</td>;
                      })}
                      <td>{W ? <Status v={W.result?.status} text={enumText(W.result?.status)} /> : '-'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>
      ))}
      <Section title="전략별 자산 곡선" data={st}>
        <div className="tools">
          <Seg label="구간" value={w} onChange={setW} options={WINDOWS} />
          <Seg label="비용" value={sc} onChange={setSc} options={SCEN} />
        </div>
        <Chart key={m + w} zero height={380} series={series} fmt={signed} label="전략별 누적 수익률" />
      </Section>
      <Section title="성과 지표 전체" data={st}>
        <Table
          rows={st.flatMap(([, x]) => Object.values(obj(x?.windows)).map((y: J) => y?.result).filter(Boolean))}
          ctx={{ cur, names }}
          cols={['seat', { k: 'strategy', label: '이름' }, 'window', { k: 'status', render: (r) => <Status v={r?.status} text={enumText(r?.status)} /> }, 'baseline_profit_pct', 'adjusted_profit_pct', 'stressed_profit_pct', 'baseline_max_dd_pct', 'stressed_max_dd_pct', 'baseline_trades', { k: 'failed_conditions', wide: true }]}
          caption="성과 지표"
        />
      </Section>
      <Section title="판정 기록" data={M}>
        <div className="split">
          {(['qualification', 'qualification_decisions', 'holdout', 'survivors'] as const).map((k) => (
            <div key={k}><h3>{k === 'qualification' ? '예선 요약' : k === 'holdout' ? '홀드아웃 요약' : label(k)}</h3><Value v={M[k]} /></div>
          ))}
        </div>
      </Section>
    </>
  );
}

function Strategy({ M, m, cap }: { M: J; m: string; cap: number }) {
  const st = obj(M.strategies);
  const [t, setT] = useParam('t', 'T5');
  const [w, setW] = useParam('w', 'qualification');
  const [sc, setSc] = useParam('s', 'baseline');
  const id = st[t] ? t : Object.keys(st)[0];
  const x = obj(st[id]);
  const win = x.windows?.[w] ? w : Object.keys(obj(x.windows))[0];
  const W = obj(x.windows?.[win]);
  const S = obj(W.scenarios?.[sc]);
  const cur = M.currency ?? (m === 'kr' ? 'KRW' : 'USD');
  const r = obj(W.result);
  return (
    <>
      <div className="tools">
        <Seg label="전략" value={id} onChange={setT} options={Object.keys(st).map((k) => [k, k])} />
        <Seg label="구간" value={win} onChange={setW} options={WINDOWS.filter(([k]) => x.windows?.[k])} />
        <Seg label="비용" value={sc} onChange={setSc} options={SCEN.filter(([k]) => W.scenarios?.[k])} />
      </div>
      <Section title={`${id} ${x.name ?? ''} ${enumText(win)}`} data={W}>
        {!x.reached_holdout && <p className="notice">예선에서 탈락해 홀드아웃 기록이 없습니다.</p>}
        <Stats
          items={[
            ['최종 상태', <Status v={x.final_status} text={enumText(x.final_status) + (x.hired ? ', 채용' : '')} />],
            ['수익률', pct(sc === 'stressed' ? r.stressed_profit_pct : r.baseline_profit_pct, true), tone(sc === 'stressed' ? r.stressed_profit_pct : r.baseline_profit_pct)],
            ['최대 낙폭', pct(sc === 'stressed' ? r.stressed_max_dd_pct : r.baseline_max_dd_pct)],
            ['거래 수', num(sc === 'stressed' ? r.stressed_trades : r.baseline_trades)],
          ]}
        />
        <div className="split">
          <div><h3>누적 수익률</h3><Chart key={id + win} zero series={[{ id, label: `${id} ${x.name ?? ''}`, points: asReturn(S.equity_curve, cap) }]} fmt={signed} /></div>
          <div><h3>고점 대비 낙폭</h3><Chart key={id + win} zero fill series={[{ id: 'dd', label: '낙폭', color: '#7a4fb5', points: drawdownOf(S.equity_curve) }]} fmt={(v) => pct(v)} /></div>
        </div>
      </Section>
      <Section title="탈락 검증" data={W.checks}>
        <Table rows={arr(W.checks)} cols={['label', { k: 'value', get: (c) => c?.value, render: (c) => (/drawdown/.test(c?.id) ? pct(c.value) : /trades/.test(c?.id) ? num(c.value) : cell('net_pnl', c?.value, { cur }).text), right: true }, 'threshold', { k: 'passed', render: (c) => <Status v={c?.passed ? 'ok' : 'error'} text={c?.passed ? '통과' : '탈락'} /> }]} caption="검증" />
      </Section>
      <Section title="성과 지표" data={r}><Value v={r} ctx={{ cur }} /></Section>
      <Section title="거래 기록" data={S.ledger}>
        <Table key={id + win + sc} rows={arr(S.ledger)} ctx={{ cur }} cols={['trade_no', 'symbol', 'entry_date', 'entry_price', 'exit_date', 'exit_price', 'exit_reason', 'net_pnl', 'net_return_on_cost', 'shares']} sort={['trade_no', -1]} caption="거래" />
      </Section>
      <Section title="일별 기록" data={S.daily}><Table key={id + win + sc} rows={arr(S.daily)} ctx={{ cur }} cols={['date', 'equity', 'cash', 'position']} sort={['date', -1]} page={15} caption="일별" /></Section>
      <Rest data={S} shown={['equity_curve', 'daily', 'ledger']} />
      <Rest data={W} shown={['result', 'checks', 'scenarios']} />
      <Rest data={x} shown={['id', 'name', 'final_status', 'reached_holdout', 'hired', 'windows']} />
      <p className="hint"><a href={href(['signals'], { m, t: id })}>이 전략의 신호 이력</a>, <a href={rawHref('backtests.json', ['markets', m, 'strategies', id])}>원본 데이터</a></p>
    </>
  );
}
