import { afterEach, describe, expect, it, vi } from "vitest";
import { mockDashboard } from "@/data/mockData";
import { FeedError, getDashboard, mockSource, parseDashboard, remoteSource, resolveSource } from "./api";

describe("resolveSource", () => {
  it("FEED_URL 이 없으면 mock", () => {
    expect(resolveSource({}).name).toBe("mock");
    expect(resolveSource({ FEED_URL: "  " }).name).toBe("mock");
  });
  it("FEED_URL 이 있으면 remote", () => {
    expect(resolveSource({ FEED_URL: "https://example.com/feed.json" }).name).toBe("remote");
  });
});

describe("getDashboard", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("mock 자료를 형식 확인 뒤 돌려준다", async () => {
    const data = await getDashboard(mockSource);
    expect(data.meta.isSample).toBe(true);
    expect(data.briefing.points).toHaveLength(3);
  });

  it("원격 응답이 실패하면 FeedError", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("no", { status: 503 })));
    await expect(getDashboard(remoteSource("https://example.com/feed.json"))).rejects.toBeInstanceOf(FeedError);
  });

  it("원격 JSON 도 같은 형식 확인을 거친다", async () => {
    const remote = { ...structuredClone(mockDashboard), meta: { generatedAt: "2026-12-02T07:00:00+09:00", source: "remote" } };
    vi.stubGlobal("fetch", vi.fn(async () => Response.json(remote)));
    const data = await getDashboard(remoteSource("https://example.com/feed.json"));
    expect(data.meta.source).toBe("remote");
    expect(data.meta.isSample).toBe(false);
  });
});

describe("parseDashboard", () => {
  it("이슈는 언급량 많은 차례, 글은 최신 차례로 정리한다", () => {
    const raw = structuredClone(mockDashboard);
    raw.publicVoice.issues.reverse();
    raw.articles.reverse();
    const data = parseDashboard(raw);
    const mentions = data.publicVoice.issues.map((i) => i.mentions);
    expect(mentions).toEqual([...mentions].sort((a, b) => b - a));
    const dates = data.articles.map((a) => a.publishedAt);
    expect(dates).toEqual([...dates].sort().reverse());
  });

  it("없는 용어를 가리키는 연결은 버린다", () => {
    const raw = structuredClone(mockDashboard);
    raw.glossary[0].related = ["stress-dsr", "nope", raw.glossary[0].id];
    expect(parseDashboard(raw).glossary[0].related).toEqual(["stress-dsr"]);
  });

  it("브리핑이 3줄이 아니면 자리를 알려 준다", () => {
    const raw = structuredClone(mockDashboard);
    raw.briefing.points.pop();
    expect(() => parseDashboard(raw)).toThrow("$.briefing.points: 3개여야 합니다 (받은 수 2)");
  });

  it("빈 글이 있으면 자리를 알려 준다", () => {
    const raw = structuredClone(mockDashboard);
    raw.articles[1].conclusion = " ";
    expect(() => parseDashboard(raw)).toThrow("$.articles[1].conclusion");
  });
});
