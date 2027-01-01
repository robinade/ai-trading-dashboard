import { useMemo } from 'react';
import { arr, obj, useFile, type J } from '../lib/data';
import { cell, enumText, num, pct, tone } from '../lib/format';
import { label } from '../lib/labels';
import { mdTables, plain } from '../lib/parse';
import { href, setQuery, useParam } from '../lib/router';
import { rawHref } from '../lib/search';
import { AccountView, asReturn, drawdownOf, pendingText, signed } from '../ui/AccountView';
import { Archive } from '../ui/Archive';
import { Empty, Fold, MARKETS, PageHead, Section, Seg, Stats, Status, Tabs, WithFile } from '../ui/bits';
import { Chart, PALETTE, Spark } from '../ui/Chart';
import { Doc } from '../ui/Markdown';
import { stockHref, useNames } from '../ui/names';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';

const curOf = (m: string) => (m === 'kr' ? 'KRW' : 'USD');
const run = (p: J, m: string) => p?.markets?.[m]?.backtest?.runs?.holdout?.baseline;
const capital = (p: J, m: string) => p?.markets?.[m]?.account?.initial_capital ?? (m === 'kr' ? 1e8 : 1e5);
export const colourOf = (personas: J[], id: string) => PALETTE[Math.max(0, personas.findIndex((p) => p?.id === id)) % PALETTE.length];

const TABS: [string, string][] = [['rank', '순위'], ['compare', '나란히 비교'], ['status', '생존과 탈락'], ['briefs', '브리핑과 회고'], ['rules', '규칙과 진화'], ['data', '재무와 가격 자료']];

export function League({ id }: { id?: string }) {
  const s = useFile('league.json');
  const [m, setM] = useParam('m', 'us');
  const [tab, setTab] = useParam('tab', 'rank');
  if (id)
    return (
      <WithFile file="league.json" s={s}>
        {(d) => <Persona d={d} id={id} m={m} setM={setM} />}
      </WithFile>
    );
  return (
    <>
      <PageHead title="페르소나 리그">유명 투자자의 성격을 규칙으로 옮긴 열두 명이 미국과 한국에서 같은 자본으로 겨룹니다.</PageHead>
      <Tabs value={tab} onChange={setTab} options={TABS} />
      <WithFile file="league.json" s={s}>
        {(d) => (
          <>
            {tab !== 'briefs' && tab !== 'rules' && (
              <div className="tools sticky">
                <Seg label="시장" value={m} onChange={setM} options={MARKETS} />
              </div>
            )}
            {tab === 'rank' && <Rank d={d} m={m} />}
            {tab === 'compare' && <CompareTab d={d} m={m} />}
            {tab === 'status' && <StatusTab d={d} m={m} />}
            {tab === 'briefs' && <Briefs d={d} />}
            {tab === 'rules' && <Rules d={d} />}
            {tab === 'data' && <DataTab d={d} m={m} />}
            <Rest
              data={d}
              shown={['persona_count', 'personas', 'leaderboards', 'membership', 'membership_note', 'evolution_log', 'evolution_rules', 'scoring_rules', 'rules', 'daily_brief', 'weekly_review', 'daily_brief_history', 'weekly_review_history', 'fundamentals', 'data_meta', 'archived']}
            />
          </>
        )}
      </WithFile>
    </>
  );
}

/** The two benchmarks name the same drawdown field differently. */
const sameDrawdown = ({ baseline_max_dd_pct, ...r }: J) => (baseline_max_dd_pct === undefined || r.max_dd_pct !== undefined ? { ...r, ...(baseline_max_dd_pct === undefined ? {} : { baseline_max_dd_pct }) } : { ...r, max_dd_pct: baseline_max_dd_pct });

function Rank({ d, m }: { d: J; m: string }) {
  const lb = obj(d.leaderboards?.[m]);
  const personas = arr(d.personas);
  const ctx = { cur: curOf(m) };
  const link = (r: J) => <a href={href(['league', r?.persona ?? ''], { m })}>{r?.name_kr ?? r?.persona}</a>;
  const ranked = [...personas].sort((a, b) => (a?.markets?.[m]?.rank ?? 99) - (b?.markets?.[m]?.rank ?? 99));
  const h = (k: string) => (r: J) => r?.holdout?.[k];
  const bench = obj(lb.benchmarks);
  const benchRows = [
    ...Object.entries(obj(bench.buy_and_hold)).map(([w, r]) => ({ 기준: '보유유지', window: w, ...sameDrawdown(obj(r)) })),
    ...Object.entries(obj(bench.t5_baseline)).filter(([, r]) => r && typeof r === 'object').map(([w, r]) => ({ 기준: 'T5 기준', window: w, ...sameDrawdown(obj(r)) })),
  ];
  return (
    <>
      <Section title="홀드아웃 구간 자산 곡선" aside={<span>{arr(lb.windows?.holdout).join(' ~ ')}</span>} data={personas}>
        <p className="lede">열두 명이 한 번도 보지 못한 구간에서 낸 결과입니다. 가로선이 시작 자본이고, 이름을 누르면 거래까지 볼 수 있습니다.</p>
        <ol className="persona-grid">
          {ranked.map((p) => {
            const mk = obj(p?.markets?.[m]);
            const r = mk.backtest?.holdout;
            return (
              <li key={p?.id}>
                <a href={href(['league', p?.id ?? ''], { m })}>
                  <span className="pg-name">
                    <b>{mk.rank ?? '-'}</b> {p?.name_kr}
                  </span>
                  <Spark points={asReturn(run(p, m)?.equity_curve, capital(p, m))} base={0} color={colourOf(personas, p?.id)} />
                  <span className="pg-foot">
                    <span className={tone(r?.baseline_profit_pct)}>{pct(r?.baseline_profit_pct, true)}</span>
                    <Status v={mk.status} text={enumText(mk.status)} />
                  </span>
                </a>
              </li>
            );
          })}
        </ol>
      </Section>
      <Section title="백테스트 순위" data={lb.backtest}>
        <Table
          rows={arr(lb.backtest)}
          ctx={ctx}
          sort={['rank', 1]}
          cols={[
            { k: 'persona', label: '페르소나', render: link },
            'rank',
            { k: 'composite_score', render: (r) => <Score v={r?.composite_score} /> },
            { k: 'baseline_profit_pct', label: '홀드아웃 수익률', get: h('baseline_profit_pct') },
            { k: 'adjusted_profit_pct', get: h('adjusted_profit_pct') },
            { k: 'stressed_profit_pct', get: h('stressed_profit_pct') },
            { k: 'baseline_max_dd_pct', get: h('baseline_max_dd_pct') },
            { k: 'baseline_trades', get: h('baseline_trades') },
            { k: 'win_rate_pct', get: h('win_rate_pct') },
            { k: 'sharpe', get: h('sharpe') },
            { k: 'sortino', get: h('sortino') },
            { k: 'monthly_consistency_pct', get: h('monthly_consistency_pct') },
            { k: 'status', label: '홀드아웃', render: (r) => <Status v={r?.holdout?.status} text={enumText(r?.holdout?.status)} />, get: h('status') },
            { k: 'q_status', label: '예선', get: (r) => r?.qualification?.status, render: (r) => <Status v={r?.qualification?.status} text={enumText(r?.qualification?.status)} /> },
            { k: 'q_profit', label: '예선 수익률', get: (r) => r?.qualification?.baseline_profit_pct, render: (r) => <span className={tone(r?.qualification?.baseline_profit_pct)}>{pct(r?.qualification?.baseline_profit_pct, true)}</span>, right: true },
            'archetype',
            'style',
          ]}
          hide={['name_kr']}
          caption="백테스트 순위"
        />
      </Section>
      <Section title="기준선" data={bench}>
        <Table rows={benchRows} ctx={ctx} cols={['기준', 'window', 'symbol', 'baseline_profit_pct', 'baseline_max_dd_pct', 'max_dd_pct', 'sharpe', 'sortino']} caption="기준선" />
        <p className="hint">T5 기준의 종합 점수는 {num(bench.t5_baseline?.composite_score)}점, 대상 종목은 {num(lb.universe_count)}개입니다. 예선 {arr(lb.windows?.qualification).join(' ~ ')}, 홀드아웃 {arr(lb.windows?.holdout).join(' ~ ')}.</p>
      </Section>
      <Section title="실시간 모의계좌 순위" data={lb.live}>
        <Table rows={arr(lb.live)} ctx={ctx} sort={['rank', 1]} hide={['name_kr']} cols={[{ k: 'persona', label: '페르소나', render: link }, 'rank', 'cumulative_return_pct', 'equity', 'cash', 'current_drawdown_pct', 'max_drawdown_pct', 'closed_trades', 'positions_count', 'backtest_status', 'as_of']} caption="실시간 순위" />
      </Section>
      <Section title="순위 보고서" data={lb.report}>
        {lb.report ? <Doc doc={lb.report} file="league.json" at={['leaderboards', m, 'report']} /> : <Empty>보고서가 아직 없습니다.</Empty>}
        <Rest data={lb} shown={['backtest', 'live', 'benchmarks', 'windows', 'universe_count', 'report', 'report_tables']} />
      </Section>
    </>
  );
}

const Score = ({ v }: { v: J }) => (
  <span className="score">
    <i style={{ width: `${Math.max(0, Math.min(100, Number(v) || 0))}%` }} />
    <b>{num(v, 1)}</b>
  </span>
);

const METRICS = [
  'rank', 'composite_score', 'status', 'baseline_profit_pct', 'adjusted_profit_pct', 'stressed_profit_pct', 'baseline_max_dd_pct', 'stressed_max_dd_pct', 'baseline_trades', 'win_rate_pct',
  'avg_hold_sessions', 'sharpe', 'sortino', 'monthly_consistency_pct', 'largest_winner_pct', 'baseline_fees',
];

function CompareTab({ d, m }: { d: J; m: string }) {
  const personas = arr(d.personas);
  const names = useNames();
  const [sel, setSel] = useParam('p', '');
  const [src, setSrc] = useParam('curve', 'holdout');
  const survivors = arr(d.membership?.[m]?.survived);
  const ids = sel ? sel.split('.').filter((x) => personas.some((p) => p?.id === x)) : (survivors.length > 1 ? survivors : personas.map((p) => p?.id)).slice(0, 3);
  const chosen = ids.map((id) => personas.find((p) => p?.id === id)).filter(Boolean);
  const toggle = (id: string) => setSel((ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]).join('.') || ids[0]);
  const curve = (p: J) => (src === 'live' ? p?.markets?.[m]?.account?.equity_curve : run(p, m)?.equity_curve);
  const series = useMemo(() => chosen.map((p) => ({ id: p.id, label: p.name_kr, color: colourOf(personas, p.id), points: asReturn(curve(p), capital(p, m)) })), [ids.join(), m, src, d]);
  const dds = useMemo(() => chosen.map((p) => ({ id: p.id, label: p.name_kr, color: colourOf(personas, p.id), points: drawdownOf(curve(p)) })), [ids.join(), m, src, d]);
  const cfgKeys = [...new Set(chosen.flatMap((p) => Object.keys(obj(p.rules?.config))))].filter((k) => !['id', 'name_kr'].includes(k));
  const metric = (p: J, w: string, k: string) => (k === 'rank' || k === 'composite_score' ? p.markets?.[m]?.[k] : p.markets?.[m]?.backtest?.[w]?.[k]);
  const ctx = { cur: curOf(m), names, fraction: true };
  const row = (k: string, get: (p: J) => J) => (
    <tr key={k}>
      <th title={k}>{label(k)}</th>
      {chosen.map((p) => {
        const c = cell(k, get(p), ctx);
        return (
          <td key={p.id} className={`${c.tone ?? ''} ${c.text.length > 24 ? 'wide' : ''}`}>
            {k === 'status' ? <Status v={get(p)} text={c.text} /> : c.text}
          </td>
        );
      })}
    </tr>
  );
  const head = (
    <thead>
      <tr>
        <th>항목</th>
        {chosen.map((p) => (
          <th key={p.id}>
            <a href={href(['league', p.id], { m })}>{p.name_kr}</a>
          </th>
        ))}
      </tr>
    </thead>
  );
  return (
    <>
      <fieldset className="picker">
        <legend>비교할 페르소나를 고르세요. 여러 명을 함께 볼 수 있습니다.</legend>
        {personas.map((p) => (
          <label key={p.id}>
            <input type="checkbox" checked={ids.includes(p.id)} onChange={() => toggle(p.id)} style={{ accentColor: colourOf(personas, p.id) }} />
            {p.name_kr}
          </label>
        ))}
        <button className="link" onClick={() => setSel(ids.length === personas.length ? ids[0] : personas.map((p) => p.id).join('.'))}>
          {ids.length === personas.length ? '한 명만 남기기' : '전원 고르기'}
        </button>
      </fieldset>
      <Section title="자산 곡선 비교" aside={<Seg label="곡선" value={src} onChange={setSrc} options={[['holdout', '홀드아웃'], ['live', '실시간 모의계좌']]} />}>
        <Chart zero height={380} series={series} fmt={signed} label="페르소나 누적 수익률 비교" />
        <h3>낙폭 비교</h3>
        <Chart zero height={200} series={dds} fmt={(v) => pct(v)} label="페르소나 낙폭 비교" />
      </Section>
      {['holdout', 'qualification'].map((w) => (
        <Section key={w} title={`${enumText(w)} 성적`}>
          <div className="scroll"><table className="cmp">{head}<tbody>{METRICS.map((k) => row(k, (p) => metric(p, w, k)))}</tbody></table></div>
        </Section>
      ))}
      <Section title="규칙 비교">
        <div className="scroll"><table className="cmp">{head}<tbody>{cfgKeys.map((k) => row(k, (p) => p.rules?.config?.[k]))}</tbody></table></div>
      </Section>
    </>
  );
}

function StatusTab({ d, m }: { d: J; m: string }) {
  const personas = arr(d.personas);
  const mem = obj(d.membership?.[m]);
  const person = (id: string) => personas.find((p) => p?.id === id);
  const groups: [string, string][] = [['survived', '생존'], ['fired', '탈락'], ['insufficient_evidence', '증거 부족'], ['retired', '퇴역'], ['advisors', '회의 자문 상위 3인']];
  return (
    <>
      <Section title="누가 남고 누가 떨어졌는지" data={mem}>
        {d.membership_note && <p className="lede">{d.membership_note}</p>}
        <div className="roster-groups">
          {groups.map(([k, t]) => (
            <div key={k}>
              <h3>{t} {arr(mem[k]).length}명</h3>
              {arr(mem[k]).length ? (
                <ul className="people">
                  {arr(mem[k]).map((id) => {
                    const p = person(id);
                    const mk = obj(p?.markets?.[m]);
                    return (
                      <li key={id}>
                        <a href={href(['league', id], { m })}>{p?.name_kr ?? id}</a>
                        <span>{num(mk.composite_score, 1)}점, 홀드아웃 {pct(mk.backtest?.holdout?.baseline_profit_pct, true)}</span>
                        {k === 'fired' && arr(mk.backtest?.holdout?.failed_conditions).map((f: string) => <small key={f}>{f}</small>)}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <Empty>해당하는 페르소나가 없습니다.</Empty>
              )}
            </div>
          ))}
        </div>
        <p className="hint">판정 근거: {mem.basis ?? '-'}</p>
        <Rest data={mem} shown={['basis', ...groups.map(([k]) => k), ...(Object.keys(obj(mem.other)).length ? [] : ['other'])]} />
      </Section>
      <Section title="퇴역 보관함" data={d.archived}>
        {arr(d.archived).length ? arr(d.archived).map((x: J, i: number) => <Fold key={i} title={x?.path ?? i + 1}><Value v={x} /></Fold>) : <Empty>아직 퇴역한 계좌가 없습니다.</Empty>}
      </Section>
    </>
  );
}

function Briefs({ d }: { d: J }) {
  const [b, setB] = useParam('b', 'daily');
  const key = b === 'daily' ? 'daily_brief' : 'weekly_review';
  const issues = [{ doc: d[key], at: [key] }, ...arr(d[`${key}_history`]).map((doc, i) => ({ doc, at: [`${key}_history`, i] }))];
  return (
    <Section title={b === 'daily' ? '일일 브리핑' : '주간 회고'} aside={<Seg label="종류" value={b} onChange={setB} options={[['daily', '일일 브리핑'], ['weekly', '주간 회고']]} />}>
      <Archive key={key} issues={issues} file="league.json" empty="보관된 자료가 아직 없습니다." />
    </Section>
  );
}

function Rules({ d }: { d: J }) {
  const [r, setR] = useParam('r', 'evolution_log');
  const opts: [string, string][] = [['evolution_log', '진화 기록'], ['rules', '고정 규칙'], ['scoring_rules', '채점 규칙'], ['evolution_rules', '진화 규칙']];
  const doc = d[r];
  const log = r === 'evolution_log' ? (arr(doc?.tables)[0] ?? mdTables(doc?.markdown)[0]) : null;
  return (
    <Section title={opts.find(([k]) => k === r)?.[1] ?? r} aside={<Seg label="문서" value={r} onChange={setR} options={opts} />} data={doc}>
      {log && (
        <ol className="timeline">
          {arr(log.rows).map((x: J, i: number) => {
            const v = Object.values(obj(x)).map((y) => plain(String(y ?? '')));
            return (
              <li key={i}>
                <b>{v[0]}</b>
                <div>
                  <h3>{v.slice(1, 4).join(', ')}</h3>
                  <p>{v.slice(4).join(' ')}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {doc ? <Doc doc={doc} hideTitle={r === 'evolution_log'} file="league.json" at={[r]} /> : <Empty>문서가 아직 없습니다.</Empty>}
    </Section>
  );
}

function DataTab({ d, m }: { d: J; m: string }) {
  const f = obj(d.fundamentals?.[m]);
  const names = useNames();
  return (
    <>
      <Section title="종목별 재무 정보" data={f}>
        {f.look_ahead_warning && <p className="notice">{f.look_ahead_warning}</p>}
        <Table rows={Object.values(obj(f.symbols)).sort((a, b) => Number(!!a?.is_etf) - Number(!!b?.is_etf))} hide={['shortName']} cols={[{ k: 'symbol', render: (r) => <><a href={stockHref(r?.symbol ?? '')}>{names(r?.symbol ?? '')}</a> <small>{r?.shortName}</small></>, wide: true }, 'sector', 'marketCap', 'trailingPE', 'forwardPE', 'priceToBook', 'returnOnEquity']} page={50} caption="재무 정보" />
        <Rest data={f} shown={['look_ahead_warning', 'symbols']} title="수집 정보" />
      </Section>
      <Section title="가격 자료 정보" data={d.data_meta?.[m]}>
        <Value v={d.data_meta?.[m]} />
      </Section>
    </>
  );
}

function Persona({ d, id, m, setM }: { d: J; id: string; m: string; setM: (v: string) => void }) {
  const names = useNames();
  const personas = arr(d.personas);
  const idx = personas.findIndex((x) => x?.id === id);
  const p = personas[idx];
  if (!p) return <PageHead title="찾을 수 없는 페르소나">{id} 이름의 페르소나가 자료에 없습니다. <a href={href(['league'])}>리그로 돌아가기</a></PageHead>;
  const mk = obj(p.markets?.[m]);
  const cfg = obj(p.rules?.config);
  const bt = obj(mk.backtest);
  const ctx = { cur: curOf(m) };
  const h = obj(bt.holdout);
  const cap = capital(p, m);
  const colour = colourOf(personas, id);
  const results = ['qualification', 'holdout'].map((w) => bt[w]).filter(Boolean);
  const keys = [...new Set(results.flatMap((r) => Object.keys(r)))].filter((k) => !['persona', 'name_kr', 'name_en', 'style', 'window'].includes(k));
  const next = personas[(idx + 1) % personas.length];
  return (
    <>
      <PageHead title={p.name_kr ?? id}>
        {p.name_en}. {cfg.one_liner_kr}
      </PageHead>
      <div className="tools sticky">
        <Seg label="시장" value={m} onChange={setM} options={MARKETS} />
        <label>
          다른 페르소나{' '}
          <select value={id} onChange={(e) => (location.hash = href(['league', e.target.value], { m }))}>
            {personas.map((x) => <option key={x?.id} value={x?.id}>{x?.name_kr}</option>)}
          </select>
        </label>
        <a href={href(['league'], { m, tab: 'compare', p: `${id}.${next?.id}` })}>나란히 비교</a>
        <a href={href(['league'], { m })}>전체 순위</a>
      </div>
      <Section title="홀드아웃 성적" data={bt}>
        <Stats
          items={[
            ['판정', <Status v={mk.status} text={enumText(mk.status)} />],
            ['순위', mk.rank ? `${mk.rank}위 / ${personas.length}명` : '-'],
            ['종합 점수', num(mk.composite_score, 1)],
            ['수익률', pct(h.baseline_profit_pct, true), tone(h.baseline_profit_pct)],
            ['최대 낙폭', pct(h.baseline_max_dd_pct)],
            ['승률', `${pct(h.win_rate_pct, false, 1)} (${num(h.baseline_trades)}건)`],
          ]}
        />
        {bt.analysis_kr && <p className="lede">{bt.analysis_kr}</p>}
        <div className="split">
          <div>
            <h3>누적 수익률</h3>
            <Chart zero series={[{ id, label: p.name_kr, color: colour, points: asReturn(run(p, m)?.equity_curve, cap) }]} fmt={signed} />
          </div>
          <div>
            <h3>고점 대비 낙폭</h3>
            <Chart zero fill series={[{ id: 'dd', label: '낙폭', color: '#7a4fb5', points: arr(run(p, m)?.daily).map((x) => ({ d: x?.date, v: typeof x?.drawdown_pct === 'number' ? -x.drawdown_pct : null })) }]} fmt={(v) => pct(v)} />
          </div>
        </div>
        <h3>예선과 홀드아웃 비교</h3>
        <div className="scroll">
          <table className="cmp">
            <thead><tr><th>항목</th>{results.map((r) => <th key={r.window}>{enumText(r.window)}</th>)}</tr></thead>
            <tbody>
              {keys.map((k) => (
                <tr key={k}>
                  <th title={k}>{label(k)}</th>
                  {results.map((r) => {
                    const v = r[k];
                    if (k === 'largest_winner_trade' && v) return <td key={r.window}>{names(v.symbol)}, {v.exit_date} 청산, {cell('net_pnl', v.net_pnl, ctx).text} (거래 {v.trade_no})</td>;
                    if (Array.isArray(v)) return <td key={r.window} className="wide">{v.length ? v.join(', ') : '없음'}</td>;
                    if (v && typeof v === 'object') return <td key={r.window}><Value v={v} ctx={ctx} /></td>;
                    const c = cell(k, v, ctx);
                    return <td key={r.window} className={c.tone}>{c.text}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      <Section title="백테스트 거래 기록" data={bt.runs}>
        {Object.entries(obj(bt.runs)).flatMap(([w, sc]) =>
          Object.entries(obj(sc)).map(([c, r]) => (
            <div key={w + c} className="stack">
              <h3>{enumText(w)}, {enumText(c)}</h3>
              <Table rows={arr((r as J)?.ledger)} ctx={ctx} cols={['trade_no', 'symbol', 'entry_date', 'entry_price', 'exit_date', 'exit_price', 'exit_reason', 'hold_sessions', 'net_pnl', 'net_return_on_cost', 'shares']} sort={['trade_no', -1]} caption="백테스트 거래" />
              <Fold title={`일별 기록 ${arr((r as J)?.daily).length}세션`}>
                <Table rows={arr((r as J)?.daily)} ctx={ctx} sort={['date', -1]} caption="일별" />
              </Fold>
              <Rest data={r} shown={['equity_curve', 'daily', 'ledger']} ctx={ctx} />
            </div>
          )),
        )}
      </Section>
      <Section title="실시간 모의계좌" data={mk.account}>
        <p className="lede">다음 세션 계획: {pendingText(mk.account?.pending, names)}</p>
        <AccountView key={m} acc={mk.account} name={p.name_kr} file="league.json" at={['personas', idx, 'markets', m, 'account']} />
      </Section>
      <Section title="성격과 규칙" data={p.rules}>
        {cfg.personality_kr && <p className="lede">{cfg.personality_kr}</p>}
        <div className="split">
          <div>
            <h3>행동 설정</h3>
            <Value v={cfg} ctx={{ fraction: true }} />
          </div>
          <div>
            <h3>고정 규칙 요약</h3>
            <Value v={Object.fromEntries(Object.entries(obj(p.rules?.summary)).map(([k, v]) => [k, typeof v === 'string' ? plain(v) : v]))} />
          </div>
        </div>
        {p.rules?.profile && <Doc doc={p.rules.profile} file="league.json" at={['personas', idx, 'rules', 'profile']} />}
        <Rest data={p.rules} shown={['summary', 'config', 'profile']} />
      </Section>
      <Rest data={mk} shown={['account', 'trades', 'rank', 'composite_score', 'status', 'backtest']} />
      <Rest data={bt} shown={['qualification', 'holdout', 'analysis_kr', 'runs']} />
      <Rest data={p} shown={['id', 'name_kr', 'name_en', 'rules', 'markets']} />
      <p className="hint">
        <a href={rawHref('league.json', ['personas', idx])}>이 페르소나의 원본 데이터</a>{' '}
        <button className="link" onClick={() => setQuery({ m: m === 'us' ? 'kr' : null })}>{m === 'us' ? '한국 성적 보기' : '미국 성적 보기'}</button>
      </p>
    </>
  );
}
