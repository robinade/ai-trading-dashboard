# AI 트레이딩 대시보드 데이터 스키마

스키마 버전: **1**. 모든 자료는 가상 모의투자 연구용이며 투자 조언이 아닙니다.

- 기본 URL: \`https://raw.githubusercontent.com/robinade/ai-trading-dashboard/main/data/\`
- 시작점: \`index.json\`. 모든 파일은 UTF-8 JSON이며 한국어를 그대로 저장합니다.
- 시장 키: \`us\`(미국, USD, 시작 자본 100,000), \`kr\`(한국, KRW, 시작 자본 100,000,000). 아래 \`M\`은 \`us\` 또는 \`kr\`입니다.
- 날짜는 \`YYYY-MM-DD\`. 생성 시각은 한국 시간(\`+09:00\`)입니다. 시간대가 없는 원본 시각은 대부분 KST이나 원본을 그대로 보존합니다.
- \`_pct\` 필드는 백분율입니다. 예: \`1.5\` = 1.5%. 예외는 따로 적습니다.
- 낙폭은 **양수**입니다. \`4.0\`은 고점 대비 4% 하락입니다.
- 금액은 해당 시장의 통화입니다. 한국 종목 코드는 문자열로 유지합니다(\`069500\`, \`069500.KS\`).
- \`null\`은 값이 없거나 아직 생성되지 않은 자료입니다. 없는 항목을 만들어내지 않습니다.
- CSV의 빈 칸은 \`null\`, 숫자 칸은 숫자로 변환합니다. CSV의 \`actions\`처럼 JSON으로 저장된 칸은 배열/객체로 변환합니다.
- 데이터를 줄이거나 샘플링하지 않습니다. 원본에 열이 추가되면 그 열도 그대로 포함될 수 있으므로 프런트엔드는 알 수 없는 필드를 허용해야 합니다.
- HTML/Markdown을 렌더링할 때는 뉴스와 문서의 외부 내용을 정제(sanitize)하세요.

| 파일 | 내용 |
|---|---|
| index.json | 파일 목록, 크기, 체크섬 |
| meta.json | 생성 시각, 기준일, 원천 상태 |
| accounts.json | T5 기준 계좌와 팀 계좌 |
| signals.json | T1~T6 신호 |
| decisions.json | 결정과 체결 |
| meetings.json | 회의 자료 이력 |
| league.json | 투자자 페르소나 리그 |
| learning.json | 학습과 연구 |
| live.json | 실시간 시세와 뉴스 |
| backtests.json | T1~T6 백테스트 전체 파일. **로컬 전용이며 새로 게시하지 않음** |
| backtests/index.json | **공개 사이트가 읽는** 백테스트 분할 파일 색인 |
| backtests/*.json | 백테스트 분할 파일. 각 1,800,000바이트 이하 |
| team.json | 봇, 운영 규칙, 스킬 |
| docs.json | 문서 전문 |
| extras.json | 추가 데이터 |
| stocks.json | 개별 종목 전체(미국 S&P 500+나스닥100 518개, 한국 KOSPI 200+KOSDAQ 150 350개) 최신 현황 |
| stocks_history.json | 신호가 났거나 페르소나가 보유·거래했거나 상승·하락 상위인 개별 종목의 최근 120세션 일봉 |
| analysts.json | 멀티 애널리스트 앙상블(기술·펀더멘털·밸류에이션·페르소나·뉴스)의 미국·한국 상위 후보, 커버리지, 수습 티어 한도, 회의 브리핑 |
| brain.json | 팀 뇌(brain/) 기억 저장소: 목록, 사용법, 노트 전체, 검토 대기 초안, 검사 결과. 1,800,000바이트 이하 |

## 공통 형식

### Document (문서)
| 필드 | 설명 |
|---|---|
| path | 프로젝트 기준 원본/보관 경로 |
| title | 첫 번째 Markdown 제목 또는 파일명 |
| modified_at | 수정 시각(KST) |
| markdown | Markdown 전문 |
| tables | (일부 문서) Markdown 표 배열. 각 표는 \`heading\`(직전 제목), \`columns\`(열 이름), \`rows\`(열 이름 → 셀 문자열) |
| sections | (일부 문서) Markdown 구역 배열. 각 구역은 \`heading\`, \`level\`(1~6, 머리말은 0), \`markdown\` |

### Archive (보관 문서)
Document에 다음 두 필드가 추가됩니다.
- \`date\`: 보관 날짜. 기본값은 원본 파일의 KST 수정일입니다.
- \`previous_versions\`: 같은 날 내용이 바뀌기 전의 이전 Document 배열.

### Equity curve
\`[{ "date": "2026-12-30", "equity": 100000.0 }]\`. 날짜 오름차순입니다.

### 일별 기록 (daily)
원본 일별 CSV 행 전체입니다.
- 공통: \`date\` 날짜, \`cash\` 현금, \`equity\` 종가 기준 평가액.
- T5/팀: \`session\` 세션 번호, \`position\` 보유 종목, \`shares\` 수량, \`close\` 종가, \`cumulative_return_pct\` 누적 수익률, \`peak_equity\` 최고 평가액, \`drawdown_pct\` 낙폭, \`t5_signal\` T5 신호, \`actions\` 행동 배열, \`pending_action\`/\`pending_symbol\` 다음 세션 예정 행동과 종목, \`closed_trades\` 청산 수, \`recorded_at_kst\` 기록 시각.
- 백테스트 T1~T6: \`date\`, \`session\`, \`cash\`, \`position\`, \`equity\`.
- 리그: \`positions\` 쉼표로 구분한 보유 종목, \`n_positions\` 종목 수, \`drawdown_pct\`. 리그의 일일 모의계좌에는 \`cumulative_return_pct\`, \`peak_equity\`, \`pending_summary\`(예정 주문 요약), \`closed_trades\`, \`recorded_at_kst\`도 있습니다.

### 원장 (ledger)
**일일 모의 체결**: 행 하나가 체결 한 건입니다.
- \`fill_id\` 체결 ID, \`trade_no\` 거래 번호(T5), \`date\` 체결일, \`side\` BUY/SELL, \`symbol\` 종목, \`signal_date\` 신호일.
- \`price\` 체결가, \`shares\` 수량, \`fee\` 수수료·슬리피지, \`cash_change\` 현금 증감, \`cash_after\` 체결 후 현금, \`stop\` 손절가, \`reason\` 사유.
- \`entry_date\`, \`entry_price\` 진입일·진입가, \`gross_pnl\` 비용 전 손익, \`net_pnl\` 순손익, \`net_return_on_cost\` 비용 대비 순수익률(소수, 0.04=4%), \`recorded_at_kst\` 기록 시각.

**백테스트 거래**: 행 하나가 완료된 거래 한 건입니다.
- \`trade_no\`, \`symbol\`, \`signal_date\`, \`entry_date\`, \`entry_price\`, \`shares\`, \`entry_fee\`, \`stop\`.
- \`exit_date\`, \`exit_price\`, \`exit_reason\`, \`exit_fee\`: 청산일, 청산가, 청산 사유, 청산 비용.
- \`gross_pnl\`, \`net_pnl\`, \`net_return_on_cost\`, (리그) \`hold_sessions\` 보유 세션 수.

### Account (정규화 계좌)
| 필드 | 설명 |
|---|---|
| initialized | 계좌 상태 파일이 있으면 true. false이면 값을 추정하지 않습니다. |
| market, currency | 시장, 통화 |
| note | 계좌가 없을 때의 안내, 있으면 null |
| state | 원본 state JSON 전체. 없으면 null |
| as_of | 계좌의 마지막 처리 날짜 |
| initial_capital | 시작 자본 |
| equity, cash | 현재 평가액, 현금 |
| cash_pct | 평가액 대비 현금 비율(%). 초기화된 계좌에만 있음 |
| positions | 보유 포지션 배열. 원본 필드에 아래 평가 필드를 추가 |
| pending | 다음 세션 예정 주문. T5는 \`{action, symbol, signal_date}\`, 리그는 주문 배열(\`type\`: BUY/SELL/REBALANCE 등, \`symbol\`, \`score\`, \`target_weights\` 등) |
| equity_curve | Equity curve |
| daily | 일별 기록 전체 |
| ledger | 원장 전체 |
| returns | 수익 지표. 초기화되지 않으면 null |
| drawdown | 낙폭 지표. 초기화되지 않으면 null |

\`state\`의 주요 필드:
- T5: \`version\`, \`market\`, \`strategy\`, \`hypothetical\`, \`currency\`, \`initial_capital\`, \`cost_per_side\`(편도 비용, 소수), \`created_at_kst\`, \`start_date\`, \`last_date\`, \`session\`, \`cash\`, \`position\`, \`peak_equity\`, \`equity\`, \`entries\`(진입 수), \`closed_trades\`, \`next_signal\`, \`last_signals\`, \`last_actions\`, \`sessions\`(처리 날짜), \`pending\`, \`row_counts\`.
- 리그: \`market\`, \`persona\`, \`name_kr\`, \`currency\`, \`starting_capital\`, \`cash\`, \`peak_equity\`, \`current_dd\`(소수), \`equity\`, \`positions\`(종목 → 포지션), \`pending_orders\`, \`last_processed_date\`, \`sessions_processed\`, \`closed_trades\`, \`fill_counter\`, \`last_exit_session\`, \`last_rebalance_session\`, \`initialized_at_kst\`, \`uses_live_fundamentals\`.

포지션 원본 필드: \`symbol\`, \`trade_no\`, \`elapsed\`(진입 후 경과 세션), \`entry_date\`, \`entry_session\`, \`signal_date\`, \`entry_price\`, \`shares\`, \`entry_fee\`, \`cost_basis\`, \`stop\` 등.
추가 평가 필드: \`last_close\`(저장된 최신 일봉 종가), \`last_close_date\`, \`market_value\`(수량×종가), \`unrealized_pnl\`(진입 수수료를 뺀 평가손익), \`weight_pct\`(평가액 대비 %).

\`returns\`:
- \`net_profit\`: 현재 평가액 − 시작 자본.
- \`cumulative_return_pct\`: 누적 수익률.
- \`last_session_return_pct\`: 마지막 두 일별 기록 사이의 수익률. 기록이 2개 미만이면 null.
- \`realized_pnl\`: 원장의 \`net_pnl\` 합계.
- \`fees\`: 원장의 수수료 합계.
- \`ledger_rows\`: 원장 행 수.
- \`closed_trades\`: 청산 거래 수.
- \`winning_ledger_rows\`, \`win_rate_pct\`: 수익 청산 행 수와 승률. 청산이 없으면 승률은 null.

\`drawdown\`: \`current_pct\` 현재 낙폭, \`max_pct\` 최대낙폭, \`peak_equity\` 최고 평가액, \`curve\` \`[{date, drawdown_pct}]\`.

### DataMeta
가격 데이터의 원본 메타데이터: \`market\`, \`source\`, \`retrieved_at_kst\`, \`adjustment\`(가격 조정 방식), \`completed_cutoff_exchange_local\`(거래소 현지 기준 완료일), \`sessions\`(세션 수), \`first_session\`, \`last_session\`, \`session_201\`, \`session_900\`, \`session_901\`, \`session_1200\`(구간 경계), \`symbols\`, \`benchmark\`, \`splits_in_window\`, \`notes\`, \`rows\`. 리그에는 \`etfs\`, \`stocks\`, \`excluded_bench_dates\`, \`replacements\`도 있습니다.

### 백테스트 성과 (Result)
| 필드 | 설명 |
|---|---|
| seat / persona | 전략 ID(T1~T6) 또는 페르소나 ID |
| strategy / name_kr, name_en, style | 전략 또는 페르소나 이름과 유형 |
| window | \`qualification\`(예선) 또는 \`holdout\`(미공개 검증) |
| baseline_net, baseline_profit_pct | 기본 비용 순이익, 수익률 |
| largest_winner_net, largest_winner_pct, largest_winner_trade | 최대 단일 수익 거래의 금액, 비율, 거래 정보(\`trade_no\`, \`symbol\`, \`exit_date\`, \`net_pnl\`) |
| adjusted_net, adjusted_profit_pct | 최대 단일 수익 거래를 제외한 이익과 수익률 |
| stressed_net, stressed_profit_pct | 비용 3배 순이익과 수익률 |
| baseline_max_dd_pct, stressed_max_dd_pct | 기본·스트레스 최대낙폭 |
| baseline_trades, stressed_trades | 거래 수 |
| baseline_fees, stressed_fees, baseline_gross | 수수료, 기본 비용 전 손익 |
| ending_cash | 종료 현금(T1~T6) |
| signal_rows, cash_signals | 신호 수, 현금 신호 수(T1~T6) |
| status | \`SURVIVED\`, \`FIRED\`, \`INSUFFICIENT EVIDENCE\` |
| failed_conditions | 탈락 사유 문자열 배열 |
| provisional_rank | 예선 잠정 순위(일부) |
| avg_hold_sessions, win_rate_pct, sharpe, sortino | 리그 추가 지표: 평균 보유 세션, 승률, 샤프, 소르티노 |
| positive_months, total_months, monthly_consistency_pct | 리그 추가 지표: 수익 월 수, 전체 월 수, 수익 월 비율 |

## index.json
- \`schema_version\`, \`generated_at\`, \`timezone\`, \`raw_base_url\`, \`encoding\`.
- \`files\`: 파일 배열. \`path\`(data 폴더 기준 파일명), \`url\`, \`bytes\`(UTF-8 바이트 수), \`sha256\`(index.json 자신은 null), \`description\`, \`schema\`(최상위 필드 → JSON 타입).
- \`schema_document\`: 이 문서의 \`path\`, \`repo_paths\`, \`url\`, \`bytes\`, \`sha256\`.
- files[].publish: false이면 로컬 전용 파일이므로 게시하지 않습니다. public_index는 공개 사이트가 대신 읽을 색인입니다.
- \`total_bytes\`: index.json을 포함한 모든 JSON의 합계. 로컬 backtests.json과 동일한 내용의 분할 파일이 모두 포함됩니다.
- \`conventions\`: \`markets\`, \`dates\`, \`units\`, \`drawdown\`, \`null\`, \`downsampled\` 설명.

## meta.json
- \`schema_version\`, \`project\`, \`generated_at\`, \`generated_at_display\`("YYYY-MM-DD HH:MM KST"), \`timezone\`.
- \`hypothetical\`: 항상 true. \`disclaimer\`: 안내 문구.
- \`markets.M\`: \`name\`, \`currency\`, \`symbols\`, \`benchmark\`, \`capital\`, \`cost_base\`, \`cost_stress\`(비용은 소수 비율).
- \`data_dates.M\`: \`t5_account\`, \`team_account\`, \`signals\`, \`benchmark\`(벤치마크 종목), \`benchmark_close_date\`, \`league\`.
- \`sources\`: 원천별 상태. 키는 \`yahoo_etf\`, \`league\`, \`toss\`, \`mockinvest\`, \`newsboy\`, \`live_context\`, \`team_account\`, \`research\`.
  - \`status\`: \`ok\`, \`partial\`(일부 오류), \`error\`, \`missing\`, \`not_initialized\`.
  - \`updated_at\`: 갱신 시각.
  - \`description\`: 설명(일부).
  - 실시간 원천: \`path\`, \`stale\`(36시간 넘게 지났으면 true), \`errors\`.
- \`raw_base_url\`, \`downsampled\`(false).
- \`warnings\`: 내보내기 경고 문자열 배열.
- \`redactions\`: 공개 게시 전에 일부를 가린 파일. \`path\`, \`reason\`. 문서에 기록된 IP 주소는 \`[IP 비공개]\`로 바뀝니다.
- \`source_files\`: 읽은 원본 파일 목록. \`path\`, \`bytes\`, \`modified_at\`, \`status\`(\`ok\` 또는 \`partial\`).
- \`excluded_files\`: 제외한 파일과 이유. \`path\`, \`reason\`.
- \`excluded_directories\`: 제외한 폴더. \`path\`, \`reason\`.

## accounts.json
- \`t5\`: T5 기준 계좌. \`team\`: 팀 계좌.
  - \`id\`, \`name\`, \`description\`, \`markets.M\`: Account.
- \`latest_run\`: 마지막 일일 실행 원본. \`run_at_kst\`, \`hypothetical\`, \`report_ko\`(한국어 보고), \`markets.M\`.
  - \`markets.M\`: \`ok\`, \`market\`, \`currency\`, \`status\`, \`data_date\`, \`verification\`(데이터 검증: 거래소 시간대, 완료 기준일, 완전한 종목 수, 제외된 미완료 날짜 등), \`t5_signal\`, \`signals\`, \`actions\`, \`processed_sessions\`, \`new_fills\`, \`cash\`, \`position\`, \`equity\`, \`cumulative_return_pct\`, \`entries\`, \`closed_trades\`, \`pending\`, \`warnings\`.
- \`comparison.M\`: \`t5_cumulative_return_pct\`, \`team_cumulative_return_pct\`, \`team_minus_t5_pct_points\`(팀 − T5, %p).

## signals.json
신호는 완료된 일봉으로 계산하며 다음 세션 시가의 진입 후보입니다. \`CASH\`는 진입 후보 없음입니다.
- \`strategies\`: \`[{id, name, description}]\`, T1~T6.
- \`markets.M.as_of\`: 해당 시장의 최신 신호 날짜.
- \`markets.M.strategies.T1\` … \`T6\`:
  - \`id\`, \`name\`.
  - \`latest\`: 모든 원천 중 가장 최근 신호. \`date\`, \`recorded_at\`, \`pick\`, \`score\`, \`source\`. 점수는 같은 날짜·같은 종목의 기록에서 보완할 수 있습니다.
  - \`history.signals_log\`: 신호 생성기의 전체 기록. \`generated_at_kst\`, \`signal_date\`, \`seat\`, \`pick\`, \`score\`. 중복 실행도 보존합니다.
  - \`history.paper\`, \`history.team\`: 각 일일 계좌가 기록한 신호. \`date\`, \`pick\`, \`recorded_at_kst\`.
  - \`history.backtest.qualification\`, \`history.backtest.holdout\`: 과거 백테스트 신호 \`[{signal_date, pick}]\`. 홀드아웃에 진출하지 못한 전략은 빈 배열입니다.
- \`markets.M.saved_latest_snapshot\`: \`signals_log/M_latest.json\` 원본. 다른 기록보다 오래됐을 수 있습니다. \`market\`, \`signal_date\`, \`source\`, \`generated_at_kst\`, \`note\`, \`signals.T1..T6\`(\`strategy\`, \`pick\`, \`score\`, \`eligible\`: 후보 종목 → 점수).
- 최신 화면에는 \`strategies.Tx.latest\`를 사용하세요.
- \`markets.M.universe\`: \`etf\` (기존 ETF 신호).
- \`markets.M.strategies.Tx.latest.universe\`: \`etf\`. \`pick_kind\`: 선택 종목이 ETF면 \`etf\`, 개별 종목이면 \`stock\`, \`CASH\`면 \`null\`. \`pick_name_kr\`: 한국어 종목명(\`CASH\`는 \`현금\`).
- \`stock_universes\` (2026-12-31 추가): 개별 종목 유니버스 신호.
  - \`policy\`: \`stocks/stock_policy.json\`. 시장별 \`adopted\`(정식 편입 규칙 → 유니버스), \`experimental\`(실험 제안만 허용), \`reason\`, \`t5_baseline_account\`.
  - \`universe_definition\`: 유니버스 이름 설명.
  - \`markets.M.broad\`, \`markets.M.broad_combined\`: \`universe\`(\`broad\` = 현재 지수 편입 개별 종목 전체: 미국 S&P 500+나스닥100, 한국 KOSPI 200+KOSDAQ 150, 유동성 필터 적용; \`broad_combined\` = 시장별 ETF 8개 + broad), \`symbol_count\`, \`symbols\`, \`symbol_names_kr\`(종목 → 한국어 이름, 미국은 한국어 이름이 없으면 영문 회사명), \`as_of\`(신호일), \`source\`.
    - \`strategies.T1..T6.latest\`: \`date\`, \`recorded_at\`, \`pick\`, \`pick_name_kr\`, \`pick_kind\`, \`score\`, \`eligible_count\`(조건 충족 종목 수), \`team_proposal_status\`(\`adopted\` / \`experimental\` / \`not_allowed\`), \`top_candidates\`(최대 5개: \`rank\`, \`symbol\`, \`name_kr\`, \`kind\`, \`sector\`, \`score\`, \`close\`, \`day_change_pct\`, \`ret_3d_pct\`, \`ret_10d_pct\`, \`ret_20d_pct\`, \`benchmark_ret_20d_pct\`, \`close_vs_sma20_pct\`, \`close_vs_sma200_pct\`, \`sma50_vs_sma200_pct\`, \`prior_20d_high\`, \`prior_10d_low\`), \`universe\`, \`source\`.
    - \`strategies.T1..T6.history\`: \`signals_log/M_stocks.csv\` 기록. \`generated_at_kst\`, \`signal_date\`, \`universe\`, \`seat\`, \`pick\`, \`score\`, \`top3\`.

## decisions.json
- \`columns\`: 결정 CSV의 원본 열.
- \`decisions\`: 결정 배열. \`index\`(0부터), \`decision_date\`, \`market\`, \`action\`(BUY/SELL/HOLD/CASH), \`symbol\`, \`weight_pct_of_cash\`(현금 대비 %), \`stop_pct\`, \`max_hold_sessions\`, \`proposer\`(제안자), \`rationale\`(근거), \`risk_verdict\`(리스크 판정), \`matched_team_execution_indices\`(\`executions.team\`의 인덱스).
- \`executions.team\`, \`executions.t5\`: 일일 모의 체결 원장에 \`account\`, \`market\`, \`currency\`를 추가한 배열.
- \`pending.t5.M\`, \`pending.team.M\`: 계좌별 예정 주문.
- \`matching_note\`: 결정과 체결을 연결한 방식. 연결은 참고용 추정입니다.

## meetings.json
- \`count\`: 보관된 날짜 수.
- \`latest\`: 가장 최근 Archive 또는 null.
- \`briefs\`: 전체 Archive 배열, 최신 날짜순.
- \`transcripts\`: 저장된 회의 대화. \`[{path, content}]\`. \`dashboard/history/transcripts/\`, \`meetings/\`, \`team/meetings/\` 등에서 읽습니다. Markdown이면 Document입니다.
- \`transcripts_available\`: 대화 기록 존재 여부. 그룹 채팅 대화는 파일로 저장되지 않으면 여기 포함되지 않습니다.
- \`note\`: 안내.

## league.json
- \`persona_count\`: 페르소나 수.
- \`personas\`:
  - \`id\`, \`name_kr\`, \`name_en\`.
  - \`rules.summary\`: 동결 규칙표의 해당 행(한국어 열 이름).
  - \`rules.config\`: 행동 파라미터. \`id\`, \`name_kr\`, \`name_en\`, \`archetype\`, \`style\`, \`size_fraction\`(1회 현금 비중, 소수), \`max_positions\`, \`min_hold_sessions\`, \`max_hold_sessions\`, \`cooldown_sessions\`, \`stop_style\`, \`stop_pct\`(소수), \`atr_n\`, \`atr_mult\`, \`atr_risk_pct\`(소수), \`trailing_pct\`(소수), \`dd_behavior\`, \`dd_trigger_pct\`(소수), \`pyramiding\`, \`pyramid_trigger_pct\`, \`rebalance_mode\`, \`rebalance_every\`, \`universe_filter\`, \`use_fundamentals_in_live\`, \`one_liner_kr\`, \`personality_kr\`.
  - \`rules.profile\`: 페르소나 설명 Document.
  - \`markets.M.account\`: Account.
  - \`markets.M.trades\`: \`account.ledger\`와 같은 일일 모의 거래 배열.
  - \`markets.M.rank\`, \`composite_score\`: 백테스트 순위와 100점 종합점수.
  - \`markets.M.status\`: 홀드아웃 상태.
  - \`markets.M.backtest\`: \`qualification\`, \`holdout\`(Result 또는 null), \`analysis_kr\`(분석), \`runs.<window>.<scenario>\`. 각 run은 \`equity_curve\`, \`daily\`, \`ledger\`. 현재 \`window=holdout\`, \`scenario=baseline\`입니다.
- \`leaderboards.M\`:
  - \`backtest\`: 백테스트 순위 전체. \`persona\`, \`name_kr\`, \`name_en\`, \`archetype\`, \`style\`, \`composite_score\`, \`qualification\`, \`holdout\`, \`rank\`, \`analysis_kr\`.
  - \`live\`: 일일 모의계좌 평가액 순위(동점은 같은 순위). \`rank\`, \`persona\`, \`name_kr\`, \`as_of\`, \`equity\`, \`cash\`, \`cumulative_return_pct\`, \`current_drawdown_pct\`, \`max_drawdown_pct\`, \`closed_trades\`, \`positions_count\`, \`backtest_status\`.
  - \`benchmarks.buy_and_hold\`: \`qualification\`, \`holdout\` 각각 \`symbol\`, \`baseline_profit_pct\`, \`max_dd_pct\`, \`sharpe\`, \`sortino\`, \`positive_months\`, \`total_months\`, \`monthly_consistency_pct\`.
  - \`benchmarks.t5_baseline\`: \`qualification\`, \`holdout\`(Result), \`composite_score\`.
  - \`windows\`: \`qualification\`, \`holdout\` 날짜 구간 [시작, 끝].
  - \`universe_count\`: 대상 종목 수.
  - \`report\`, \`report_tables\`: 순위표 Document과 표.
- \`membership.M\`: \`basis\`(판정 근거), \`survived\`, \`fired\`, \`insufficient_evidence\`, \`other\`(기타 상태 → ID 배열), \`advisors\`(일일 브리핑 기준 자문 상위 3인), \`retired\`(예약 필드, 현재 빈 배열). 실제 퇴역·입단은 \`evolution_log\`를 보세요.
- \`membership_note\`: 위 상태 설명.
- \`evolution_log\`: 진화 기록 Document(표 포함).
- \`evolution_rules\`, \`scoring_rules\`, \`rules\`: 진화·채점·동결 규칙 Document.
- \`daily_brief\`, \`weekly_review\`: 최신 Archive 또는 null.
- \`daily_brief_history\`, \`weekly_review_history\`: 그 이전 날짜의 Archive 배열, 최신순.
- \`fundamentals.M\`: 현재 재무 스냅샷. \`market\`, \`retrieved_at_kst\`, \`look_ahead_warning\`, \`symbols.<종목>\`. 종목별 필드는 \`symbol\`, \`is_etf\`, \`shortName\`, \`sector\`, \`industry\`, \`marketCap\`, \`trailingPE\`, \`forwardPE\`, \`priceToBook\`, \`returnOnEquity\`, \`debtToEquity\`, \`profitMargins\`, \`operatingMargins\`, \`revenueGrowth\`, \`earningsGrowth\`, \`dividendYield\`. 과거 백테스트용이 아닌 현재 값입니다.
- \`data_meta.M\`: DataMeta.
- \`archived\`: 퇴역 계좌 보관 파일 \`[{path, content}]\`.

## learning.json
- \`lessons\`: 팀 학습 노트 Document.
- \`rule_changes\`: 규칙 변경 Document.
- \`scorecard\`: \`columns\`, \`rows\`. 행은 \`week\`, \`trader\`, \`proposals\`, \`hits\`, \`misses\`, \`hit_rate\`.
- \`research\`:
  - \`available\`: 연구 파일이 하나라도 있으면 true.
  - \`inbox\`, \`experiments\`: 각 Document 또는 null.
  - \`attempts\`: 실험 시도 CSV 행 배열 또는 null. 열은 원본 CSV를 따릅니다.
  - \`other_files\`: 연구 폴더의 나머지 데이터. 경로 → 내용. 형식별 변환은 extras.json과 같습니다.
  - 다른 작업이 쓰는 중인 연구 파일을 해석하지 못하면 \`parse_error: true\`와 원문 \`text\`를 넣고 \`meta.json.warnings\`에 기록합니다.
- \`league_evolution_log\`: 리그 진화 기록 Document.

## live.json
- \`sources\`: \`toss\`, \`mockinvest\`, \`newsboy\`, \`live_context\`. 형식은 meta.json의 실시간 원천과 같습니다.
- \`live_context\`: 회의 자료에 붙이는 실시간 요약 Document 또는 null.
- \`toss\`: 토스증권 읽기 전용 시세 원본 또는 null.
  - \`source\`, \`fetched_at\`, \`ok\`, \`errors\`, (실패 시) \`error\`.
  - \`quotes.<종목>\`: \`symbol\`, \`group\`, \`market\`, \`name\`, \`last\`, \`currency\`, \`timestamp\`, \`prev_close\`, \`change\`, \`change_pct\`, \`error\`(일부), \`candles_1d\`(\`timestamp\`, \`open\`, \`high\`, \`low\`, \`close\`, \`volume\`).
  - \`usdkrw\`: \`baseCurrency\`, \`quoteCurrency\`, \`rate\`, \`midRate\`, \`basisPoint\`, \`rateChangeType\`, \`validFrom\`, \`validUntil\`. 원본 환율은 문자열일 수 있습니다.
- \`mockinvest\`: 모의투자 사이트 공개 피드 원본 또는 null.
  - \`source\`, \`note\`, \`fetched_at\`, \`ok\`, \`errors\`, \`as_of\`, \`usdkrw\`.
  - \`indices.<지수>\`: \`last\`, \`prev\`, \`change_pct\`.
  - \`sectors\`: 업종 → 등락률(%).
  - \`markets.KR/US\`: \`date\`, \`status\`, \`next_regular\`(다음 정규장 시간).
  - \`hot_news\`, \`news\`: \`id\`, \`time\`, \`title\`, \`summary\`, \`category\`, \`importance\`, \`importance_label\`, \`related\`, \`url\`.
  - \`market_briefs\`: \`kind\`, \`time\`, \`title\`, \`points\`, \`watch\`.
  - \`disclosures\`: \`symbol\`, \`time\`, \`kind\`, \`text\`, \`big\`(1이면 중요), \`url\`.
  - \`site_quotes.<종목>\`: \`last\`, \`prev_daily_close\`.
- \`newsboy\`: 뉴스보이 원본 또는 null.
  - \`source\`, \`fetched_at\`, \`note\`.
  - \`queries\`: \`query\`, \`dataset\`, \`published_at\`(\`start\`, \`end\`), \`total\`, \`result_ids\`.
  - \`articles\`: \`content_id\`, \`title\`, \`published_at\`, \`tags\`, \`snippet\`, \`queries\`.
- \`effective_quotes.<종목>\`: 화면 표시용 시세. 토스가 정상이고 가격이 있으면 토스, 아니면 모의투자 사이트, 둘 다 없으면 null. 한국 종목 키는 접미사 없는 6자리입니다.
  - \`symbol\`, \`name\`, \`market\`, \`currency\`, \`last\`, \`change_pct\`, \`source\`(\`toss\`, \`mockinvest\`, null), \`as_of\`.
- \`quote_source_counts\`: \`toss\`, \`mockinvest\`, \`missing\` 개수.

## backtests.json

아래는 논리적인 전체 데이터 구조입니다. 이 전체 파일은 로컬에 보관하며, **공개 사이트는 아래의 backtests/ 분할 파일을 병합해서 같은 구조를 얻습니다.**
- \`assumptions\`: 사전 동결 가정 Document.
- \`engine\`: \`MARKETS\`, \`SEATS\`, \`SEAT_NAMES\`, \`STOP_PCT\`, \`HOLD_SESSIONS\`, \`SIZE_FRACTION\`, \`MIN_TRADES\`, \`MAX_DD\`. 여기서 비율 설정은 소수입니다(0.04=4%). \`MIN_TRADES\`는 구간별 최소 거래 수입니다.
- \`markets.M\`:
  - \`market\`, \`currency\`.
  - \`report\`: 전체 보고서 Document(표와 구역 포함).
  - \`qualification\`: 예선 요약. \`market\`, \`window\`, \`sessions\`[시작, 끝], \`original_leader\`, \`survivors\`.
  - \`qualification_decisions\`: 홀드아웃 개방 전에 저장한 판정. \`market\`, \`survivors\`, \`status\`(전략 → 상태).
  - \`holdout\`: 홀드아웃 요약. \`market\`, \`window\`, \`survivors_from_qualification\`, \`final_survivors_ranked\`, \`decision\`(채용 전략 또는 \`NO HIRE\`).
  - \`survivors\`: \`qualification\`, \`holdout\`, \`hired\`.
  - \`strategies.T1..T6\`:
    - \`id\`, \`name\`, \`final_status\`, \`reached_holdout\`, \`hired\`.
    - \`windows.qualification/holdout\`: 실행된 구간만 존재.
      - \`result\`: Result.
      - \`checks\`: 탈락 검증 배열. \`id\`, \`label\`, \`value\`, \`threshold\`, \`passed\`.
      - \`scenarios.baseline/stressed\`: \`equity_curve\`, \`daily\`, \`ledger\`.
    - 이 전략의 백테스트 신호는 \`signals.json\`의 \`markets.M.strategies.Tx.history.backtest\`에 있습니다.
  - \`data_meta\`: DataMeta.
  - \`universe\`: \`etf\`. \`strategies.Tx.universe\`: \`etf\`.
- \`markets_universe\`: 시장 → \`etf\` (기존 \`markets\`는 ETF 유니버스).
- \`stock_universes\` (2026-12-31 추가): 개별 종목·혼합 유니버스 백테스트.
  - \`description\`, \`survivorship_note\`(생존 편향 설명: 현재 지수 편입 종목이라 과거 편출 종목이 없음), \`liquidity_filter\`(\`window_sessions\`=20, \`min_avg_traded_value\` 미국 2천만 달러 / 한국 30억 원, \`rule\`), \`champion\`(시장 → \`seat\`, \`universe\`, \`holdout_profit_pct\`), \`policy\`.
  - \`data_notes\`: \`M/universe\` → \`sessions\`, \`first_session\`, \`last_session\`, \`dropped_dates\`, \`qualification_trading\`, \`holdout_trading\`, \`notes\`, \`survivorship_note\`.
  - \`markets.M.broad\`, \`markets.M.broad_combined\`: \`market\`, \`universe\`, \`currency\`, \`symbols\`, \`symbol_names_kr\`, \`coverage\`(종목별 데이터 범위), \`qualification\`, \`qualification_decisions\`, \`holdout\`(요약), \`strategies.T1..T6\`.
    - \`strategies.Tx\`: \`id\`, \`name\`, \`universe\`, \`final_status\`, \`reached_holdout\`, \`survived_both\`(예선+미공개 모두 생존), \`luck_bar\`(\`n_trials\`, \`dsr\`, \`passes_luck_bar\`, \`beats_champion\`, \`promote\` 등), \`windows\`.
    - \`windows.qualification\`, \`windows.holdout\`: \`result\`(Result), \`checks\`, \`scenarios.baseline/stressed\`(\`equity_curve\`, \`ledger\`; 용량 때문에 \`daily\`는 넣지 않음), \`diagnostic_only\`.
    - 개별 종목 유니버스의 \`equity_curve\`는 열 형식입니다: \`format=columns, dates, equity\` (센트 단위 반올림). \`ledger\`도 열 형식입니다: \`format=columns, columns, rows\`.
    - \`windows.holdout_diagnostic\`: 예선에서 탈락한 전략의 미공개 구간 참고 수치. 판정에는 쓰지 않음. \`diagnostic_only\` = true.
    - \`ledger\` 행에는 \`kind\`(\`etf\`/\`stock\`)와 \`name_kr\`가 추가됩니다.
  - \`league50_side_comparison\`: 처음 시험한 리그 목록(미국 30, 한국 20) 결과 비교용. \`description\`, \`survivorship_note\`, \`champion\`, \`markets.M.stock\` / \`.combined\`(\`universe\`, \`symbol_count\`, \`qualification_survivors\`, \`holdout_survivors\`, \`seats\`: 전략별 예선·미공개 수치, 생존 여부, \`luck_bar\`). 곡선·원장은 용량 때문에 넣지 않음.

## backtests/ — 공개 사이트용 백테스트 분할 파일

**공개 사이트는 data/backtests.json 대신 data/backtests/index.json을 읽고, 거기에 나열된 분할 파일을 병합해야 합니다.** 전체 backtests.json은 로컬의 dashboard/out/data/에만 새로 생성되며 GitHub에 올리지 않습니다. 저장소에 남아 있을 수 있는 이전 data/backtests.json은 갱신되지 않으므로 사용하지 마세요. 최상위 data/index.json에서도 해당 항목에 publish: false와 public_index: "backtests/index.json"이 표시됩니다. publish가 없는 기존 파일은 공개 대상입니다.

### 읽을 위치와 색인

1. https://raw.githubusercontent.com/robinade/ai-trading-dashboard/main/data/backtests/index.json
2. 그 파일의 shards[]에 있는 모든 분할 파일을 읽습니다.
3. 아래 규칙으로 합치면 병합 결과가 기존 backtests.json과 완전히 같습니다. 이후에는 위의 backtests.json 필드 설명을 그대로 사용합니다.

backtests/index.json 필드:

| 필드 | 설명 |
|---|---|
| format | "backtest-fragments-v1" |
| generated_at | 같은 내보내기의 생성 시각. 최상위 data/index.json의 generated_at과 동일 |
| path_base | "data/". 모든 path는 저장소의 data/ 폴더 기준 |
| source | 원본 전체 파일의 path(backtests.json), bytes, sha256 |
| max_shard_bytes | 파일당 최대 크기, **1,800,000바이트**. 분할 색인도 이 제한을 따름 |
| shard_count, total_shard_bytes | 분할 파일 개수와 크기 합계(분할 색인 자체는 제외) |
| shards | 병합 순서대로 정렬된 분할 파일 배열 |

각 shards[] 항목:

- path: data/ 기준 경로. 예: backtests/us-etf-01.json. URL은 raw 기본 URL + path입니다.
- repo_path: GitHub 저장소 기준 경로. 예: data/backtests/us-etf-01.json.
- url: 전체 raw URL.
- bytes: UTF-8 바이트 수. sha256: 해당 분할 파일의 SHA-256.
- market: us, kr, 공통 자료는 null.
- section: etf(markets.M), stocks(stock_universes.markets.M), common(그 밖의 공통 자료와 컨테이너 정의).
- part, parts: 같은 시장·구역 안에서의 순번(1부터)과 전체 개수.
- description: 한국어 설명.
- contains: 그 파일에 들어 있는 조각의 목록. path(원본 데이터 안의 위치), kind(조각 종류), 그리고 선택적으로 keys(객체 값의 키 목록) 또는 items(배열·문자열 등의 길이).

현재 이름 규칙은 common-01.json, us-etf-01.json, kr-etf-01.json, us-stocks-01.json, kr-stocks-01.json 등입니다. **파일 이름이나 개수를 고정해서 사용하지 말고 항상 색인을 읽으세요.** 데이터가 커지면 자동으로 더 나뉘며, 이전 내보내기의 분할 파일이 저장소에 남아 있어도 현재 색인에 없으면 무시합니다.

### 분할 파일 형식

각 분할 파일:

~~~json
{
  "format": "backtest-fragments-v1",
  "source_sha256": "<backtests/index.json의 source.sha256>",
  "fragments": [
    {"kind": "object", "path": []},
    {"kind": "value", "path": ["engine"], "value": {"원래 키": "원래 값"}}
  ]
}
~~~

path는 원본 backtests.json에서의 위치입니다. 문자열은 객체 키, 숫자는 배열 인덱스이며 []는 전체 루트입니다.

| kind | 병합 동작 |
|---|---|
| object | path에 빈 객체 {} 생성 |
| array | path에 빈 배열 [] 생성 |
| string | path에 빈 문자열 "" 생성 |
| value | path에 value 전체를 넣음 |
| append | path의 배열 끝에 value 배열의 원소를 이어 붙이거나, path의 문자열 끝에 value 문자열을 이어 붙임 |

부모 컨테이너는 항상 자식보다 먼저 나옵니다. common 조각이 앞에 오는 이유입니다. 일반 JSON 객체를 그대로 합치는 형식이 아니므로 아래 병합 규칙을 사용하세요.

### 사이트용 병합 예제 (JavaScript)

~~~javascript
const BASE = "https://raw.githubusercontent.com/robinade/ai-trading-dashboard/main/data/";

async function loadBacktests() {
  async function getBytes(url) {
    const r = await fetch(url, { cache: "no-cache" });
    if (!r.ok) throw new Error("Could not load " + url + ": " + r.status);
    return await r.arrayBuffer();
  }
  function parse(bytes) {
    return JSON.parse(new TextDecoder("utf-8").decode(bytes));
  }
  const manifest = parse(await getBytes(BASE + "backtests/index.json"));
  if (manifest.format !== "backtest-fragments-v1") throw new Error("Unknown backtest format");

  const shards = await Promise.all(manifest.shards.map(async (entry) => {
    const bytes = await getBytes(BASE + entry.path);
    if (bytes.byteLength !== entry.bytes) throw new Error("Size mismatch: " + entry.path);
    if (globalThis.crypto && crypto.subtle) {
      const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
      const hex = Array.from(hash, (b) => b.toString(16).padStart(2, "0")).join("");
      if (hex !== entry.sha256) throw new Error("Checksum mismatch: " + entry.path);
    }
    const shard = parse(bytes);
    if (shard.format !== manifest.format || shard.source_sha256 !== manifest.source.sha256)
      throw new Error("Snapshot mismatch: " + entry.path);
    return shard;
  }));

  let root;
  const get = (path) => path.reduce((node, key) => node[key], root);
  const set = (path, value) => {
    if (path.length === 0) { root = value; return; }
    const parent = get(path.slice(0, -1));
    Object.defineProperty(parent, path[path.length - 1], {
      value, writable: true, enumerable: true, configurable: true
    });
  };
  for (const shard of shards) {
    for (const f of shard.fragments) {
      if (f.kind === "object") set(f.path, {});
      else if (f.kind === "array") set(f.path, []);
      else if (f.kind === "string") set(f.path, "");
      else if (f.kind === "value") set(f.path, f.value);
      else if (f.kind === "append") {
        const node = get(f.path);
        if (Array.isArray(node)) {
          for (const item of f.value) node.push(item);
        } else if (typeof node === "string") {
          set(f.path, node + f.value);
        } else throw new Error("Invalid append");
      } else throw new Error("Unknown fragment kind: " + f.kind);
    }
  }
  return root;
}
~~~

분할 게시 도중에는 서로 다른 시점의 파일이 섞일 수 있습니다. 크기·체크섬·생성 시각이 다르면 잠시 후 전체 색인부터 다시 읽으세요. 일부만 읽은 결과를 전체 데이터로 표시하지 마세요. 게시 순서는 모든 분할 파일 → backtests/index.json → 마지막에 최상위 index.json입니다.

## stocks.json
개별 종목 전체(미국 S&P 500+나스닥100 518개, 한국 KOSPI 200+KOSDAQ 150 350개)의 최신 현황. 종목별 최근 값만 담고, 일봉 이력은 \`stocks_history.json\`에 일부 종목만 담습니다. 가상 모의투자 연구용.
- \`generated_from\`: \`toss_quotes\`, \`mockinvest_feed\`, \`newsboy\` 각 원천의 수집 시각.
- \`policy\`: \`stocks/stock_policy.json\`. \`survivorship_note\`. \`history_file\`: \`stocks_history.json\`. \`universe_files\`: 시장별 구성 종목 파일 경로.
- \`markets.M\`: \`market\`, \`universe\`(\`broad\`), \`count\`, \`signal_date\`, \`stocks\` 배열.
- \`stocks[]\`:
  - \`symbol\`, \`market\`, \`universe\`(\`broad\`), \`name_kr\`(한국어 이름, 미국은 없으면 영문 회사명), \`name\`(영문 이름), \`indices\`(편입 지수), \`sector\`, \`industry\`, \`currency\`.
  - \`history_coverage\`: \`full\` / \`late_listing\` / \`insufficient_history\`.
  - \`liquidity\`: \`avg_traded_value_20d\`(최근 20세션 평균 종가×거래량), \`threshold\`, \`passes\`(유동성 필터 통과 여부; 데이터가 20세션 미만이면 \`null\`).
  - \`latest_close\`: 최근 완료 일봉. \`date\`, \`open\`, \`high\`, \`low\`, \`close\`, \`prev_close\`, \`day_change_pct\`, \`source\`.
  - \`toss_quote\`: 토스 시세. \`last\`, \`prev_close\`, \`change\`, \`change_pct\`, \`timestamp\`, \`currency\`. 토스가 가격을 주지 않았으면 \`null\`(예: BRK-B).
  - \`mockinvest_quote\`: 모의투자 공개 피드 시세. \`last\`, \`prev_daily_close\`, \`change_pct\`. 없으면 \`null\`.
  - \`signals\`: \`signal_date\`, \`picked_by.broad\` / \`picked_by.broad_combined\`(이 종목을 1순위로 고른 전략 목록), \`top_candidate_for.broad\` / \`.broad_combined\`(\`seat\`, \`rank\`, \`score\`; 상위 5개 안에 든 전략).
  - \`personas\`: \`holding\`(현재 보유 페르소나: \`persona\`, \`name_kr\`, \`shares\`, \`entry_price\`), \`pending_orders\`(다음 세션 예정 주문: \`persona\`, \`type\`, \`signal_date\`), \`trades\`(리그 모의계좌 체결: \`persona\`, \`date\`, \`side\`, \`price\`, \`shares\`, \`reason\`).
  - \`news_mentions\`: 뉴스보이 기사, 모의투자 뉴스·인기 뉴스·시장 브리핑에서 종목명(한국어 별칭 포함)이나 티커가 나온 항목. \`source\`(\`newsboy\` / \`mockinvest\` / \`mockinvest_brief\`), \`time\`, \`title\`, \`matched\`(일치한 이름), \`url\`, \`importance\`. 시간 내림차순. 뉴스보이 태그에만 이름이 있어도 포함되므로 단순 관련 기사일 수 있습니다. \`news_mention_count\`.
  - \`disclosures\`: 모의투자 피드 공시. \`time\`, \`kind\`, \`text\`, \`important\`, \`url\`.

## stocks_history.json
- \`description\`, \`sessions\`(120).
- \`markets.M\`: \`count\`, \`stocks[]\`.
  - 포함 기준: 넓은 유니버스 신호의 1순위 또는 상위 후보, 리그 페르소나가 보유·예정·거래한 종목, 시장별 당일 상승·하락 상위 10종목.
  - 각 항목: \`symbol\`, \`name_kr\`, \`reasons\`(\`signaled\`, \`persona\`, \`top_gainer\`, \`top_loser\`), \`bars\` = 열 형식(\`format=columns\`, \`columns\` = date, open, high, low, close, volume, \`rows\`).

## team.json
- \`name\`, \`meeting_room\`.
- \`roster\`: \`id\`, \`name\`, \`role\`, \`strategies\`(담당 전략), \`description\`, \`skills\`(담당 스킬 slug).
- \`protocol\`: 운영 규칙 Document. \`protocol_sections\`: 같은 문서의 구역 배열.
- \`skills\`:
  - \`slug\`, \`name\`, \`description\`.
  - \`owner_roles\`: 대응표에 적힌 담당 역할 원문.
  - \`covers\`: 사용자가 요청한 항목 중 이 스킬이 담당하는 항목.
  - \`draft\`: 스킬 초안 Document. \`body\`: 설치된 스킬 본문 Document.
- \`requested_skills_mapping\`: 사용자 19개 항목 대응표. \`#\`, \`사용자 항목\`, \`원본 저장소 / 찾은 파일\`, \`초안 slug\`, \`담당 역할\`, \`사용 시점\`.
- \`skill_index\`: 스킬 목록 Document.
- \`source_repositories\`: 참고한 외부 스킬 저장소 폴더 이름 목록.

## docs.json
- \`documents\`: 원본 경로 → Document. 각 문서에 \`category\`(최상위 폴더 또는 \`root\`)와 \`historical\`(이전 백업 문서이면 true)이 추가됩니다.
- 운영 규칙, 가정, 리그 규칙과 페르소나, README, 보고서, 스킬 관련 문서를 포함합니다. 이 스키마 문서는 저장소의 \`data/SCHEMA.md\`와 루트 \`SCHEMA.md\`에 별도로 게시합니다.

## extras.json
- \`files\`: 다른 파일에 분류되지 않은 추가 데이터. 원본 경로 → 내용.
  - JSON/JSONL: 원래 데이터.
  - CSV/TSV: 객체 행 배열.
  - Markdown: Document.
  - TXT/YAML: \`path\`, \`modified_at\`, \`text\`.
- CSV, JSON 등에 새로 추가된 일반 데이터도 자동으로 포함됩니다. 자격증명으로 보이는 파일, 원본 대량 가격 데이터, 소스 코드, 캐시는 제외됩니다.

## analysts.json
멀티 애널리스트 앙상블 종목 선정 결과(가상 모의투자 포워드 테스트 전용; 펀더멘털·밸류에이션은 시점 보존 데이터가 아니므로 과거 백테스트 성과를 주장하지 않음).

| 필드 | 형식 | 설명 |
|---|---|---|
| available | boolean | 앙상블 산출물 존재 여부 |
| config | object \| null | `analysts/config.json` (분석군 가중치, 합의 기준, probation 사이징 한도) |
| markets | object | `us`, `kr`별 앙상블 결과 (`signal_date`, `liquidity`, `data_coverage`, `analyst_summary`, `qualified_count`, `candidates[]`) |
| brief | Document \| null | `analysts/out/brief.md` 한국어 회의 브리핑 전문 |
| readme | Document \| null | `analysts/README.md` 설계 및 오픈소스 크레딧 전문 |
| forward_registry | array | `research/forward/ensemble_registry.csv` 포워드 테스트 등록 목록 |
| forward_picks | object | `us`, `kr`별 `research/forward/ensemble_picks_{M}.csv` 일별 추천 기록 |

## brain.json
팀 뇌 기억 저장소(2027-01-01 추가). `brain/`의 마크다운 노트를 그대로 담습니다. 노트는 Obsidian 호환이며 `[[폴더/파일]]` 위키링크로 서로 연결됩니다. 1,800,000바이트를 넘으면 내보내기가 실패합니다.

| 필드 | 형식 | 설명 |
|---|---|---|
| available | boolean | brain/ 노트가 있으면 true |
| description | string | 팀 뇌 설명 |
| index | Document \| null | `brain/index.md` (자동 생성 목록) |
| readme | Document \| null | `brain/README.md` (루프 설명, brainmaxxing 출처) |
| counts | object | 구역별 노트 수 (`principles`, `lessons`, `traders`, `markets`, `mistakes`, `plans`, `inbox`, `root`=README) |
| notes | array | 노트. 각 항목: `id`(brain/ 기준 경로, .md 제외), `path`, `section`, `title`, `date`, `source`, `core`, `warning_active`, `symbols`, `sectors`, `links`(위키링크 대상), `modified_at`, `markdown` |
| inbox | array | `brain/inbox/`의 검토 대기 초안(reflect/meditate/ruminate). notes와 같은 형식 |
| brief_summary | string \| null | `paper/meeting_brief.md`의 `<!-- BRAIN_START -->` ~ `<!-- BRAIN_END -->` 사이 "팀 뇌 요약" |
| validation | object \| null | `broken_links`(`note`, `link`), `missing_meta`(`note`, `missing`), `ok` |
