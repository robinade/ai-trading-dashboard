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

모르는 필드는 각 화면의 "그 밖의 항목"에, 모르는 파일은 "원본" 화면에 자동으로 나타납니다. 필드의 한국어 이름은 `web/src/lib/labels.ts`에 추가합니다.
