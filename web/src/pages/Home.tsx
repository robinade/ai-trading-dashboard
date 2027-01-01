import { useMemo } from 'react';
import { arr, obj, useFile, type J } from '../lib/data';
import { holdReturn } from '../lib/bench';
import { enumText, money, num, pct, tone, when } from '../lib/format';
import { label } from '../lib/labels';
import { href } from '../lib/router';
import { MARKETS, Safe, Section, Status, WithFile } from '../ui/bits';
import { Bars } from '../ui/Chart';
import { Markdown } from '../ui/Markdown';
import { mergeNews, NewsRow } from '../ui/News';
import { useNames } from '../ui/names';
import { pendingText, signed } from '../ui/AccountView';
import { SEATS, SignalLanes } from '../ui/SignalLanes';

export function Home() {
  const meta = useFile('meta.json');
  const accounts = useFile('accounts.json');
  const signals = useFile('signals.json');
  const live = useFile('live.json');
  const learning = useFile('learning.json');
  // The league file is large and sits below the fold here, so it waits until the first screen is ready.
  const league = useFile('league.json', accounts.status === 'ready' && signals.status === 'ready' && live.status === 'ready');
  const names = useNames();
  const acc = accounts.data;
  const plan = (m: string) => {
    const team = acc?.team?.markets?.[m];
    return pendingText((team?.initialized ? team : acc?.t5?.markets?.[m])?.pending, names);
  };
  const teamOpen = MARKETS.some(([m]) => acc?.team?.markets?.[m]?.initialized);
  const [us, kr] = [plan('us'), plan('kr')];
  const headline = !acc ? '오늘의 모의투자 계획' : us === kr ? `오늘은 미국과 한국 모두 ${us}` : `오늘 미국은 ${us}, 한국은 ${kr}`;
  const news = useMemo(() => mergeNews(live.data), [live.data]);
  const top = news.filter((x) => x.importance >= 3).slice(0, 6);
  const brief = learning.data?.research?.other_files?.['research/brief_section.md'];

  return (
    <>
      <header className="page-head home">
        <h1>{headline}</h1>
        <p>
          {teamOpen ? '팀 계좌의 다음 세션 계획입니다.' : 'T5 기준 계좌의 다음 세션 계획입니다. 팀 계좌는 아직 개설 전입니다.'}{' '}
          {meta.data?.generated_at_display && `자료 생성 ${meta.data.generated_at_display}.`}
        </p>
      </header>

      <Safe data={live.data?.mockinvest}>
        <MarketStrip live={live.data} />
      </Safe>

      <div className="home-top">
        <Section title="오늘의 행동" aside={<a href={href(['signals'])}>신호 자세히</a>}>
          <WithFile file="accounts.json" s={accounts}>
            {(a) => <Today acc={a} signals={signals.data} league={league.data} />}
          </WithFile>
        </Section>
        <Section title="전략 여섯 개가 고른 종목" aside={<a href={href(['signals'])}>세션별로 보기</a>}>
          <WithFile file="signals.json" s={signals}>
            {(s) =>
              MARKETS.map(([m, t]) => (
                <div key={m} className="lane-block">
                  <h3>
                    {t} <small>기준일 {s?.markets?.[m]?.as_of ?? '-'}</small>
                  </h3>
                  <SignalLanes market={s?.markets?.[m]} lane={16} />
                </div>
              ))
            }
          </WithFile>
        </Section>
      </div>

      <Section title="팀, T5, 보유유지, 현금 비교" aside={<a href={href(['accounts'])}>계좌 자세히</a>}>
        <WithFile file="accounts.json" s={accounts}>
          {(a) => <Compare acc={a} meta={meta.data} live={live.data} league={league.data} />}
        </WithFile>
      </Section>

      <div className="home-news">
        <Section title="가장 큰 뉴스" aside={<a href={href(['live'])}>뉴스 {news.length}건 모두</a>}>
          <WithFile file="live.json" s={live}>
            {() => (top.length ? <ul className="news-list">{top.map((x) => <NewsRow key={x.id} x={x} />)}</ul> : <p className="empty">중요도가 아주 큰 뉴스가 오늘은 없습니다.</p>)}
          </WithFile>
        </Section>
        <Section title="오늘의 리서치" aside={<a href={href(['learning'], { tab: 'inbox' })}>받은편지함</a>}>
          <WithFile file="learning.json" s={learning}>
            {() => (brief?.markdown ? <Markdown text={String(brief.markdown).replace(/^\s*## .*\n/, '')} /> : <p className="empty">오늘 정리된 리서치가 아직 없습니다.</p>)}
          </WithFile>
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

function MarketStrip({ live }: { live: J }) {
  const items: [string, string, J][] = [];
  for (const [k, v] of Object.entries(obj(live?.mockinvest?.indices)) as [string, J][]) items.push([k, num(v?.last), v?.change_pct]);
  const fx = live?.mockinvest?.usdkrw ?? live?.toss?.usdkrw?.rate;
  if (fx) items.push(['원/달러', `${num(fx)}원`, null]);
  for (const s of ['SPY', 'QQQ', '069500', 'GLD']) {
    const q = live?.effective_quotes?.[s];
    if (q) items.push([q.name ?? s, money(q.last, q.currency), q.change_pct]);
  }
  if (!items.length) return <div className="strip" />;
  return (
    <dl className="strip">
      {items.map(([k, v, c]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>
            {v} {c !== null && c !== undefined && <span className={tone(c)}>{pct(c, true)}</span>}
          </dd>
        </div>
      ))}
    </dl>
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
                    <a href={href(['signals'], { m, t })}>{l?.pick ? names(l.pick) : '-'}</a>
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
