import { describe, expect, it, vi } from "vitest";
import { checkFeed, feedCheckUrl } from "./refresh";

const CURRENT = "2026-12-01T08:15:14.492Z";
const feed = (generatedAt: unknown) => Response.json({ meta: { generatedAt } });

describe("feedCheckUrl", () => {
  it("요청마다 주소 끝이 달라 캐시에 남은 옛 응답을 받지 않는다", () => {
    expect(feedCheckUrl("/real-estate-feeds", 1)).toBe("/real-estate-feeds/feed.json?t=1");
    expect(feedCheckUrl("", 2)).toBe("/feed.json?t=2");
  });
});

describe("checkFeed", () => {
  it("배포된 자료가 화면 것보다 뒤에 만든 것이면 newer", async () => {
    const fetch = vi.fn(async () => feed("2026-12-02T21:45:00.000Z"));
    expect(await checkFeed({ url: "/feed.json?t=1", current: CURRENT, fetch })).toBe("newer");
  });

  it("만든 시각이 같거나 앞이면 same", async () => {
    expect(await checkFeed({ url: "/f", current: CURRENT, fetch: async () => feed(CURRENT) })).toBe("same");
    expect(await checkFeed({ url: "/f", current: CURRENT, fetch: async () => feed("2026-11-30T22:00:00.000Z") })).toBe(
      "same",
    );
  });

  it("시간대 표기가 달라도 같은 때면 same", async () => {
    const fetch = async () => feed("2026-12-01T17:15:14.492+09:00");
    expect(await checkFeed({ url: "/f", current: CURRENT, fetch })).toBe("same");
  });

  it("브라우저 캐시를 거치지 않고 받는다", async () => {
    const fetch = vi.fn(async () => feed(CURRENT));
    await checkFeed({ url: "/feed.json?t=1", current: CURRENT, fetch });
    expect(fetch).toHaveBeenCalledWith("/feed.json?t=1", expect.objectContaining({ cache: "no-store" }));
  });

  it("응답이 실패하거나 연결이 끊기면 failed", async () => {
    expect(
      await checkFeed({ url: "/f", current: CURRENT, fetch: async () => new Response("no", { status: 503 }) }),
    ).toBe("failed");
    expect(
      await checkFeed({
        url: "/f",
        current: CURRENT,
        fetch: async () => {
          throw new TypeError("Load failed");
        },
      }),
    ).toBe("failed");
  });

  it("만든 시각을 읽을 수 없으면 failed", async () => {
    expect(await checkFeed({ url: "/f", current: CURRENT, fetch: async () => feed(undefined) })).toBe("failed");
    expect(await checkFeed({ url: "/f", current: CURRENT, fetch: async () => feed("언젠가") })).toBe("failed");
    expect(await checkFeed({ url: "/f", current: CURRENT, fetch: async () => new Response("<html>") })).toBe("failed");
  });
});
