import { useMemo, useState, type ReactNode } from 'react';
import type { J } from '../lib/data';
import { cell, n, type Ctx } from '../lib/format';
import { label } from '../lib/labels';
import { isSymbol, stockHref, useNames } from './names';
import { Value } from './Value';

export interface Col {
  k: string;
  label?: string;
  get?: (r: J) => J;
  render?: (r: J) => ReactNode;
  right?: boolean;
  wide?: boolean;
}

interface Props {
  rows: J[];
  /** Columns to put first. Any other field found in the rows is appended, so new fields show up by themselves. */
  cols?: (Col | string)[];
  /** Fields already presented through another column or elsewhere on the page. */
  hide?: string[];
  only?: boolean;
  ctx?: Ctx;
  sort?: [string, 1 | -1];
  page?: number;
  caption?: string;
  rawKeys?: boolean;
}

const SYMBOL_COLS = new Set(['symbol', 'pick', 'position', 'pending_symbol']);
const nested = (v: J) => v !== null && typeof v === 'object' && !(Array.isArray(v) && v.every((x) => x === null || typeof x !== 'object'));

export function Table({ rows, cols = [], hide = [], only, ctx, sort, page = 25, caption, rawKeys }: Props) {
  const names = useNames();
  const c: Ctx = { names, ...ctx };
  const [s, setS] = useState<[string, 1 | -1] | undefined>(sort);
  const [f, setF] = useState('');
  const [shown, setShown] = useState(page);

  const columns = useMemo(() => {
    const first: Col[] = cols.map((x) => (typeof x === 'string' ? { k: x } : x));
    if (only) return first;
    const have = new Set([...first.map((x) => x.k), ...hide]);
    const more: Col[] = [];
    for (const r of rows) for (const k of Object.keys(r ?? {})) if (!have.has(k)) (have.add(k), more.push({ k }));
    return [...first.filter((x) => x.get || x.render || rows.some((r) => r && x.k in r)), ...more];
  }, [rows, cols, hide, only]);

  const val = (r: J, col: Col) => (col.get ? col.get(r) : r?.[col.k]);

  const view = useMemo(() => {
    let v = rows;
    const q = f.trim().toLowerCase();
    if (q)
      v = v.filter((r) =>
        columns.some((col) => {
          const x = val(r, col);
          if (x === null || x === undefined) return false;
          if (typeof x === 'object') return JSON.stringify(x).toLowerCase().includes(q);
          return String(x).toLowerCase().includes(q) || cell(col.k, x, c).text.toLowerCase().includes(q);
        }),
      );
    if (s) {
      const col = columns.find((x) => x.k === s[0]);
      if (col)
        v = [...v].sort((a, b) => {
          const x = val(a, col);
          const y = val(b, col);
          const ex = x === null || x === undefined || x === '';
          const ey = y === null || y === undefined || y === '';
          if (ex || ey) return ex && ey ? 0 : ex ? 1 : -1;
          const nx = n(x);
          const ny = n(y);
          return (nx !== null && ny !== null ? nx - ny : String(x).localeCompare(String(y), 'ko')) * s[1];
        });
    }
    return v;
  }, [rows, columns, f, s, names]);

  if (!rows.length) return <p className="empty">{caption ? `${caption} 기록이 아직 없습니다.` : '기록이 아직 없습니다.'}</p>;

  return (
    <div className="table">
      {rows.length > 12 && (
        <div className="table-tools">
          <input type="search" value={f} onChange={(e) => setF(e.target.value)} placeholder="표 안에서 찾기" aria-label={`${caption ?? '표'} 안에서 찾기`} />
          <span>
            {view.length === rows.length ? `${rows.length.toLocaleString()}행` : `${rows.length.toLocaleString()}행 중 ${view.length.toLocaleString()}행`}
          </span>
        </div>
      )}
      <div className="scroll" tabIndex={0} role="region" aria-label={caption ?? '표'}>
        <table>
          <thead>
            <tr>
              {columns.map((col) => (
                <th key={col.k} aria-sort={s?.[0] === col.k ? (s[1] === 1 ? 'ascending' : 'descending') : undefined}>
                  <button title={col.k} onClick={() => setS(s?.[0] === col.k ? [col.k, s[1] === 1 ? -1 : 1] : [col.k, 1])}>
                    {rawKeys ? col.k : (col.label ?? label(col.k))}
                    <i aria-hidden>{s?.[0] === col.k ? (s[1] === 1 ? '▲' : '▼') : ''}</i>
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {view.slice(0, shown).map((r, i) => {
              const rc = typeof r?.currency === 'string' ? { ...c, cur: r.currency } : c;
              return (
              <tr key={i}>
                {columns.map((col) => {
                  if (col.render) return <td key={col.k} className={(col.right ? 'r ' : '') + (col.wide ? 'wide' : '')}>{col.render(r)}</td>;
                  const v = val(r, col);
                  if (nested(v))
                    return (
                      <td key={col.k}>
                        {(Array.isArray(v) ? v.length : Object.keys(v).length) === 0 ? '-' : (
                          <details className="cell-more">
                            <summary>{Array.isArray(v) ? `${v.length}건 보기` : '펼치기'}</summary>
                            <Value v={v} ctx={rc} rawKeys={rawKeys} />
                          </details>
                        )}
                      </td>
                    );
                  const x = rawKeys && !Array.isArray(v) ? { text: v === null || v === undefined ? 'null' : String(v), right: typeof v === 'number' } : cell(col.k, Array.isArray(v) ? v.map((e) => cell(col.k, e, rc).text).join(', ') : v, rc);
                  const link = typeof v === 'string' && /^https?:\/\//.test(v);
                  return (
                    <td key={col.k} className={[x.right ? 'r' : '', 'tone' in x ? (x.tone ?? '') : '', x.text.length > 40 ? 'wide' : ''].join(' ')}>
                      {!rawKeys && SYMBOL_COLS.has(col.k) && isSymbol(v) ? <a href={stockHref(v)}>{x.text}</a> : link ? <a href={v} target="_blank" rel="noopener noreferrer">{v.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48)}</a> : x.text}
                    </td>
                  );
                })}
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {view.length > shown && (
        <div className="table-more">
          <button className="link" onClick={() => setShown(shown + 100)}>
            {Math.min(100, view.length - shown)}행 더 보기
          </button>
          <button className="link" onClick={() => setShown(view.length)}>
            {view.length.toLocaleString()}행 모두 보기
          </button>
        </div>
      )}
    </div>
  );
}
