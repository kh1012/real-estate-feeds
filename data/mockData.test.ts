import { describe, expect, it } from "vitest";
import { buildMatcher, dashboardTexts, indexTermContexts } from "@/lib/glossary";
import { mockDashboard as d } from "./mockData";

// mock 자료끼리 숫자 · 연결이 맞는지 본다. 파이프라인이 낼 자료도 같은 규칙을 지켜야 한다
describe("mockData", () => {
  const mixes = [d.publicVoice.overall, ...d.publicVoice.issues.map((i) => ({ ...i.mix, score: i.score }))];

  it("여론 비율은 합 100, 점수는 기대 - 우려", () => {
    for (const m of mixes) {
      expect(m.hope + m.neutral + m.worry).toBe(100);
      expect(m.score).toBe(m.hope - m.worry);
    }
  });

  it("채널 비중 합은 100", () => {
    expect(d.publicVoice.channels.reduce((s, c) => s + c.share, 0)).toBe(100);
  });

  it("관련 용어는 모두 있는 용어", () => {
    const ids = new Set(d.glossary.map((t) => t.id));
    for (const t of d.glossary) for (const r of t.related) expect(ids.has(r), `${t.id} → ${r}`).toBe(true);
  });

  it("용어 이름은 서로 겹치지 않는다", () => {
    const names = d.glossary.flatMap((t) => [t.term, ...t.aliases]);
    expect(new Set(names).size).toBe(names.length);
  });

  it("읽을거리 탭마다 글이 있다", () => {
    for (const c of ["policy", "loan", "market"] as const) {
      expect(d.articles.some((a) => a.category === c)).toBe(true);
    }
  });

  it("브리핑과 여론 글에 용어가 5개 넘게 나온다", () => {
    const ctx = indexTermContexts(dashboardTexts(d), buildMatcher(d.glossary));
    expect(ctx.size).toBeGreaterThan(5);
  });
});
