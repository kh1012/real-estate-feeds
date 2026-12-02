# 부동산 피드

부동산 정책과 매매 동향, 대출 규제, 그리고 커뮤니티와 SNS의 여론을 하루 한 화면으로 보는 모바일 PWA입니다. 많은 자료를 다 보여 주기보다, 지금 사람들이 가장 많이 이야기하는 주제를 몇 줄로 줄이고 그 안에 나온 어려운 용어를 그 자리에서 풀어 주는 데 집중했습니다.

배포 주소는 https://kh1012.github.io/real-estate-feeds/ 입니다. iPhone에서는 Safari로 열고 공유 메뉴의 "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있습니다.

지표 타일과 브리핑의 대출 · 시장 줄은 한국부동산원과 한국은행의 공개 통계로, 여론은 유튜브 부동산 영상의 댓글로 매일 아침 다시 만듭니다. 정책 줄과 읽을거리는 최근 7일 정책브리핑 정책뉴스에서 주택 · 대출 글을 골라 만듭니다. 읽을거리의 대출 · 시장 탭은 제목에 해당 낱말이 든 글이 없으면 예시 글로 채웁니다. 예시인 부분에는 화면에 점선 테두리의 "예시" 표시가 붙습니다.

요약에 LLM은 쓰지 않습니다. 숫자는 정해진 문장 틀에 넣고, 여론은 낱말 규칙으로 세고, 정책 글은 제목과 첫 문장을 그대로 옮깁니다. 비용이 들지 않는 대신, 문장을 새로 쓰거나 글의 뜻을 읽지는 못합니다.

## 화면 구성

메인 화면은 스크롤을 줄이려고 네 부분으로만 나눴습니다. 맨 위의 핵심 브리핑은 정책, 대출, 시장에서 하나씩 고른 세 가지 흐름을 키워드와 한 줄 요약으로 보여 주고, 자세한 설명은 눌렀을 때만 펼칩니다. 그 아래 지표 타일 네 개가 서울 아파트 매매 · 전세 가격지수의 주간 변동, 월간 매매 거래량, 주택담보대출 금리를 작은 추세선과 함께 보여 줍니다. 그 아래 여론 부분은 전체 여론 온도와 함께, 많이 나온 이야기 여섯 가지를 버블 차트와 번호 태그로 보여 줍니다. 태그를 누르면 기대와 우려 양쪽 논점과 자주 보인 반응이 나옵니다.

개념 사전은 그날 브리핑과 여론에 실제로 나온 용어를 먼저 보여 줍니다. 본문에서 점선 밑줄이 그어진 낱말을 눌러도 화면 이동 없이 아래에서 설명 시트가 올라오고, 시트 안에서 관련 용어로 옮겨 갈 수 있습니다. 마지막 읽을거리는 정책 변화, 대출 전략, 시장 동향 탭으로 나뉘고, 카드마다 예상 읽는 시간과 핵심 결론을 제목보다 먼저 보여 줍니다.

## 폴더 구조

```
app/
  layout.tsx            메타데이터, 뷰포트, 서비스 워커 등록
  page.tsx              빌드 때 getDashboard() 를 불러 정적 HTML 로 만든다
  globals.css           색 토큰 (밝은 화면, 어두운 화면)
components/
  dashboard.tsx         머리말, 네 섹션, 바닥글
  sections/             briefing · public-voice · glossary · reading 섹션, 버블 차트, 비율 막대
  glossary/             용어 매칭 Provider, 본문 용어 단추(TermText), 바텀 시트
  pwa/                  서비스 워커 등록, 홈 화면 추가 안내
  ui/                   shadcn/ui 부품 (card, badge, tabs, drawer, button)
data/
  glossary.ts           개념 사전
  mockData.ts           예시 자료 한 벌
lib/
  types.ts              DashboardData 형식
  api.ts                자료 가져오기 (mock 또는 원격 JSON) 와 형식 확인
  feed-file.ts          빌드 때 feed.json 파일 읽기
  glossary.ts           본문에서 용어 찾기
  use-live-dashboard.ts 앱을 연 뒤 최신 JSON 으로 바꾸기
  refresh.ts            배포된 feed.json 이 화면 자료보다 뒤에 만든 것인지 확인
  use-feed-refresh.ts   머리말 새로고침 단추의 동작
  pipeline/
    sources/            한국부동산원 R-ONE, 한국은행 ECOS, 정책브리핑, YouTube Data API 호출
    indicators.ts       통계로 지표 타일과 브리핑 문장 만들기, 부분들을 한 장으로 합치기
    voice.ts            유튜브 댓글로 여론 이슈 · 기대와 우려 · 대표 댓글 만들기
    policy.ts           정책뉴스에서 주택 · 대출 글을 골라 정책 줄과 읽을거리 만들기
    types.ts            다른 수집기와 요약기를 붙일 때 쓸 연결 지점
public/
  manifest.json, sw.js, icons/
scripts/
  build-feed.ts         통계 · 정책뉴스 · 댓글을 받아 public/feed.json 만들기
  finalize-out.mjs      빌드 뒤 서비스 워커 캐시 이름 바꾸기
  make-icons.mjs        아이콘 PNG 만들기
.github/workflows/
  deploy.yml            매일 수집, 빌드, Pages 배포
```

## 설치와 실행

Node 22 이상과 npm을 씁니다. 처음 만들 때 쓴 명령은 아래와 같고, 저장소를 받은 뒤에는 `npm install` 한 번이면 됩니다.

```sh
npx create-next-app@16 real-estate-feeds --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm
npx shadcn@latest init -t next -b radix card badge tabs drawer button
npm i recharts lucide-react
npm i -D vitest sharp tsx @types/node@^24
```

개발 서버는 `npm run dev`로 띄우고 http://localhost:3000 에서 봅니다. 이때는 예시 자료만 보입니다. 실제 통계로 보려면 `.env.example`을 `.env`로 복사해 키를 넣고 `npm run feed`로 `public/feed.json`을 만든 뒤 `npm run build:local`로 빌드합니다. 서비스 워커는 개발 중에는 등록하지 않으니 오프라인 동작은 배포본에서 확인하면 됩니다. 그 밖에 `npm test`로 단위 시험을, `npm run lint`와 `npm run typecheck`로 코드 검사를 돌립니다.

## 배포

배포는 GitHub Actions(`.github/workflows/deploy.yml`)가 맡습니다. main에 push할 때, 매일 아침 6시 43분, 그리고 한국부동산원 주간 동향이 나오는 목요일 오후 4시 7분에 돌고, 시험 → 수집 → 정적 빌드 → Pages 배포 순서로 진행합니다. GitHub는 매시 정각에 몰린 schedule 실행을 늦추거나 빼먹을 때가 있어 정각을 피했고, 아침 8시 13분에 한 번 더 시각을 두어 배포된 `feed.json`이 3시간 안에 만든 것이 아닐 때만 다시 돌게 했습니다. 키는 저장소 Secrets의 `REB_API_KEY`, `ECOS_API_KEY`, `DATA_GO_KR_KEY`, `YOUTUBE_API_KEY`를 씁니다. 손으로 다시 돌리고 싶으면 `npm run deploy`(`gh workflow run`)를 실행합니다.

시장과 대출 통계가 한쪽만 실패하면 그 부분은 예시 자료로 두고 배포하고, 둘 다 실패하면 배포하지 않아 전날 화면이 그대로 남습니다. 정책뉴스나 유튜브가 실패하면 지금 배포된 `feed.json`에서 그 부분의 실제 자료를 72시간까지 이어 쓰고, 그보다 오래됐으면 예시로 둡니다. push로 다시 배포할 때는 26시간 안에 모은 여론을 그대로 써서 유튜브 하루 한도를 아낍니다. 배포할 때마다 서비스 워커의 캐시 이름이 바뀌어서, 이미 설치한 기기도 다음 실행 때 새 화면을 받습니다.

홈 화면에 추가한 앱은 브라우저의 새로고침 단추가 없고 다시 열어도 전에 보던 화면이 그대로 남을 때가 있어, 머리말 오른쪽에 새로고침 단추를 두었습니다. 누르면 배포된 `feed.json`의 만든 시각을 캐시 없이 받아 화면 자료와 견주고, 뒤에 만든 것이면 화면을 다시 열어 새 자료와 새 코드를 함께 받습니다. 같으면 "이미 최신 자료입니다", 받지 못하면 "새 자료를 받지 못했습니다"를 날짜 자리에 잠깐 보여 줍니다. 이 단추는 이미 배포된 것을 받아 오기만 하고 수집을 다시 돌리지는 않습니다. 수집을 다시 돌리려면 `npm run deploy`를 씁니다.

## 자료 출처

| 화면 | 출처 | 자료 |
|---|---|---|
| 서울 아파트 매매 · 전세가격지수 | 한국부동산원 R-ONE | 주간 아파트 가격동향, 매주 목요일 발표 |
| 서울 아파트 매매 거래량 | 한국부동산원 R-ONE | 월간 행정구역별 아파트매매거래현황 |
| 기준금리 | 한국은행 ECOS | 722Y001, 일간 |
| 주택담보대출 금리 | 한국은행 ECOS | 121Y006 예금은행 신규취급액 기준, 월간 |
| 브리핑 정책 줄, 읽을거리 | 공공데이터포털 15095335 | 정책브리핑 정책뉴스, `DATA_GO_KR_KEY`로 활용신청 필요 |
| 여론 | YouTube Data API v3 | 최근 7일 부동산 영상 댓글, 비교용으로 그 전 7일 |

통계표와 지역 코드는 `lib/pipeline/sources/` 에 적어 두었습니다. 브리핑 문장은 정해진 문장 틀로 만듭니다. 예를 들어 기준금리가 최근 한 달 안에 바뀌었으면 대출 줄의 키워드를 "기준금리 인상" 으로 바꾸고 맨 앞에 둡니다.

## 여론을 세는 방법

검색어 다섯 개(`VOICE_QUERIES`)로 최근 7일에 올라온 영상을 찾고, 조회 수가 많은 20개의 댓글을 영상마다 100개까지 받습니다. 같은 방법으로 그 전 7일의 영상 댓글도 받아, 이슈마다 언급 비중이 얼마나 늘었는지 견줍니다. 한 번 돌 때 유튜브 한도를 약 1,050 단위 씁니다(하루 무료 10,000 단위).

이슈는 `voice.ts`의 `ISSUE_RULES`에 적은 낱말 묶음이 든 댓글 수로 정하고, 많이 나온 여섯 개를 보여 줍니다. 기대와 우려는 댓글에 든 기대 낱말과 우려 낱말의 수를 견줘 가르므로 대략 값입니다. 대표 댓글은 좋아요가 많은 원문을 그대로 옮기되, 정치인 · 정당 이름이나 욕설, 주소가 든 댓글은 고르지 않습니다.

네이버 검색 API는 2026년 9월부터 약관상 검색 결과를 AI에 넣을 수 없고 신규 발급도 NAVER API HUB로 옮겨 가서 쓰지 않았습니다. X는 읽기가 유료이고, Threads와 인스타그램은 Meta 앱 심사를 받아야 검색할 수 있어 넣지 않았습니다.

## 다른 자료 붙이기

화면은 `lib/types.ts`의 `DashboardData` 형식 하나만 받습니다. 새 자료는 `scripts/build-feed.ts`에서 받아 `composeFeed`에 넘기면 되고, `lib/pipeline/types.ts`에는 수집기(`Collector`)와 요약기(`Summarizer`) 인터페이스, 둘을 묶어 JSON을 만드는 `buildDashboard`도 남겨 두었습니다.

JSON을 읽는 길은 두 가지입니다. 빌드할 때 `FEED_URL` 환경 변수를 주면 그 JSON으로 정적 페이지를 만들고, `NEXT_PUBLIC_FEED_URL`을 주면 앱을 연 뒤 최신 JSON을 받아 화면을 바꿉니다. 어느 쪽이든 `parseDashboard`가 형식을 확인하고, 틀린 자리가 있으면 그 경로를 담아 오류를 냅니다. 요약 글에 용어 사전의 이름을 그대로 쓰면 화면이 알아서 밑줄을 긋고 설명 시트로 이어 줍니다.

이 앱의 요약은 투자 권유가 아닙니다. 대출 조건은 은행 상담으로 다시 확인하세요.
