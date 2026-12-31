import { useState } from 'react';
import { isDoc, type J } from '../lib/data';
import { cell, type Ctx } from '../lib/format';
import { label } from '../lib/labels';
import { Fold } from './bits';
import { Chart } from './Chart';
import { Doc } from './Markdown';
import { useNames } from './names';
import { Table } from './Table';

const scalar = (v: J) => v === null || v === undefined || typeof v !== 'object';
const size = (v: J) => (Array.isArray(v) ? `${v.length.toLocaleString()}건` : `${Object.keys(v).length}개 항목`);
const isRow = (v: J) => v && typeof v === 'object' && !Array.isArray(v) && !isDoc(v);

/** Renders any JSON value sensibly without knowing its schema. This is what keeps new or unknown data visible. */
export function Value({ v, k = '', ctx, depth = 0, rawKeys }: { v: J; k?: string; ctx?: Ctx; depth?: number; rawKeys?: boolean }) {
  const names = useNames();
  if (scalar(v)) {
    const c = cell(k, v, { names, ...ctx });
    if (typeof v === 'string' && /^https?:\/\/\S+$/.test(v))
      return (
        <a href={v} target="_blank" rel="noopener noreferrer">
          {v}
        </a>
      );
    return <span className={`val ${c.tone ?? ''}`}>{rawKeys ? String(v) : c.text}</span>;
  }
  if (isDoc(v)) return <Doc doc={v} />;
  if (Array.isArray(v)) {
    if (!v.length) return <span className="empty">비어 있음</span>;
    if (v.every(scalar)) {
      if (v.some((x) => typeof x === 'string' && x.length > 60))
        return (
          <ul className="plain-list">
            {v.map((x, i) => (
              <li key={i}>
                <Value v={x} k={k} ctx={ctx} rawKeys={rawKeys} />
              </li>
            ))}
          </ul>
        );
      return <Scalars v={v} k={k} ctx={ctx} rawKeys={rawKeys} />;
    }
    if (v.every(isRow)) {
      const keys = Object.keys(v[0]);
      const y = keys.find((x) => x === 'equity' || x === 'drawdown_pct');
      const curve = keys.length === 2 && keys.includes('date') && y && v.length > 1;
      return (
        <>
          {curve && <Chart height={200} series={[{ id: y, label: label(y), points: v.map((p: J) => ({ d: p.date, v: p[y] })) }]} fmt={(x) => cell(y, x, ctx).text} />}
          <Table rows={v} ctx={ctx} rawKeys={rawKeys} />
        </>
      );
    }
    return (
      <div className="nest">
        {v.map((x, i) => (
          <Fold key={i} title={isDoc(x) ? x.title || x.path : `${i + 1}번째`} open={v.length === 1}>
            <Value v={x} ctx={ctx} depth={depth + 1} rawKeys={rawKeys} />
          </Fold>
        ))}
      </div>
    );
  }
  const entries = Object.entries(v);
  if (!entries.length) return <span className="empty">비어 있음</span>;
  if (entries.length > 3 && entries.every(([, x]) => isRow(x) && Object.values(x as object).filter((y) => !scalar(y)).length <= 2))
    return <Table rows={entries.map(([key, x]) => ({ [rawKeys ? 'key' : '이름']: rawKeys ? key : label(key), ...(x as object) }))} ctx={ctx} rawKeys={rawKeys} />;
  const simple = entries.filter(([, x]) => scalar(x) || (Array.isArray(x) && x.every(scalar)));
  const deep = entries.filter(([, x]) => !(scalar(x) || (Array.isArray(x) && x.every(scalar))));
  return (
    <div className="nest">
      {simple.length > 0 && (
        <dl className="fields">
          {simple.map(([key, x]) => (
            <div key={key}>
              <dt title={key}>{rawKeys ? key : label(key)}</dt>
              <dd>
                <Value v={x} k={key} ctx={ctx} rawKeys={rawKeys} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {deep.map(([key, x]) => (
        <Fold key={key} title={<>{rawKeys ? key : label(key)} <small>{isDoc(x) ? '문서' : size(x)}</small></>}>
          <Value v={x} k={key} ctx={ctx} depth={depth + 1} rawKeys={rawKeys} />
        </Fold>
      ))}
    </div>
  );
}

function Scalars({ v, k, ctx, rawKeys }: { v: J[]; k: string; ctx?: Ctx; rawKeys?: boolean }) {
  const names = useNames();
  const [all, setAll] = useState(false);
  const show = all ? v : v.slice(0, 60);
  return (
    <span className="val">
      {show.map((x) => (rawKeys ? String(x) : cell(k === 'symbols' || k === 'etfs' || k === 'stocks' ? 'symbol' : k, x, { names, ...ctx }).text)).join(', ')}
      {v.length > show.length && (
        <>
          {' '}
          <button className="link" onClick={() => setAll(true)}>
            {v.length - show.length}개 더 보기
          </button>
        </>
      )}
    </span>
  );
}

/** Whatever fields of an object the page did not present itself. Renders nothing when there are none. */
export function Rest({ data, shown, ctx, title = '그 밖의 항목' }: { data: J; shown: string[]; ctx?: Ctx; title?: string }) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return null;
  const left = Object.entries(data).filter(([k]) => !shown.includes(k));
  if (!left.length) return null;
  return (
    <Fold title={<>{title} <small>{left.map(([k]) => label(k)).join(', ')}</small></>}>
      <Value v={Object.fromEntries(left)} ctx={ctx} />
    </Fold>
  );
}
