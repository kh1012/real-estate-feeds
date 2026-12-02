import { describe, expect, it, vi } from "vitest";
import { parseDashboard } from "./api";
import { mockDashboard } from "@/data/mockData";
import {
  collectVisits,
  dayKey,
  parseVisits,
  recentDates,
  recordVisit,
  seoulDate,
  sparkGeometry,
  withLive,
  type VisitsFetch,
} from "./visits";

/** 키마다 값을 든 가짜 카운터. hit 은 1 올리고, 없는 키의 get 은 404 */
function fakeCounter(initial: Record<string, number> = {}) {
  const values = new Map(Object.entries(initial));
  const calls: string[] = [];
  const fetch: VisitsFetch = async (url) => {
    const m = /\/(hit|get)\/([^/]+)\/([^/?]+)$/.exec(url);
    if (!m) return new Response("bad", { status: 400 });
    const [, op, , key] = m;
    calls.push(`${op} ${key}`);
    if (op === "hit") values.set(key, (values.get(key) ?? 0) + 1);
    if (!values.has(key)) return Response.json({ error: "Key not found" }, { status: 404 });
    return Response.json({ value: values.get(key) });
  };
  return { fetch, calls, values };
}

describe("seoulDate · dayKey · recentDates", () => {
  it("서울 날짜로 하루를 가른다", () => {
    expect(seoulDate(new Date("2026-12-02T14:59:59Z"))).toBe("2026-12-02");
    expect(seoulDate(new Date("2026-12-02T15:00:00Z"))).toBe("2026-12-03");
    expect(dayKey("2026-12-03")).toBe("d20261203");
  });

  it("집계를 시작한 날부터 오늘까지, 오래된 것부터", () => {
    const now = new Date("2026-12-05T03:00:00Z");
    expect(recentDates(now, 30, "2026-12-03")).toEqual(["2026-12-03", "2026-12-04", "2026-12-05"]);
  });

  it("날짜 수가 한도를 넘으면 최근 것만", () => {
    const now = new Date("2027-01-10T03:00:00Z");
    const dates = recentDates(now, 30, "2026-12-03");
    expect(dates).toHaveLength(30);
    expect(dates[0]).toBe("2026-12-12");
    expect(dates.at(-1)).toBe("2027-01-10");
  });

  it("시작한 날보다 앞이면 빈 목록", () => {
    expect(recentDates(new Date("2026-12-01T03:00:00Z"), 30, "2026-12-03")).toEqual([]);
  });
});

describe("recordVisit", () => {
  const now = new Date("2026-12-04T03:00:00Z"); // 서울 12-04 12:00

  it("그날 처음이면 누적과 그날 키를 올린다", async () => {
    const c = fakeCounter({ total: 10, d20261203: 6, d20261204: 4 });
    const r = await recordVisit({ now, lastCounted: "2026-12-03", count: true, fetch: c.fetch });
    expect(r).toEqual({ date: "2026-12-04", total: 11, today: 5, yesterday: 6, counted: true });
    expect(c.calls.sort()).toEqual(["get d20261203", "hit d20261204", "hit total"]);
  });

  it("그날 이미 셌으면 읽기만 한다", async () => {
    const c = fakeCounter({ total: 10, d20261203: 6, d20261204: 4 });
    const r = await recordVisit({ now, lastCounted: "2026-12-04", count: true, fetch: c.fetch });
    expect(r).toEqual({ date: "2026-12-04", total: 10, today: 4, yesterday: 6, counted: false });
    expect(c.calls.every((x) => x.startsWith("get "))).toBe(true);
  });

  it("세지 않는 환경(개발 · 로컬)은 처음이어도 읽기만 한다", async () => {
    const c = fakeCounter({ total: 10 });
    const r = await recordVisit({ now, lastCounted: null, count: false, fetch: c.fetch });
    expect(r.counted).toBe(false);
    expect(c.values.get("total")).toBe(10);
  });

  it("아직 없는 키는 0", async () => {
    const c = fakeCounter();
    const r = await recordVisit({ now, lastCounted: "2026-12-04", count: true, fetch: c.fetch });
    expect(r).toMatchObject({ total: 0, today: 0, yesterday: 0 });
  });

  it("응답이 실패하면 던진다 (호출한 쪽이 센 날짜를 저장하지 않게)", async () => {
    const fetch: VisitsFetch = async () => new Response("no", { status: 503 });
    await expect(recordVisit({ now, lastCounted: null, count: true, fetch })).rejects.toThrow();
    const offline: VisitsFetch = async () => {
      throw new TypeError("Load failed");
    };
    await expect(recordVisit({ now, lastCounted: null, count: true, fetch: offline })).rejects.toThrow();
  });
});

describe("collectVisits", () => {
  it("날짜별 수와 그날까지의 누적을 만든다", async () => {
    const c = fakeCounter({ total: 20, d20261203: 5, d20261205: 8 });
    const wait = vi.fn(async () => {});
    const stats = await collectVisits({ now: new Date("2026-12-05T03:00:00Z"), since: "2026-12-03", fetch: c.fetch, wait });
    expect(stats.total).toBe(20);
    expect(stats.days).toEqual([
      { date: "2026-12-03", count: 5, total: 12 },
      { date: "2026-12-04", count: 0, total: 12 },
      { date: "2026-12-05", count: 8, total: 20 },
    ]);
    // 읽기만 한다
    expect(c.calls.every((x) => x.startsWith("get "))).toBe(true);
    // 요청 사이를 띄운다 (10초에 30건 한도)
    expect(wait).toHaveBeenCalled();
  });

  it("하나라도 실패하면 던진다 (틀린 0 을 그래프에 넣지 않게)", async () => {
    const fetch: VisitsFetch = async (url) => (url.includes("d20261204") ? new Response("no", { status: 429 }) : Response.json({ value: 1 }));
    await expect(
      collectVisits({ now: new Date("2026-12-05T03:00:00Z"), since: "2026-12-03", fetch, wait: async () => {} }),
    ).rejects.toThrow();
  });
});

describe("withLive", () => {
  const built = {
    total: 12,
    days: [
      { date: "2026-12-03", count: 5, total: 5 },
      { date: "2026-12-04", count: 7, total: 12 },
    ],
  };

  it("빌드한 날 안에 열면 그날 값만 바꾼다", () => {
    const s = withLive(built, { date: "2026-12-04", total: 15, today: 9, yesterday: 5 });
    expect(s).toEqual({
      total: 15,
      days: [
        { date: "2026-12-03", count: 5, total: 6 },
        { date: "2026-12-04", count: 9, total: 15 },
      ],
    });
  });

  it("자정이 지나 열면 어제 값을 끝난 값으로 바꾸고 오늘을 붙인다", () => {
    const s = withLive(built, { date: "2026-12-05", total: 30, today: 3, yesterday: 22 });
    expect(s.days).toEqual([
      { date: "2026-12-03", count: 5, total: 5 },
      { date: "2026-12-04", count: 22, total: 27 },
      { date: "2026-12-05", count: 3, total: 30 },
    ]);
  });

  it("빌드 때 자료가 없으면 지금 받은 값만으로", () => {
    const s = withLive(undefined, { date: "2026-12-03", total: 2, today: 2, yesterday: 0 }, "2026-12-03");
    expect(s).toEqual({ total: 2, days: [{ date: "2026-12-03", count: 2, total: 2 }] });
  });

  it("집계를 시작하기 전 날짜는 붙이지 않는다", () => {
    const s = withLive(undefined, { date: "2026-12-04", total: 9, today: 4, yesterday: 5 }, "2026-12-04");
    expect(s.days.map((d) => d.date)).toEqual(["2026-12-04"]);
  });

  it("빌드 때 누적이 지금 값과 어긋나도 누적이 뒤로 가지 않게 맞춘다", () => {
    const s = withLive(built, { date: "2026-12-05", total: 8, today: 3, yesterday: 2 });
    expect(s.days.map((d) => d.total)).toEqual([3, 5, 8]);
  });
});

describe("parseVisits · parseDashboard", () => {
  it("형식이 맞으면 그대로, 틀리면 버린다 (접속자 수 때문에 화면이 깨지지 않게)", () => {
    const ok = { total: 3, days: [{ date: "2026-12-03", count: 3, total: 3 }] };
    expect(parseVisits(ok)).toEqual(ok);
    expect(parseVisits(undefined)).toBeUndefined();
    expect(parseVisits({ total: "3", days: [] })).toBeUndefined();
    expect(parseVisits({ total: 3, days: [{ date: 1, count: 3, total: 3 }] })).toBeUndefined();
  });

  it("parseDashboard 는 visits 가 틀려도 던지지 않는다", () => {
    const raw = { ...structuredClone(mockDashboard), visits: { total: "x" } };
    expect(parseDashboard(raw).visits).toBeUndefined();
    const good = { ...structuredClone(mockDashboard), visits: { total: 1, days: [{ date: "2026-12-03", count: 1, total: 1 }] } };
    expect(parseDashboard(good).visits?.total).toBe(1);
  });
});

describe("sparkGeometry", () => {
  it("값이 둘 이상이면 왼쪽 끝에서 오른쪽 끝까지 편다 (위가 큰 값)", () => {
    const g = sparkGeometry([0, 5, 10]);
    expect(g.points).toEqual([
      { x: 0, y: 100 },
      { x: 50, y: 50 },
      { x: 100, y: 0 },
    ]);
    expect(g.line).toBe("M0,100 L50,50 L100,0");
    expect(g.area).toBe("M0,100 L50,50 L100,0 L100,100 L0,100 Z");
  });

  it("값이 하나면 오른쪽 끝의 점 하나", () => {
    const g = sparkGeometry([7]);
    expect(g.points).toEqual([{ x: 100, y: 0 }]);
    expect(g.line).toBe("");
  });

  it("값이 모두 0 이면 바닥의 수평선", () => {
    expect(sparkGeometry([0, 0]).points.map((p) => p.y)).toEqual([100, 100]);
  });

  it("세로축은 0 에서 시작한다 (누적은 0 에서 쌓인 양이라)", () => {
    expect(sparkGeometry([50, 100]).points.map((p) => p.y)).toEqual([50, 0]);
  });
});
