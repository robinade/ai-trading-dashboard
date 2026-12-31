import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

export interface VCol<R> {
  k: string;
  label: string;
  /** Column width as a CSS length. The first column takes what is left. */
  w?: string;
  right?: boolean;
  /** Dropped on phones, where the first cell carries a second line instead. */
  wide?: boolean;
  sortable?: boolean;
  render: (r: R) => ReactNode;
}

interface Props<R> {
  rows: R[];
  cols: VCol<R>[];
  id: (r: R) => string;
  sort: string;
  onSort: (k: string) => void;
  caption: string;
}

const EXTRA = 12;

/** A table that scrolls with the page but only keeps the rows near the screen in the document. All rows share one height. */
export function VirtualTable<R>({ rows, cols, id, sort, onSort, caption }: Props<R>) {
  const body = useRef<HTMLTableSectionElement>(null);
  const [[from, to, h], setSpan] = useState<[number, number, number]>(() => [0, 40, window.innerWidth > 760 ? 45 : 63]);

  useLayoutEffect(() => {
    const measure = () => {
      const el = body.current;
      if (!el) return;
      const height = el.querySelector<HTMLElement>('tr[data-row]')?.getBoundingClientRect().height || 45;
      const above = -el.getBoundingClientRect().top;
      // Steps of four rows, so most scroll events change nothing.
      const a = Math.min(Math.max(0, Math.floor(above / height / 4) * 4 - EXTRA), Math.max(0, rows.length - 1));
      const b = Math.min(rows.length, Math.ceil((above + window.innerHeight) / height / 4) * 4 + EXTRA);
      setSpan((s) => (s[0] === a && s[1] === Math.max(b, a + 1) && s[2] === height ? s : [a, Math.max(b, a + 1), height]));
    };
    measure();
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, [rows]);

  const desc = sort.startsWith('-');
  const key = sort.replace(/^-/, '');
  const pad = (n: number) => n > 0 && <tr aria-hidden style={{ height: n }}><td /></tr>;
  return (
    <table className="vtable" aria-rowcount={rows.length + 1}>
      <caption className="sr">{caption}</caption>
      <colgroup>{cols.map((c) => <col key={c.k} className={c.wide ? 'vt-wide' : ''} style={c.w ? { width: c.w } : undefined} />)}</colgroup>
      <thead>
        <tr aria-rowindex={1}>
          {cols.map((c) => (
            <th key={c.k} className={[c.right && 'r', c.wide && 'vt-wide'].filter(Boolean).join(' ')} aria-sort={key === c.k ? (desc ? 'descending' : 'ascending') : undefined}>
              {c.sortable === false ? c.label : (
                <button onClick={() => onSort(c.k)}>
                  {c.label}
                  <i aria-hidden>{key === c.k ? (desc ? '▼' : '▲') : ''}</i>
                </button>
              )}
            </th>
          ))}
        </tr>
      </thead>
      <tbody ref={body}>
        {pad(from * h)}
        {rows.slice(from, to).map((r, i) => (
          <tr key={id(r)} data-row aria-rowindex={from + i + 2}>
            {cols.map((c) => <td key={c.k} className={[c.right && 'r', c.wide && 'vt-wide'].filter(Boolean).join(' ')}>{c.render(r)}</td>)}
          </tr>
        ))}
        {pad((rows.length - Math.min(to, rows.length)) * h)}
      </tbody>
    </table>
  );
}
