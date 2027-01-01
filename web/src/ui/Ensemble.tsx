import { arr, isMissing, obj, type J } from '../lib/data';
import { money, num, pct, tone, when } from '../lib/format';
import { familyName, FAMILIES, plainReason, rankingOf, spoke, viewText, viewTone, voicesOf } from '../lib/ensemble';
import { href } from '../lib/router';
import { rawHref } from '../lib/search';
import { codeOf } from '../lib/stocks';
import { Empty, WithFile } from './bits';
import { stockHref, useAnalysts, useStocks } from './names';
import { Table } from './Table';
import { Tier } from './Tiers';
import { Rest } from './Value';

const score = (v: J, digits = 2) => (typeof v === 'number' ? `${v > 0 ? '+' : ''}${v.toFixed(digits)}` : '-');
const Score = ({ v }: { v: J }) => <span className={tone(v)}>{score(v)}</span>;

function Name({ r }: { r: J }) {
  const { stocks } = useStocks(true);
  const code = codeOf(r.symbol);
  return <span className="co"><a href={stockHref(code)}><b>{stocks.get(code)?.name ?? r.name_kr ?? code}</b></a> <small>{code}</small></span>;
}

/** The full ranking of one market: total score, each family's score, agreement, size and stop. */
export function EnsembleTable({ file, m, page = 10 }: { file: J; m: string; page?: number }) {
  const list = rankingOf(file, m);
  const cur = m === 'kr' ? 'KRW' : 'USD';
  if (!list.length) return <Empty>앙상블 순위가 아직 없습니다.</Empty>;
  return (
    <Table
      rows={list}
      ctx={{ cur }}
      page={page}
      sort={['rank', 1]}
      hide={['market', 'name_kr', 'name_en', 'sector', 'avg_traded_value_20d', 'ensemble_signal', 'bullish_families', 'bearish_families', 'neutral_families', 'missing_families', 'qualified', 'summary_kr', 'analysts', 'persona_breakdown', 'max_hold_sessions', 'disagreement_note', 'ensemble_confidence']}
      cols={[
        { k: 'rank', label: '순위' },
        { k: 'symbol', label: '기업', get: (r) => `${r.name_kr ?? ''} ${r.symbol}`, render: (r) => <Name r={r} /> },
        { k: 'ensemble_score', label: '앙상블 점수', right: true, render: (r) => <b><Score v={r.ensemble_score} /></b> },
        { k: 'agreement_count', label: '강세 분석군', right: true, render: (r) => <>{num(r.agreement_count)}곳{arr(r.bearish_families).length > 0 && <small>, 약세 {arr(r.bearish_families).length}곳</small>}</> },
        { k: 'suggested_weight_pct', label: '제안 비중', right: true, render: (r) => pct(r.suggested_weight_pct, false, 1) },
        { k: 'suggested_stop_pct', label: '손절', right: true, render: (r) => pct(r.suggested_stop_pct, false, 1) },
        ...FAMILIES.map(([k, label]) => ({ k: `f_${k}`, label, right: true, get: (r: J) => (spoke(r.analysts?.[k]) ? r.analysts[k].score : null), render: (r: J) => (spoke(r.analysts?.[k]) ? <Score v={r.analysts[k].score} /> : <span className="quiet">없음</span>) })),
        { k: 'tier', label: '등급', render: (r) => <Tier t={r.tier} /> },
        { k: 'close', label: '종가' },
        { k: 'ret_1d_pct', label: '전일 대비', right: true, render: (r) => <span className={tone(r.ret_1d_pct)}>{pct(r.ret_1d_pct, true)}</span> },
        { k: 'ret_20d_pct', label: '20일', right: true, render: (r) => <span className={tone(r.ret_20d_pct)}>{pct(r.ret_20d_pct, true, 1)}</span> },
      ]}
      caption="앙상블 순위"
    />
  );
}

/** First rows of the ranking, for the home page. */
export function EnsembleBrief({ file, m }: { file: J; m: string }) {
  const { stocks } = useStocks(true);
  return (
    <table className="brief">
      <thead><tr><th>기업</th><th className="r">앙상블</th><th className="r roomy">강세 분석군</th><th className="r">비중</th><th className="r">손절</th><th className="r">현재가</th></tr></thead>
      <tbody>
        {rankingOf(file, m).slice(0, 5).map((r) => {
          const s = stocks.get(codeOf(r.symbol));
          return (
            <tr key={r.symbol}>
              <th><a href={stockHref(r.symbol)}>{s?.name ?? r.name_kr}</a></th>
              <td className="r"><Score v={r.ensemble_score} /></td>
              <td className="r roomy">{num(r.agreement_count)}곳</td>
              <td className="r">{pct(r.suggested_weight_pct, false, 1)}</td>
              <td className="r">{pct(r.suggested_stop_pct, false, 1)}</td>
              <td className="r">{money(s?.last ?? r.close, m === 'kr' ? 'KRW' : 'USD')} <span className={tone(s?.change)}>{pct(s?.change, true)}</span></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function Views({ rows, first, who }: { rows: { id: string; name: J; v: J; weight?: J }[]; first: string; who?: (id: string) => string | undefined }) {
  const weighted = rows.some((r) => typeof r.weight === 'number');
  return (
    <div className="scroll">
      <table className="views">
        <thead><tr><th>{first}</th>{weighted && <th className="r">반영 비율</th>}<th>의견</th><th className="r">점수</th><th className="r">확신</th><th>근거</th></tr></thead>
        <tbody>
          {rows.map(({ id, name, v, weight }) => {
            const on = spoke(v);
            const to = who?.(id);
            return (
              <tr key={id}>
                <th>{to ? <a href={to}>{name}</a> : name}</th>
                {weighted && <td className="r">{typeof weight === 'number' ? pct(weight * 100, false, 0) : '-'}</td>}
                <td className={on ? viewTone(v.signal) : 'quiet'}>{on ? viewText(v.signal) : '의견 없음'}</td>
                <td className="r">{on ? <Score v={v.score} /> : '-'}</td>
                <td className="r">{on && typeof v.confidence === 'number' ? pct(v.confidence * 100, false, 0) : '-'}</td>
                <td className="why">{plainReason(v.reason_kr) || '-'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Every analyst on one company: the five families, the eight investors, and what they add up to. */
export function CompanyViews({ code, market }: { code: string; market: string }) {
  const file = useAnalysts();
  const { league, stocks } = useStocks(true);
  if (isMissing(file)) return <Empty>애널리스트 자료가 아직 없습니다.</Empty>;
  return (
    <WithFile file="analysts.json" s={file}>
      {(d) => {
        const M = obj(d.markets?.[market]);
        const list = rankingOf(d, market);
        const r = list.find((x) => codeOf(x.symbol) === code);
        const where = market === 'kr' ? '한국' : '미국';
        if (!r)
          return <Empty>{list.length ? `애널리스트별 의견은 앙상블 상위 기업만 공개됩니다. ${stocks.get(code)?.name ?? code}은(는) ${where} 상위 ${list.length}곳에 들지 않았습니다. ` : '앙상블 순위가 아직 없습니다. '}<a href={href(['candidates'])}>오늘의 순위 보기</a></Empty>;
        const known = new Set(arr(league.data?.personas).map((p) => p?.id));
        return (
          <div className="stack">
            <dl className="stats">
              {([
                ['앙상블 점수', <Score v={r.ensemble_score} />], ['순위', `${where} ${num(r.rank)}위`], ['강세 분석군', `${num(r.agreement_count)}곳`],
                ['제안 비중', pct(r.suggested_weight_pct, false, 1)], ['손절', pct(r.suggested_stop_pct, false, 1)], ['최대 보유', r.max_hold_sessions ? `${num(r.max_hold_sessions)}세션` : '-'], ['등급', <Tier t={r.tier} />],
              ] as [string, J][]).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            </dl>
            {r.disagreement_note && <p>{plainReason(r.disagreement_note)}</p>}
            <div>
              <h3>분석군 다섯 곳</h3>
              <Views first="분석군" rows={voicesOf(r).map(([id, v]) => ({ id, name: familyName(id), v, weight: M.family_weights?.[id] }))} />
              <p className="hint">점수는 -1에서 +1 사이입니다. 기술 분석에는 T1부터 T6까지의 규칙이 한 목소리로 들어갑니다. 의견이 없는 분석군은 합산에서 빠집니다.</p>
            </div>
            {arr(r.persona_breakdown).length > 0 && (
              <div>
                <h3>투자자 {arr(r.persona_breakdown).length}명</h3>
                <Views first="투자자" rows={arr(r.persona_breakdown).map((p, i) => ({ id: String(p?.id ?? i), name: p?.name_kr ?? p?.id, v: p }))} who={(id) => (known.has(id) ? href(['league', id]) : undefined)} />
              </div>
            )}
            {voicesOf(r).some(([, v]) => Object.keys(obj(v.details)).length) && <Rest title="분석에 쓴 숫자" data={Object.fromEntries(voicesOf(r).filter(([, v]) => spoke(v) && v.details).map(([id, v]) => [id, v.details]))} shown={[]} />}
            {M.lookahead_warning && <p className="hint">{when(M.generated_at_kst)} 계산. {M.lookahead_warning}</p>}
            <p className="hint"><a href={rawHref('analysts.json', ['markets', market, 'candidates', arr(M.candidates).indexOf(r)])}>원본 데이터</a></p>
          </div>
        );
      }}
    </WithFile>
  );
}
