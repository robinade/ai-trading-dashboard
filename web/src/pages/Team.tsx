import { arr, isDoc, obj, useFile, type J } from '../lib/data';
import { href, useParam } from '../lib/router';
import { Empty, PageHead, Section, Tabs, WithFile } from '../ui/bits';
import { Doc } from '../ui/Markdown';
import { Table } from '../ui/Table';
import { Rest, Value } from '../ui/Value';

export function Team() {
  const s = useFile('team.json');
  const [tab, setTab] = useParam('tab', 'roster');
  return (
    <WithFile file="team.json" s={s}>
      {(d) => (
        <>
          <PageHead title={d.name ?? '팀'}>{d.meeting_room ? `${d.meeting_room}에서 매일 회의하는 봇들의 역할, 운영 규칙, 스킬입니다.` : '봇들의 역할, 운영 규칙, 스킬입니다.'}</PageHead>
          <Tabs value={tab} onChange={setTab} options={[['roster', '봇 명단'], ['protocol', '운영 규칙'], ['skills', `스킬 ${arr(d.skills).length}개`], ['mapping', '요청 대응표와 출처']]} />
          {tab === 'roster' && (
            <Section title={`봇 ${arr(d.roster).length}명`} data={d.roster}>
              <ul className="bots">
                {arr(d.roster).map((b: J, i: number) => (
                  <li key={b?.id ?? i}>
                    <div>
                      <h3>{b?.name}</h3>
                      <p>{b?.role}{arr(b?.strategies).length > 0 && <>, 담당 전략 {b.strategies.map((t: string) => <a key={t} href={href(['signals'], { t })}>{t} </a>)}</>}</p>
                    </div>
                    <p>{b?.description}</p>
                    <p className="bot-skills">{arr(b?.skills).map((k: string) => <a key={k} href={href(['team'], { tab: 'skills', s: k })}>{arr(d.skills).find((x) => x?.slug === k)?.name ?? k}</a>)}</p>
                    <Rest data={b} shown={['id', 'name', 'role', 'strategies', 'description', 'skills']} />
                  </li>
                ))}
              </ul>
            </Section>
          )}
          {tab === 'protocol' && (
            <Section title="운영 규칙" data={d.protocol}>
              {isDoc(d.protocol) ? <Doc doc={d.protocol} file="team.json" at={['protocol']} /> : <Empty>운영 규칙이 아직 없습니다.</Empty>}
            </Section>
          )}
          {tab === 'skills' && <Skills d={d} />}
          {tab === 'mapping' && (
            <>
              <Section title="요청한 항목과 스킬 대응표" data={d.requested_skills_mapping}><Table rows={arr(d.requested_skills_mapping)} rawKeys page={50} caption="대응표" /></Section>
              <Section title="참고한 저장소" data={d.source_repositories}><ul className="plain-list columns">{arr(d.source_repositories).map((r: J, i: number) => <li key={i}>{typeof r === 'string' ? r : <Value v={r} />}</li>)}</ul></Section>
              <Section title="스킬 목록 문서" data={d.skill_index}>{isDoc(d.skill_index) ? <Doc doc={d.skill_index} hideTitle file="team.json" at={['skill_index']} /> : <Value v={d.skill_index} />}</Section>
            </>
          )}
          <Rest data={d} shown={['name', 'meeting_room', 'roster', 'protocol', 'protocol_sections', 'skills', 'requested_skills_mapping', 'skill_index', 'source_repositories']} />
        </>
      )}
    </WithFile>
  );
}

function Skills({ d }: { d: J }) {
  const list = arr(d.skills);
  const [slug, setSlug] = useParam('s', list[0]?.slug ?? '');
  const [v, setV] = useParam('v', 'body');
  const i = Math.max(0, list.findIndex((x) => x?.slug === slug));
  const k = obj(list[i]);
  if (!list.length) return <Empty>등록된 스킬이 아직 없습니다.</Empty>;
  return (
    <div className="archive">
      <nav aria-label="스킬 선택">
        <label className="phone-only">스킬 <select value={k.slug} onChange={(e) => setSlug(e.target.value)}>{list.map((x) => <option key={x?.slug} value={x?.slug}>{x?.name}</option>)}</select></label>
        <ul className="wide-only">{list.map((x) => <li key={x?.slug}><button aria-current={x === list[i]} onClick={() => setSlug(x?.slug)}>{x?.name}</button></li>)}</ul>
      </nav>
      <div>
        <h2>{k.name}</h2>
        <p className="lede">{k.description}</p>
        <Value v={{ slug: k.slug, owner_roles: k.owner_roles, covers: k.covers }} />
        <Tabs value={v} onChange={setV} options={[['body', '설치된 본문'], ['draft', '초안']]} />
        {isDoc(k[v]) ? <Doc key={slug + v} doc={k[v]} file="team.json" at={['skills', i, v]} /> : <Empty>문서가 아직 없습니다.</Empty>}
        <Rest data={k} shown={['slug', 'name', 'description', 'owner_roles', 'covers', 'draft', 'body']} />
      </div>
    </div>
  );
}
