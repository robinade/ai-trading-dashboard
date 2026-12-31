import { arr, isDoc, obj, useFile, type J } from '../lib/data';
import { label } from '../lib/labels';
import { useParam } from '../lib/router';
import { MARKETS, Empty, Fold, PageHead, Section, Tabs, WithFile } from '../ui/bits';
import { Archive } from '../ui/Archive';
import { pendingText } from '../ui/AccountView';
import { Doc } from '../ui/Markdown';
import { useNames } from '../ui/names';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';

export function Meetings() {
  const [tab, setTab] = useParam('tab', 'briefs');
  const [d, setD] = useParam('d', '');
  const s = useFile('meetings.json');
  const dec = useFile('decisions.json');
  return (
    <>
      <PageHead title="회의">매일 회의에서 본 자료, 내린 결정, 실제로 체결된 모의 거래를 모았습니다.</PageHead>
      <Tabs value={tab} onChange={setTab} options={[['briefs', '회의 자료'], ['decisions', '결정과 체결'], ['transcripts', '회의 대화']]} />
      {tab === 'briefs' && (
        <WithFile file="meetings.json" s={s}>
          {(m) => {
            const briefs = arr(m.briefs);
            const issues = briefs.map((doc, i) => ({ doc, at: ['briefs', i] }));
            if (m.latest && !briefs.some((b) => b?.date === m.latest.date)) issues.unshift({ doc: m.latest, at: ['latest'] });
            return (
              <Section title={`회의 자료 ${issues.length}일치`} data={m.briefs}>
                <Archive issues={issues} file="meetings.json" date={d} onDate={setD} empty="보관된 회의 자료가 아직 없습니다." />
                <Rest data={m} shown={['count', 'latest', 'briefs', 'transcripts', 'transcripts_available', 'note']} />
              </Section>
            );
          }}
        </WithFile>
      )}
      {tab === 'decisions' && (
        <WithFile file="decisions.json" s={dec}>
          {(x) => <Decisions d={x} />}
        </WithFile>
      )}
      {tab === 'transcripts' && (
        <WithFile file="meetings.json" s={s}>
          {(m) => (
            <Section title="회의 대화" data={m.transcripts}>
              {m.note && <p className="lede">{m.note}</p>}
              {arr(m.transcripts).length ? (
                arr(m.transcripts).map((t: J, i: number) => (
                  <Fold key={t?.path ?? i} title={t?.title ?? t?.path ?? `${i + 1}번째 대화`} open={i === 0}>
                    {isDoc(t) ? <Doc doc={t} file="meetings.json" at={['transcripts', i]} /> : typeof t?.content === 'string' ? <pre className="source">{t.content}</pre> : <Value v={t} />}
                  </Fold>
                ))
              ) : (
                <Empty>저장된 회의 대화가 아직 없습니다. 대화 파일이 올라오면 이 자리에 날짜별로 나타납니다.</Empty>
              )}
            </Section>
          )}
        </WithFile>
      )}
    </>
  );
}

function Decisions({ d }: { d: J }) {
  const names = useNames();
  const ex = obj(d.executions);
  const cols = arr(d.columns).filter((c) => typeof c === 'string');
  const linked = (r: J) => arr(r?.matched_team_execution_indices).map((i) => arr(ex.team)[i]).filter(Boolean);
  return (
    <>
      <Section title="회의 결정" data={d.decisions}>
        {arr(d.decisions).length ? (
          <Table
            rows={d.decisions}
            cols={[...cols, { k: 'matched_team_execution_indices', label: '연결된 체결', render: (r) => (linked(r).length ? linked(r).map((e: J, i) => <div key={i}>{e.date} {names(e.symbol)} {e.shares}주</div>) : '-') }]}
            sort={['decision_date', -1]}
            caption="결정"
          />
        ) : (
          <>
            <Empty>아직 기록된 결정이 없습니다. 첫 회의 결정이 저장되면 아래 항목과 함께 표로 나타납니다.</Empty>
            {cols.length > 0 && <p className="hint">기록할 항목: {cols.map(label).join(', ')}</p>}
          </>
        )}
        {d.matching_note && <p className="hint">{d.matching_note}</p>}
      </Section>
      <Section title="다음 세션 예정" data={d.pending}>
        <div className="scroll">
          <table>
            <thead><tr><th>계좌</th>{MARKETS.map(([m, t]) => <th key={m}>{t}</th>)}</tr></thead>
            <tbody>
              {Object.entries(obj(d.pending)).map(([a, p]) => (
                <tr key={a}>
                  <th>{a === 't5' ? 'T5 기준 계좌' : a === 'team' ? '팀 계좌' : a}</th>
                  {MARKETS.map(([m]) => {
                    const x = obj(p)[m];
                    return <td key={m}>{x ? pendingText(x, names) + (x.signal_date ? ` (신호일 ${x.signal_date})` : '') : '아직 없음'}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>
      {Object.entries(ex).map(([a, rows]) => (
        <Section key={a} title={a === 't5' ? 'T5 기준 계좌 체결' : a === 'team' ? '팀 계좌 체결' : `${a} 체결`} data={rows}>
          <Table rows={arr(rows)} cols={['date', 'market', 'side', 'symbol', 'price', 'shares', 'net_pnl', 'reason']} sort={['date', -1]} caption="체결" />
        </Section>
      ))}
      <Rest data={d} shown={['columns', 'decisions', 'executions', 'pending', 'matching_note']} />
    </>
  );
}
