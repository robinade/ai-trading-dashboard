import { useMemo, useState } from 'react';
import { arr, obj, useFile, type J } from '../lib/data';
import { cell, enumText, money, num, pct, tone, when } from '../lib/format';
import { href, useParam } from '../lib/router';
import { rawHref } from '../lib/search';
import { codeOf, pricePoints, type Fill, type Pick, type Stock } from '../lib/stocks';
import { Empty, Fold, MARKETS, PageHead, Section, Seg, Stats, WithFile } from '../ui/bits';
import { Candles } from '../ui/Candles';
import { Chart, type Mark } from '../ui/Chart';
import { mergeNews, NewsRow } from '../ui/News';
import { stockHref, useNames, useStocks } from '../ui/names';
import { pickHistory } from '../ui/SignalLanes';
import { activity } from '../ui/StockBoard';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';

const count = (xs: { id: string }[]) => new Set(xs.map((x) => x.id)).size;
export const netOf = (xs: Fill[]) => xs.reduce((a, f) => a + (Number(f.row?.net_pnl) || 0), 0);

export function Stocks() {
  const { stocks, live, league } = useStocks(true);
  const [m, setM] = useParam('m', 'all');
  const [who, setWho] = useParam('who', 'all');
  const [sector, setSector] = useParam('sector', '');
  const news = useMemo(() => mergeNews(live.data), [live.data]);
  const all = [...stocks.values()];
  const pool = all.filter((s) => !s.etf);
  const sectors = [...new Set(pool.map((s) => s.sector).filter(Boolean))].sort() as string[];
  const rows = (list: Stock[]) =>
    list.map((s) => ({ s, symbol: s.code, name: s.name, last: s.last, change_pct: s.change, currency: s.cur, act: count(s.plans.filter((p) => p.buy)) + count(s.holds), trades: s.tests.length + s.live.length, news: news.filter((x) => x.stocks.includes(s.code)).length, sector: s.sector ?? null, marketCap: s.fund?.marketCap ?? null, trailingPE: s.fund?.trailingPE ?? null }));
  const view = pool.filter((s) => (m === 'all' || s.market === m) && (!sector || s.sector === sector) && (who === 'all' || activity(s)));
  const table = (list: Stock[], caption: string) => (
    <Table
      rows={rows(list)}
      page={60}
      hide={['s', 'name', 'currency']}
      cols={[
        { k: 'symbol', label: '종목', get: (r) => r.name, render: (r) => <><a href={stockHref(r.symbol)}><b>{r.name}</b></a> <small>{r.symbol}</small></> },
        'last',
        'change_pct',
        { k: 'candles', label: '최근 일봉', get: () => null, render: (r) => <Candles c={r.s.toss?.candles_1d} cur={r.currency} /> },
        { k: 'act', label: '페르소나', render: (r) => activity(r.s) || <span className="quiet">없음</span> },
        { k: 'trades', label: '리그 거래' },
        { k: 'news', label: '뉴스' },
        'sector',
        'trailingPE',
        { k: 'marketCap', render: (r) => bigMoney(r.marketCap, r.currency), right: true },
      ]}
      caption={caption}
    />
  );
  return (
    <>
      <PageHead title="종목">페르소나와 전략이 다루는 미국 기업 30곳과 한국 기업 20곳입니다. 이름을 누르면 가격, 신호, 거래, 뉴스를 한 화면에서 볼 수 있습니다.</PageHead>
      <div className="tools sticky">
        <Seg label="시장" value={m} onChange={setM} options={[['all', '전체'], ...MARKETS]} />
        <Seg label="페르소나" value={who} onChange={setWho} options={[['all', '모든 기업'], ['act', '주문이나 보유가 있는 기업']]} />
        <label>
          섹터{' '}
          <select value={sector} onChange={(e) => setSector(e.target.value)}>
            <option value="">전체</option>
            {sectors.map((x) => <option key={x} value={x}>{enumText(x)}</option>)}
          </select>
        </label>
      </div>
      <WithFile file="live.json" s={live}>
        {() => (
          <Section title={`기업 ${view.length}곳`} aside={league.status === 'loading' ? <span>페르소나 거래를 불러오는 중입니다</span> : null} data={live.data?.effective_quotes}>
            {view.length ? table(view, '기업') : <Empty>조건에 맞는 기업이 없습니다. 섹터나 시장을 넓혀 보세요.</Empty>}
          </Section>
        )}
      </WithFile>
      <Section title="ETF">
        <Fold title={`같은 계좌가 함께 다루는 ETF ${all.filter((s) => s.etf).length}개`}>{table(all.filter((s) => s.etf), 'ETF')}</Fold>
      </Section>
    </>
  );
}

const bigMoney = (v: J, cur: string) => {
  const x = Number(v);
  if (!x) return '-';
  return cur === 'KRW' ? `${num(x / 1e12, 1)}조원` : `$${num(x / 1e9, 0)}B`;
};

/** T1 to T6 picks that involve this company, from whichever universe they come. */
function usePicks(code: string): { rows: Pick[]; seats: number; hits: { seat: string; name: string; n: number; last: string }[] } {
  const signals = useFile('signals.json');
  return useMemo(() => {
    const rows: Pick[] = [];
    const hits = new Map<string, { seat: string; name: string; n: number; last: string }>();
    let seats = 0;
    for (const st of strategySets(signals.data)) {
      seats++;
      if (codeOf(st.data?.latest?.pick) === code) rows.push({ seat: st.id, name: st.data?.name ?? '', pick: st.data.latest, universe: st.universe });
      const days = [...pickHistory(st.data)].filter(([, p]) => codeOf(p) === code).map(([d]) => d).sort();
      if (days.length) hits.set(st.id + st.universe, { seat: st.id, name: st.data?.name ?? '', n: days.length, last: days.at(-1)! });
    }
    return { rows, seats, hits: [...hits.values()] };
  }, [signals.data, code]);
}

export function strategySets(signals: J): { id: string; market: string; universe: string; data: J }[] {
  return MARKETS.flatMap(([m]) => Object.entries(obj(signals?.markets?.[m]?.strategies)).map(([id, data]) => ({ id, market: m, universe: 'etf', data: data as J })));
}

export function StockPage({ code: raw }: { code: string }) {
  const code = codeOf(raw.toUpperCase());
  const { stocks, live, league } = useStocks(true);
  const s = stocks.get(code);
  const [more, setMore] = useState(false);
  const news = useMemo(() => mergeNews(live.data).filter((x) => x.stocks.includes(code) || x.tags.some((t) => codeOf(t) === code)), [live.data, code]);
  const peers = [...stocks.values()].filter((x) => x.etf === !!s?.etf);
  if (!s) return live.status === 'ready' ? <PageHead title="찾을 수 없는 종목">{raw} 코드는 자료에 없습니다. <a href={href(['stocks'])}>종목 목록으로 가기</a></PageHead> : <WithFile file="live.json" s={live}>{() => null}</WithFile>;
  const i = peers.indexOf(s);
  const next = peers[(i + 1) % peers.length];
  const prev = peers[(i - 1 + peers.length) % peers.length];
  const t = obj(s.toss);
  const disclosures = arr(live.data?.mockinvest?.disclosures).filter((d) => codeOf(d?.symbol) === code);
  const today = arr(t.candles_1d)[0];
  return (
    <>
      <header className="page-head quote">
        <div>
          <h1>{s.name}</h1>
          <p>{[s.code, s.en, s.sector && enumText(s.sector)].filter(Boolean).join(', ')}</p>
        </div>
        <div className="quote-now">
          <p className="quote-price">{s.last === null ? '시세 없음' : money(s.last, s.cur)}</p>
          <p><b>{t.change !== undefined && t.change !== null ? `${money(t.change, s.cur, true)} ` : ''}{pct(s.change, true)}</b> {s.asOf && `${when(s.asOf)}, ${enumText(s.source)}`}</p>
        </div>
      </header>
      <div className="tools sticky">
        <label>
          다른 종목{' '}
          <select value={code} onChange={(e) => (location.hash = stockHref(e.target.value))}>
            {MARKETS.map(([m, label]) => (
              <optgroup key={m} label={label}>
                {peers.filter((x) => x.market === m).map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <a href={stockHref(prev.code)}>이전 {prev.name}</a>
        <a href={stockHref(next.code)}>다음 {next.name}</a>
        <a href={href(['stocks'], { m: s.market })}>목록으로</a>
      </div>
      <Section title="가격과 거래 시점" data={t}>
        <Price s={s} />
        <Stats
          items={[
            ['전일 종가', money(t.prev_close ?? null, s.cur)],
            ['최근 일봉 고가', money(today?.high ?? null, s.cur)],
            ['최근 일봉 저가', money(today?.low ?? null, s.cur)],
            ['거래량', num(today?.volume ?? null, 0)],
            ['시가총액', bigMoney(s.fund?.marketCap, s.cur)],
            ['PER', num(s.fund?.trailingPE)],
          ]}
        />
      </Section>
      <div className="home-news">
        <Section title="페르소나" aside={<a href={href(['league'], { m: s.market })}>리그 순위</a>}>
          <WithFile file="league.json" s={league}>{(d) => <People s={s} league={d} />}</WithFile>
        </Section>
        <Section title="전략 T1부터 T6" aside={<a href={href(['signals'], { m: s.market })}>신호 전체</a>}>
          <Seats code={code} etf={s.etf} />
        </Section>
      </div>
      <Trades s={s} ready={league.status === 'ready'} />
      <div className="home-news">
        <Section title={news.length ? `${s.name} 뉴스 ${news.length}건` : '뉴스'} aside={<a href={href(['live'])}>모든 뉴스</a>}>
          <WithFile file="live.json" s={live}>
            {() => (news.length ? <><ul className="news-list">{news.slice(0, more ? undefined : 8).map((x) => <NewsRow key={x.from + x.id} x={x} full />)}</ul>{news.length > 8 && !more && <button className="btn" onClick={() => setMore(true)}>{news.length - 8}건 더 보기</button>}</> : <Empty>지금 수집된 뉴스 가운데 이 기업을 다룬 기사는 없습니다.</Empty>)}
          </WithFile>
        </Section>
        <Section title="공시" data={disclosures}>
          {disclosures.length ? (
            <ul className="news-list">
              {disclosures.map((d: J, k: number) => (
                <li key={k} className="news">
                  <h3>{/^https?:/.test(d.url ?? '') ? <a href={d.url} target="_blank" rel="noopener noreferrer">{d.text ?? d.kind}</a> : (d.text ?? d.kind)}</h3>
                  <p className="news-meta"><span>{when(d.time)}</span><span>{d.kind}</span>{!!d.big && <span className="strong">중요</span>}</p>
                  <Rest data={d} shown={['symbol', 'time', 'kind', 'text', 'big', 'url']} />
                </li>
              ))}
            </ul>
          ) : <Empty>최근 수집된 공시가 없습니다.</Empty>}
        </Section>
      </div>
      <Section title="재무와 시세 원본">
        {s.fund ? (
          <>
            <Value v={s.fund} />
            <p className="hint">재무 값은 {when(league.data?.fundamentals?.[s.market]?.retrieved_at_kst)}에 받은 현재 스냅샷이며 과거 백테스트에는 쓰지 않습니다.</p>
          </>
        ) : <Empty>재무 정보를 아직 받지 못했습니다.</Empty>}
        {s.toss && <Fold title="토스 시세와 일봉"><Value v={s.toss} ctx={{ cur: s.cur }} /></Fold>}
        {s.extra && <Fold title="종목 파일의 전체 항목"><Value v={s.extra} ctx={{ cur: s.cur }} /></Fold>}
        <p className="hint"><a href={rawHref('live.json', ['effective_quotes', code])}>이 종목의 원본 시세</a>, <a href={href(['search'], { q: s.code })}>모든 파일에서 {s.code} 찾기</a></p>
      </Section>
    </>
  );
}

function Price({ s }: { s: Stock }) {
  const [src, setSrc] = useParam('who', '');
  const fills = [...s.tests, ...s.live];
  const people = [...new Map(fills.map((f) => [f.id, f.who]))];
  const points = useMemo(() => pricePoints(s, arr(s.toss?.candles_1d)), [s]);
  const marks = useMemo(() => {
    const out: Mark[] = [];
    const put = (f: Fill, d: J, v: J, up: boolean) => typeof d === 'string' && typeof v === 'number' && out.push({ d: d.slice(0, 10), v, up, text: `${f.who} ${up ? '매수' : '매도'} ${money(v, s.cur)}` });
    for (const f of fills) {
      if (src && f.id !== src) continue;
      if (f.row?.side) put(f, f.row.date, f.row.price, f.row.side === 'BUY');
      else (put(f, f.row?.entry_date, f.row?.entry_price, true), put(f, f.row?.exit_date, f.row?.exit_price, false));
    }
    return out;
  }, [s, src]);
  if (!points.length) return <Empty>가격 기록이 아직 없습니다.</Empty>;
  return (
    <>
      {people.length > 0 && (
        <div className="tools">
          <label>
            거래 표시{' '}
            <select value={src} onChange={(e) => setSrc(e.target.value)}>
              <option value="">거래한 {people.length}명 모두</option>
              {people.map(([id, who]) => <option key={id} value={id}>{who}</option>)}
            </select>
          </label>
          <span className="mark-key"><svg width="12" height="12" aria-hidden><path className="mark buy" d="M6 1L11 11H1Z" /></svg> 매수 <svg width="12" height="12" aria-hidden><path className="mark sell" d="M6 11L11 1H1Z" /></svg> 매도</span>
        </div>
      )}
      <Chart height={340} series={[{ id: s.code, label: s.name, points }]} marks={marks} fmt={(v) => money(v, s.cur)} axis={(v) => (s.cur === 'KRW' ? num(v, 0) : `$${num(v, 1)}`)} label={`${s.name} 가격과 거래 시점`} />
      <p className="hint">
        저장된 일봉은 최근 {arr(s.toss?.candles_1d).length}개뿐이라, 그 앞은 페르소나가 홀드아웃 백테스트에서 사고판 날의 평균 체결가를 이은 선입니다. 거래가 없던 날의 가격은 빠져 있습니다.
      </p>
    </>
  );
}

function People({ s, league }: { s: Stock; league: J }) {
  const rows = arr(league?.personas).map((p) => {
    const mine = <T extends { id: string }>(xs: T[]) => xs.filter((x) => x.id === p?.id);
    const [plans, holds, live, tests] = [mine(s.plans), mine(s.holds), mine(s.live), mine(s.tests)];
    return { id: p?.id, who: p?.name_kr ?? p?.id, plans, holds, live, tests, net: tests.length ? netOf(tests) : null, wins: tests.filter((f) => f.row?.net_pnl > 0).length, status: p?.markets?.[s.market]?.status };
  }).sort((a, b) => b.holds.length - a.holds.length || b.plans.length - a.plans.length || b.tests.length - a.tests.length);
  if (!rows.length) return <Empty>페르소나 자료가 아직 없습니다.</Empty>;
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>페르소나</th><th>지금</th><th className="r">백테스트 거래</th><th className="r">이긴 거래</th><th className="r">백테스트 순손익</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th><a href={href(['league', r.id], { m: s.market })}>{r.who}</a></th>
              <td className={r.plans.length || r.holds.length ? 'has-pick' : 'quiet'}>
                {[
                  ...r.holds.map((h) => `보유 ${num(h.pos?.shares)}주${h.pos?.weight_pct !== undefined ? ` (${pct(h.pos.weight_pct, false, 1)})` : ''}`),
                  ...r.plans.map((p) => (p.weight !== null ? `목표 비중 ${pct(p.weight * 100, false, 1)}` : `${enumText(p.type)} 대기, 점수 ${num(p.score)}`)),
                  ...(r.live.length ? [`체결 ${r.live.length}건`] : []),
                ].join(', ') || '없음'}
              </td>
              <td className="r">{r.tests.length || '-'}</td>
              <td className="r">{r.tests.length ? `${r.wins}` : '-'}</td>
              <td className={`r ${tone(r.net) ?? ''}`}>{money(r.net, s.cur, true)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Seats({ code, etf }: { code: string; etf: boolean }) {
  const { rows, hits } = usePicks(code);
  if (!rows.length && !hits.length)
    return <Empty>{etf ? '여섯 전략 가운데 이 종목을 고른 기록이 없습니다.' : '여섯 전략은 지금까지 ETF만 골랐습니다. 개별 기업 신호가 자료에 들어오면 이 자리에 나타납니다.'}</Empty>;
  return (
    <div className="stack">
      {rows.length ? <ul className="links">{rows.map((r) => <li key={r.seat + r.universe}><b>{r.seat} {r.name}</b> {r.pick?.date} 선택, 점수 {num(r.pick?.score, 4)}</li>)}</ul> : <p>지금 이 종목을 고른 전략은 없습니다.</p>}
      <Table rows={hits} cols={[{ k: 'seat', label: '전략' }, 'name', { k: 'n', label: '고른 세션' }, { k: 'last', label: '마지막 선택일' }]} caption="선택 이력" />
    </div>
  );
}

function Trades({ s, ready }: { s: Stock; ready: boolean }) {
  const names = useNames();
  const flat = (f: Fill) => ({ persona: f.id, who: f.who, ...(f.window ? { window: f.window } : {}), ...f.row });
  const who = { k: 'persona', label: '페르소나', get: (r: J) => r.who, render: (r: J) => <a href={href(['league', r.persona], { m: s.market })}>{r.who}</a> };
  const net = netOf(s.tests);
  return (
    <Section title="페르소나 거래" data={s.tests}>
      <h3>실시간 모의계좌 체결</h3>
      {s.live.length ? <Table rows={s.live.map(flat)} ctx={{ cur: s.cur, names }} hide={['who', 'symbol']} cols={[who, 'date', 'side', 'price', 'shares', 'net_pnl', 'reason']} sort={['date', -1]} caption="체결" /> : <Empty>{ready ? '아직 체결된 거래가 없습니다. 대기 주문은 다음 세션 시가에 가상으로 체결됩니다.' : '거래를 불러오는 중입니다.'}</Empty>}
      <h3>홀드아웃 백테스트 거래</h3>
      {s.tests.length ? (
        <>
          <p className="lede">과거 자료로 돌린 가상 거래 {s.tests.length}건이고, 비용을 뺀 합계는 {cell('net_pnl', net, { cur: s.cur }).text}입니다.</p>
          <Table rows={s.tests.map(flat)} ctx={{ cur: s.cur, names }} hide={['who', 'symbol']} cols={[who, 'entry_date', 'entry_price', 'exit_date', 'exit_price', 'net_pnl', 'net_return_on_cost', 'hold_sessions', 'exit_reason', 'shares']} sort={['exit_date', -1]} page={12} caption="백테스트 거래" />
        </>
      ) : <Empty>{ready ? '이 종목을 거래한 페르소나가 없습니다.' : '거래를 불러오는 중입니다.'}</Empty>}
    </Section>
  );
}
