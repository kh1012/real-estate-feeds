# 부동산 피드

부동산 정책과 매매 동향, 대출 규제, 그리고 커뮤니티와 SNS의 여론을 하루 한 화면으로 보는 모바일 PWA입니다. 많은 자료를 다 보여 주기보다, 지금 사람들이 가장 많이 이야기하는 주제를 몇 줄로 줄이고 그 안에 나온 어려운 용어를 그 자리에서 풀어 주는 데 집중했습니다.

배포 주소는 https://kh1012.github.io/real-estate-feeds/ 입니다. iPhone에서는 Safari로 열고 공유 메뉴의 "홈 화면에 추가"를 누르면 앱처럼 쓸 수 있습니다.

지금 화면에 보이는 내용은 실제 뉴스와 SNS를 연결하기 전에 화면을 확인하려고 만든 예시 자료입니다. 정책과 대출 규칙은 2025년 하반기 발표 내용을 바탕으로 썼지만, 여론 수치와 대표 반응은 모두 만든 값입니다.

## 화면 구성

메인 화면은 스크롤을 줄이려고 네 부분으로만 나눴습니다. 맨 위의 핵심 브리핑은 정책, 대출, 시장에서 하나씩 고른 세 가지 흐름을 키워드와 한 줄 요약으로 보여 주고, 자세한 설명은 눌렀을 때만 펼칩니다. 그 아래 여론 부분은 전체 여론 온도와 함께, 많이 나온 이야기 여섯 가지를 버블 차트와 번호 태그로 보여 줍니다. 태그를 누르면 기대와 우려 양쪽 논점과 자주 보인 반응이 나옵니다.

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
  mockData.ts           예시 자료 한 벌
lib/
  types.ts              DashboardData 형식
  api.ts                자료 가져오기 (mock 또는 원격 JSON) 와 형식 확인
  glossary.ts           본문에서 용어 찾기
  use-live-dashboard.ts 앱을 연 뒤 최신 JSON 으로 바꾸기
  pipeline/             수집기 · LLM 요약기 연결 지점과 buildDashboard
public/
  manifest.json, sw.js, icons/
scripts/
  make-icons.mjs        아이콘 PNG 만들기
  deploy-pages.mjs      gh-pages 브랜치로 배포
```

## 설치와 실행

Node 22 이상과 npm을 씁니다. 처음 만들 때 쓴 명령은 아래와 같고, 저장소를 받은 뒤에는 `npm install` 한 번이면 됩니다.

```sh
npx create-next-app@16 real-estate-feeds --ts --tailwind --eslint --app --no-src-dir --import-alias "@/*" --use-npm
npx shadcn@latest init -t next -b radix card badge tabs drawer button
npm i recharts lucide-react
npm i -D vitest sharp @types/node@^24
```

개발 서버는 `npm run dev`로 띄우고 http://localhost:3000 에서 봅니다. 서비스 워커는 개발 중에는 등록하지 않으니 오프라인 동작은 배포본에서 확인하면 됩니다. 그 밖에 `npm test`로 단위 시험을, `npm run lint`와 `npm run typecheck`로 코드 검사를 돌립니다.

## 배포

`npm run deploy`를 실행하면 시험을 돌린 뒤 `BASE_PATH=/real-estate-feeds` 로 정적 빌드를 하고, `out/` 폴더를 gh-pages 브랜치에 올립니다. GitHub Pages는 gh-pages 브랜치 루트를 바라보도록 설정해 두었습니다. 배포할 때마다 서비스 워커의 캐시 이름이 커밋 해시로 바뀌어서, 이미 설치한 기기도 다음 실행 때 새 화면을 받습니다.

## 실제 자료 연결

화면은 `lib/types.ts`의 `DashboardData` 형식 하나만 받습니다. 나중에 뉴스와 SNS를 모으고 LLM으로 요약하는 파이프라인은 앱 밖에서 돌리고, 결과를 이 형식의 JSON으로 어딘가에 올려 두면 됩니다. `lib/pipeline/`에 수집기(`Collector`)와 요약기(`Summarizer`) 인터페이스, 그리고 둘을 묶어 JSON을 만드는 `buildDashboard`를 넣어 두었습니다.

JSON을 읽는 길은 두 가지입니다. 빌드할 때 `FEED_URL` 환경 변수를 주면 그 JSON으로 정적 페이지를 만들고, `NEXT_PUBLIC_FEED_URL`을 주면 앱을 연 뒤 최신 JSON을 받아 화면을 바꿉니다. 어느 쪽이든 `parseDashboard`가 형식을 확인하고, 틀린 자리가 있으면 그 경로를 담아 오류를 냅니다. 요약 글에 용어 사전의 이름을 그대로 쓰면 화면이 알아서 밑줄을 긋고 설명 시트로 이어 줍니다.

이 앱의 요약은 투자 권유가 아닙니다. 대출 조건은 은행 상담으로 다시 확인하세요.
