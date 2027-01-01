import { obj, useFile } from '../lib/data';
import { href, useParam } from '../lib/router';
import { when } from '../lib/format';
import { AccountView } from '../ui/AccountView';
import { MARKETS, PageHead, Section, Seg, WithFile } from '../ui/bits';
import { useStocksFile } from '../ui/names';
import { TeamView } from '../ui/TeamView';
import { Rest, Value } from '../ui/Value';
import { Compare } from './Home';

export function Accounts() {
  const s = useFile('accounts.json');
  const policy = useStocksFile();
  const meta = useFile('meta.json');
  const live = useFile('live.json');
  const league = useFile('league.json');
  const [a, setA] = useParam('a', 'team');
  const [m, setM] = useParam('m', 'us');
  return (
    <>
      <PageHead title="계좌">팀 계좌는 회의 결정을 따르고, T5 기준 계좌는 정해진 규칙만 따릅니다. 둘 다 가상 자금입니다.</PageHead>
      <WithFile file="accounts.json" s={s}>
        {(d) => {
          const ids = Object.keys(obj(d)).filter((k) => obj(d[k]).markets && k !== 'latest_run');
          const cur = obj(d[a] ?? d[ids[0]]);
          const cc = m === 'kr' ? 'KRW' : 'USD';
          return (
            <>
              {d.team && <Section title="팀 계좌" aside={<a href={href(['meetings'], { tab: 'decisions' })}>회의 결정</a>} data={d.team}>
                <TeamView team={d.team} limit={policy.data?.policy?.tier_definitions?.probation?.max_total_probation_exposure_pct_of_equity} />
              </Section>}
              <Section title="네 가지 기준으로 비교">
                <Compare acc={d} meta={meta.data} live={live.data} league={league.data} />
              </Section>
              <div className="tools sticky">
                <Seg label="계좌" value={a} onChange={setA} options={ids.map((k) => [k, d[k].name ?? k])} />
                <Seg label="시장" value={m} onChange={setM} options={MARKETS} />
              </div>
              <Section title={`${cur.name ?? a} ${m === 'kr' ? '한국' : '미국'}`} data={cur.markets?.[m]}>
                {cur.description && <p className="lede">{cur.description}</p>}
                <AccountView key={a + m} acc={cur.markets?.[m]} name={cur.name ?? a} file="accounts.json" at={[a, 'markets', m]} />
                <Rest data={cur} shown={['id', 'name', 'description', 'markets']} />
              </Section>
              <Section title="마지막 일일 실행" data={d.latest_run}>
                <p className="hint">{when(d.latest_run?.run_at_kst)} 실행</p>
                {d.latest_run?.report_ko && <p className="report">{d.latest_run.report_ko}</p>}
                <Value v={obj(d.latest_run?.markets)[m]} ctx={{ cur: cc }} />
                <Rest data={d.latest_run} shown={['run_at_kst', 'report_ko', 'markets', 'hypothetical']} />
              </Section>
              <Rest data={d} shown={[...ids, 'latest_run', 'comparison']} />
            </>
          );
        }}
      </WithFile>
    </>
  );
}
