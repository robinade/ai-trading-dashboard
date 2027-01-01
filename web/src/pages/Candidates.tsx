import { arr, isDoc, isMissing, obj, type J } from '../lib/data';
import { rankingOf } from '../lib/ensemble';
import { money, num, pct, tone } from '../lib/format';
import { href } from '../lib/router';
import { codeOf } from '../lib/stocks';
import { Empty, Fold, MARKETS, PageHead, Section, WithFile } from '../ui/bits';
import { EnsembleBrief, EnsembleTable } from '../ui/Ensemble';
import { Doc } from '../ui/Markdown';
import { stockHref, useAnalysts, useNames, useStocks, useStocksFile } from '../ui/names';
import { Table } from '../ui/Table';
import { RuleTiers, Tier, TierPolicy } from '../ui/Tiers';
import { Rest } from '../ui/Value';

export function Candidates() {
  const file = useStocksFile();
  const views = useAnalysts();
  return (
    <>
      <PageHead title="오늘의 후보">분석군 다섯 곳의 점수를 합친 순위입니다. 그 아래에 백테스트를 통과한 규칙이 고른 기업이 있습니다. 모두 가상이며 투자 조언이 아닙니다.</PageHead>
      {isMissing(views) ? <Empty>애널리스트 앙상블 순위가 아직 없어 규칙이 고른 후보부터 보여 줍니다.</Empty> : (
        <WithFile file="analysts.json" s={views}>
          {(d) => (
            <>
              {MARKETS.map(([m, t]) => <Ensemble key={m} d={d} m={m} title={t} />)}
            </>
          )}
        </WithFile>
      )}
      <WithFile file="stocks.json" s={file}>
        {(d) => (
          <>
            {MARKETS.map(([m, t]) => <Market key={m} d={d} m={m} title={t} />)}
            {MARKETS.map(([m, t]) => (
              <Section key={m} title={`${t} 규칙 등급`} aside={<a href={href(['backtests'], { m })}>백테스트</a>} data={d.markets?.[m]?.rule_tiers}>
                <RuleTiers file={d} m={m} />
              </Section>
            ))}
            <Section title="등급이 뜻하는 것" data={d.policy}><TierPolicy file={d} /></Section>
          </>
        )}
      </WithFile>
      {views.status === 'ready' && <Method d={obj(views.data)} />}
    </>
  );
}

function Ensemble({ d, m, title }: { d: J; m: string; title: string }) {
  const M = obj(d.markets?.[m]);
  const size = obj(M.probation_sizing ?? d.config?.probation_sizing);
  const list = rankingOf(d, m);
  return (
    <Section title={`${title} 앙상블 순위`} aside={<span>신호일 {M.signal_date ?? '-'}</span>} data={M}>
      {M.qualified_count !== undefined && (
        <p className="lede">
          거래대금이 충분한 {num(M.liquidity?.liquidity_passed)}곳을 평가해 {num(M.qualified_count)}곳이 조건을 채웠고, 상위 {list.length}곳을 싣습니다. 한 종목은 자산의 {num(size.max_position_pct_of_equity)}%, 모두 합쳐 {num(size.max_total_probation_pct_of_equity)}%까지입니다.
        </p>
      )}
      <EnsembleTable file={d} m={m} />
      {M.lookahead_warning && <p className="hint">{M.lookahead_warning}</p>}
      <Rest title="분석군별 의견 수와 자료 범위" data={M} shown={['market', 'signal_date', 'candidates', 'lookahead_warning', 'evaluation_mode', 'qualified_count', 'probation_sizing']} />
    </Section>
  );
}

function Method({ d }: { d: J }) {
  return (
    <Section title="순위를 만든 방법과 기록" data={d}>
      <h3>전진 검증 기록</h3>
      <p className="lede">재무 자료는 오늘 값만 있어 과거 성과를 말할 수 없습니다. 그래서 날마다 추천을 적어 두고 지수와 비교합니다.</p>
      <div className="split">
        {MARKETS.map(([m, t]) => <div key={m}><h3>{t}</h3><Table rows={arr(d.forward_picks?.[m])} cols={['signal_date', 'rank', 'symbol', 'ensemble_score', 'suggested_weight_pct', 'suggested_stop_pct', 'close']} hide={['market', 'name_kr', 'bullish_families', 'tier', 'recorded_at_kst', 'agreement_count', 'ensemble_confidence']} ctx={{ cur: m === 'kr' ? 'KRW' : 'USD' }} sort={['signal_date', -1]} page={5} caption={`${t} 추천 기록`} /></div>)}
      </div>
      {isDoc(d.brief) && <Fold title="회의 브리핑"><Doc doc={d.brief} file="analysts.json" at={['brief']} /></Fold>}
      {isDoc(d.readme) && <Fold title="설계 문서"><Doc doc={d.readme} file="analysts.json" at={['readme']} /></Fold>}
      <Rest data={d} shown={['available', 'markets', 'brief', 'readme', 'forward_picks']} />
    </Section>
  );
}

function Market({ d, m, title }: { d: J; m: string; title: string }) {
  const { stocks } = useStocks(true);
  const t = obj(d.markets?.[m]?.tier_candidates);
  const list = arr(t.candidates);
  const cur = m === 'kr' ? 'KRW' : 'USD';
  const basket = arr(t.daily_basket);
  return (
    <Section title={`${title} 규칙이 고른 기업 ${list.length}곳`} aside={<span>신호일 {t.signal_date ?? '-'}</span>} data={t}>
      {basket.length > 0 && (
        <p className="lede">
          오늘의 바구니는 {basket.length}곳이고 모두 합쳐 자산의 {num(t.probation_basket_exposure_pct_of_equity)}%까지입니다. 여러 규칙이 함께 고른 기업부터, 그다음은 홀드아웃 수익이 높은 규칙 순으로 담습니다.
        </p>
      )}
      {list.length ? (
        <Table
          rows={list}
          ctx={{ cur }}
          hide={['name_kr', 'tier_ko', 'rule_count', 'max_position_basis']}
          cols={[
            { k: 'rank', label: '순위' },
            { k: 'symbol', label: '기업', get: (r) => r.name_kr ?? r.symbol, render: (r) => <span className="co"><a href={stockHref(r.symbol)}><b>{stocks.get(codeOf(r.symbol))?.name ?? r.name_kr ?? r.symbol}</b></a> <small>{codeOf(r.symbol)}</small></span> },
            { k: 'tier', label: '등급', render: (r) => <Tier t={r.tier} /> },
            { k: 'in_daily_basket', label: '바구니', render: (r) => (r.in_daily_basket ? '담음' : <span className="quiet">대기</span>) },
            { k: 'rules', label: '고른 규칙', render: (r) => arr(r.rules).join(', ') },
            { k: 'max_position_pct', label: '최대 비중', right: true, render: (r) => pct(r.max_position_pct, false, 0) },
            { k: 'stop_pct', label: '손절', right: true, render: (r) => pct(r.stop_pct, false, 0) },
            { k: 'close', label: '종가' },
            'day_change_pct',
            ...[['ret_3d_pct', '3일'], ['ret_10d_pct', '10일'], ['ret_20d_pct', '20일'], ['benchmark_ret_20d_pct', '지수 20일'], ['close_vs_sma20_pct', '20일선 대비'], ['close_vs_sma200_pct', '200일선 대비']].map(([k, label]) => ({ k, label, right: true, render: (r: J) => <span className={tone(r[k])}>{pct(r[k], true, 1)}</span> })),
          ]}
          sort={['rank', 1]}
          caption={`${title} 후보`}
        />
      ) : <Empty>오늘 조건을 만족한 기업이 없습니다.</Empty>}
      <Rest data={t} shown={['signal_date', 'candidates', 'daily_basket', 'probation_basket_exposure_pct_of_equity', 'rules', 'limits', 'tiers']} />
    </Section>
  );
}

/** Ensemble leaders per market for the home page, or the rule picks while there is no ensemble. */
export function CandidateBrief() {
  const file = useStocksFile();
  const views = useAnalysts();
  const names = useNames();
  const none = views.status === 'error';
  if (none && file.status === 'error') return null;
  return (
    <Section title="오늘의 후보" aside={<a href={href(['candidates'])}>전체 순위와 규칙 등급</a>}>
      <WithFile file={none ? 'stocks.json' : 'analysts.json'} s={none ? file : views}>
        {(d) => (
          <div className="split">
            {MARKETS.map(([m, t]) => {
              const picks = obj(file.data?.markets?.[m]?.tier_candidates);
              const ranked = !none && rankingOf(d, m).length > 0;
              const basket = arr(picks.daily_basket);
              return (
                <div key={m}>
                  <h3>{t} <small>{(ranked ? d.markets[m].signal_date : picks.signal_date) ?? ''}</small></h3>
                  {ranked ? <EnsembleBrief file={d} m={m} /> : <RuleBrief list={arr(picks.candidates)} m={m} />}
                  {ranked && basket.length > 0 && <p className="hint">규칙이 고른 바구니: {basket.map((c, i) => <span key={c}>{i > 0 && ', '}<a href={stockHref(c)}>{names(c).replace(/ \([^()]*\)$/, '')}</a></span>)}</p>}
                </div>
              );
            })}
          </div>
        )}
      </WithFile>
    </Section>
  );
}

function RuleBrief({ list, m }: { list: J[]; m: string }) {
  const { stocks } = useStocks(true);
  if (!list.length) return <Empty>오늘 조건을 만족한 기업이 없습니다.</Empty>;
  return (
    <table className="brief">
      <thead><tr><th>기업</th><th>등급</th><th className="r">최대 비중</th><th className="r">손절</th><th className="r">현재가</th></tr></thead>
      <tbody>
        {list.slice(0, 5).map((r: J) => {
          const s = stocks.get(codeOf(r.symbol));
          return (
            <tr key={r.symbol}>
              <th><a href={stockHref(r.symbol)}>{s?.name ?? r.name_kr}</a></th>
              <td><Tier t={r.tier} /> <small>{arr(r.rules).join(', ')}</small></td>
              <td className="r">{pct(r.max_position_pct, false, 0)}</td>
              <td className="r">{pct(r.stop_pct, false, 0)}</td>
              <td className="r">{money(s?.last ?? r.close, m === 'kr' ? 'KRW' : 'USD')} <span className={tone(s?.change)}>{pct(s?.change, true)}</span></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

/** Tier, size and stop of one company, with the measurements behind it. */
export function CompanyTier({ code, market, file }: { code: string; market: string; file: J }) {
  const { stocks } = useStocks(true);
  const s = stocks.get(code);
  const rec = arr(file?.markets?.[market]?.tier_candidates?.candidates).find((r) => codeOf(r?.symbol) === code);
  const t = { ...obj(rec), ...obj(s?.tier) };
  const near = s?.near.filter((x) => !s.signals.some((g) => g.seat === x.seat)) ?? [];
  if (!t.tier && !s?.signals.length && !near.length) return <Empty>오늘 이 기업을 고른 규칙이 없어 등급이 없습니다.</Empty>;
  const shown = ['tier', 'tier_ko', 'rank', 'rules', 'rule_count', 'max_position_pct', 'max_position_basis', 'stop_pct', 'in_daily_basket', 'symbol', 'name_kr'];
  return (
    <div className="stack tight">
      {t.tier ? (
        <>
          <p><Tier t={t.tier} /> {market === 'kr' ? '한국' : '미국'} 후보 {num(t.rank)}위, 자산의 {pct(t.max_position_pct, false, 0)}까지, 손절 {pct(t.stop_pct, false, 0)}. {t.in_daily_basket ? '오늘의 바구니에 들어 있습니다.' : '오늘의 바구니에는 들지 못했습니다.'}</p>
          <dl className="stats">
            {[['ret_3d_pct', '3일 수익률'], ['ret_10d_pct', '10일 수익률'], ['ret_20d_pct', '20일 수익률'], ['close_vs_sma200_pct', '200일선 대비']].filter(([k]) => t[k] !== undefined).map(([k, l]) => <div key={k}><dt>{l}</dt><dd className={tone(t[k])}>{pct(t[k], true, 1)}</dd></div>)}
          </dl>
        </>
      ) : <p>후보 등급은 없습니다.</p>}
      {!!s?.signals.length && <p>오늘 고른 규칙: {s.signals.map((g) => g.seat).join(', ')}</p>}
      {near.length > 0 && <p>고르지는 않았지만 상위에 둔 규칙: {near.map((x) => `${x.seat} ${x.rank}위`).join(', ')}</p>}
      <Rest data={rec} shown={[...shown, 'ret_3d_pct', 'ret_10d_pct', 'ret_20d_pct', 'close_vs_sma200_pct']} />
    </div>
  );
}
