# 부동산 피드

부동산 정책과 매매 동향, 대출 규제, 그리고 커뮤니티와 SNS의 여론을 하루 한 화면으로 보는 모바일 PWA입니다. 많은 자료를 다 보여 주기보다, 지금 사람들이 가장 많이 이야기하는 주제를 몇 줄로 줄이고 그 안에 나온 어려운 용어를 그 자리에서 풀어 주는 데 집중했습니다.

배포 주소는 https://kh1012.github.io/real-estate-feeds/ 입니다. iPhone에서는 Safari로 열고 공유 메뉴의 "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있습니다.

지표 타일과 브리핑의 대출 · 시장 줄은 한국부동산원과 한국은행의 공개 통계로 매일 아침 다시 만듭니다. 정책 줄과 여론, 읽을거리는 아직 뉴스와 SNS를 연결하기 전이라 예시 자료이고, 화면에 점선 테두리의 "예시" 표시가 붙습니다. 예시의 정책과 대출 규칙은 2025년 하반기 발표 내용을 바탕으로 썼지만, 여론 수치와 대표 반응은 모두 만든 값입니다.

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
  pipeline/
    sources/            한국부동산원 R-ONE, 한국은행 ECOS 호출
    indicators.ts       통계로 지표 타일과 브리핑 문장 만들기
    types.ts            뉴스 · SNS 수집기와 LLM 요약기 연결 지점
public/
  manifest.json, sw.js, icons/
scripts/
  build-feed.ts         공공 통계를 받아 public/feed.json 만들기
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

배포는 GitHub Actions(`.github/workflows/deploy.yml`)가 맡습니다. main에 push할 때, 매일 아침 7시, 그리고 한국부동산원 주간 동향이 나오는 목요일 오후 4시에 돌고, 시험 → 공공 통계 수집 → 정적 빌드 → Pages 배포 순서로 진행합니다. 키는 저장소 Secrets의 `REB_API_KEY`, `ECOS_API_KEY`, `DATA_GO_KR_KEY`를 씁니다. 손으로 다시 돌리고 싶으면 `npm run deploy`(`gh workflow run`)를 실행합니다.

수집이 한쪽만 실패하면 그 부분은 예시 자료로 두고 배포하고, 둘 다 실패하면 배포하지 않아 전날 화면이 그대로 남습니다. 배포할 때마다 서비스 워커의 캐시 이름이 바뀌어서, 이미 설치한 기기도 다음 실행 때 새 화면을 받습니다.

## 공공 통계

| 지표 | 출처 | 통계 |
|---|---|---|
| 서울 아파트 매매 · 전세가격지수 | 한국부동산원 R-ONE | 주간 아파트 가격동향, 매주 목요일 발표 |
| 서울 아파트 매매 거래량 | 한국부동산원 R-ONE | 월간 행정구역별 아파트매매거래현황 |
| 기준금리 | 한국은행 ECOS | 722Y001, 일간 |
| 주택담보대출 금리 | 한국은행 ECOS | 121Y006 예금은행 신규취급액 기준, 월간 |

통계표와 지역 코드는 `lib/pipeline/sources/` 에 적어 두었습니다. 브리핑 문장은 LLM 없이 정해진 문장 틀로 만듭니다. 예를 들어 기준금리가 최근 한 달 안에 바뀌었으면 대출 줄의 키워드를 "기준금리 인상" 으로 바꾸고 맨 앞에 둡니다.

## 뉴스 · 여론 연결 (다음 단계)

화면은 `lib/types.ts`의 `DashboardData` 형식 하나만 받습니다. 정책 줄과 여론, 읽을거리를 실제 자료로 바꾸려면 뉴스와 SNS를 모으고 LLM으로 요약하는 단계를 `scripts/build-feed.ts`에 더하면 됩니다. `lib/pipeline/`에 수집기(`Collector`)와 요약기(`Summarizer`) 인터페이스, 그리고 둘을 묶어 JSON을 만드는 `buildDashboard`를 넣어 두었습니다.

JSON을 읽는 길은 두 가지입니다. 빌드할 때 `FEED_URL` 환경 변수를 주면 그 JSON으로 정적 페이지를 만들고, `NEXT_PUBLIC_FEED_URL`을 주면 앱을 연 뒤 최신 JSON을 받아 화면을 바꿉니다. 어느 쪽이든 `parseDashboard`가 형식을 확인하고, 틀린 자리가 있으면 그 경로를 담아 오류를 냅니다. 요약 글에 용어 사전의 이름을 그대로 쓰면 화면이 알아서 밑줄을 긋고 설명 시트로 이어 줍니다.

이 앱의 요약은 투자 권유가 아닙니다. 대출 조건은 은행 상담으로 다시 확인하세요.
