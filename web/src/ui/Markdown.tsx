import DOMPurify from 'dompurify';
import { Marked } from 'marked';
import { useMemo, useState } from 'react';
import type { J } from '../lib/data';
import { when } from '../lib/format';
import { href } from '../lib/router';
import { plain } from '../lib/parse';
import { rawHref, type Path } from '../lib/search';
import { Fold } from './bits';
import { Value } from './Value';

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const md = new Marked({
  gfm: true,
  renderer: {
    // Placeholders such as <market> in the source must stay visible, so raw HTML is shown as text. Comments are only machine markers.
    html({ text }) {
      return esc(text.replace(/<!--[\s\S]*?-->/g, ''));
    },
    heading({ tokens, depth }) {
      const level = Math.min(6, depth + 2);
      return `<h${level} data-depth="${depth}">${this.parser.parseInline(tokens)}</h${level}>`;
    },
    link({ href: url, tokens }) {
      const text = this.parser.parseInline(tokens);
      if (/^(https?:|mailto:)/i.test(url)) return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${text}</a>`;
      if (/^[\w./-]+\.md$/.test(url)) return `<a href="${esc(href(['docs'], { p: url }))}">${text}</a>`;
      return `${text} (${esc(url)})`;
    },
    image({ href: url, text }) {
      return `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">이미지: ${esc(text || url)}</a>`;
    },
  },
});

export function Markdown({ text }: { text: string }) {
  const html = useMemo(() => {
    const out = md.parse(text, { async: false }).replace(/<table>/g, '<div class="scroll" tabindex="0"><table>').replace(/<\/table>/g, '</table></div>');
    return DOMPurify.sanitize(out, { ADD_ATTR: ['target'] });
  }, [text]);
  return <div className="md" dangerouslySetInnerHTML={{ __html: html }} />;
}

const DOC_KEYS = new Set(['path', 'title', 'modified_at', 'markdown', 'tables', 'sections', 'date', 'previous_versions', 'category', 'historical']);

/** A schema "Document": rendered markdown, its origin, older versions, and any extra fields. */
export function Doc({ doc, hideTitle, file, at }: { doc: J; hideTitle?: boolean; file?: string; at?: Path }) {
  const [src, setSrc] = useState(false);
  let text: string = doc.markdown ?? '';
  let front: Record<string, string> | null = null;
  const fm = text.match(/^\s*---\n([\s\S]*?)\n---\n?/);
  if (fm && /^\w[\w-]*:/.test(fm[1])) {
    front = {};
    let key = '';
    for (const l of fm[1].split('\n')) {
      const m = l.match(/^(\w[\w-]*):\s*(.*)$/);
      if (m) front[(key = m[1])] = m[2].replace(/^["'|>]\s*|["']$/g, '');
      else if (key) front[key] += ' ' + l.trim();
    }
    text = text.slice(fm[0].length);
  }
  const first = text.match(/^\s*#\s+(.+)\n?/);
  const title = doc.title ?? doc.path;
  if (first && title && plain(first[1]) === plain(title)) text = text.slice(first[0].length);
  const prev = Array.isArray(doc.previous_versions) ? doc.previous_versions : [];
  const extra = Object.fromEntries(Object.entries(doc).filter(([k]) => !DOC_KEYS.has(k)));
  return (
    <article className="doc">
      {!hideTitle && title && <h3 className="doc-title">{plain(title)}</h3>}
      <p className="doc-meta">
        {doc.path && <span>{doc.path}</span>}
        {doc.date && <span>보관 {doc.date}</span>}
        {doc.modified_at && <span>수정 {when(doc.modified_at)}</span>}
        <button className="link" onClick={() => setSrc(!src)}>
          {src ? '읽기 좋게 보기' : 'Markdown 원문 보기'}
        </button>
        {file && <a href={rawHref(file, at)}>원본 데이터</a>}
      </p>
      {src ? (
        <pre className="source">{doc.markdown}</pre>
      ) : (
        <>
          {front && <Value v={front} />}
          {text.trim() ? <Markdown text={text} /> : <p className="empty">아직 적힌 내용이 없습니다.</p>}
        </>
      )}
      {Object.keys(extra).length > 0 && (
        <Fold title="이 문서의 다른 항목">
          <Value v={extra} />
        </Fold>
      )}
      {prev.length > 0 && (
        <Fold title={`이전 버전 ${prev.length}개`}>
          {prev.map((p: J, i: number) => (
            <Fold key={p?.path ?? i} title={`${when(p?.modified_at)} (${p?.path ?? i + 1})`}>
              <Value v={p} />
            </Fold>
          ))}
        </Fold>
      )}
    </article>
  );
}
