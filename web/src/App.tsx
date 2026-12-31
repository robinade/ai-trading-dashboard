import { lazy, Suspense, useEffect, useState } from 'react';
import { obj, useFile } from './lib/data';
import { go, href, useRoute } from './lib/router';
import { Safe } from './ui/bits';
import { Home } from './pages/Home';

const Accounts = lazy(() => import('./pages/Accounts').then((m) => ({ default: m.Accounts })));
const Signals = lazy(() => import('./pages/Signals').then((m) => ({ default: m.Signals })));
const Meetings = lazy(() => import('./pages/Meetings').then((m) => ({ default: m.Meetings })));
const League = lazy(() => import('./pages/League').then((m) => ({ default: m.League })));
const Learning = lazy(() => import('./pages/Learning').then((m) => ({ default: m.Learning })));
const Live = lazy(() => import('./pages/Live').then((m) => ({ default: m.Live })));
const Backtests = lazy(() => import('./pages/Backtests').then((m) => ({ default: m.Backtests })));
const Team = lazy(() => import('./pages/Team').then((m) => ({ default: m.Team })));
const Docs = lazy(() => import('./pages/Docs').then((m) => ({ default: m.Docs })));
const DataHome = lazy(() => import('./pages/Data').then((m) => ({ default: m.DataHome })));
const DataFile = lazy(() => import('./pages/Data').then((m) => ({ default: m.DataFile })));
const Search = lazy(() => import('./pages/Search').then((m) => ({ default: m.Search })));

const NAV: [string, string, string][] = [
  ['', '홈', '오늘의 행동과 비교'],
  ['accounts', '계좌', '자산, 낙폭, 원장'],
  ['signals', '신호', 'T1부터 T6까지'],
  ['meetings', '회의', '자료, 결정, 대화'],
  ['league', '리그', '페르소나 열두 명'],
  ['learning', '학습', '교훈, 실험, 시도'],
  ['live', '시황', '뉴스와 시세'],
  ['backtests', '백테스트', '예선과 홀드아웃'],
  ['team', '팀', '봇, 규칙, 스킬'],
  ['docs', '문서', '모든 문서 전문'],
  ['data', '원본', '파일 그대로 보기'],
];
const FALLBACK = '가상 모의투자 연구 자료이며 실제 주문은 없습니다. 투자 조언이 아닙니다.';

export function App() {
  const { path } = useRoute();
  const meta = useFile('meta.json');
  const [open, setOpen] = useState(false);
  const page = path[0] ?? '';
  const disclaimer = typeof meta.data?.disclaimer === 'string' ? meta.data.disclaimer : FALLBACK;

  useEffect(() => {
    setOpen(false);
    const t = NAV.find(([p]) => p === page)?.[1];
    document.title = page && t ? `${t} | 모눈장부` : page === 'search' ? '검색 | 모눈장부' : '모눈장부 | AI 트레이딩 모의투자';
  }, [path.join('/')]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(el.tagName)) {
        e.preventDefault();
        go(href(['search']));
      }
      if (e.key === 'Escape') setOpen(false);
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);

  const view = () => {
    switch (page) {
      case '': return <Home />;
      case 'accounts': return <Accounts />;
      case 'signals': return <Signals />;
      case 'meetings': return <Meetings />;
      case 'league': return <League id={path[1]} />;
      case 'learning': return <Learning />;
      case 'live': return <Live />;
      case 'backtests': return <Backtests />;
      case 'team': return <Team />;
      case 'docs': return <Docs />;
      case 'data': return path[1] ? <DataFile key={path[1]} name={path[1]} /> : <DataHome />;
      case 'search': return <Search />;
      default: return <header className="page-head"><h1>없는 화면입니다</h1><p><a href="#/">홈으로 가기</a></p></header>;
    }
  };

  return (
    <>
      <a className="skip" href="#main" onClick={(e) => (e.preventDefault(), document.getElementById('main')?.focus())}>본문으로 건너뛰기</a>
      <p className="disclaimer">{disclaimer}</p>
      <header className="mast">
        <a className="wordmark" href="#/">모눈장부</a>
        <nav id="nav" className={open ? 'open' : ''} aria-label="주요 화면">
          {NAV.map(([p, t, d]) => (
            <a key={p} href={href(p ? [p] : [])} aria-current={page === p ? 'page' : undefined} onClick={() => setOpen(false)}>
              {t}
              <small>{d}</small>
            </a>
          ))}
        </nav>
        <a className="search-link" href={href(['search'])} aria-current={page === 'search' ? 'page' : undefined}>
          <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="7.5" cy="7.5" r="5.5" /><path d="M12 12l5 5" strokeLinecap="round" /></svg>
          검색
        </a>
        <button className="menu" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>{open ? '닫기' : '메뉴'}</button>
      </header>
      <main id="main" tabIndex={-1}>
        <Safe key={path.join('/')} data={obj(undefined)}>
          <Suspense fallback={<p className="empty">화면을 준비하는 중입니다.</p>}>{view()}</Suspense>
        </Safe>
      </main>
      <footer className="foot">
        <p className="foot-mark">모눈장부</p>
        <div>
          <p><b>{disclaimer}</b></p>
          <p>여기 나오는 계좌, 거래, 수익은 모두 가상입니다. 과거 검증 결과는 미래 수익을 뜻하지 않습니다. 오른 값은 빨강, 내린 값은 파랑으로 표시합니다.</p>
          <p>{meta.data?.generated_at_display ? `자료 생성 ${meta.data.generated_at_display}. ` : ''}자료는 GitHub에서 직접 읽으며 평일 저녁마다 새로 올라옵니다.</p>
        </div>
      </footer>
    </>
  );
}
