import { useState } from 'react';
import { allFiles, arr, BASE, indexEntry, isShard, KNOWN_FILES, recheck, REPO, useFile, useStore, type J } from '../lib/data';
import { bytes } from '../lib/format';
import { hasLabel, label } from '../lib/labels';
import { href, useParam, useRoute } from '../lib/router';
import { at, decodeAt, encodeAt, pageFor, rawHref, type Path } from '../lib/search';
import { Empty, Fold, PageHead, Section, Seg, Tabs, WithFile } from '../ui/bits';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';
import { Dates } from './Home';
import { Sources } from './Live';

export function DataHome() {
  const idx = useFile('index.json');
  const meta = useFile('meta.json');
  const store = useStore();
  const [tab, setTab] = useParam('tab', 'files');
  const files = allFiles();
  return (
    <>
      <PageHead title="원본 데이터">사이트가 읽는 모든 파일을 있는 그대로 펼쳐 볼 수 있습니다. 새 파일이 생기면 이 목록에 저절로 나타납니다.</PageHead>
      <Tabs value={tab} onChange={setTab} options={[['files', `파일 ${files.length}개`], ['status', '원천 상태와 기준일'], ['sources', '내보낸 원본 목록']]} />
      {tab === 'files' && (
        <WithFile file="index.json" s={idx}>
          {(d) => (
            <>
              <Section title="데이터 파일" aside={<button className="btn" onClick={() => void recheck(true)}>새 데이터 확인</button>}>
                <div className="scroll">
                  <table>
                    <thead><tr><th>파일</th><th>내용</th><th className="r">크기</th><th>이번 방문에서</th><th>원본</th></tr></thead>
                    <tbody>
                      {files.map((f) => {
                        const e = indexEntry(f);
                        const st = store.get(f);
                        return (
                          <tr key={f}>
                            <th><a href={rawHref(f)}>{f}</a>{!KNOWN_FILES.includes(f) && !isShard(f) && f !== 'index.json' && <small> 새 파일</small>}</th>
                            <td className="wide">{e?.description ?? (hasLabel(f) ? label(f) : '설명이 아직 없는 파일')}</td>
                            <td className="r">{bytes(e?.bytes)}</td>
                            <td>{st?.status === 'ready' ? (st.from === 'cache' ? '저장본 사용(바뀐 것 없음)' : st.from === 'saved' ? '이전 사본 사용' : '새로 받음') : st?.status === 'error' ? '받지 못함' : st?.status === 'loading' ? '받는 중' : '아직 열지 않음'}</td>
                            <td><a href={BASE + f} target="_blank" rel="noopener noreferrer">JSON 열기</a></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="hint">전체 {bytes(d.total_bytes)}. <a href={href(['docs'], { p: 'schema' })}>필드 설명(SCHEMA.md)</a>, <a href={REPO} target="_blank" rel="noopener noreferrer">GitHub 저장소</a></p>
              </Section>
              <Section title="표기 규칙" data={d.conventions}><Value v={d.conventions} /></Section>
              <Rest data={d} shown={['files', 'conventions']} title="파일 목록의 다른 정보" />
            </>
          )}
        </WithFile>
      )}
      {tab === 'status' && (
        <WithFile file="meta.json" s={meta}>
          {(m) => (
            <>
              <Section title="기준일과 상태" data={m.data_dates}><Dates meta={m} /></Section>
              <Section title="원천별 상세" data={m.sources}><Sources sources={m.sources} /></Section>
              <Section title="내보내기 경고" data={m.warnings}>{arr(m.warnings).length ? <Value v={m.warnings} /> : <Empty>경고가 없습니다.</Empty>}</Section>
              <Section title="시장 설정" data={m.markets}><Value v={m.markets} /></Section>
              <Section title="생성 정보" data={m}><Value v={Object.fromEntries(Object.entries(m as object).filter(([, v]) => v === null || typeof v !== 'object'))} /></Section>
              <Rest data={m} shown={['data_dates', 'sources', 'warnings', 'markets', 'source_files', 'excluded_files', 'excluded_directories', 'redactions', ...Object.keys(m).filter((k) => m[k] === null || typeof m[k] !== 'object')]} />
            </>
          )}
        </WithFile>
      )}
      {tab === 'sources' && (
        <WithFile file="meta.json" s={meta}>
          {(m) => (
            <>
              <Section title={`읽은 원본 파일 ${arr(m.source_files).length}개`} data={m.source_files}><Table rows={arr(m.source_files)} caption="원본 파일" /></Section>
              <Section title="공개 전에 가린 내용" data={m.redactions}><Table rows={arr(m.redactions)} caption="가린 내용" /></Section>
              <Section title={`제외한 파일 ${arr(m.excluded_files).length}개`} data={m.excluded_files}><Table rows={arr(m.excluded_files)} caption="제외한 파일" /></Section>
              <Section title="제외한 폴더" data={m.excluded_directories}><Table rows={arr(m.excluded_directories)} caption="제외한 폴더" /></Section>
            </>
          )}
        </WithFile>
      )}
    </>
  );
}

export function DataFile({ name }: { name: string }) {
  const s = useFile(name);
  const r = useRoute();
  const path = decodeAt(r.q.get('at') ?? '');
  const [view, setView] = useParam('view', 'tree');
  return (
    <>
      <PageHead title={name}>{indexEntry(name)?.description ?? label(name)}</PageHead>
      <div className="tools sticky">
        <label>파일 <select value={name} onChange={(e) => (location.hash = rawHref(e.target.value))}>{allFiles().map((f) => <option key={f}>{f}</option>)}</select></label>
        <Seg label="보기 방식" value={view} onChange={setView} options={[['tree', '펼쳐 보기'], ['nice', '표와 그래프'], ['json', 'JSON 원문']]} />
        <a href={BASE + name} target="_blank" rel="noopener noreferrer">원본 주소</a>
      </div>
      <WithFile file={name} s={s}>
        {(d) => {
          const v = at(d, path);
          const page = path.length ? pageFor(name, path, d) : pageFor(name, [], d);
          return (
            <section className="section">
              <nav className="crumbs" aria-label="현재 위치">
                <a href={href(['data', name], { view: view === 'tree' ? null : view })}>{name}</a>
                {path.map((p, i) => (
                  <span key={i}> / <a href={href(['data', name], { at: encodeAt(path.slice(0, i + 1)), view: view === 'tree' ? null : view })}>{String(p)}</a></span>
                ))}
                {page && <a className="to-page" href={page}>이 자료를 보여 주는 화면</a>}
              </nav>
              {v === undefined ? <Empty>이 위치에는 값이 없습니다. 자료가 바뀌었을 수 있습니다.</Empty> : view === 'json' ? <Source key={r.q.get('at')} v={v} /> : view === 'nice' ? <Value v={v} rawKeys /> : <Tree v={v} name={name} path={path} />}
            </section>
          );
        }}
      </WithFile>
    </>
  );
}

const preview = (v: J) => (Array.isArray(v) ? `[ ${v.length.toLocaleString()} ]` : `{ ${Object.keys(v).slice(0, 5).join(', ')}${Object.keys(v).length > 5 ? ` 외 ${Object.keys(v).length - 5}` : ''} }`);

function Tree({ v, name, path }: { v: J; name: string; path: Path }) {
  const [n, setN] = useState(100);
  if (v === null || typeof v !== 'object') return <pre className="source">{typeof v === 'string' ? v : JSON.stringify(v)}</pre>;
  const keys = Object.keys(v);
  if (!keys.length) return <span className="empty">비어 있음</span>;
  return (
    <ul className="tree">
      {keys.slice(0, n).map((k) => {
        const x = v[k];
        const p = [...path, k];
        if (x === null || typeof x !== 'object') return <li key={k}><b title={hasLabel(k) ? label(k) : undefined}>{k}</b> <Leaf v={x} /></li>;
        return (
          <li key={k}>
            <Fold title={<><b title={hasLabel(k) ? label(k) : undefined}>{k}</b> <small>{preview(x)}</small></>}>
              <a className="focus" href={href(['data', name], { at: encodeAt(p) })}>여기만 보기</a>
              <Tree v={x} name={name} path={p} />
            </Fold>
          </li>
        );
      })}
      {keys.length > n && <li><button className="link" onClick={() => setN(n + 500)}>{Math.min(500, keys.length - n)}개 더 보기 ({(keys.length - n).toLocaleString()}개 남음)</button></li>}
    </ul>
  );
}

function Leaf({ v }: { v: J }) {
  const [all, setAll] = useState(false);
  const s = v === null ? 'null' : String(v);
  if (typeof v !== 'string') return <code className="lit">{s}</code>;
  if (/^https?:\/\/\S+$/.test(v)) return <a href={v} target="_blank" rel="noopener noreferrer">{v}</a>;
  return <span className="str">{all ? s : s.slice(0, 300)}{s.length > 300 && !all && <> <button className="link" onClick={() => setAll(true)}>전체 {s.length.toLocaleString()}자 보기</button></>}</span>;
}

function Source({ v }: { v: J }) {
  const text = JSON.stringify(v, null, 2) ?? 'undefined';
  const [n, setN] = useState(60_000);
  return (
    <>
      <pre className="source json">{text.slice(0, n)}</pre>
      {text.length > n && (
        <button className="btn" onClick={() => setN(n + 300_000)}>
          이어서 보기 ({Math.round((n / text.length) * 100)}% 표시 중)
        </button>
      )}
    </>
  );
}

