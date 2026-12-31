import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { allFiles, ensure, isShard, peek, useFile, useStore } from '../lib/data';
import { label } from '../lib/labels';
import { plain } from '../lib/parse';
import { useParam } from '../lib/router';
import { indexFile, pageFor, query, rawHref, type Entry } from '../lib/search';
import { Empty, PageHead } from '../ui/bits';
import { findStocks } from '../lib/stocks';
import { stockHref, useCodes, useStocks } from '../ui/names';

const built = new Map<string, { data: unknown; entries: Entry[] }>();

export function Search() {
  const idx = useFile('index.json');
  useStore();
  const codes = useCodes();
  const { stocks } = useStocks(true);
  const [q, setQ] = useParam('q', '');
  const [only, setOnly] = useParam('f', '');
  const [text, setText] = useState(q);
  const [more, setMore] = useState<Record<string, number>>({});
  useEffect(() => setText(q), [q]);
  useEffect(() => {
    const t = setTimeout(() => text !== q && setQ(text), 250);
    return () => clearTimeout(t);
  }, [text]);
  useEffect(() => {
    if (idx.status !== 'ready' && idx.status !== 'error') return;
    let stop = false;
    // Small files first, so results appear while the big ones are still on the way.
    void (async () => {
      const size = (f: string) => idx.data?.files?.find((x: { path?: string }) => x?.path === f)?.bytes ?? 0;
      for (const f of allFiles().filter((f) => !isShard(f)).sort((a, b) => size(a) - size(b))) {
        if (stop) return;
        await ensure(f);
      }
    })();
    return () => void (stop = true);
  }, [idx.status]);

  const files = allFiles().filter((f) => !isShard(f));
  const ready = files.filter((f) => peek(f).status === 'ready');
  const waiting = files.filter((f) => peek(f).status === 'loading' || peek(f).status === 'idle');
  const failed = files.filter((f) => peek(f).status === 'error');
  const dq = useDeferredValue(q);
  const groups = useMemo(() => {
    if (!dq.trim()) return [];
    return ready
      .map((f) => {
        const data = peek(f).data;
        let b = built.get(f);
        if (!b || b.data !== data) built.set(f, (b = { data, entries: indexFile(f, data) }));
        return { f, hits: query(b.entries, dq, codes) };
      })
      .filter((g) => g.hits.length)
      .sort((a, b) => (b.hits[0].weight - a.hits[0].weight) || a.hits.length - b.hits.length);
  }, [dq, ready.join(), codes]);
  const total = groups.reduce((a, g) => a + g.hits.length, 0);
  const companies = dq.trim() ? findStocks([...stocks.values()], dq).slice(0, 12) : [];
  const terms = dq.toLowerCase().split(/\s+/).filter(Boolean).flatMap((t) => [t, ...codes(t)]);

  return (
    <>
      <PageHead title="전체 검색">뉴스, 거래, 규칙, 문서, 원본 필드까지 모든 파일에서 찾습니다. 종목은 이름과 코드 어느 쪽으로도 찾을 수 있습니다.</PageHead>
      <form className="big-search" role="search" onSubmit={(e) => (e.preventDefault(), setQ(text))}>
        <input type="search" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 삼성전자, 손절, EXP-011, 버핏" aria-label="전체 검색어" />
      </form>
      <p className="hint" role="status">
        {q ? `${total.toLocaleString()}건을 찾았습니다. ` : ''}
        {waiting.length > 0 && `아직 불러오는 중: ${waiting.map(label).join(', ')}. `}
        {failed.length > 0 && `불러오지 못함: ${failed.join(', ')}.`}
      </p>
      {companies.length > 0 && (
        <section className="section">
          <div className="section-head"><h2>종목 화면</h2></div>
          <ul className="links">{companies.map((s) => <li key={s.code}><a href={stockHref(s.code)}>{s.name}</a> <small>{s.code}</small></li>)}</ul>
        </section>
      )}
      {groups.length > 1 && (
        <div className="tools">
          <label>
            파일{' '}
            <select value={only} onChange={(e) => setOnly(e.target.value)}>
              <option value="">전체</option>
              {groups.map((g) => <option key={g.f} value={g.f}>{label(g.f)} {g.hits.length.toLocaleString()}건</option>)}
            </select>
          </label>
        </div>
      )}
      {q && !groups.length && !companies.length && !waiting.length && <Empty>찾는 내용이 없습니다. 더 짧은 단어로 찾아 보세요.</Empty>}
      {groups.filter((g) => !only || g.f === only || !groups.some((x) => x.f === only)).map((g) => {
        const n = more[g.f] ?? (only ? 40 : 6);
        const data = peek(g.f).data;
        return (
          <section key={g.f} className="section">
            <div className="section-head"><h2>{label(g.f)} {g.hits.length.toLocaleString()}건</h2></div>
            <ul className="results">
              {g.hits.slice(0, n).map((e) => {
                const page = pageFor(e.file, e.path, data);
                const raw = rawHref(e.file, e.path);
                return (
                  <li key={e.path.join('/') + e.title}>
                    <h3><a href={page ?? raw}><Mark s={plain(e.title) || e.file} terms={terms} /></a></h3>
                    <p><Mark s={snippet(e.text, terms)} terms={terms} /></p>
                    <p className="news-meta"><span>{e.path.join(' / ') || e.file}</span><a href={raw}>원본에서 보기</a></p>
                  </li>
                );
              })}
            </ul>
            {g.hits.length > n && <button className="btn" onClick={() => setMore({ ...more, [g.f]: n + 50 })}>{Math.min(50, g.hits.length - n)}건 더 보기</button>}
          </section>
        );
      })}
    </>
  );
}

function snippet(text: string, terms: string[]): string {
  const low = text.toLowerCase();
  const i = Math.max(0, Math.min(...terms.map((t) => low.indexOf(t)).filter((x) => x >= 0), text.length));
  const a = i >= text.length ? 0 : Math.max(0, i - 60);
  return (a ? '…' : '') + text.slice(a, a + 220).replace(/\s+/g, ' ') + (a + 220 < text.length ? '…' : '');
}

function Mark({ s, terms }: { s: string; terms: string[] }) {
  if (!terms.length) return <>{s}</>;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return <>{s.split(re).map((p, i) => (i % 2 ? <mark key={i}>{p}</mark> : p))}</>;
}
