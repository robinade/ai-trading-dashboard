import { obj, type J } from '../lib/data';
import { num, pct, tone } from '../lib/format';
import { failText, ruleText, rulesOf, tierText } from '../lib/tiers';
import { stockHref, useNames } from './names';
import { Fold } from './bits';
import { Value } from './Value';

export const Tier = ({ t }: { t: J }) => <span className={`tier ${t}`}>{tierText(t)}</span>;
const shortName = (s: string) => s.replace(/ \([^()]*\)$/, '');

export function RuleTiers({ file, m }: { file: J; m: string }) {
  const names = useNames();
  const rules = rulesOf(file, m);
  if (!rules.length) return <p className="empty">규칙 등급 자료가 아직 없습니다.</p>;
  return (
    <div className="scroll" tabIndex={0} role="region" aria-label="규칙 등급표">
      <table className="rules">
        <thead><tr><th>규칙</th><th>등급</th><th>오늘 고른 기업</th><th className="r">한 종목 최대</th><th className="r">손절</th><th className="r">홀드아웃 수익</th><th className="r">운이 아닐 확률</th><th>탈락 이유</th></tr></thead>
        <tbody>
          {rules.map((r) => (
            <tr key={r.id} className={r.tier}>
              <th><b>{r.id}</b> <span>{ruleText(r.name)}</span></th>
              <td><Tier t={r.tier} /></td>
              <td className="picks-cell">{r.picks.length ? r.picks.map((s) => <a key={s} href={stockHref(s)}>{shortName(names(s))}</a>) : r.asCash ? '시장 조건 미달로 현금' : '-'}</td>
              <td className="r">{r.size ? pct(r.size, false, 0) : '0%'}</td>
              <td className="r">{r.stop === null ? '-' : pct(r.stop, false, 0)}</td>
              <td className={`r ${tone(r.holdout) ?? ''}`}>{pct(r.holdout, true)}</td>
              <td className="r">{r.luck === null ? '-' : pct(r.luck * 100, false, 1)}</td>
              <td className="why">{r.fails.map(failText).join(', ') || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** What each tier allows, taken from the policy record, with the full policy underneath. */
export function TierPolicy({ file }: { file: J }) {
  const p = obj(file?.policy);
  const pro = obj(p.tier_definitions?.probation);
  const c = obj(p.elimination_checks);
  if (!Object.keys(p).length) return null;
  return (
    <>
      <ul className="plain-list">
        <li><b>정식</b>: 탈락 검증을 모두 통과하고 운이 아닐 확률이 95% 이상인 규칙입니다. 한 번에 현금의 20%까지 삽니다.</li>
        <li><b>수습</b>: 탈락 검증은 통과했지만 운일 가능성이 남은 규칙입니다. 한 종목에 자산의 {num(pro.max_size_pct_of_equity_per_position ?? 5)}%, 모두 합쳐 {num(pro.max_total_probation_exposure_pct_of_equity ?? 25)}%까지만 사고 손절을 꼭 겁니다.</li>
        <li><b>탈락</b>: 하나라도 통과하지 못한 규칙이라 사지 않습니다. 수익, 최대 수익 거래를 뺀 수익, 비용 3배 수익이 모두 0보다 크고 최대 낙폭이 {num(c.max_drawdown_pct ?? 15)}% 이하, 거래가 {num(c.min_total_positions ?? 30)}건 이상이어야 합니다.</li>
      </ul>
      {file.survivorship_note && <p className="hint">{file.survivorship_note}</p>}
      <Fold title="등급 규정 원문"><Value v={p} /></Fold>
    </>
  );
}
