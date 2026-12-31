import { useDeferredValue, useMemo, useState } from 'react';
import { arr, obj, useFile, type J } from '../lib/data';
import { cell, enumText, money, num, pct, tone, when } from '../lib/format';
import { href, setQuery, useParam } from '../lib/router';
import { rawHref } from '../lib/search';
import { universeName } from '../lib/universe';
import { byHeat, codeOf, findStocks, heat, INDEX_NAMES, pricePoints, type Fill, type Pick as Chosen, type Stock } from '../lib/stocks';
import { Empty, Fold, MARKETS, PageHead, Section, Seg, Stats, WithFile } from '../ui/bits';
import { Chart, type Mark } from '../ui/Chart';
import { CompanyTier } from './Candidates';
import { CompanyViews } from '../ui/Ensemble';
import { Tier } from '../ui/Tiers';
import { NewsRow, titleKey, type NewsItem } from '../ui/News';
import { stockHref, useHistory, useNames, useNews, useStocks, useStocksFile } from '../ui/names';
import { pickHistory } from '../ui/SignalLanes';
import { activity } from '../ui/StockBoard';
import { StockFinder } from '../ui/StockFinder';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';
import { VirtualTable, type VCol } from '../ui/VirtualTable';

export const netOf = (xs: Fill[]) => xs.reduce((a, f) => a + (Number(f.row?.net_pnl) || 0), 0);

interface Row { s: Stock; news: number; trades: number }
/** Market value on one scale, so a mixed list of won and dollars sorts sensibly. The rate only has to be roughly right. */
const size = (s: Stock) => (s.cap === null ? null : s.cur === 'KRW' ? s.cap / 1400 : s.cap);
const SORTS: [key: string, label: string, get: (r: Row) => number | string | null][] = [
  ['-act', '신호와 주문 많은 순', (r) => heat(r.s)],
  ['-view', '앙상블 점수 높은 순', (r) => (typeof r.s.view?.ensemble_score === 'number' ? r.s.view.ensemble_score : null)],
  ['-move', '많이 오른 순', (r) => r.s.change],
  ['move', '많이 내린 순', (r) => r.s.change],
  ['-cap', '시가총액 큰 순', (r) => size(r.s)],
  ['-news', '뉴스 많은 순', (r) => r.news],
  ['-trades', '리그 거래 많은 순', (r) => r.trades],
  ['name', '이름순', (r) => r.s.name],
  ['sector', '섹터순', (r) => (r.s.sector ? String(enumText(r.s.sector)) : null)],
];
const ONLY: [value: string, label: string, test: (r: Row) => boolean][] = [
  ['all', '모든 기업', () => true],
  ['act', '신호, 주문, 보유 중 하나라도', (r) => heat(r.s) > 0],
  ['signal', '전략 신호가 있는 기업', (r) => r.s.signals.length > 0],
  ['view', '앙상블 상위 기업', (r) => !!r.s.view],
  ['tier', '규칙이 고른 후보', (r) => !!r.s.tier],
  ['order', '페르소나 주문이 있는 기업', (r) => r.s.plans.length > 0],
  ['hold', '페르소나가 보유한 기업', (r) => r.s.holds.length > 0],
  ['trade', '리그에서 거래한 기업', (r) => r.trades > 0],
  ['news', '뉴스가 있는 기업', (r) => r.news > 0],
];

const COLS: VCol<Row>[] = [
  { k: 'name', label: '종목', render: ({ s, news }) => (
    <>
      <a href={stockHref(s.code)}><b>{s.name}</b></a> <small>{s.code}</small>
      <small className="vt-under">{[activity(s), news > 0 && `뉴스 ${news}건`].filter(Boolean).join(', ') || (s.sector ? enumText(s.sector) : '')}</small>
    </>
  ) },
  { k: 'last', label: '현재가', w: '118px', right: true, sortable: false, render: ({ s }) => money(s.last, s.cur) },
  { k: 'move', label: '등락률', w: '84px', right: true, render: ({ s }) => <span className={tone(s.change)}>{pct(s.change, true)}</span> },
  { k: 'act', label: '신호와 페르소나', w: '196px', wide: true, render: ({ s }) => <>{s.tier && <><Tier t={s.tier.tier} />{' '}</>}{activity(s) || (s.tier ? '' : <span className="quiet">없음</span>)}</> },
  { k: 'trades', label: '리그 거래', w: '88px', right: true, wide: true, render: (r) => r.trades || <span className="quiet">-</span> },
  { k: 'news', label: '뉴스', w: '64px', right: true, wide: true, render: (r) => r.news || <span className="quiet">-</span> },
  { k: 'cap', label: '시가총액', w: '104px', right: true, wide: true, render: ({ s }) => bigMoney(s.cap, s.cur) },
  { k: 'sector', label: '섹터', w: '126px', wide: true, render: ({ s }) => (s.sector ? enumText(s.sector) : '-') },
];
const INDEX_COL: VCol<Row> = { k: 'index', label: '지수', w: '168px', wide: true, sortable: false, render: ({ s }) => s.indexes.join(', ') || '-' };
const ASCENDING = new Set(['name', 'sector']);

export function Stocks() {
  const { stocks, live, league } = useStocks(true);
  const news = useNews();
  const [kind, setKind] = useParam('kind', 'company');
  const [m, setM] = useParam('m', 'all');
  const [only, setOnly] = useParam('only', 'all');
  const [sector, setSector] = useParam('sector', '');
  const [index, setIndex] = useParam('index', '');
  const [sort, setSort] = useParam('sort', '-act');
  const [q, setQ] = useParam('q', '');
  const text = useDeferredValue(q);

  const rows = useMemo(() => {
    const hits = new Map<string, number>();
    for (const x of news) for (const c of x.stocks) hits.set(c, (hits.get(c) ?? 0) + 1);
    return [...stocks.values()].filter((s) => s.etf === (kind === 'etf')).map((s): Row => ({ s, news: Math.max(hits.get(s.code) ?? 0, ownNews(s).length), trades: s.tests.length + s.live.length }));
  }, [stocks, news, kind]);
  const etfs = useMemo(() => [...stocks.values()].filter((s) => s.etf).length, [stocks]);
  const inMarket = useMemo(() => rows.filter((r) => m === 'all' || r.s.market === m), [rows, m]);
  const sectors = useMemo(() => tally(inMarket.map((r) => (r.s.sector ? String(enumText(r.s.sector)) : ''))), [inMarket]);
  const indexes = useMemo(() => tally(inMarket.flatMap((r) => r.s.indexes)).sort(([a], [b]) => (INDEX_NAMES.indexOf(a) + 99) % 99 - (INDEX_NAMES.indexOf(b) + 99) % 99), [inMarket]);
  const view = useMemo(() => {
    const test = ONLY.find(([k]) => k === only)?.[2] ?? (() => true);
    let v = inMarket.filter((r) => test(r) && (!sector || (r.s.sector && enumText(r.s.sector) === sector)) && (!index || r.s.indexes.includes(index)));
    if (text.trim()) {
      const by = new Map(v.map((r) => [r.s.code, r]));
      v = findStocks(v.map((r) => r.s), text).map((s) => by.get(s.code)!);
    }
    const key = sort.replace(/^-/, '');
    const get = SORTS.find(([k]) => k.replace(/^-/, '') === key)?.[2];
    if (!get) return v;
    const dir = sort.startsWith('-') ? -1 : 1;
    return v.map((r) => ({ r, x: get(r) })).sort((a, b) => {
      if (a.x === null || b.x === null) return a.x === b.x ? 0 : a.x === null ? 1 : -1;
      const d = typeof a.x === 'number' && typeof b.x === 'number' ? a.x - b.x : String(a.x).localeCompare(String(b.x), 'ko');
      return d * dir || (size(b.r.s) ?? 0) - (size(a.r.s) ?? 0);
    }).map((x) => x.r);
  }, [inMarket, only, sector, index, text, sort]);

  const total = (x: string) => num(rows.filter((r) => r.s.market === x).length, 0);
  const narrowed = view.length !== rows.length;
  const resort = (k: string) => setSort(sort === k ? `-${k}` : sort === `-${k}` ? k : ASCENDING.has(k) ? k : `-${k}`);
  const reset = () => setQuery({ m: null, only: null, sector: null, index: null, q: null });
  return (
    <>
      <PageHead title={kind === 'etf' ? '종목: ETF' : '종목'}>
        {kind === 'etf' ? '전략과 비교 기준이 쓰는 ETF입니다.' : `미국 기업 ${total('us')}곳과 한국 기업 ${total('kr')}곳입니다. 이름을 누르면 가격, 신호, 거래, 뉴스를 한 화면에서 볼 수 있습니다.`}
      </PageHead>
      <div className="tools">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="이름이나 코드로 찾기" aria-label="종목 찾기" />
        <Seg label="시장" value={m} onChange={setM} options={[['all', '전체'], ...MARKETS]} />
        <div className="picks">
        <Pick label="보기" value={only} onChange={setOnly} options={ONLY.map(([v, l, test]) => [v, l, v === 'all' ? inMarket.length : inMarket.filter(test).length])} />
        {indexes.length > 0 && <Pick label="지수" value={index} onChange={setIndex} options={[['', '전체', null], ...indexes.map(([k, c]): Opt => [k, k, c])]} />}
        <Pick label="섹터" value={sector} onChange={setSector} options={[['', '전체', null], ...sectors.map(([k, c]): Opt => [k, k, c])]} />
        <Pick label="정렬" value={SORTS.some(([k]) => k === sort) ? sort : ''} onChange={setSort} options={[...(SORTS.some(([k]) => k === sort) ? [] : [['', '표 머리글 기준', null] as Opt]), ...SORTS.map(([k, l]): Opt => [k, l, null])]} />
        </div>
      </div>
      <WithFile file="live.json" s={live}>
        {() => (
          <Section
            title={`${kind === 'etf' ? 'ETF' : '기업'} ${num(view.length, 0)}${kind === 'etf' ? '개' : '곳'}`}
            aside={<>
              {league.status === 'loading' && <span>페르소나 거래를 불러오는 중입니다 </span>}
              {narrowed && <button className="link" onClick={reset}>조건 지우기</button>}{' '}
              <button className="link" onClick={() => setKind(kind === 'etf' ? 'company' : 'etf')}>{kind === 'etf' ? '기업 보기' : `ETF ${etfs}개 보기`}</button>
            </>}
            data={live.data?.effective_quotes}
          >
            {view.length ? <VirtualTable rows={view} cols={indexes.length ? [...COLS, INDEX_COL] : COLS} id={(r) => r.s.code} sort={sort} onSort={resort} caption="종목 목록" /> : <Empty>조건에 맞는 종목이 없습니다. 조건을 지우거나 시장을 넓혀 보세요.</Empty>}
          </Section>
        )}
      </WithFile>
    </>
  );
}

const tally = (xs: string[]): [string, number][] => {
  const m = new Map<string, number>();
  for (const x of xs) if (x) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1]);
};

type Opt = [value: string, text: string, count: number | null];
const Pick = ({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Opt[] }) => (
  <label>
    {label}{' '}
    <select value={value} onChange={(e) => onChange(e.target.value)}>
      {options.map(([v, t, c]) => <option key={v} value={v}>{t}{c === null ? '' : ` (${num(c, 0)})`}</option>)}
    </select>
  </label>
);

/** News that stocks.json attaches to a company, for articles the general feeds no longer carry. */
const ownNews = (s: Stock): NewsItem[] => {
  const seen = new Map<string, NewsItem>();
  arr(s.extra?.news_mentions ?? s.extra?.news).forEach((x, i) => {
    if (typeof x?.title !== 'string') return;
    const key = titleKey(x.title);
    // The same article arrives from several feeds. The copy with a link is the useful one.
    if (seen.has(key) && !x.url) return;
    const big = typeof x.importance === 'string' ? x.importance : x.importance_label;
    seen.set(key, { id: String(x.id ?? `${s.code}-${i}`), title: x.title, time: String(x.time ?? x.published_at ?? x.date ?? ''), url: x.url ?? undefined, text: x.summary ?? x.snippet, importance: typeof x.importance === 'number' ? x.importance : { '아주 큼': 3, 큼: 2, 보통: 1 }[String(big)] ?? 0, importanceLabel: big ?? undefined, tags: [], category: x.category, from: { newsboy: '뉴스보이', mockinvest: '모의투자 사이트', mockinvest_brief: '시장 정리' }[String(x.source)] ?? '종목 파일', stocks: [s.code], raw: x });
  });
  return [...seen.values()];
};

const bigMoney = (v: J, cur: string) => {
  const x = Number(v);
  if (!x) return '-';
  if (cur === 'KRW' && x < 1e12) return `${num(x / 1e8, 0)}억원`;
  if (cur !== 'KRW' && x < 1e9) return `$${num(x / 1e6, 0)}M`;
  return cur === 'KRW' ? `${num(x / 1e12, 1)}조원` : `$${num(x / 1e9, 0)}B`;
};

/** T1 to T6 picks that involve this company, from whichever universe they come. */
function usePicks(code: string): { rows: Chosen[]; seats: number; hits: { seat: string; name: string; group: string; n: number; last: string }[] } {
  const signals = useFile('signals.json');
  return useMemo(() => {
    const rows: Chosen[] = [];
    const hits = new Map<string, { seat: string; name: string; group: string; n: number; last: string }>();
    let seats = 0;
    for (const st of strategySets(signals.data)) {
      seats++;
      if (codeOf(st.data?.latest?.pick) === code && !rows.some((r) => r.seat === st.id)) rows.push({ seat: st.id, name: st.data?.name ?? '', pick: st.data.latest, universe: st.universe });
      const days = [...pickHistory(st.data)].filter(([, p]) => codeOf(p) === code).map(([d]) => d).sort();
      if (days.length) hits.set(st.id + st.universe, { seat: st.id, name: st.data?.name ?? '', group: universeName(st.universe), n: days.length, last: days.at(-1)! });
    }
    return { rows, seats, hits: [...hits.values()] };
  }, [signals.data, code]);
}

export function strategySets(signals: J): { id: string; market: string; universe: string; data: J }[] {
  const info = new Map(arr(signals?.strategies).map((x) => [x?.id, x?.name]));
  const of = (M: J, market: string, universe: string) => Object.entries(obj(M?.strategies)).map(([id, x]: [string, J]) => ({ id, market, universe, data: { ...obj(x), name: x?.name ?? info.get(id) } }));
  return MARKETS.flatMap(([m]) => [
    ...Object.entries(obj(signals?.stock_universes?.markets?.[m])).flatMap(([u, M]) => of(M, m, u)),
    ...of(signals?.markets?.[m], m, 'etf'),
  ]);
}

export function StockPage({ code: raw }: { code: string }) {
  const code = codeOf(raw.toUpperCase());
  const { stocks, live, league } = useStocks(true);
  const file = useStocksFile();
  const s = stocks.get(code);
  const [more, setMore] = useState(false);
  const all = useNews();
  const news = useMemo(() => {
    const feed = all.filter((x) => x.stocks.includes(code) || x.tags.some((t) => codeOf(t) === code));
    const titles = new Set(feed.map((x) => titleKey(x.title)));
    return [...feed, ...(s ? ownNews(s).filter((x) => !titles.has(titleKey(x.title))) : [])].sort((a, b) => b.time.localeCompare(a.time));
  }, [all, s, code]);
  const peers = useMemo(() => [...stocks.values()].filter((x) => x.etf === !!s?.etf && x.market === s?.market), [stocks, s]);
  const near = useMemo(() => (s?.sector ? peers.filter((x) => x !== s && x.sector === s.sector).sort(byHeat).slice(0, 8) : []), [peers, s]);
  if (!s) return live.status === 'ready' ? <PageHead title="찾을 수 없는 종목">{raw} 코드는 자료에 없습니다. <a href={href(['stocks'])}>종목 목록으로 가기</a></PageHead> : <WithFile file="live.json" s={live}>{() => null}</WithFile>;
  const i = peers.indexOf(s);
  const next = peers[(i + 1) % peers.length];
  const prev = peers[(i - 1 + peers.length) % peers.length];
  const t = obj(s.toss);
  const filed = arr(live.data?.mockinvest?.disclosures).filter((d) => codeOf(d?.symbol) === code);
  const disclosures = [...filed, ...arr(s.extra?.disclosures).filter((d) => !filed.some((f) => f?.url === d?.url && f?.text === d?.text))];
  const today = s.close ?? arr(t.candles_1d)[0];
  return (
    <>
      <header className="page-head quote">
        <div>
          <h1>{s.name}</h1>
          <p>{[s.code, s.en, s.sector && enumText(s.sector), ...s.indexes].filter(Boolean).join(', ')}</p>
        </div>
        <div className="quote-now">
          <p className="quote-price">{s.last === null ? '시세 없음' : money(s.last, s.cur)}</p>
          <p><b>{t.change !== undefined && t.change !== null ? `${money(t.change, s.cur, true)} ` : ''}{pct(s.change, true)}</b> {s.asOf && [when(s.asOf), s.source && enumText(s.source)].filter(Boolean).join(', ')}</p>
        </div>
      </header>
      <div className="tools sticky">
        <StockFinder list={[...stocks.values()]} label="다른 종목" />
        <a href={stockHref(prev.code)}>이전 {prev.name}</a>
        <a href={stockHref(next.code)}>다음 {next.name}</a>
        <a href={href(['stocks'], { m: s.market })}>목록으로</a>
      </div>
      <Section title="가격과 거래 시점" data={t}>
        <Price s={s} />
        <Stats
          items={[
            [s.close?.date ? `${s.close.date.slice(5)} 종가` : '전일 종가', money(s.close?.close ?? t.prev_close ?? null, s.cur)],
            ['그날 등락률', pct(s.close?.day_change_pct ?? null, true)],
            ['최근 일봉 고가', money(today?.high ?? null, s.cur)],
            ['최근 일봉 저가', money(today?.low ?? null, s.cur)],
            ['거래량', num(today?.volume ?? null, 0)],
            ['20일 평균 거래대금', bigMoney(s.extra?.liquidity?.avg_traded_value_20d, s.cur)],
            ['시가총액', bigMoney(s.cap, s.cur)],
            ['PER', num(s.fund?.trailingPE)],
          ].filter(([, v]) => v !== '-') as [string, string][]}
        />
      </Section>
      {!s.etf && (
        <Section title="애널리스트 의견" aside={<a href={href(['candidates'])}>오늘의 순위</a>} data={s.view}>
          <CompanyViews key={code} code={code} market={s.market} />
        </Section>
      )}
      <Section title="규칙 등급과 한도" aside={<a href={href(['candidates'])}>오늘의 후보</a>} data={s.tier}>
        <CompanyTier code={code} market={s.market} file={file.data} />
      </Section>
      <div className="home-news">
        <Section title="페르소나" aside={<a href={href(['league'], { m: s.market })}>리그 순위</a>}>
          <WithFile file="league.json" s={league}>{(d) => <People s={s} league={d} />}</WithFile>
        </Section>
        <Section title="전략 신호" aside={<a href={href(['signals'], { m: s.market })}>신호 전체</a>}>
          <Seats s={s} quiet={![...stocks.values()].some((x) => !x.etf && x.signals.length)} />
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
                  <p className="news-meta"><span>{when(d.time)}</span><span>{d.kind}</span>{!!(d.big ?? d.important) && <span className="strong">중요</span>}</p>
                  <Rest data={d} shown={['symbol', 'time', 'kind', 'text', 'big', 'important', 'url']} />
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
        ) : <Empty>이 종목의 재무 정보는 없습니다.</Empty>}
        {s.toss && <Fold title="토스 시세와 일봉"><Value v={s.toss} ctx={{ cur: s.cur }} /></Fold>}
        {s.extra && <Fold title="종목 파일의 전체 항목"><Value v={s.extra} ctx={{ cur: s.cur }} /></Fold>}
        {near.length > 0 && (
          <>
            <h3>같은 섹터 기업</h3>
            <ul className="links">{near.map((x) => <li key={x.code}><a href={stockHref(x.code)}>{x.name}</a> <span className={tone(x.change)}>{pct(x.change, true)}</span></li>)}<li><a href={href(['stocks'], { m: s.market, sector: String(enumText(s.sector)) })}>{enumText(s.sector)} 섹터 모두 보기</a></li></ul>
          </>
        )}
        <p className="hint"><a href={rawHref('live.json', ['effective_quotes', code])}>이 종목의 원본 시세</a>, <a href={href(['search'], { q: s.code })}>모든 파일에서 {s.code} 찾기</a></p>
      </Section>
    </>
  );
}

function Price({ s }: { s: Stock }) {
  const [src, setSrc] = useParam('who', '');
  const fills = [...s.tests, ...s.live];
  const people = [...new Map(fills.map((f) => [f.id, f.who]))];
  const { days, status } = useHistory(s.code);
  const candles = arr(s.toss?.candles_1d);
  const points = useMemo(() => pricePoints(s, candles, days), [s, days]);
  const joined = days.length < 20 && fills.length > 0;
  const marks = useMemo(() => {
    const out: Mark[] = [];
    const put = (f: Fill, d: J, v: J, up: boolean) => typeof d === 'string' && typeof v === 'number' && out.push({ d: d.slice(0, 10), v, up, text: `${f.who} ${up ? '매수' : '매도'} ${money(v, s.cur)}` });
    for (const f of fills) {
      if (src && f.id !== src) continue;
      if (f.row?.side) put(f, f.row.date, f.row.price, f.row.side === 'BUY');
      else (put(f, f.row?.entry_date, f.row?.entry_price, true), put(f, f.row?.exit_date, f.row?.exit_price, false));
    }
    return out.filter((x) => points.length && x.d >= points[0].d);
  }, [s, src, points]);
  if (points.length < 2)
    return status === 'loading' ? <Empty>가격 기록을 불러오는 중입니다.</Empty> : <Empty>이 종목은 저장된 가격 기록이 없어 그래프를 그릴 수 없습니다. 기록은 신호가 있거나, 보유 중이거나, 크게 움직인 종목만 남깁니다. 현재가와 등락률은 위에 있습니다.</Empty>;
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
        {days.length >= 20
          ? `${days[0].d}부터 저장된 일별 종가 ${num(days.length, 0)}개입니다.`
          : joined
            ? `저장된 일봉은 최근 ${candles.length}개뿐이라, 그 앞은 페르소나가 홀드아웃 백테스트에서 사고판 날의 평균 체결가를 이은 선입니다. 거래가 없던 날의 가격은 빠져 있습니다.`
            : `이 종목은 최근 일봉 ${points.length}개만 저장돼 있습니다.`}
        {status === 'loading' && ' 더 긴 가격 기록을 불러오는 중입니다.'}
        {status === 'error' && ' 더 긴 가격 기록은 불러오지 못했습니다.'}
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

/** quiet: no company has a trader signal yet, so the reason is the data, not this company. */
function Seats({ s, quiet }: { s: Stock; quiet: boolean }) {
  const { code, etf } = s;
  const { rows, hits } = usePicks(code);
  if (!rows.length && !hits.length && !s.signals.length)
    return <Empty>{etf || !quiet ? '여섯 전략 가운데 이 종목을 고른 기록이 없습니다.' : '여섯 전략은 지금까지 ETF만 골랐습니다. 개별 기업 신호가 자료에 들어오면 이 자리에 나타납니다.'}</Empty>;
  return (
    <div className="stack">
      {s.signals.some((g) => !rows.some((r) => r.seat === g.seat)) && <ul className="links">{s.signals.filter((g) => !rows.some((r) => r.seat === g.seat)).map((g, i) => <li key={i}><b>{g.seat}</b> {g.text ? enumText(g.text) : '오늘 고름'}{g.raw && typeof g.raw === 'object' && <Rest data={g.raw} shown={['trader', 'strategy', 'seat', 'signal', 'action']} />}</li>)}</ul>}
      {rows.length ? <ul className="links">{rows.map((r) => <li key={r.seat + r.universe}><b>{r.seat} {r.name}</b> {r.pick?.date} 선택, 점수 {num(r.pick?.score, 4)}</li>)}</ul> : !s.signals.length && <p>지금 이 종목을 고른 전략은 없습니다.</p>}
      <Table rows={hits} cols={[{ k: 'seat', label: '전략' }, 'name', { k: 'group', label: '대상' }, { k: 'n', label: '고른 세션' }, { k: 'last', label: '마지막 선택일' }]} caption="선택 이력" />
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
