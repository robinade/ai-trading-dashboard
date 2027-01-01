import { arr, obj, useFile, type J } from '../lib/data';
import { holdReturn } from '../lib/bench';
import { enumText, money, num, pct, tone, when } from '../lib/format';
import { label } from '../lib/labels';
import { href } from '../lib/router';
import { Fold, MARKETS, Safe, Section, Status, WithFile } from '../ui/bits';
import { Bars } from '../ui/Chart';
import { Markdown } from '../ui/Markdown';
import { NewsRow } from '../ui/News';
import { stockHref, useNames, useNews, useStocks } from '../ui/names';
import { pendingText, signed } from '../ui/AccountView';
import { SEATS, SignalLanes } from '../ui/SignalLanes';
import { StockBoard } from '../ui/StockBoard';
import { Table } from '../ui/Table';
import { CandidateBrief } from './Candidates';
import { TeamView } from '../ui/TeamView';
import { StockFinder } from '../ui/StockFinder';
import { buyers, featured, heat, type Stock } from '../lib/stocks';

export function Home() {
  const meta = useFile('meta.json');
  const accounts = useFile('accounts.json');
  const signals = useFile('signals.json');
  const learning = useFile('learning.json');
  const { stocks, live, league, leagueReady } = useStocks(true);
  const names = useNames();
  const acc = accounts.data;
  const companies = [...stocks.values()].filter((s) => !s.etf);
  const news = useNews();
  const own = news.filter((x) => x.stocks.some((c) => !stocks.get(c)?.etf));
  const top = news.filter((x) => x.importance >= 3 && !own.includes(x)).slice(0, 6);
  const brief = learning.data?.research?.other_files?.['research/brief_section.md'];
  const plan = (m: string) => pendingText((acc?.team?.markets?.[m]?.initialized ? acc.team : acc?.t5)?.markets?.[m]?.pending, names);

  return (
    <>
      <header className="page-head home">
        <h1>{headline(companies)}</h1>
        <p>{subline(companies, leagueReady)}</p>
      </header>
      <div className="tools">
        <StockFinder list={companies} />
        <a href={href(['stocks'])}>전체 기업 {num(companies.length, 0)}곳 보기</a>
      </div>

      <CandidateBrief />
      {acc?.team && (
        <Section title="팀 계좌" aside={<a href={href(['accounts'])}>계좌 자세히</a>} data={acc.team}>
          <TeamView team={acc.team} brief />
        </Section>
      )}

      {MARKETS.map(([m, t]) => {
        const all = companies.filter((s) => s.market === m);
        const list = featured(all, m === 'us' ? 30 : 20);
        return (
          <section key={m} className="board-wrap">
            <div className="board-head">
              <h2>{t} 기업 {list.length < all.length ? `${num(all.length, 0)}곳 중 ${list.length}곳` : `${all.length}곳`}</h2>
              <p>
                {m === 'us' ? <>S&P 500 ETF(SPY) <Quote q={live.data?.effective_quotes?.SPY} /></> : Object.entries(obj(live.data?.mockinvest?.indices)).map(([k, v]: [string, J]) => <span key={k}>{k} {num(v?.last)} <b className={tone(v?.change_pct)}>{pct(v?.change_pct, true)}</b></span>)}
                {m === 'us' && live.data?.mockinvest?.usdkrw && <span>원/달러 {num(live.data.mockinvest.usdkrw)}원</span>}
                <a href={href(['stocks'], { m })}>{list.length < all.length ? '모두 보기' : '표로 보기'}</a>
              </p>
            </div>
            {list.length < all.length && <p className="hint board-note">절반은 시가총액이 큰 기업, 나머지는 신호와 주문, 보유가 많은 기업입니다.</p>}
            {live.status === 'error' && m === 'us' ? <WithFile file="live.json" s={live}>{() => null}</WithFile> : null}
            <Safe data={list}><StockBoard list={list} /></Safe>
          </section>
        );
      })}

      <Section title="신호, 주문, 보유가 있는 기업" aside={<a href={href(['league'])}>리그 자세히</a>}>
        {companies.some(heat) ? <Wanted companies={companies} /> : <WithFile file="league.json" s={league}>{() => <Wanted companies={companies} />}</WithFile>}
      </Section>

      <Section title="가장 크게 움직인 기업" aside={<a href={href(['live'], { tab: 'quotes' })}>시세 전체</a>}>
        <WithFile file="live.json" s={live}>{() => <Movers companies={companies} />}</WithFile>
      </Section>

      <Section title="최근 기업 거래" aside={<a href={href(['stocks'])}>기업별로 보기</a>}>
        <WithFile file="league.json" s={league}>{() => <Recent companies={companies} />}</WithFile>
      </Section>

      <div className="home-news">
        <Section title="기업 뉴스" aside={<a href={href(['live'])}>뉴스 {news.length}건 모두</a>}>
          <WithFile file="live.json" s={live}>
            {() => (own.length ? <ul className="news-list">{own.slice(0, 9).map((x) => <NewsRow key={x.from + x.id} x={x} />)}</ul> : <p className="empty">개별 기업을 다룬 뉴스가 아직 없습니다.</p>)}
          </WithFile>
        </Section>
        <div>
          <Section title="기업 공시" aside={<a href={href(['live'], { tab: 'disclosures' })}>공시 전체</a>}>
            <WithFile file="live.json" s={live}>
              {(d) => {
                const list = arr(d.mockinvest?.disclosures);
                return list.length ? (
                  <ul className="news-list">
                    {list.slice(0, 5).map((x: J, i: number) => (
                      <li key={i} className="news">
                        <h3><a href={stockHref(x?.symbol ?? '')}>{names(x?.symbol)}</a> {x?.text}</h3>
                        <p className="news-meta"><span>{when(x?.time)}</span><span>{x?.kind}</span>{!!x?.big && <span className="strong">중요</span>}</p>
                      </li>
                    ))}
                  </ul>
                ) : <p className="empty">최근 공시가 없습니다.</p>;
              }}
            </WithFile>
          </Section>
          <Section title="시장 큰 뉴스">
            <WithFile file="live.json" s={live}>
              {() => (top.length ? <ul className="news-list">{top.map((x) => <NewsRow key={x.from + x.id} x={x} />)}</ul> : <p className="empty">중요도가 아주 큰 뉴스가 오늘은 없습니다.</p>)}
            </WithFile>
          </Section>
        </div>
      </div>

      <Section title="오늘의 리서치" aside={<a href={href(['learning'], { tab: 'inbox' })}>받은편지함</a>}>
        <WithFile file="learning.json" s={learning}>
          {() => (brief?.markdown ? <Markdown text={String(brief.markdown).replace(/^\s*## .*\n/, '')} /> : <p className="empty">오늘 정리된 리서치가 아직 없습니다.</p>)}
        </WithFile>
      </Section>

      <div className="second">
        <Section title="기준 계좌와 ETF 전략" aside={<a href={href(['accounts'], { a: 't5' })}>계좌 자세히</a>}>
          <p className="lede">
            {acc ? `T5 기준 계좌의 다음 계획은 미국 ${plan('us')}, 한국 ${plan('kr')}입니다. ` : ''}기준 계좌와 비교 기준은 ETF만 거래합니다.
          </p>
          <WithFile file="accounts.json" s={accounts}>{(a) => <Compare acc={a} meta={meta.data} live={live.data} league={league.data} />}</WithFile>
          <Fold title="오늘 누가 무엇을 하는지 전체 표">
            <Today acc={acc} signals={signals.data} league={league.data} />
          </Fold>
          <Fold title="전략 여섯 개가 세션마다 고른 ETF">
            <div className="split">
              {MARKETS.map(([m, t]) => (
                <div key={m}>
                  <h3>{t} <small>기준일 {signals.data?.markets?.[m]?.as_of ?? '-'}</small></h3>
                  <SignalLanes market={signals.data?.markets?.[m]} lane={16} />
                </div>
              ))}
            </div>
          </Fold>
          <Fold title="ETF 시세">
            <ul className="links wide">{[...stocks.values()].filter((s) => s.etf).map((s) => <li key={s.code}><a href={stockHref(s.code)}>{s.name}</a> {money(s.last, s.cur)} <span className={tone(s.change)}>{pct(s.change, true)}</span></li>)}</ul>
          </Fold>
        </Section>
      </div>

      <Section title="자료가 어느 날짜까지 왔는지" aside={<a href={href(['data'], { tab: 'status' })}>원천 상태 전체</a>}>
        <WithFile file="meta.json" s={meta}>
          {(m) => <Dates meta={m} />}
        </WithFile>
      </Section>
    </>
  );
}

const Quote = ({ q }: { q: J }) => <span>{money(q?.last, q?.currency)} <b className={tone(q?.change_pct)}>{pct(q?.change_pct, true)}</b></span>;
const ids = (xs: { id: string }[]) => [...new Set(xs.map((x) => x.id))];
const mostWanted = (list: Stock[]) => [...list].sort((a, b) => buyers(b) - buyers(a)).filter((s) => buyers(s) > 0)[0] as Stock | undefined;

function headline(list: Stock[]): string {
  const a = mostWanted(list);
  if (a) return `${a.name}에 페르소나 ${buyers(a)}명이 매수 대기`;
  const h = [...list].sort((x, y) => y.holds.length - x.holds.length)[0];
  if (h?.holds.length) return `${h.name} 보유 중인 페르소나 ${ids(h.holds).length}명`;
  return `페르소나가 지켜보는 기업 ${num(list.length, 0)}곳`;
}

function subline(list: Stock[], ready: boolean): string {
  if (!ready && !list.some(heat)) return '미국과 한국 개별 기업의 가격입니다. 페르소나 주문은 불러오는 중입니다.';
  const a = mostWanted(list);
  const other = a && mostWanted(list.filter((s) => s.market !== a.market));
  const wanted = list.filter((s) => buyers(s)).length;
  const held = list.filter((s) => s.holds.length).length;
  return [
    other && `${other.market === 'us' ? '미국' : '한국'}에서는 ${other.name}에 ${buyers(other)}명이 ${buyers(other) > 1 ? '몰렸습니다' : '주문을 냈습니다'}.`,
    wanted ? `기업 ${wanted}곳에 가상 매수 주문이 있고, 다음 세션 시가에 체결됩니다.` : '지금은 대기 중인 매수 주문이 없습니다.',
    held > 0 && `보유 중인 기업은 ${held}곳입니다.`,
  ].filter(Boolean).join(' ');
}

function Wanted({ companies }: { companies: Stock[] }) {
  return (
    <div className="split">
      {MARKETS.map(([m, t]) => {
        const list = companies.filter((s) => s.market === m && heat(s)).sort((a, b) => heat(b) - heat(a) || Math.max(...b.plans.map((p) => p.score ?? 0), 0) - Math.max(...a.plans.map((p) => p.score ?? 0), 0));
        const person = (x: { id: string; who: string }) => <a href={href(['league', x.id], { m })}>{x.who.replace(/\s*\(.*\)$/, '')}</a>;
        return (
          <div key={m}>
            <h3>{t} {list.length}곳</h3>
            {list.length ? (
              <table className="wanted">
                <thead><tr><th>기업</th><th>누가</th><th className="r">등락률</th></tr></thead>
                <tbody>
                  {list.slice(0, 15).map((s) => (
                    <tr key={s.code}>
                      <th><a href={stockHref(s.code)}>{s.name}</a></th>
                      <td>
                        {s.holds.map((h, i) => <span key={'h' + i}>{person(h)} 보유 {h.pos?.weight_pct !== undefined ? pct(h.pos.weight_pct, false, 0) : `${num(h.pos?.shares, 0)}주`}</span>)}
                        {s.plans.map((p, i) => <span key={i}>{person(p)} {p.weight !== null ? `비중 ${pct(p.weight * 100, false, 0)}` : enumText(p.type)}</span>)}
                        {s.signals.map((g, i) => <span key={'g' + i}><a href={/^T/.test(g.seat) ? href(['signals'], { m, t: g.seat }) : href(['candidates'])}>{g.seat}</a> {g.text ? enumText(g.text) : '신호'}</span>)}
                      </td>
                      <td className={`r ${tone(s.change) ?? ''}`}>{pct(s.change, true)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : <p className="empty">주문이나 보유가 있는 기업이 없습니다.</p>}
            {list.length > 15 && <p className="hint"><a href={href(['stocks'], { m, only: 'act' })}>나머지 {list.length - 15}곳 보기</a></p>}
          </div>
        );
      })}
    </div>
  );
}

/** Moves on the last completed session, because quotes between sessions are thin. Falls back to the live change. */
function Movers({ companies }: { companies: Stock[] }) {
  const move = (s: Stock): number | null => (typeof s.close?.day_change_pct === 'number' ? s.close.day_change_pct : s.change);
  return (
    <div className="split">
      {MARKETS.map(([m, t]) => {
        const all = companies.filter((s) => s.market === m && move(s) !== null);
        const daily = all.filter((s) => s.close?.date);
        const list = (daily.length ? daily : all).sort((a, b) => move(b)! - move(a)!);
        const pick = list.length > 10 ? [...list.slice(0, 5), ...list.slice(-5)] : list;
        const stamp = daily.length ? `${daily.map((s) => s.close.date).sort().at(-1)} 종가` : when(list.map((s) => s.asOf ?? '').sort().at(-1));
        return (
          <div key={m}>
            <h3>{t} <small>{stamp} 기준</small></h3>
            <Bars fmt={signed} items={pick.map((s) => ({ label: s.name, v: move(s), href: stockHref(s.code) }))} />
          </div>
        );
      })}
    </div>
  );
}

function Recent({ companies }: { companies: Stock[] }) {
  const flat = (k: 'live' | 'tests') => companies.flatMap((s) => s[k].map((f) => ({ persona: f.id, who: f.who, market: s.market, currency: s.cur, ...f.row })));
  const live = flat('live');
  const tests = flat('tests').sort((a: J, b: J) => String(b.exit_date).localeCompare(String(a.exit_date)));
  const who = { k: 'persona', label: '페르소나', get: (r: J) => r.who, render: (r: J) => <a href={href(['league', r.persona], { m: r.market })}>{r.who}</a> };
  return (
    <>
      {live.length ? (
        <Table only rows={live} cols={['symbol', who, 'date', 'side', 'price', 'shares', 'net_pnl', 'reason']} sort={['date', -1]} page={10} caption="실시간 체결" />
      ) : (
        <p className="lede">실시간 모의계좌는 첫 체결 전입니다. 아래는 같은 페르소나가 과거 자료로 돌린 홀드아웃 백테스트에서 마지막으로 끝낸 기업 거래입니다.</p>
      )}
      {!live.length && <Table only rows={tests.slice(0, 10)} cols={['symbol', who, 'entry_date', 'entry_price', 'exit_date', 'exit_price', 'net_pnl', 'net_return_on_cost', 'exit_reason']} caption="백테스트 거래" />}
    </>
  );
}

function Today({ acc, signals, league }: { acc: J; signals: J; league: J }) {
  const names = useNames();
  const short: Record<string, string> = {};
  arr(signals?.strategies).forEach((s) => (short[s?.id] = s?.name));
  const latest = (m: string, t: string) => signals?.markets?.[m]?.strategies?.[t]?.latest;
  const seats = [...new Set([...SEATS, ...MARKETS.flatMap(([m]) => Object.keys(obj(signals?.markets?.[m]?.strategies)))])];
  const persona = (id: string) => arr(league?.personas).find((p) => p?.id === id);
  const teamText = (m: string) => (acc?.team?.markets?.[m]?.initialized ? pendingText(acc.team.markets[m].pending, names) : '아직 개설 전');
  return (
    <div className="scroll">
      <table className="today">
        <thead>
          <tr>
            <th>누가</th>
            {MARKETS.map(([m, t]) => (
              <th key={m}>
                {t} <small>{acc?.t5?.markets?.[m]?.as_of ?? ''}</small>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="lead-row">
            <th>팀 계좌</th>
            {MARKETS.map(([m]) => <td key={m}>{teamText(m)}</td>)}
          </tr>
          <tr className="lead-row">
            <th>T5 기준 계좌</th>
            {MARKETS.map(([m]) => <td key={m}>{pendingText(acc?.t5?.markets?.[m]?.pending, names)}</td>)}
          </tr>
          {seats.map((t) => (
            <tr key={t}>
              <th>
                {t} <small>{short[t]}</small>
              </th>
              {MARKETS.map(([m]) => {
                const l = latest(m, t);
                return (
                  <td key={m} className={l?.pick && l.pick !== 'CASH' ? 'has-pick' : 'quiet'}>
                    <a href={href(['signals'], { m, t, u: 'etf' })}>{l?.pick ? names(l.pick) : '-'}</a>
                  </td>
                );
              })}
            </tr>
          ))}
          {[0, 1, 2].map((i) => {
            if (!league) return null;
            const ids = MARKETS.map(([m]) => arr(league?.membership?.[m]?.advisors)[i]);
            if (!ids.some(Boolean)) return null;
            return (
              <tr key={i}>
                <th>자문 {i + 1}</th>
                {MARKETS.map(([m], k) => (
                  <td key={m}>
                    {ids[k] ? (
                      <a href={href(['league', ids[k]], { m })}>
                        <b>{persona(ids[k])?.name_kr ?? ids[k]}</b> {pendingText(persona(ids[k])?.markets?.[m]?.account?.pending, names)}
                      </a>
                    ) : (
                      '-'
                    )}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function Compare({ acc, meta, live, league }: { acc: J; meta: J; live: J; league: J }) {
  return (
    <div className="split">
      {MARKETS.map(([m, t]) => {
        const t5 = acc?.t5?.markets?.[m];
        const team = acc?.team?.markets?.[m];
        const hold = holdReturn(m, t5, meta, live);
        const b = league?.leaderboards?.[m]?.benchmarks;
        const w = league?.leaderboards?.[m]?.windows?.holdout;
        const bh = b?.buy_and_hold?.holdout;
        const bt = b?.t5_baseline?.holdout;
        const cmp = acc?.comparison?.[m];
        const bench = names2(meta, m);
        return (
          <div key={m} className="stack tight">
            <h3>{t}</h3>
            <div className="scroll">
              <table className="fit">
                <thead>
                  <tr>
                    <th>기준</th>
                    <th className="r">실시간 누적</th>
                    <th className="r">홀드아웃 수익</th>
                    <th className="r">홀드아웃 최대 낙폭</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th>팀 계좌</th>
                    <td className={`r ${tone(cmp?.team_cumulative_return_pct) ?? ''}`}>{team?.initialized ? pct(team?.returns?.cumulative_return_pct ?? cmp?.team_cumulative_return_pct, true) : '개설 전'}</td>
                    <td className="r">-</td>
                    <td className="r">-</td>
                  </tr>
                  <tr>
                    <th>T5 기준 계좌</th>
                    <td className={`r ${tone(t5?.returns?.cumulative_return_pct) ?? ''}`}>{pct(t5?.returns?.cumulative_return_pct ?? cmp?.t5_cumulative_return_pct, true)}</td>
                    <td className={`r ${tone(bt?.baseline_profit_pct) ?? ''}`}>{pct(bt?.baseline_profit_pct, true)}</td>
                    <td className="r">{pct(bt?.baseline_max_dd_pct)}</td>
                  </tr>
                  <tr>
                    <th>보유유지 {bench}</th>
                    <td className={`r ${tone(hold.v) ?? ''}`} title={hold.why}>{hold.v === null ? hold.why : pct(hold.v, true)}</td>
                    <td className={`r ${tone(bh?.baseline_profit_pct) ?? ''}`}>{pct(bh?.baseline_profit_pct, true)}</td>
                    <td className="r">{pct(bh?.max_dd_pct)}</td>
                  </tr>
                  <tr>
                    <th>현금</th>
                    <td className="r">{pct(0)}</td>
                    <td className="r">{pct(0)}</td>
                    <td className="r">{pct(0)}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            {typeof cmp?.team_minus_t5_pct_points === 'number' && (
              <p className="hint">
                팀 계좌는 T5 기준 계좌보다 <b className={tone(cmp.team_minus_t5_pct_points)}>{pct(cmp.team_minus_t5_pct_points, true)}p</b> 차이입니다.
              </p>
            )}
            {league ? (
              <>
                <Bars fmt={signed} items={[{ label: 'T5', v: bt?.baseline_profit_pct }, { label: '보유유지', v: bh?.baseline_profit_pct }, { label: '현금', v: 0 }]} />
                <p className="hint">
                  실시간 누적은 {t5?.equity_curve?.[0]?.date ?? '-'} 개설 이후 {t5?.as_of ?? '-'}까지입니다. 막대는 과거 자료로 검증한 홀드아웃 수익률({arr(w).join(' ~ ')})입니다.
                </p>
              </>
            ) : (
              <p className="hint">홀드아웃 비교는 리그 자료를 불러오는 대로 표시됩니다.</p>
            )}
          </div>
        );
      })}
    </div>
  );
}
const names2 = (meta: J, m: string) => String(meta?.markets?.[m]?.benchmark ?? '').replace(/\.K[SQ]$/, '').replace('069500', 'KODEX 200');

export function Dates({ meta }: { meta: J }) {
  const keys = [...new Set(MARKETS.flatMap(([m]) => Object.keys(obj(meta?.data_dates?.[m]))))];
  const names = useNames();
  return (
    <div className="split">
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>자료</th>
              {MARKETS.map(([m, t]) => <th key={m}>{t}</th>)}
            </tr>
          </thead>
          <tbody>
            {keys.map((k) => (
              <tr key={k}>
                <th>{label(k)}</th>
                {MARKETS.map(([m]) => {
                  const v = meta?.data_dates?.[m]?.[k];
                  return <td key={m}>{v ? (k === 'benchmark' ? names(v) : String(v)) : '아직 없음'}</td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>원천</th>
              <th>상태</th>
              <th>갱신</th>
            </tr>
          </thead>
          <tbody>
            {(Object.entries(obj(meta?.sources)) as [string, J][]).map(([k, s]) => (
              <tr key={k}>
                <th>{label(k)}</th>
                <td>
                  <Status v={s?.status} text={enumText(s?.status) + (arr(s?.errors).length ? ` ${s.errors.length}건` : '') + (s?.stale ? ', 오래됨' : '')} />
                </td>
                <td>{when(s?.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
