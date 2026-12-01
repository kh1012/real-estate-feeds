import type { Article, Briefing, Channel, GlossaryTerm, PublicVoice } from "../types";

/**
 * 나중에 붙일 수집 · 요약 파이프라인의 연결 지점.
 * 앱은 정적 페이지라 파이프라인은 앱 밖(예: 매일 아침 도는 스크립트)에서 돌고,
 * 결과 DashboardData JSON 을 올려 두면 lib/api.ts 의 remoteSource 가 읽는다.
 *
 *   Collector(뉴스 · 정책 · 커뮤니티 · SNS) → RawDocument[]
 *     → Summarizer(LLM) → Briefing · PublicVoice · Article[]
 *     → buildDashboard → DashboardData JSON
 */

export type RawKind = "news" | "policy" | "community" | "sns" | "comments";

export interface RawDocument {
  id: string;
  kind: RawKind;
  /** 여론 글이면 어느 곳에서 모았는지 */
  channel?: Channel;
  title?: string;
  body: string;
  url?: string;
  publishedAt: string;
  /** 좋아요 · 조회 수처럼 화제성을 가늠할 값 */
  engagement?: number;
}

export interface Collector {
  readonly name: string;
  collect(since: Date): Promise<RawDocument[]>;
}

export interface SummarizeContext {
  /** 요약 글에 쓸 용어. 이 목록의 이름을 쓰면 화면에서 바텀 시트로 연결된다 */
  glossary: GlossaryTerm[];
  now: Date;
}

/** LLM 요약 단계. 모델 · 프롬프트는 구현 쪽에서 정한다 */
export interface Summarizer {
  briefing(docs: RawDocument[], ctx: SummarizeContext): Promise<Briefing>;
  publicVoice(docs: RawDocument[], ctx: SummarizeContext): Promise<PublicVoice>;
  articles(docs: RawDocument[], ctx: SummarizeContext): Promise<Article[]>;
}
