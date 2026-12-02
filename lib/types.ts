/**
 * 대시보드 한 장을 그리는 데 필요한 자료 형식.
 * mock 자료와 나중에 붙일 수집 · 요약 파이프라인이 같은 형식을 낸다.
 */

/** 정책 변화 · 대출 전략 · 시장 동향 */
export type Category = "policy" | "loan" | "market";

/** 용어 사전에만 있는 분류 */
export type TermCategory = Category | "economy";

/** 여론을 모은 곳 */
export type Channel = "community" | "sns" | "comments" | "youtube";

/** 방향 표시. 좋고 나쁨이 아니라 움직인 쪽만 뜻한다 */
export type Signal = "up" | "down" | "flat";

export interface BriefingPoint {
  id: string;
  category: Category;
  /** 3가지 키워드 중 하나 */
  keyword: string;
  /** 한 줄 요약 */
  headline: string;
  /** 펼쳤을 때만 보이는 2 ~ 3문장 */
  detail: string;
  signal: Signal;
  /** 방향을 사람이 읽는 말로 (예: "한도 축소") */
  signalLabel: string;
  /** true 면 실제 자료 연결 전 예시. 화면에 "예시" 표시 */
  sample?: boolean;
}

export interface IndicatorPoint {
  label: string;
  value: number;
}

/** 숫자로 보는 지표 하나. 표시 글은 파이프라인이 만들어 넘긴다 */
export interface Indicator {
  id: string;
  /** 예: "서울 아파트 매매가격지수" */
  label: string;
  /** 큰 숫자 (예: "+0.01%", "4,231건") */
  value: string;
  /** 큰 숫자가 무엇과 견준 값인지 (예: "지난주 대비") */
  caption: string;
  /** 앞 시점 값이나 변화 (예: "전주 +0.03%") */
  delta?: string;
  /** 덧붙일 한 줄 (예: "기준금리 3.00%") */
  note?: string;
  signal: Signal;
  /** 자료 시점 (예: "11월 4주") */
  period: string;
  source: string;
  /** 작은 추세선에 쓸 값, 오래된 것부터 */
  series: IndicatorPoint[];
  /** 누르면 열 용어 */
  termId?: string;
}

export interface Briefing {
  /** 브리핑 기준 시각 (ISO 8601) */
  date: string;
  /** 오늘 흐름을 한 문장으로 */
  title: string;
  /** 늘 3개 */
  points: BriefingPoint[];
}

/** 기대 · 중립 · 우려 비율 (합 100) */
export interface SentimentMix {
  hope: number;
  neutral: number;
  worry: number;
}

export interface Voice {
  /** 대표 반응. 예시는 여러 글을 요약해 다시 쓴 문장, 실제 자료는 댓글 원문 */
  text: string;
  channel: Channel;
  /** 원문 자리 (실제 자료일 때) */
  url?: string;
  /** 좋아요 수 (실제 자료일 때) */
  likes?: number;
}

export interface PublicIssue {
  id: string;
  /** 태그로 보이는 짧은 이름 */
  label: string;
  /** 사람들이 하는 이야기 한 줄 */
  summary: string;
  /** 최근 7일 언급량 */
  mentions: number;
  /** 지난주 대비 언급 증감 (%). 실제 자료는 언급 비중의 증감 */
  change: number;
  /** -100 (우려) ~ +100 (기대). hope - worry 와 같다 */
  score: number;
  mix: SentimentMix;
  /** 기대 · 찬성 쪽 논점 */
  pros: string[];
  /** 우려 · 반대 쪽 논점 */
  cons: string[];
  voices: Voice[];
}

export interface PublicVoice {
  collectedAt: string;
  /** 분석한 글 수 */
  sampleSize: number;
  /** 며칠치 글인지 */
  windowDays: number;
  channels: { channel: Channel; share: number }[];
  overall: SentimentMix & { score: number; label: string };
  issues: PublicIssue[];
  /** 자료를 모은 방법 한 줄 (실제 자료일 때) */
  note?: string;
  /** true 면 실제 자료 연결 전 예시 */
  sample?: boolean;
}

export interface GlossaryTerm {
  id: string;
  term: string;
  /** 본문에서 이 용어로 찾을 다른 이름 (줄임말 · 풀어 쓴 말) */
  aliases: string[];
  category: TermCategory;
  /** 한 줄 정의 */
  oneLiner: string;
  /** 쉬운 비유 */
  analogy: string;
  /** 숫자 예시 */
  example?: string;
  /** 요즘 왜 중요한가 */
  whyNow?: string;
  /** 같이 보면 좋은 용어 id */
  related: string[];
}

export interface Article {
  id: string;
  category: Category;
  title: string;
  /** 카드 맨 위에 먼저 보이는 핵심 결론 */
  conclusion: string;
  /** 펼치면 보이는 핵심 3줄 */
  points: string[];
  /** 예상 읽는 시간 (분) */
  readMinutes: number;
  sourceLabel: string;
  publishedAt: string;
  url?: string;
  /** true 면 실제 자료 연결 전 예시 */
  sample?: boolean;
}

export interface DashboardMeta {
  generatedAt: string;
  source: "mock" | "remote";
  /** true 면 화면에 "예시 데이터" 를 띄운다 */
  isSample: boolean;
}

/** 하루치 접속자 수 */
export interface VisitDay {
  /** 서울 날짜 (YYYY-MM-DD) */
  date: string;
  /** 그날 접속한 기기 수 */
  count: number;
  /** 그날까지의 누적 */
  total: number;
}

/** 접속자 집계. 한 기기는 하루에 한 번만 센다 */
export interface VisitStats {
  /** 누적 접속자 */
  total: number;
  /** 최근 날짜별 수, 오래된 것부터 */
  days: VisitDay[];
}

export interface DashboardData {
  meta: DashboardMeta;
  briefing: Briefing;
  /** 숫자로 보는 지표 (매매 · 전세 지수, 거래량, 금리) */
  indicators: Indicator[];
  publicVoice: PublicVoice;
  glossary: GlossaryTerm[];
  articles: Article[];
  /** 빌드 때 받은 접속자 집계. 못 받았으면 없다 */
  visits?: VisitStats;
}
