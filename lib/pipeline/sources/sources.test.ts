import { describe, expect, it } from "vitest";
import { fetchEcosSeries, parseEcos, ECOS } from "./ecos";
import { fetchRebSeries, parseRebData, REB } from "./reb";
import { redact } from "./series";
import { collectCohort, searchVideos, topComments } from "./youtube";

// 2026-12-01 실제 응답에서 줄인 모양
const rebOk = {
  SttsApiTblData: [
    { head: [{ list_total_count: 2 }, { RESULT: { CODE: "INFO-000", MESSAGE: "정상 처리되었습니다." } }] },
    {
      row: [
        { WRTTIME_IDTFR_ID: "202648", WRTTIME_DESC: "2026-11-23", DTA_VAL: 103.321797841861 },
        { WRTTIME_IDTFR_ID: "202647", WRTTIME_DESC: "2026-11-16", DTA_VAL: 103.310889029984 },
      ],
    },
  ],
};

describe("R-ONE", () => {
  it("시점 차례로 정렬해 읽는다", () => {
    expect(parseRebData(rebOk)).toEqual([
      { period: "202647", date: "2026-11-16", value: 103.310889029984 },
      { period: "202648", date: "2026-11-23", value: 103.321797841861 },
    ]);
  });

  it("자료 없음(INFO-200)은 빈 목록, 키 오류는 SourceError", () => {
    expect(parseRebData({ RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." } })).toEqual([]);
    expect(() => parseRebData({ RESULT: { CODE: "ERROR-290", MESSAGE: "인증키가 유효하지 않습니다." } })).toThrow(
      "ERROR-290",
    );
  });

  it("네트워크 오류 글에서 인증키를 가린다", async () => {
    const key = "SECRET-KEY-123";
    const p = fetchRebSeries({
      key,
      table: REB.weeklySale,
      regionId: "50008",
      start: "202501",
      end: "202653",
      fetch: async (url) => {
        throw new Error(`connect failed ${url}`);
      },
    });
    await expect(p).rejects.toThrow("***");
    await expect(p).rejects.not.toThrow(key);
  });
});

describe("ECOS", () => {
  it("행을 읽고 정렬한다", () => {
    const body = { StatisticSearch: { row: [{ TIME: "202610", DATA_VALUE: "4.98" }, { TIME: "202609", DATA_VALUE: "4.88" }] } };
    expect(parseEcos(body)).toEqual([
      { period: "202609", value: 4.88 },
      { period: "202610", value: 4.98 },
    ]);
  });

  it("오류 코드", () => {
    expect(parseEcos({ RESULT: { CODE: "INFO-200", MESSAGE: "해당하는 데이터가 없습니다." } })).toEqual([]);
    expect(() => parseEcos({ RESULT: { CODE: "INFO-100", MESSAGE: "인증키가 유효하지 않습니다." } })).toThrow("INFO-100");
  });

  it("HTTP 오류에도 키를 내보내지 않는다", async () => {
    const key = "ECOS-SECRET";
    const p = fetchEcosSeries({
      key,
      series: ECOS.mortgage,
      cycle: "M",
      start: "202501",
      end: "202612",
      fetch: async () => ({ ok: false, status: 500, json: async () => ({}) }),
    });
    await expect(p).rejects.toThrow("HTTP 500");
    await expect(p).rejects.not.toThrow(key);
  });

  it("redact", () => {
    expect(redact("a KEY b KEY", "KEY")).toBe("a *** b ***");
    expect(redact("abc", "")).toBe("abc");
  });
});

describe("YouTube", () => {
  const json = (status: number, body: unknown) => async () => ({ ok: status < 400, status, json: async () => body });

  it("오류 글에서 키를 가린다", async () => {
    const key = "YT-SECRET-KEY";
    const p = searchVideos({
      key,
      query: "전세",
      after: new Date("2026-11-24T00:00:00Z"),
      before: new Date("2026-12-01T00:00:00Z"),
      fetch: json(403, { error: { message: `quota exceeded for key=${key}`, errors: [{ reason: "quotaExceeded" }] } }),
    });
    await expect(p).rejects.toThrow("quotaExceeded");
    await expect(p).rejects.not.toThrow(key);
  });

  it("댓글을 막은 영상은 빈 목록", async () => {
    const list = await topComments({
      key: "k",
      videoId: "v1",
      fetch: json(403, { error: { message: "disabled", errors: [{ reason: "commentsDisabled" }] } }),
    });
    expect(list).toEqual([]);
  });

  it("댓글 원문 · 좋아요를 읽는다", async () => {
    const list = await topComments({
      key: "k",
      videoId: "v1",
      fetch: json(200, {
        items: [
          {
            id: "c1",
            snippet: { topLevelComment: { snippet: { textDisplay: "전세가 없어요", likeCount: 12, publishedAt: "2026-11-30T01:00:00Z" } } },
          },
        ],
      }),
    });
    expect(list).toEqual([{ id: "c1", videoId: "v1", text: "전세가 없어요", likes: 12, publishedAt: "2026-11-30T01:00:00Z" }]);
  });

  it("검색 기간 밖의 영상은 거르고 조회 수 차례로", async () => {
    const calls: string[] = [];
    const fake = async (url: string) => {
      calls.push(url.split("?")[0].split("/").pop()!);
      if (url.includes("/search?")) return { ok: true, status: 200, json: async () => ({ items: [{ id: { videoId: "a" } }, { id: { videoId: "b" } }, { id: { videoId: "c" } }] }) };
      if (url.includes("/videos?"))
        return {
          ok: true,
          status: 200,
          json: async () => ({
            items: [
              { id: "a", snippet: { publishedAt: "2026-11-28T00:00:00Z" }, statistics: { viewCount: "10", commentCount: "3" } },
              { id: "b", snippet: { publishedAt: "2026-11-20T00:00:00Z" }, statistics: { viewCount: "999", commentCount: "3" } },
              { id: "c", snippet: { publishedAt: "2026-11-29T00:00:00Z" }, statistics: { viewCount: "50", commentCount: "3" } },
            ],
          }),
        };
      return { ok: true, status: 200, json: async () => ({ items: [] }) };
    };
    const r = await collectCohort({
      key: "k",
      queries: ["전세"],
      after: new Date("2026-11-24T00:00:00Z"),
      before: new Date("2026-12-01T00:00:00Z"),
      fetch: fake,
    });
    expect(r.videos.map((v) => v.id)).toEqual(["c", "a"]);
    expect(calls).toEqual(["search", "videos", "commentThreads", "commentThreads"]);
  });
});
