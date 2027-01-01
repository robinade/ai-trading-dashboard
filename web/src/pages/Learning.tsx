import { useMemo, useState } from 'react';
import { arr, isDoc, obj, useFile, type J } from '../lib/data';
import { enumText, num, pct } from '../lib/format';
import { baselineLines, dsr, lessonLines, luckSharpe, mdSections, mdTables, neededSharpe, plain } from '../lib/parse';
import { useParam } from '../lib/router';
import { rawHref } from '../lib/search';
import { Empty, Fold, PageHead, Section, Seg, Stats, Status, Tabs, WithFile } from '../ui/bits';
import { Bars, useWidth, niceScale } from '../ui/Chart';
import { Doc, Markdown } from '../ui/Markdown';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';
import { signed } from '../ui/AccountView';

const TABS: [string, string][] = [['lessons', '교훈'], ['experiments', '실험 대기열'], ['attempts', '시도와 운의 기준선'], ['inbox', '리서치 받은편지함'], ['rules', '성적표와 규칙 변경'], ['files', '연구 파일']];

export function Learning() {
  const s = useFile('learning.json');
  const [tab, setTab] = useParam('tab', 'lessons');
  return (
    <>
      <PageHead title="학습">수익이 났는지가 아니라 기준보다 나았는지로 배운 점을 적고, 새 아이디어는 실험을 통과해야만 규칙이 됩니다.</PageHead>
      <Tabs value={tab} onChange={setTab} options={TABS} />
      <WithFile file="learning.json" s={s}>
        {(d) => {
          const r = obj(d.research);
          return (
            <>
              {tab === 'lessons' && <Lessons d={d} />}
              {tab === 'experiments' && <Experiments r={r} />}
              {tab === 'attempts' && <Attempts r={r} />}
              {tab === 'inbox' && <Inbox r={r} />}
              {tab === 'rules' && <RuleChanges d={d} />}
              {tab === 'files' && <Files r={r} />}
              <Rest data={r} shown={['available', 'inbox', 'experiments', 'attempts', 'other_files']} />
              <Rest data={d} shown={['lessons', 'rule_changes', 'scorecard', 'research', 'league_evolution_log']} />
            </>
          );
        }}
      </WithFile>
    </>
  );
}

function Lessons({ d }: { d: J }) {
  const md = d.lessons?.markdown;
  const weekly = lessonLines(md);
  const base = baselineLines(md);
  return (
    <>
      <Section title="주간 교훈 판정" data={d.lessons}>
        {weekly.length ? (
          <Table
            rows={weekly}
            hide={['line']}
            cols={[
              { k: 'period', label: '기간' },
              { k: 'market' },
              { k: 'team', label: '팀', render: (r) => signed(r.team), right: true },
              { k: 't5', label: 'T5 대비', get: (r) => r.team - r.t5, render: (r) => `${signed(r.team - r.t5)}p`, right: true },
              { k: 'hold', label: '보유유지 대비', get: (r) => r.team - r.hold, render: (r) => `${signed(r.team - r.hold)}p`, right: true },
              { k: 'cash', label: '현금 대비', get: (r) => r.team, render: (r) => `${signed(r.team)}p`, right: true },
              { k: 'verdict', label: '판정', wide: true },
            ]}
            caption="주간 교훈"
          />
        ) : (
          <Empty>팀이 채점한 주간 교훈이 아직 없습니다. 금요일 회고에서 첫 줄이 적히면 T5, 보유유지, 현금과의 차이와 판정이 표로 나타납니다.</Empty>
        )}
      </Section>
      {base.length > 0 && (
        <Section title="T5는 현금보다 낫지만 보유유지보다 낮았습니다" data={base}>
          <div className="four">
            {base.map((b) => (
              <div key={b.market + b.window}>
                <h3>
                  {b.market} {b.window === '미공개' ? '홀드아웃' : b.window}
                </h3>
                <Bars fmt={signed} max={Math.max(...base.map((x) => Math.abs(x.hold)))} items={[{ label: 'T5', v: b.t5 }, { label: b.bench, v: b.hold }, { label: '현금', v: 0 }]} />
                <p className="hint">
                  현금보다 {signed(b.t5)}p, 보유유지보다 {signed(b.t5 - b.hold)}p
                </p>
              </div>
            ))}
          </div>
          <p className="hint">학습 노트에 적힌 값입니다. 리그 순위표는 시작일과 종료일이 며칠 다른 구간에 거래 비용까지 넣어, 같은 홀드아웃이라도 보유유지 수익률이 조금 다릅니다.</p>
        </Section>
      )}
      <Section title="학습 노트 전문" data={d.lessons}>
        {isDoc(d.lessons) ? <Doc doc={d.lessons} hideTitle file="learning.json" at={['lessons']} /> : <Empty>학습 노트가 아직 없습니다.</Empty>}
      </Section>
    </>
  );
}

const ORDER = ['testing', 'queued', 'idea', 'adopted', 'rejected'];

function Experiments({ r }: { r: J }) {
  const [open, setOpen] = useParam('e', '');
  const md = r.experiments?.markdown;
  const { rows, details, tables } = useMemo(() => {
    const tables = mdTables(md);
    const t = tables.find((x) => x.columns.some((c) => /^id$/i.test(c)) && x.columns.includes('상태'));
    const details = new Map(mdSections(md).filter((s) => /^EXP-\d+/.test(s.heading)).map((s) => [s.heading.match(/^EXP-\d+/)![0], s]));
    const idCol = t?.columns.find((c) => /^id$/i.test(c)) ?? 'id';
    const rows = (t?.rows ?? []).map((x) => ({ ...x, id: plain(x[idCol] ?? ''), status: (plain(x['상태'] ?? '').match(/^[a-z-]+/i)?.[0] ?? '기타').toLowerCase() }));
    for (const id of details.keys()) if (!rows.some((x) => x.id === id)) rows.push({ id, status: details.get(id)!.markdown.match(/상태:\s*([a-z-]+)/i)?.[1] ?? '기타' } as (typeof rows)[number]);
    return { rows, details, tables: tables.filter((x) => x !== t) };
  }, [md]);
  if (!isDoc(r.experiments)) return <Section title="실험 대기열"><Value v={r.experiments} /></Section>;
  const groups = [...new Set([...ORDER, ...rows.map((x) => x.status)])].filter((g) => rows.some((x) => x.status === g));
  return (
    <>
      <Section title={`실험 ${rows.length}개`} data={r.experiments}>
        <div className="exp-groups">
          {groups.map((g) => (
            <div key={g}>
              <h3>
                {enumText(g)} {rows.filter((x) => x.status === g).length}개
              </h3>
              {rows
                .filter((x) => x.status === g)
                .map((x: J) => (
                  <details key={x.id} className="exp" open={open === x.id} onToggle={(e) => (e.target as HTMLDetailsElement).open && open !== x.id && setOpen(x.id)}>
                    <summary>
                      <b>{x.id}</b> {plain(x['한 줄'] ?? details.get(x.id)?.heading.replace(/^EXP-\d+\s*·?\s*/, '') ?? '')}
                      <small>
                        {plain(x['바꾸는 것'] ?? '')}
                        {x['출처'] ? `, ${plain(x['출처'])}` : ''}
                      </small>
                    </summary>
                    {details.has(x.id) ? <Markdown text={details.get(x.id)!.markdown} /> : <Empty>상세 기록이 아직 없습니다.</Empty>}
                  </details>
                ))}
            </div>
          ))}
        </div>
      </Section>
      {tables.map((t, i) => (
        <Section key={i} title={t.heading || '표'}>
          <Table rows={t.rows.map((x) => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, plain(v)])))} rawKeys page={40} caption={t.heading} />
        </Section>
      ))}
      <Section title="실험 문서 전문">
        <Fold title="문서 펼치기">
          <Doc doc={r.experiments} hideTitle file="learning.json" at={['research', 'experiments']} />
        </Fold>
      </Section>
    </>
  );
}

function Attempts({ r }: { r: J }) {
  const rows = arr(r.attempts);
  const N = rows.reduce((a, x) => a + (Number(x?.counts_toward_n) || 0), 0);
  const [obs, setObs] = useState('300');
  const scored = rows.filter((x) => typeof x?.sharpe_daily === 'number' && typeof x?.n_obs === 'number');
  if (!Array.isArray(r.attempts)) return <Section title="시도 기록"><Value v={r.attempts} /></Section>;
  return (
    <>
      <Section title="시도할수록 운의 기준선이 올라갑니다" data={rows}>
        <p className="lede">후보를 많이 시험하면 우연히 좋아 보이는 결과가 섞입니다. 그래서 시도 수가 늘수록 통과에 필요한 일별 샤프도 높아집니다. 채택하려면 운이 아닐 확률(DSR)이 0.95를 넘어야 합니다.</p>
        <div className="tools">
          <Seg label="검증 구간 길이" value={obs} onChange={setObs} options={[['300', '홀드아웃 300세션'], ['700', '예선 700세션']]} />
        </div>
        <Stats
          items={[
            ['시도 수 N', num(N)],
            ['전체 기록', `${rows.length}건`],
            ['운만으로 기대되는 최고 샤프', num(luckSharpe(N, Number(obs) - 1), 3)],
            ['통과에 필요한 샤프', num(neededSharpe(N, Number(obs) - 1), 3)],
          ]}
        />
        <LuckChart N={N} obs={Number(obs) - 1} dots={scored.filter((x) => Math.abs(x.n_obs - Number(obs)) < 60)} />
        <p className="hint">이 화면에서 문서의 공식(Deflated Sharpe Ratio)으로 다시 계산한 값입니다. 수익률 분포는 정규분포로 가정했습니다.</p>
      </Section>
      {scored.length > 0 && (
        <Section title="샤프가 기록된 시도">
          <Table
            rows={scored.map((x) => ({ attempt_id: x.attempt_id, ref_id: x.ref_id, market: x.market, window: x.window, sharpe_daily: x.sharpe_daily, need: neededSharpe(N, x.n_obs), dsr: dsr(x.sharpe_daily, x.n_obs, N, x.skew ?? 0, x.kurt ?? 3) }))}
            cols={['attempt_id', 'ref_id', 'market', 'window', 'sharpe_daily', { k: 'need', label: '필요한 샤프', right: true }, { k: 'dsr', label: 'DSR', right: true }, { k: 'pass', label: '운의 기준선', render: (x) => (x.dsr >= 0.95 ? '통과' : '미달') }]}
            caption="샤프"
          />
        </Section>
      )}
      <Section title="모든 시도">
        <Table rows={rows} cols={['attempt_id', 'ref_id', 'kind', 'market', 'window', { k: 'outcome', render: (x) => <Status v={x?.outcome} text={enumText(x?.outcome)} /> }, 'profit_pct', 'adjusted_profit_pct', 'stressed_profit_pct', 'max_dd_pct', 'trades']} sort={['attempt_id', -1]} page={45} caption="시도" />
      </Section>
    </>
  );
}

function LuckChart({ N, obs, dots }: { N: number; obs: number; dots: J[] }) {
  const [ref, w] = useWidth<HTMLDivElement>();
  const H = 280;
  const L = 52;
  const top = Math.max(100, Math.ceil((N * 1.6) / 20) * 20);
  const sc = niceScale(Math.min(0, ...dots.map((d) => d.sharpe_daily)), Math.max(neededSharpe(top, obs), ...dots.map((d) => d.sharpe_daily)) * 1.05, 5);
  const W = Math.max(10, w - L - 8);
  const x = (n: number) => L + (n / top) * W;
  const y = (v: number) => 6 + (H - 36) * ((sc.hi - v) / (sc.hi - sc.lo));
  const line = (f: (n: number) => number) => Array.from({ length: top }, (_, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)} ${y(f(i + 1)).toFixed(1)}`).join('');
  const steps = Math.round((sc.hi - sc.lo) / sc.step);
  return (
    <figure className="chart">
      <div ref={ref} style={{ height: H }}>
        {w > 0 && (
          <svg width={w} height={H} role="img" aria-label="시도 수에 따른 운의 기준선">
            <rect x={L} y={6} width={W} height={H - 36} className="paper" />
            {Array.from({ length: steps + 1 }, (_, i) => (
              <g key={i}>
                <line x1={L} x2={L + W} y1={y(sc.lo + i * sc.step)} y2={y(sc.lo + i * sc.step)} className="grid-major" />
                <text x={L - 7} y={y(sc.lo + i * sc.step) + 4} textAnchor="end">{num(sc.lo + i * sc.step, 3)}</text>
              </g>
            ))}
            {Array.from({ length: 6 }, (_, i) => Math.round((top / 5) * i)).map((n) => (
              <g key={n}>
                <line x1={x(n)} x2={x(n)} y1={6} y2={H - 30} className="grid-major" />
                <text x={x(n)} y={H - 12} textAnchor={n === top ? 'end' : 'middle'}>{n}회</text>
              </g>
            ))}
            <path d={line((n) => luckSharpe(n, obs))} fill="none" stroke="#d99400" strokeWidth="2" strokeDasharray="6 4" />
            <path d={line((n) => neededSharpe(n, obs))} fill="none" stroke="#0a6b4f" strokeWidth="2.5" />
            <line x1={x(N)} x2={x(N)} y1={6} y2={H - 30} className="cursor" />
            <circle cx={x(N)} cy={y(neededSharpe(N, obs))} r="5" fill="#0a6b4f" />
            {dots.map((d) => <circle key={d.attempt_id} cx={x(N)} cy={y(d.sharpe_daily)} r="5" fill={d.market === 'kr' ? '#e06d2f' : '#7a4fb5'} stroke="#fff" />)}
          </svg>
        )}
      </div>
      <figcaption className="legend">
        <span><i style={{ background: '#0a6b4f' }} />통과에 필요한 일별 샤프</span>
        <span><i style={{ background: '#d99400' }} />운만으로 기대되는 최고 샤프</span>
        {dots.map((d) => <span key={d.attempt_id}><i style={{ background: d.market === 'kr' ? '#e06d2f' : '#7a4fb5' }} />{d.ref_id} {enumText(d.market)} <b>{num(d.sharpe_daily, 3)}</b></span>)}
      </figcaption>
    </figure>
  );
}

function Inbox({ r }: { r: J }) {
  const items = arr(r.other_files?.['research/archive_items.json']?.items);
  const map = obj(r.other_files?.['research/item_experiments.json']);
  const [q, setQ] = useState('');
  const t = q.trim().toLowerCase();
  const view = [...items].sort((a, b) => (b?.rank ?? 0) - (a?.rank ?? 0)).filter((x) => !t || JSON.stringify(x).toLowerCase().includes(t));
  const known = ['id', 'posted_at', 'source_type', 'url', 'author', 'title_ko', 'summary_ko', 'category', 'tags', 'claims', 'hype_flag', 'rank', 'takeaway_ko', 'date_added', 'links', 'images'];
  return (
    <>
      <Section title={`아카이브에서 온 자료 ${items.length}건`} data={items} aside={<input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="자료 찾기" aria-label="자료 찾기" />}>
        {!items.length && <Empty>아카이브 항목이 아직 없습니다. 아래 받은편지함 원문을 확인하세요.</Empty>}
        <ul className="research cols">
          {view.map((x) => (
            <li key={x?.id}>
              <h3>{/^https?:/.test(x?.url ?? '') ? <a href={x.url} target="_blank" rel="noopener noreferrer">{x.title_ko ?? x.id}</a> : (x?.title_ko ?? x?.id)}</h3>
              <p className="news-meta">
                <span>주요도 {x?.rank ?? '-'}</span>
                <span>{x?.posted_at}</span>
                <span>{x?.category}</span>
                <span>{enumText(x?.source_type)}</span>
                {arr(map[x?.id]).map((e: string) => <a key={e} href={`#/learning?tab=experiments&e=${e}`}>{e}</a>)}
              </p>
              {x?.hype_flag?.flag && <p className="notice">과장 주의: {x.hype_flag.reason_ko}</p>}
              {x?.takeaway_ko && <p><b>우리한테</b> {x.takeaway_ko}</p>}
              <Fold title="요약과 주장 점검">
                <p>{x?.summary_ko}</p>
                {arr(x?.claims).length > 0 && <ul className="plain-list">{arr(x.claims).map((c: J, i: number) => <li key={i}>{c?.text} <small>{c?.status}</small></li>)}</ul>}
                {arr(x?.links).length > 0 && <ul className="plain-list">{arr(x.links).map((l: J, i: number) => <li key={i}>{/^https?:/.test(l?.url ?? '') ? <a href={l.url} target="_blank" rel="noopener noreferrer">{l.label ?? l.url}</a> : l?.label}</li>)}</ul>}
                <p className="hint">작성자 {x?.author ?? '-'}, 추가 {x?.date_added ?? '-'}, 태그 {arr(x?.tags).join(', ') || '-'}, ID {x?.id}</p>
                {arr(x?.images).length > 0 && <Value v={x.images} />}
                <Rest data={x} shown={known} />
              </Fold>
            </li>
          ))}
        </ul>
      </Section>
      <Section title="받은편지함 원문" data={r.inbox}>
        <Fold title="문서 펼치기" open={!items.length}>
          {isDoc(r.inbox) ? <Doc doc={r.inbox} hideTitle file="learning.json" at={['research', 'inbox']} /> : <Value v={r.inbox} />}
        </Fold>
      </Section>
    </>
  );
}

function RuleChanges({ d }: { d: J }) {
  const sc = obj(d.scorecard);
  const body = String(d.rule_changes?.markdown ?? '').replace(/^\s*#.*\n?/, '').trim();
  return (
    <>
      <Section title="트레이더 성적표" data={sc}>
        {arr(sc.rows).length ? (
          <Table rows={sc.rows} cols={arr(sc.columns)} sort={['week', -1]} caption="성적표" />
        ) : (
          <Empty>아직 채점한 주가 없습니다. 금요일 회고가 끝나면 트레이더별 제안 수, 적중, 실패, 적중률이 표로 나타납니다.</Empty>
        )}
        <Rest data={sc} shown={['columns', 'rows']} />
      </Section>
      <Section title="규칙 변경" data={d.rule_changes}>
        {body ? <Doc doc={d.rule_changes} hideTitle file="learning.json" at={['rule_changes']} /> : <Empty>아직 바꾼 규칙이 없습니다. 실험을 통과한 변경만 이곳에 기록됩니다.</Empty>}
      </Section>
      <Section title="리그 진화 기록" data={d.league_evolution_log}>
        {isDoc(d.league_evolution_log) ? <Doc doc={d.league_evolution_log} hideTitle file="learning.json" at={['league_evolution_log']} /> : <Empty>기록이 아직 없습니다.</Empty>}
      </Section>
    </>
  );
}

function Files({ r }: { r: J }) {
  const files = obj(r.other_files);
  const fwd = files['research/forward/forward_report.md'];
  const results = Object.entries(files).filter(([k, v]) => /_result\.json$/.test(k) && obj(v).candidate) as [string, J][];
  return (
    <>
      {isDoc(fwd) && (
        <Section title="전진 검증" data={fwd}>
          <Doc doc={fwd} hideTitle file="learning.json" at={['research', 'other_files', 'research/forward/forward_report.md']} />
        </Section>
      )}
      {results.length > 0 && (
        <Section title="실험 후보 결과" data={results}>
          <div className="split">
            {results.map(([k, v]) => (
              <div key={k}>
                <h3>{k.split('/').pop()?.split('_')[0]} {enumText(v.market)} {enumText(v.window)}</h3>
                <Bars fmt={signed} items={[{ label: '후보', v: v.candidate?.baseline_profit_pct }, { label: 'T5', v: v.t5_baseline?.profit_pct }, { label: '보유유지', v: v.buy_and_hold?.profit_pct }, { label: '현금', v: v.cash?.profit_pct }]} />
                <p className="hint">{v.start_date} ~ {v.end_date}. 최대 낙폭은 후보 {pct(v.candidate?.baseline_max_dd_pct)}, 보유유지 {pct(v.buy_and_hold?.max_dd_pct)}.</p>
              </div>
            ))}
          </div>
        </Section>
      )}
      <Section title={`연구 폴더의 파일 ${Object.keys(files).length}개`} data={files}>
        {Object.entries(files).map(([k, v]) => (
          <Fold key={k} title={k}>
            <p className="hint"><a href={rawHref('learning.json', ['research', 'other_files', k])}>원본 데이터</a></p>
            <Value v={v} ctx={{ cur: /_kr_/.test(k) ? 'KRW' : /_us_/.test(k) ? 'USD' : null }} />
          </Fold>
        ))}
      </Section>
    </>
  );
}
