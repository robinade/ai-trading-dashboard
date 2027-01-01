# ai-trading-dashboard
AI 트레이딩 모의투자 전체 대시보드 (매일 업데이트, 투자 조언 아님)

## 화면 (`web/`)

`data/`의 JSON을 실행 중에 GitHub 원본 주소에서 읽어 보여 주는 정적 웹 앱 "모눈장부"입니다. `data/`가 새로 올라오면 다시 배포하지 않아도 화면에 반영됩니다. 앱 코드는 `web/` 안에만 있으므로 매일 올라오는 자료와 충돌하지 않습니다.

```bash
cd web
npm install
npm run dev      # 개발 서버
npm test         # 계산, 파서, 검색 테스트
npm run build    # 타입 검사와 배포용 빌드
```

첫 화면은 개별 기업입니다. 기업이 많으면 시가총액이 큰 곳과 신호, 주문, 보유가 많은 곳을 골라 미국 30칸, 한국 20칸만 보여 주고, 전체는 `#/stocks` 목록에서 찾고 거를 수 있습니다. 목록은 화면에 보이는 행만 그리므로 수백 곳이어도 느려지지 않습니다. 기업마다 `#/stocks/<코드>` 화면이 있고 가격, 거래 시점, 페르소나 주문과 보유, 전략 신호, 뉴스, 공시를 모아 보여 줍니다. `data/stocks_history.json`이 있으면 기업 화면을 열 때만 읽습니다. `#/candidates`는 `data/stocks.json`의 `tier_candidates`와 `policy`로 시장별 오늘의 후보와 규칙 등급표(정식, 수습, 탈락)를 보여 줍니다. 후보 화면은 `data/analysts.json`의 앙상블 순위(시장마다 상위 30곳)로 시작하고, 기업 화면에는 분석군 다섯 곳과 투자자 여덟 명의 의견이 나옵니다. ETF는 홈 아래쪽과 종목 목록의 "ETF 보기"에 있습니다. 기업의 한국어 이름과 뉴스에서 기업을 찾는 규칙은 `web/src/lib/stocks.ts`의 `NAMES`에 있습니다.

백테스트는 `data/backtests/index.json`과 조각 파일을 받아 체크섬을 확인하고 합칩니다(`web/src/lib/shards.ts`). 조각이 없을 때만 예전 `data/backtests.json`을 읽습니다. XS1부터 XS4까지의 결과는 `data/extras.json`에 들어 있는 구간별 합계입니다. 팀 계좌는 `data/accounts.json`의 `team`에서 읽습니다.

모르는 필드는 각 화면의 "그 밖의 항목"에, 모르는 파일은 "원본" 화면에 자동으로 나타납니다. 필드의 한국어 이름은 `web/src/lib/labels.ts`에 추가합니다.
