import type { Article, Category, DashboardData, GlossaryTerm, PublicIssue } from "./types";
import { parseVisits } from "./visits";

/**
 * 대시보드 자료를 가져오는 곳.
 *
 * - 지금은 mock 자료를 쓴다.
 * - 수집 · 요약 파이프라인(lib/pipeline)이 DashboardData JSON 을 어딘가에 올리면
 *   빌드 때 FEED_URL 로, 앱을 연 뒤에는 NEXT_PUBLIC_FEED_URL 로 그 JSON 을 읽는다.
 * - 어느 곳에서 읽든 parseDashboard 로 형식을 확인한 뒤 화면에 넘긴다.
 */
export interface FeedSource {
  readonly name: DashboardData["meta"]["source"];
  load(): Promise<unknown>;
}

export class FeedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FeedError";
  }
}

export const mockSource: FeedSource = {
  name: "mock",
  async load() {
    // 따로 떼어 둔 chunk 라 원격 자료를 쓸 때는 mock 을 받지 않는다
    const { mockDashboard } = await import("@/data/mockData");
    return structuredClone(mockDashboard);
  },
};

export function remoteSource(url: string, init?: RequestInit): FeedSource {
  return {
    name: "remote",
    async load() {
      const res = await fetch(url, { headers: { accept: "application/json" }, ...init });
      if (!res.ok) throw new FeedError(`피드 응답 ${res.status}: ${url}`);
      return res.json();
    },
  };
}

/** FEED_URL 이 있으면 원격 JSON, 없으면 mock */
export function resolveSource(env: Record<string, string | undefined> = process.env): FeedSource {
  const url = env.FEED_URL?.trim();
  return url ? remoteSource(url) : mockSource;
}

export async function getDashboard(source: FeedSource = resolveSource()): Promise<DashboardData> {
  return parseDashboard(await source.load());
}

// ---------------------------------------------------------------- 형식 확인

type Obj = Record<string, unknown>;

function isObj(v: unknown): v is Obj {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function need(cond: unknown, path: string, what: string): asserts cond {
  if (!cond) throw new FeedError(`${path}: ${what}`);
}

function str(o: Obj, key: string, path: string): string {
  const v = o[key];
  need(typeof v === "string" && v.trim() !== "", `${path}.${key}`, "빈 글이 아닌 문자열이어야 합니다");
  return v;
}

function num(o: Obj, key: string, path: string): number {
  const v = o[key];
  need(typeof v === "number" && Number.isFinite(v), `${path}.${key}`, "숫자여야 합니다");
  return v;
}

function arr(o: Obj, key: string, path: string): unknown[] {
  const v = o[key];
  need(Array.isArray(v), `${path}.${key}`, "배열이어야 합니다");
  return v;
}

const CATEGORIES: Category[] = ["policy", "loan", "market"];

/**
 * 받은 JSON 이 DashboardData 형식인지 확인하고, 화면이 기대하는 차례로 정리한다.
 * 형식이 틀리면 어느 자리가 틀렸는지 담아 FeedError 를 던진다.
 */
export function parseDashboard(raw: unknown): DashboardData {
  need(isObj(raw), "$", "객체여야 합니다");
  const meta = raw.meta;
  need(isObj(meta), "$.meta", "객체여야 합니다");
  str(meta, "generatedAt", "$.meta");

  const briefing = raw.briefing;
  need(isObj(briefing), "$.briefing", "객체여야 합니다");
  str(briefing, "title", "$.briefing");
  const points = arr(briefing, "points", "$.briefing");
  need(points.length === 3, "$.briefing.points", `3개여야 합니다 (받은 수 ${points.length})`);
  points.forEach((p, i) => {
    const path = `$.briefing.points[${i}]`;
    need(isObj(p), path, "객체여야 합니다");
    need(CATEGORIES.includes(p.category as Category), `${path}.category`, CATEGORIES.join(" | "));
    for (const k of ["id", "keyword", "headline", "detail", "signalLabel"]) str(p, k, path);
  });

  // 지표는 나중에 생긴 칸이라 없으면 빈 목록으로 본다
  const indicators = raw.indicators === undefined ? [] : arr(raw, "indicators", "$");
  indicators.forEach((ind, i) => {
    const path = `$.indicators[${i}]`;
    need(isObj(ind), path, "객체여야 합니다");
    for (const k of ["id", "label", "value", "caption", "period", "source"]) str(ind, k, path);
    arr(ind, "series", path).forEach((p, j) => {
      need(isObj(p), `${path}.series[${j}]`, "객체여야 합니다");
      num(p, "value", `${path}.series[${j}]`);
    });
  });

  const pv = raw.publicVoice;
  need(isObj(pv), "$.publicVoice", "객체여야 합니다");
  num(pv, "sampleSize", "$.publicVoice");
  need(isObj(pv.overall), "$.publicVoice.overall", "객체여야 합니다");
  const issues = arr(pv, "issues", "$.publicVoice");
  issues.forEach((it, i) => {
    const path = `$.publicVoice.issues[${i}]`;
    need(isObj(it), path, "객체여야 합니다");
    for (const k of ["id", "label", "summary"]) str(it, k, path);
    for (const k of ["mentions", "change", "score"]) num(it, k, path);
    need(isObj(it.mix), `${path}.mix`, "객체여야 합니다");
  });

  const glossary = arr(raw, "glossary", "$");
  glossary.forEach((t, i) => {
    const path = `$.glossary[${i}]`;
    need(isObj(t), path, "객체여야 합니다");
    for (const k of ["id", "term", "oneLiner", "analogy"]) str(t, k, path);
  });

  const articles = arr(raw, "articles", "$");
  articles.forEach((a, i) => {
    const path = `$.articles[${i}]`;
    need(isObj(a), path, "객체여야 합니다");
    need(CATEGORIES.includes(a.category as Category), `${path}.category`, CATEGORIES.join(" | "));
    for (const k of ["id", "title", "conclusion"]) str(a, k, path);
    num(a, "readMinutes", path);
  });

  const data = raw as unknown as DashboardData;
  const termIds = new Set((data.glossary as GlossaryTerm[]).map((t) => t.id));
  return {
    ...data,
    meta: { ...data.meta, isSample: data.meta.isSample ?? data.meta.source === "mock" },
    indicators: (indicators as DashboardData["indicators"]).map((ind) => ({
      ...ind,
      // 누르면 열 용어가 사전에 없으면 연결을 버린다
      termId: ind.termId && termIds.has(ind.termId) ? ind.termId : undefined,
    })),
    publicVoice: {
      ...data.publicVoice,
      // 많이 나온 이야기부터
      issues: [...(data.publicVoice.issues as PublicIssue[])].sort((a, b) => b.mentions - a.mentions),
    },
    glossary: (data.glossary as GlossaryTerm[]).map((t) => ({
      ...t,
      aliases: t.aliases ?? [],
      // 없는 용어를 가리키는 연결은 버린다
      related: (t.related ?? []).filter((id) => termIds.has(id) && id !== t.id),
    })),
    articles: [...(data.articles as Article[])].sort((a, b) =>
      b.publishedAt.localeCompare(a.publishedAt),
    ),
    // 접속자 수는 형식이 틀리면 버리고 나머지 화면은 그대로 그린다
    visits: parseVisits(raw.visits),
  };
}

// ---------------------------------------------------------------- 화면용 묶음

export function articlesByCategory(articles: Article[]): Record<Category, Article[]> {
  const out: Record<Category, Article[]> = { policy: [], loan: [], market: [] };
  for (const a of articles) out[a.category].push(a);
  return out;
}
