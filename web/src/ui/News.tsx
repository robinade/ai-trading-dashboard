import { useState } from 'react';
import { arr, type J } from '../lib/data';
import { enumText, when } from '../lib/format';
import { plain } from '../lib/parse';
import { mentions } from '../lib/stocks';
import { stockHref, useNames, useNews } from './names';
import { Seg } from './bits';
import { Rest } from './Value';

export interface NewsItem {
  id: string;
  title: string;
  time: string;
  url?: string;
  text?: string;
  importance: number;
  importanceLabel?: string;
  tags: string[];
  category?: string;
  from: string;
  /** Codes of the companies this item is about. */
  stocks: string[];
  raw: J;
}

/** Same headline, whatever quotation marks and spacing the feed used. */
export const titleKey = (t: J) => String(t ?? '').replace(/[\s"'”“‘’…]/g, '');

/** The two feeds describe the same Newsboy articles, so items are merged by title. */
export function mergeNews(live: J, companies: [code: string, name: string][] = []): NewsItem[] {
  const m = new Map<string, NewsItem>();
  for (const a of [...arr(live?.mockinvest?.hot_news), ...arr(live?.mockinvest?.news)]) {
    const k = titleKey(a?.title);
    if (!a || m.has(k)) continue;
    m.set(k, { id: String(a.id ?? k), title: String(a.title ?? '제목 없음'), time: String(a.time ?? ''), url: a.url, text: a.summary, importance: Number(a.importance ?? 0), importanceLabel: a.importance_label, tags: arr(a.related).map(String), category: a.category, from: '모의투자 사이트', stocks: [], raw: a });
  }
  for (const a of arr(live?.newsboy?.articles)) {
    if (!a) continue;
    const k = titleKey(a.title);
    const old = m.get(k);
    if (old) {
      old.tags = [...new Set([...old.tags, ...arr(a.tags).map(String)])];
      old.from = '두 곳 모두';
      old.raw = { ...old.raw, newsboy: a };
      if (!old.text) old.text = a.snippet;
      continue;
    }
    m.set(k, { id: String(a.content_id ?? k), title: String(a.title ?? '제목 없음'), time: String(a.published_at ?? ''), text: a.snippet, importance: 0, tags: arr(a.tags).map(String), from: '뉴스보이', stocks: [], raw: a });
  }
  for (const x of m.values()) x.stocks = mentions(x, companies);
  return [...m.values()].sort((a, b) => b.time.slice(0, 16).localeCompare(a.time.slice(0, 16)));
}

const clean = (s: string) => plain(s.replace(/^#+\s*/, '').replace(/#{2,}\s*/g, ' ')).replace(/\s+/g, ' ');

export function NewsRow({ x, full, onTag }: { x: NewsItem; full?: boolean; onTag?: (t: string) => void }) {
  const names = useNames();
  const known = ['id', 'content_id', 'title', 'time', 'published_at', 'url', 'summary', 'snippet', 'importance', 'importance_label', 'related', 'tags', 'category'];
  return (
    <li className={`news imp-${x.importance}`}>
      <h3>
        {x.url && /^https?:/.test(x.url) ? (
          <a href={x.url} target="_blank" rel="noopener noreferrer">
            {x.title}
          </a>
        ) : (
          x.title
        )}
      </h3>
      {x.text && <p>{clean(x.text)}</p>}
      <p className="news-meta">
        <span>{when(x.time)}</span>
        {x.importanceLabel && <span className={x.importance >= 3 ? 'strong' : ''}>중요도 {x.importanceLabel}</span>}
        {x.category && <span>{enumText(x.category)}</span>}
        <span>{x.from}</span>
        {x.stocks.map((c) => <a key={c} href={stockHref(c)}>{names(c).replace(/ \([^()]*\)$/, '')}</a>)}
        {full &&
          x.tags.map((t) => (
            <button key={t} className="link" onClick={() => onTag?.(t)}>
              #{enumText(t)}
            </button>
          ))}
      </p>
      {full && <Rest data={x.raw} shown={known} title="더 보기" />}
    </li>
  );
}

export function NewsBrowser() {
  const all = useNews();
  const [imp, setImp] = useState('0');
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [own, setOwn] = useState('0');
  const [n, setN] = useState(30);
  const cats = [...new Set(all.map((x) => x.category ?? ''))].filter(Boolean);
  const t = q.trim().toLowerCase();
  const view = all.filter(
    (x) =>
      (imp === '0' || (imp === 'x' ? x.importance === 0 : x.importance >= Number(imp))) &&
      (!cat || x.category === cat) &&
      (own === '0' || x.stocks.length > 0) &&
      (!t || `${x.title} ${x.text ?? ''} ${x.tags.map((g) => `${g} ${enumText(g)}`).join(' ')}`.toLowerCase().includes(t)),
  );
  return (
    <>
      <div className="tools">
        <Seg label="대상" value={own} onChange={setOwn} options={[['0', '모든 뉴스'], ['1', '개별 기업 뉴스']]} />
        <Seg label="중요도" value={imp} onChange={setImp} options={[['0', '전체'], ['3', '아주 큼'], ['2', '큼 이상'], ['x', '중요도 없음']]} />
        <label>
          분류{' '}
          <select value={cat} onChange={(e) => setCat(e.target.value)}>
            <option value="">전체</option>
            {cats.map((c) => (
              <option key={c} value={c}>
                {enumText(c)}
              </option>
            ))}
          </select>
        </label>
        <input type="search" placeholder="제목, 내용, 태그 찾기" aria-label="뉴스 찾기" value={q} onChange={(e) => setQ(e.target.value)} />
        <span>{view.length}건</span>
      </div>
      <ul className="news-list cols">
        {view.slice(0, n).map((x) => (
          <NewsRow key={x.from + x.id} x={x} full onTag={setQ} />
        ))}
      </ul>
      {view.length > n && (
        <button className="btn" onClick={() => setN(n + 60)}>
          {Math.min(60, view.length - n)}건 더 보기
        </button>
      )}
    </>
  );
}
