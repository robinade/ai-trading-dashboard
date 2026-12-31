import { arr, isDoc, obj, useFile, type J } from '../lib/data';
import { cell, enumText, money, num, pct, tone, when } from '../lib/format';
import { label } from '../lib/labels';
import { useParam } from '../lib/router';
import { Empty, Fold, PageHead, Section, Stats, Status, Tabs, WithFile } from '../ui/bits';
import { Bars } from '../ui/Chart';
import { Doc } from '../ui/Markdown';
import { NewsBrowser } from '../ui/News';
import { useNames } from '../ui/names';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';

const TABS: [string, string][] = [['news', '뉴스'], ['quotes', '시세'], ['market', '지수, 업종, 환율'], ['disclosures', '공시'], ['sources', '원천과 요약']];

export function Live() {
  const s = useFile('live.json');
  const [tab, setTab] = useParam('tab', 'news');
  return (
    <>
      <PageHead title="시황">회의 직전에 모은 뉴스와 시세입니다. 저장된 시점의 값이며 실시간으로 움직이지 않습니다.</PageHead>
      <Tabs value={tab} onChange={setTab} options={TABS} />
      <WithFile file="live.json" s={s}>
        {(d) => {
          const mi = obj(d.mockinvest);
          return (
            <>
              {tab === 'news' && (
                <Section title="뉴스" data={{ m: mi.news, n: d.newsboy }}>
                  <NewsBrowser live={d} />
                  <Fold title={`뉴스보이 검색어 ${arr(d.newsboy?.queries).length}개와 수집 정보`}>
                    {d.newsboy?.note && <p className="lede">{d.newsboy.note}</p>}
                    <Table rows={arr(d.newsboy?.queries).map((q) => ({ ...q, published_at: q?.published_at ? `${q.published_at.start} ~ ${q.published_at.end}` : null }))} cols={['query', 'total', 'published_at', 'dataset']} caption="검색어" />
                    <Rest data={d.newsboy} shown={['queries', 'articles', 'note']} title="수집 정보" />
                  </Fold>
                </Section>
              )}
              {tab === 'quotes' && <Quotes d={d} />}
              {tab === 'market' && <Market d={d} />}
              {tab === 'disclosures' && (
                <Section title="우리 종목과 리그 종목의 공시" data={mi.disclosures}>
                  <Table rows={arr(mi.disclosures)} cols={['time', 'symbol', 'kind', { k: 'text', wide: true }, 'big', 'url']} sort={['time', -1]} caption="공시" />
                </Section>
              )}
              {tab === 'sources' && (
                <>
                  <Section title="원천별 수집 상태" data={d.sources}>
                    <Sources sources={d.sources} />
                    <h3>시세 출처</h3>
                    <Value v={d.quote_source_counts} />
                  </Section>
                  <Section title="회의에 붙인 요약" data={d.live_context}>
                    {isDoc(d.live_context) ? <Doc doc={d.live_context} hideTitle file="live.json" at={['live_context']} /> : <Empty>요약이 아직 없습니다.</Empty>}
                  </Section>
                </>
              )}
              <Rest data={mi} shown={['source', 'note', 'fetched_at', 'ok', 'errors', 'as_of', 'usdkrw', 'indices', 'sectors', 'markets', 'hot_news', 'news', 'market_briefs', 'disclosures', 'site_quotes']} />
              <Rest data={d} shown={['sources', 'live_context', 'toss', 'mockinvest', 'newsboy', 'effective_quotes', 'quote_source_counts']} />
            </>
          );
        }}
      </WithFile>
    </>
  );
}

export function Sources({ sources }: { sources: J }) {
  return (
    <div className="scroll">
      <table>
        <thead><tr><th>원천</th><th>상태</th><th>갱신</th><th>설명과 경로</th><th>오류</th></tr></thead>
        <tbody>
          {(Object.entries(obj(sources)) as [string, J][]).map(([k, s]) => (
            <tr key={k}>
              <th>{label(k)}</th>
              <td><Status v={s?.status} text={enumText(s?.status) + (s?.stale ? ', 36시간 넘음' : '')} /></td>
              <td>{when(s?.updated_at)}</td>
              <td className="wide">{[s?.description, s?.path].filter(Boolean).join(', ') || '-'}</td>
              <td className="wide">{arr(s?.errors).length ? arr(s.errors).map((e: J, i: number) => <div key={i}>{typeof e === 'string' ? e : JSON.stringify(e)}</div>) : '없음'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Candles({ c, cur }: { c: J[]; cur: string }) {
  const rows = [...arr(c)].filter((x) => ['open', 'high', 'low', 'close'].every((k) => typeof x?.[k] === 'number')).sort((a, b) => String(a.timestamp).localeCompare(String(b.timestamp)));
  if (!rows.length) return <>-</>;
  const lo = Math.min(...rows.map((r) => r.low));
  const hi = Math.max(...rows.map((r) => r.high));
  const y = (v: number) => 34 - ((v - lo) / (hi - lo || 1)) * 32;
  return (
    <svg className="candles" width={rows.length * 13} height={36} role="img" aria-label={`일봉 ${rows.length}개`}>
      {rows.map((r, i) => (
        <g key={i} className={r.close >= r.open ? 'up' : 'down'}>
          <title>{`${String(r.timestamp).slice(0, 10)} 시가 ${money(r.open, cur)} 고가 ${money(r.high, cur)} 저가 ${money(r.low, cur)} 종가 ${money(r.close, cur)}`}</title>
          <line x1={i * 13 + 6} x2={i * 13 + 6} y1={y(r.high)} y2={y(r.low)} />
          <rect x={i * 13 + 2} width={8} y={Math.min(y(r.open), y(r.close))} height={Math.max(1.5, Math.abs(y(r.open) - y(r.close)))} />
        </g>
      ))}
    </svg>
  );
}

function Quotes({ d }: { d: J }) {
  const names = useNames();
  const toss = obj(d.toss?.quotes);
  const norm = (k: string) => k.replace('.', '-');
  const site = Object.fromEntries(Object.entries(obj(d.mockinvest?.site_quotes)).map(([k, v]) => [norm(k), v]));
  const eff = obj(d.effective_quotes);
  const keys = [...new Set([...Object.keys(eff), ...Object.keys(toss), ...Object.keys(site)])];
  const rows: J[] = keys.map((k) => ({ ...obj(toss[k]), ...Object.fromEntries(Object.entries(obj(eff[k])).filter(([, v]) => v !== null)), symbol: k, group: toss[k]?.group ?? null, site: site[norm(k)]?.last ?? null, site_prev: site[norm(k)]?.prev_daily_close ?? null }));
  const groups = [...new Set(rows.map((r) => r.group))];
  const t = obj(d.toss);
  return (
    <>
      <Section title="종목 시세" data={rows}>
        <p className="lede">
          {t.ok ? `토스증권 시세를 ${when(t.fetched_at)}에 받았습니다.` : '토스 시세를 받지 못해 모의투자 사이트 시세로 대신합니다.'} 토스 값이 없는 종목은 모의투자 사이트 값을 씁니다.
        </p>
        {groups.map((g) => (
          <div key={String(g)} className="stack">
            <h3>{g ? enumText(g) : '그 밖의 종목'}</h3>
            <Table
              rows={rows.filter((r) => r.group === g)}
              page={40}
              hide={['name', 'group', 'market', 'currency']}
              cols={[
                { k: 'symbol', render: (r) => names(r.symbol) },
                'last',
                'change_pct',
                'change',
                'prev_close',
                { k: 'candles_1d', label: '최근 일봉', render: (r) => <Candles c={r.candles_1d} cur={r.currency} /> },
                'source',
                { k: 'site', label: '사이트 시세', render: (r) => money(r.site, r.currency), right: true },
                { k: 'site_prev', label: '사이트 전일 종가', render: (r) => money(r.site_prev, r.currency), right: true },
                'as_of',
                'timestamp',
              ]}
              caption={enumText(g)}
            />
          </div>
        ))}
      </Section>
      <Section title="최근 일봉 값" data={toss}>
        <Fold title="종목별 시가, 고가, 저가, 종가, 거래량">
          <Table rows={Object.entries(toss).flatMap(([k, q]: [string, J]) => arr(q?.candles_1d).map((c) => ({ symbol: k, currency: q.currency, ...c })))} hide={['currency']} cols={['symbol', 'timestamp']} caption="일봉" />
        </Fold>
        <Rest data={t} shown={['quotes']} title="토스 수집 정보" />
      </Section>
    </>
  );
}

function Market({ d }: { d: J }) {
  const mi = obj(d.mockinvest);
  const fx = obj(d.toss?.usdkrw);
  const sectors = (Object.entries(obj(mi.sectors)) as [string, J][]).sort((a, b) => (Number(b[1]) || 0) - (Number(a[1]) || 0));
  const kr = sectors.filter(([k]) => !k.startsWith('미국'));
  const us = sectors.filter(([k]) => k.startsWith('미국'));
  const max = Math.max(...sectors.map(([, v]) => Math.abs(Number(v) || 0)), 1);
  return (
    <>
      <Section title="지수와 환율" data={mi.indices}>
        <Stats
          items={[
            ...(Object.entries(obj(mi.indices)) as [string, J][]).map(([k, v]): [string, React.ReactNode] => [k, <>{num(v?.last)} <span className={tone(v?.change_pct)}>{pct(v?.change_pct, true)}</span></>]),
            ['원/달러 (모의투자 사이트)', mi.usdkrw ? `${num(mi.usdkrw)}원` : '-'],
            ['원/달러 (토스)', fx.rate ? `${num(fx.rate)}원` : '-'],
          ]}
        />
        <div className="split">
          <div>
            <h3>지수 원본</h3>
            <Table rows={(Object.entries(obj(mi.indices)) as [string, J][]).map(([k, v]) => ({ 지수: k, ...obj(v) }))} caption="지수" />
          </div>
          <div>
            <h3>장 상태</h3>
            <div className="scroll">
              <table>
                <thead><tr><th>시장</th><th>기준일</th><th>상태</th><th>다음 정규장(KST)</th></tr></thead>
                <tbody>{(Object.entries(obj(mi.markets)) as [string, J][]).map(([k, v]) => <tr key={k}><th>{enumText(k)}</th><td>{v?.date}</td><td>{enumText(v?.status)}</td><td>{arr(v?.next_regular).map(when).join(' ~ ') || '-'}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        </div>
        <h3>토스 환율 상세</h3>
        <Value v={fx} />
      </Section>
      <Section title="업종 등락" data={mi.sectors}>
        <div className="split">
          <div><h3>국내</h3><Bars max={max} fmt={(v) => pct(v, true)} items={kr.map(([k, v]) => ({ label: k, v: Number(v) }))} /></div>
          <div><h3>미국</h3><Bars max={max} fmt={(v) => pct(v, true)} items={us.map(([k, v]) => ({ label: k.replace(/^미국\s*/, ''), v: Number(v) }))} /></div>
        </div>
      </Section>
      <Section title="시장 정리" data={mi.market_briefs}>
        {arr(mi.market_briefs).length ? (
          <div className="split">
            {arr(mi.market_briefs).map((b: J, i: number) => (
              <article key={i}>
                <h3>{b?.title}</h3>
                <p className="hint">{when(b?.time)}</p>
                <ul className="plain-list">{arr(b?.points).map((p: J, j: number) => <li key={j}>{String(p)}</li>)}</ul>
                {b?.watch && <p><b>지켜볼 점</b> {b.watch}</p>}
                <Rest data={b} shown={['title', 'time', 'points', 'watch', 'kind']} />
              </article>
            ))}
          </div>
        ) : <Empty>시장 정리가 아직 없습니다.</Empty>}
      </Section>
      <Section title="수집 정보" data={mi}>
        <Value v={{ source: mi.source, note: mi.note, fetched_at: mi.fetched_at, as_of: mi.as_of, ok: cell('ok', mi.ok).text, errors: mi.errors }} />
      </Section>
    </>
  );
}
