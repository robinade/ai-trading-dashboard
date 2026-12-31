import { useDeferredValue, useId, useMemo, useState } from 'react';
import { go } from '../lib/router';
import { findStocks, type Stock } from '../lib/stocks';
import { pct, tone } from '../lib/format';
import { stockHref } from './names';

/** Type a name or code, pick a company, land on its page. */
export function StockFinder({ list, label = '기업 찾기' }: { list: Stock[]; label?: string }) {
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [on, setOn] = useState(0);
  const id = useId();
  const q = useDeferredValue(text);
  const hits = useMemo(() => (q.trim() ? findStocks(list, q).slice(0, 8) : []), [list, q]);
  const show = open && !!q.trim();
  const pick = (s?: Stock) => {
    if (!s) return;
    setText('');
    setOpen(false);
    go(stockHref(s.code));
  };
  return (
    <div className="finder">
      <input
        type="search" role="combobox" aria-label={label} aria-expanded={show} aria-controls={id} aria-autocomplete="list" aria-activedescendant={show && hits[on] ? `${id}-${on}` : undefined}
        placeholder={`${label}: 이름이나 코드`} value={text} autoComplete="off"
        onChange={(e) => (setText(e.target.value), setOpen(true), setOn(0))}
        onFocus={() => setOpen(true)} onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            setOn((on + (e.key === 'ArrowDown' ? 1 : -1) + hits.length) % (hits.length || 1));
          } else if (e.key === 'Enter') pick(hits[on]);
          else if (e.key === 'Escape') setOpen(false);
        }}
      />
      {show && (
        <ul id={id} role="listbox" aria-label={label}>
          {hits.map((s, i) => (
            <li key={s.code} id={`${id}-${i}`} role="option" aria-selected={i === on} onMouseEnter={() => setOn(i)} onMouseDown={(e) => (e.preventDefault(), pick(s))}>
              <b>{s.name}</b> <small>{s.code}</small> <span className={tone(s.change)}>{pct(s.change, true)}</span>
            </li>
          ))}
          {!hits.length && <li className="quiet">맞는 기업이 없습니다.</li>}
        </ul>
      )}
    </div>
  );
}
