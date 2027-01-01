import { Component, useState, type ReactNode } from 'react';
import { ensure, type FileState, type J } from '../lib/data';
import { bytes } from '../lib/format';
import { label } from '../lib/labels';
import { Value } from './Value';

export function Loading({ file, s }: { file: string; s: FileState }) {
  const p = s.got && s.total ? Math.min(1, s.got / s.total) : 0;
  return (
    <div className="loading" role="status">
      <p>
        {label(file)} 자료를 불러오는 중입니다.{s.total ? ` ${bytes(s.got ?? 0)} / ${bytes(s.total)}` : ''}
      </p>
      <div className="loading-bar">
        <i style={{ transform: `scaleX(${p || 0.04})` }} />
      </div>
    </div>
  );
}

/** Renders children once a file has arrived, with loading and retry states. */
export function WithFile({ file, s, children }: { file: string; s: FileState; children: (data: J) => ReactNode }) {
  if (s.status === 'ready') {
    return (
      <>
        {s.from === 'saved' && <p className="notice">연결이 원활하지 않아 이 기기에 저장된 이전 사본을 보여 줍니다.</p>}
        {children(s.data ?? {})}
      </>
    );
  }
  if (s.status === 'error')
    return (
      <div className="notice" role="alert">
        <p>
          {label(file)} 자료({file})를 불러오지 못했습니다. {s.error}
        </p>
        <button className="btn" onClick={() => void ensure(file, true)}>
          다시 불러오기
        </button>
      </div>
    );
  return <Loading file={file} s={s} />;
}

/** If a section crashes on data it did not expect, show that data generically instead of losing it. */
export class Safe extends Component<{ data?: J; children: ReactNode }, { err: boolean }> {
  state = { err: false };
  static getDerivedStateFromError() {
    return { err: true };
  }
  componentDidUpdate(prev: { data?: J }) {
    if (this.state.err && prev.data !== this.props.data) this.setState({ err: false });
  }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <div>
        <p className="notice">예상과 다른 형식의 자료라서 기본 보기로 보여 줍니다.</p>
        {this.props.data !== undefined && <Value v={this.props.data} />}
      </div>
    );
  }
}

export function Section({ title, aside, children, data, id }: { title: string; aside?: ReactNode; children: ReactNode; data?: J; id?: string }) {
  return (
    <section className="section" id={id}>
      <div className="section-head">
        <h2>{title}</h2>
        {aside && <div className="section-aside">{aside}</div>}
      </div>
      <Safe data={data}>{children}</Safe>
    </section>
  );
}

export function PageHead({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="page-head">
      <h1>{title}</h1>
      {children && <p>{children}</p>}
    </header>
  );
}

type Opt = [value: string, text: string];

export function Seg({ value, options, onChange, label: l }: { value: string; options: Opt[]; onChange: (v: string) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={l}>
      {options.map(([v, t]) => (
        <button key={v} role="radio" aria-checked={v === value} onClick={() => onChange(v)}>
          {t}
        </button>
      ))}
    </div>
  );
}

export function Tabs({ value, options, onChange }: { value: string; options: Opt[]; onChange: (v: string) => void }) {
  return (
    <div className="tabs" role="tablist">
      {options.map(([v, t]) => (
        <button key={v} role="tab" aria-selected={v === value} onClick={() => onChange(v)}>
          {t}
        </button>
      ))}
    </div>
  );
}

export const MARKETS: Opt[] = [
  ['us', '미국'],
  ['kr', '한국'],
];

/** Disclosure whose content is only rendered once opened, so big raw objects stay cheap. */
export function Fold({ title, children, open = false }: { title: ReactNode; children: ReactNode; open?: boolean }) {
  const [on, setOn] = useState(open);
  return (
    <details className="fold" open={on} onToggle={(e) => setOn((e.target as HTMLDetailsElement).open)}>
      <summary>{title}</summary>
      {on && <div className="fold-body">{children}</div>}
    </details>
  );
}

export function Stats({ items }: { items: [string, ReactNode, ('up' | 'down' | undefined)?][] }) {
  return (
    <dl className="stats">
      {items.map(([k, v, t]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={t}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => <p className="empty">{children}</p>;

const STATUS: Record<string, string> = { SURVIVED: 'good', FIRED: 'bad', ok: 'good', partial: 'warn', error: 'bad', missing: 'bad', not_initialized: 'idle' };
export function Status({ v, text }: { v: J; text: string }) {
  return <span className={`status ${STATUS[String(v)] ?? 'idle'}`}>{text}</span>;
}
