import { parseDashboard } from "../api";
import type { DashboardData, GlossaryTerm } from "../types";
import type { Collector, RawDocument, Summarizer } from "./types";

const OPINION_KINDS = new Set<RawDocument["kind"]>(["community", "sns", "comments"]);

export interface BuildOptions {
  collectors: Collector[];
  summarizer: Summarizer;
  glossary: GlossaryTerm[];
  /** 며칠치 글을 모을지 */
  windowDays?: number;
  now?: Date;
}

/**
 * 수집기 결과를 요약기에 넘겨 DashboardData 한 장을 만든다.
 * 결과는 화면과 같은 parseDashboard 를 거치므로, 형식이 틀리면 올리기 전에 실패한다.
 */
export async function buildDashboard({
  collectors,
  summarizer,
  glossary,
  windowDays = 7,
  now = new Date(),
}: BuildOptions): Promise<DashboardData> {
  const since = new Date(now.getTime() - windowDays * 24 * 60 * 60 * 1000);
  const batches = await Promise.all(collectors.map((c) => c.collect(since)));
  const docs = dedupe(batches.flat());

  const facts = docs.filter((d) => !OPINION_KINDS.has(d.kind));
  const opinions = docs.filter((d) => OPINION_KINDS.has(d.kind));
  const ctx = { glossary, now };

  const [briefing, publicVoice, articles] = await Promise.all([
    summarizer.briefing(facts, ctx),
    summarizer.publicVoice(opinions, ctx),
    summarizer.articles(facts, ctx),
  ]);

  return parseDashboard({
    meta: { generatedAt: now.toISOString(), source: "remote", isSample: false },
    briefing,
    publicVoice,
    glossary,
    articles,
  });
}

/** 같은 주소나 같은 본문은 한 번만 */
export function dedupe(docs: RawDocument[]): RawDocument[] {
  const seen = new Set<string>();
  return docs.filter((d) => {
    const key = d.url ?? d.body.slice(0, 200);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
