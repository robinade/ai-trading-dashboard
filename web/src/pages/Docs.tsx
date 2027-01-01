import { useMemo, useState } from 'react';
import { isDoc, obj, useFile, type J } from '../lib/data';
import { useParam } from '../lib/router';
import { PageHead, WithFile } from '../ui/bits';
import { Doc, Markdown } from '../ui/Markdown';
import { Value } from '../ui/Value';

const CAT: Record<string, string> = { root: '프로젝트', dashboard: '대시보드', league: '리그', live: '시황 수집', research: '연구', 'skills-drafts': '스킬', extras: '추가 데이터', schema: '데이터 설명' };

export function Docs() {
  const s = useFile('docs.json');
  const ex = useFile('extras.json');
  const schema = useFile('SCHEMA.md');
  const [p, setP] = useParam('p', '');
  const [q, setQ] = useState('');
  const items = useMemo(() => {
    const out: { id: string; cat: string; title: string; v: J; file: string; at: string[] }[] = [];
    for (const [k, d] of Object.entries(obj(s.data?.documents)) as [string, J][]) out.push({ id: k, cat: d?.historical ? '이전 백업' : (CAT[d?.category] ?? d?.category ?? '기타'), title: d?.title ?? k, v: d, file: 'docs.json', at: ['documents', k] });
    for (const [k, d] of Object.entries(obj(ex.data?.files)) as [string, J][]) out.push({ id: `extras:${k}`, cat: CAT.extras, title: d?.title ?? k, v: d, file: 'extras.json', at: ['files', k] });
    if (typeof schema.data === 'string') out.push({ id: 'schema', cat: CAT.schema, title: '데이터 스키마 (SCHEMA.md)', v: { path: 'data/SCHEMA.md', markdown: schema.data }, file: '', at: [] });
    return out;
  }, [s.data, ex.data, schema.data]);
  const t = q.trim().toLowerCase();
  const view = t ? items.filter((i) => `${i.id} ${i.title} ${i.v?.markdown ?? ''}`.toLowerCase().includes(t)) : items;
  const cur = items.find((i) => i.id === p) ?? items.find((i) => i.id === 'README.md') ?? items[0];
  const cats = [...new Set(view.map((i) => i.cat))];
  const other = Object.fromEntries(Object.entries(obj(s.data)).filter(([k]) => k !== 'documents'));
  return (
    <>
      <PageHead title="문서">운영 규칙, 가정, 보고서, 페르소나 소개까지 모든 문서를 전문으로 읽을 수 있습니다.</PageHead>
      <WithFile file="docs.json" s={s}>
        {() => (
          <div className="archive docs">
            <nav aria-label="문서 선택">
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="제목과 본문 찾기" aria-label="문서 찾기" />
              <label className="phone-only">
                문서{' '}
                <select value={cur?.id} onChange={(e) => setP(e.target.value)}>
                  {cats.map((c) => <optgroup key={c} label={c}>{view.filter((i) => i.cat === c).map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}</optgroup>)}
                </select>
              </label>
              <div className="wide-only">
                {cats.map((c) => (
                  <div key={c}>
                    <h3>{c}</h3>
                    <ul>{view.filter((i) => i.cat === c).map((i) => <li key={i.id}><button aria-current={i === cur} onClick={() => (setP(i.id), window.scrollTo(0, 0))} title={i.id}>{i.title}</button></li>)}</ul>
                  </div>
                ))}
              </div>
              {!view.length && <p className="empty">찾는 문서가 없습니다.</p>}
            </nav>
            {cur && (isDoc(cur.v) ? <Doc key={cur.id} doc={cur.v} file={cur.file || undefined} at={cur.at} /> : typeof cur.v?.text === 'string' ? <div><p className="doc-meta"><span>{cur.v.path}</span></p><pre className="source">{cur.v.text}</pre></div> : typeof cur.v === 'string' ? <Markdown text={cur.v} /> : <div><h2>{cur.title}</h2><Value v={cur.v} /></div>)}
          </div>
        )}
      </WithFile>
      {Object.keys(other).length > 0 && <Value v={other} />}
    </>
  );
}
