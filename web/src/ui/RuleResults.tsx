import { arr, obj, useFile, type J } from '../lib/data';
import { num, pct, tone } from '../lib/format';
import { href } from '../lib/router';
import { rawHref } from '../lib/search';
import { failText, ruleText, rulesOf, tierText } from '../lib/tiers';
import { Empty, Section, Stats } from './bits';
import { stockHref, useNames } from './names';
import { Table } from './Table';
import { Tier } from './Tiers';
import { Rest, Value } from './Value';

const file = (extras: J, end: string): [string, J] => Object.entries(obj(extras?.files)).find(([k]) => k.endsWith(end)) ?? ['', undefined];

/** Test results of every rule on companies: tier_results.json covers T and XS rules, xsec_results.json adds detail for XS. */
export function ruleResults(extras: J, m: string): J[] {
  const [, tiers] = file(extras, 'tiers/tier_results.json');
  const [, xs] = file(extras, 'xsec/xsec_results.json');
  const more = obj(xs?.[m]);
  const rows = arr(tiers?.markets?.[m]);
  const have = new Set(rows.map((r) => r?.rule));
  return [...rows, ...Object.keys(more).filter((id) => !have.has(id)).map((rule) => ({ rule }))].map((r) => {
    const x = obj(more[r.rule]);
    return { ...r, name: r.name ?? x.holdout?.name, qualification: { ...obj(x.qualification), ...obj(r.qualification) }, holdout: { ...obj(x.holdout), ...obj(r.holdout) } };
  });
}

/** "MOM120_21 TOP5 R20 MKT" in a table cell. */
const shortRank = (name: J) => { const x = /^(MOM|RS).* TOP(\d+)/.exec(String(name)); return x ? `${x[1] === 'RS' ? '상대 강도' : '수익률'} 상위 ${x[2]}` + (/ MKT$/.test(String(name)) ? ', 시장 조건' : '') : ruleText(name); };

const P = ({ v, plus = true }: { v: J; plus?: boolean }) => <span className={plus ? tone(v) : undefined}>{pct(v, plus, 1)}</span>;

export function RuleResults({ extras, m }: { extras: J; m: string }) {
  const rows = ruleResults(extras, m);
  if (!rows.length) return <Empty>규칙별 시험 결과가 아직 없습니다.</Empty>;
  const bench = (w: string) => rows.map((r) => r.benchmark_bh?.[w]).find((v) => typeof v === 'number');
  const col = (k: string, label: string, get: (r: J) => J, plus = true) => ({ k, label, right: true, get, render: (r: J) => <P v={get(r)} plus={plus} /> });
  return (
    <>
      <p className="lede">
        T1부터 T6은 하루에 한 종목을 고르고, XS1부터 XS4는 전체 기업에 순위를 매겨 상위 5곳이나 10곳을 20세션 동안 듭니다. 같은 기간 {m === 'kr' ? 'KODEX 200' : 'SPY'}를 그대로 들고 있었다면 예선 {pct(bench('qualification'), true, 1)}, 홀드아웃 {pct(bench('holdout'), true, 1)}입니다. 자본의 일부만 투자하므로 지수와 바로 견주기는 어렵습니다.
      </p>
      <Table
        only
        rows={rows}
        page={20}
        cols={[
          { k: 'rule', label: '규칙', render: (r) => <><b><a href={href(['backtests'], { m, u: undefined, tab: 'strategy', t: r.rule })}>{r.rule}</a></b> <span title={ruleText(r.name)}>{/^XS/.test(r.rule) ? shortRank(r.name) : ruleText(r.name)}</span></> },
          { k: 'tier', label: '등급', get: (r) => tierText(r.tier), render: (r) => <Tier t={r.tier} /> },
          col('q', '예선 수익', (r) => r.qualification.baseline_profit_pct),
          col('qd', '예선 최대 낙폭', (r) => r.qualification.baseline_max_dd_pct, false),
          col('h', '홀드아웃 수익', (r) => r.holdout.baseline_profit_pct),
          col('ha', '최대 수익 거래 제외', (r) => r.holdout.adjusted_profit_pct),
          col('hs', '비용 3배', (r) => r.holdout.stressed_profit_pct),
          col('hd', '홀드아웃 최대 낙폭', (r) => r.holdout.baseline_max_dd_pct, false),
          { k: 'n', label: '거래', right: true, get: (r) => r.holdout.baseline_trades, render: (r) => num(r.holdout.baseline_trades) },
          col('e', '평균 투자 비율', (r) => r.exposure_pct?.holdout, false),
          { k: 'luck', label: '운이 아닐 확률', right: true, get: (r) => r.dsr_after_fix, render: (r) => (typeof r.dsr_after_fix === 'number' ? pct(r.dsr_after_fix * 100, false, 1) : '-') },
        ]}
        sort={['h', -1]}
        caption="규칙별 시험 결과"
      />
    </>
  );
}

/** One ranking rule. The export has its totals but no daily curve or trade list. */
export function RankRule({ extras, policy, id, m }: { extras: J; policy: J; id: string; m: string }) {
  const names = useNames();
  const r = ruleResults(extras, m).find((x) => x.rule === id);
  const signals = useFile('signals.json').data?.stock_universes;
  const today = rulesOf({ policy: policy?.policy ?? signals?.policy, markets: signals?.markets }, m).find((x) => x.id === id);
  if (!r && !today) return <Empty>이 규칙의 결과가 아직 없습니다.</Empty>;
  const [path] = file(extras, 'xsec/xsec_results.json');
  const cur = m === 'kr' ? 'KRW' : 'USD';
  return (
    <>
      <Section title={`${id} ${ruleText(r?.name ?? today?.name)}`} data={r}>
        <Stats
          items={[
            ['등급', <Tier t={r?.tier ?? today?.tier} />],
            ['한 종목 최대', pct(today?.size ?? null, false, 0)],
            ['손절', pct(today?.stop ?? null, false, 0)],
            ['운이 아닐 확률', typeof r?.dsr_after_fix === 'number' ? pct(r.dsr_after_fix * 100, false, 1) : '-'],
          ]}
        />
        {!!today?.picks.length && <p>오늘 고른 기업: {today.picks.map((s, i) => <span key={s}>{i > 0 && ', '}<a href={stockHref(s)}>{names(s)}</a></span>)}</p>}
        {today?.asCash && <p>지금은 시장 조건을 채우지 못해 현금을 듭니다.</p>}
        {arr(r?.elimination_failures ?? today?.fails).length > 0 && <p>탈락 이유: {arr(r?.elimination_failures ?? today?.fails).map(failText).join(', ')}</p>}
        <p className="hint">이 규칙은 구간별 합계만 공개됩니다. 날짜별 자산 곡선과 거래 목록은 자료에 없습니다.</p>
      </Section>
      {r && (
        <Section title="구간별 결과" data={r}>
          <div className="split">
            {([['qualification', '예선'], ['holdout', '홀드아웃']] as const).map(([w, t]) => {
              const x = obj(r[w]);
              return (
                <div key={w}>
                  <h3>{t} <small>{x.start_date && `${x.start_date}부터 ${x.end_date}까지`}</small></h3>
                  <Stats
                    items={[
                      ['수익률', pct(x.baseline_profit_pct, true), tone(x.baseline_profit_pct)],
                      [`${x.benchmark ? names(x.benchmark) : '지수'} 보유`, pct(r.benchmark_bh?.[w] ?? x.benchmark_bh_profit_pct, true), tone(r.benchmark_bh?.[w] ?? x.benchmark_bh_profit_pct)],
                      ['최대 낙폭', pct(x.baseline_max_dd_pct)],
                      ['거래 수', num(x.baseline_trades)],
                    ]}
                  />
                  <Value v={Object.fromEntries(Object.entries(x).filter(([k]) => !['variant', 'name', 'window', 'start_date', 'end_date', 'baseline_profit_pct', 'benchmark_bh_profit_pct', 'baseline_max_dd_pct', 'baseline_trades', 'benchmark'].includes(k)))} ctx={{ cur }} />
                </div>
              );
            })}
          </div>
          <Rest data={r} shown={['rule', 'name', 'tier', 'type', 'elimination_failures', 'qualification', 'holdout', 'benchmark_bh', 'dsr_after_fix']} />
          {path && <p className="hint"><a href={rawHref('extras.json', ['files', path, m, id])}>원본 데이터</a></p>}
        </Section>
      )}
    </>
  );
}
