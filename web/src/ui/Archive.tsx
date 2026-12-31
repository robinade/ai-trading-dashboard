import { useState } from 'react';
import { arr, isDoc, type J } from '../lib/data';
import type { Path } from '../lib/search';
import { Empty } from './bits';
import { Doc } from './Markdown';
import { Value } from './Value';

export interface Issue {
  doc: J;
  at: Path;
}

/** Date list beside the chosen document. Used for meeting briefs, league briefs and weekly reviews. */
export function Archive({ issues, file, date, onDate, empty }: { issues: Issue[]; file: string; date?: string; onDate?: (d: string) => void; empty: string }) {
  const [own, setOwn] = useState('');
  const list = issues.filter((i) => i.doc);
  if (!list.length) return <Empty>{empty}</Empty>;
  const id = (i: Issue) => i.doc.date ?? i.doc.path ?? '';
  const picked = date || own;
  const cur = list.find((i) => id(i) === picked) ?? list[0];
  const pick = onDate ?? setOwn;
  return (
    <div className="archive">
      <nav aria-label="날짜 선택">
        <label className="phone-only">
          날짜{' '}
          <select value={id(cur)} onChange={(e) => pick(e.target.value)}>
            {list.map((i) => (
              <option key={id(i)}>{id(i)}</option>
            ))}
          </select>
        </label>
        <ul className="wide-only">
          {list.map((i) => (
            <li key={id(i)}>
              <button aria-current={i === cur} onClick={() => pick(id(i))}>
                {id(i)}
                {arr(i.doc.previous_versions).length > 0 && <small> 이전 버전 {i.doc.previous_versions.length}</small>}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      {isDoc(cur.doc) ? <Doc key={id(cur)} doc={cur.doc} file={file} at={cur.at} /> : <Value v={cur.doc} />}
    </div>
  );
}
