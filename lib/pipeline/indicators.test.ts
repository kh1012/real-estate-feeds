import { describe, expect, it } from "vitest";
import { mockDashboard } from "@/data/mockData";
import { parseDashboard } from "../api";
import {
  buildLoan,
  buildMarket,
  composeFeed,
  daysBetween,
  fmtSigned,
  lastChange,
  monthLabel,
  signalOf,
  streak,
  weekLabel,
} from "./indicators";
import type { SeriesPoint } from "./sources/series";

const weeks = (values: number[], startDay = 2): SeriesPoint[] =>
  values.map((value, i) => ({
    period: `2026${String(40 + i).padStart(2, "0")}`,
    date: `2026-11-${String(startDay + i * 7).padStart(2, "0")}`,
    value,
  }));
const months = (values: number[]): SeriesPoint[] =>
  values.map((value, i) => ({ period: `2026${String(i + 1).padStart(2, "0")}`, value }));

describe("숫자 다루기", () => {
  it("fmtSigned 는 부호를 붙이고 -0 을 0 으로 쓴다", () => {
    expect(fmtSigned(0.0106, 2, "%")).toBe("+0.01%");
    expect(fmtSigned(-0.123, 2, "%")).toBe("-0.12%");
    expect(fmtSigned(-0.001, 2, "%")).toBe("0.00%");
    expect(fmtSigned(0.1, 2, "%p")).toBe("+0.10%p");
  });

  it("signalOf 는 기준보다 작은 움직임을 보합으로 본다", () => {
    expect(signalOf(0.01, 0.02)).toBe("flat");
    expect(signalOf(0.02, 0.02)).toBe("up");
    expect(signalOf(-0.05, 0.02)).toBe("down");
  });

  it("weekLabel · monthLabel", () => {
    expect(weekLabel({ period: "202648", date: "2026-11-23", value: 1 })).toBe("11월 4주");
    expect(weekLabel({ period: "202601", date: "2026-01-05", value: 1 })).toBe("1월 1주");
    expect(weekLabel({ period: "202648", value: 1 })).toBe("2026년 48주차");
    expect(monthLabel("202610")).toBe("10월");
  });

  it("streak 는 끝에서부터 같은 방향으로 이어진 횟수", () => {
    expect(streak([4.34, 4.31, 4.32, 4.36, 4.48])).toEqual({ dir: "up", count: 3 });
    expect(streak([3, 2, 1])).toEqual({ dir: "down", count: 2 });
    expect(streak([1, 1])).toEqual({ dir: "flat", count: 0 });
  });

  it("lastChange · daysBetween", () => {
    const pts = [
      { period: "20260827", value: 3 },
      { period: "20260828", value: 3 },
      { period: "20261126", value: 3.25 },
      { period: "20261127", value: 3.25 },
    ];
    expect(lastChange(pts)).toEqual({ at: pts[2], from: 3 });
    expect(daysBetween("20261126", "20261201")).toBe(5);
  });
});

describe("buildMarket", () => {
  const sale = weeks([103.2830, 103.3109, 103.3218]);
  const jeonse = weeks([103.66, 103.8001, 103.9413]);
  const trades = months([5945, 5599, 6433, 7521, 8946, 7742, 6564, 4589, 3915, 4231]);

  it("주간 지수와 거래량으로 지표 셋과 브리핑 줄을 만든다", () => {
    const b = buildMarket({ sale, jeonse, trades });
    expect(b.indicators.map((i) => [i.id, i.value, i.delta, i.signal])).toEqual([
      ["seoul-sale", "+0.01%", "전주 +0.03%", "flat"],
      ["seoul-jeonse", "+0.14%", "전주 +0.14%", "up"],
      ["seoul-trades", "4,231건", "전달보다 +8%", "up"],
    ]);
    expect(b.point.headline).toBe(
      "서울 아파트 매매가격지수는 지난주보다 0.01% 올라 보합 수준이고, 전세가격지수는 0.14% 올랐습니다.",
    );
    expect(b.point.detail).toContain("10월 서울 아파트 매매 거래량은 4,231건으로 9월보다 8% 늘었습니다.");
    expect(b.point.detail).toContain("가장 많았던 5월(8,946건)의 47% 수준입니다.");
    expect(b.title).toBe("서울 아파트 매매가격은 보합, 전세가격은 오름세입니다.");
    expect(b.point.keyword).toBe("매매 보합");
  });

  it("내림 · 변동 없음 문장", () => {
    const b = buildMarket({ sale: weeks([100, 99.8]), jeonse: weeks([100, 100]), trades: [] });
    expect(b.point.headline).toBe("서울 아파트 매매가격지수는 지난주보다 0.20% 내렸고, 전세가격지수는 변동이 없습니다.");
    expect(b.indicators).toHaveLength(2);
  });

  it("거래량이 최근 12개월 중 가장 많으면 그렇게 쓴다", () => {
    const b = buildMarket({ sale, jeonse, trades: months([3000, 3500]) });
    expect(b.point.detail).toContain("최근 12개월 중 가장 많습니다.");
  });
});

describe("buildLoan", () => {
  const mortgage = months([4.34, 4.31, 4.32, 4.36, 4.48, 4.66, 4.88, 4.98]);

  it("최근 기준금리 변경을 앞세운다", () => {
    const b = buildLoan({
      baseRate: [
        { period: "20261125", value: 3 },
        { period: "20261126", value: 3.25 },
        { period: "20261127", value: 3.25 },
      ],
      mortgage,
    });
    expect(b.point.keyword).toBe("기준금리 인상");
    expect(b.point.signalLabel).toBe("3.00% → 3.25%");
    expect(b.point.headline).toBe(
      "기준금리는 11월 26일 3.00%에서 3.25%로 올랐습니다. 주택담보대출 금리가 평균 4.98%로 6개월 연속 올랐습니다.",
    );
    expect(b.title).toBe("기준금리가 11월 26일 3.25%로 올랐고, 대출 금리는 6개월 연속 올랐습니다.");
    expect(b.indicators[0]).toMatchObject({ value: "4.98%", delta: "전달보다 +0.10%p", note: "기준금리 3.25%" });
  });

  it("오래전 변경은 뒤에 붙인다", () => {
    const b = buildLoan({
      baseRate: [
        { period: "20260827", value: 2.75 },
        { period: "20260828", value: 3 },
        { period: "20261127", value: 3 },
      ],
      mortgage: months([4.98, 4.98]),
    });
    expect(b.point.headline).toBe(
      "주택담보대출 금리는 평균 4.98%로 전달과 같습니다. 기준금리는 8월 28일 3.00%로 오른 뒤 그대로입니다.",
    );
    expect(b.point.keyword).toBe("대출 금리 보합");
  });
});

describe("composeFeed", () => {
  it("실제 부분과 예시 부분을 합치고 형식 확인을 통과한다", () => {
    const market = buildMarket({ sale: weeks([100, 100.1, 100.2]), jeonse: weeks([100, 100.1, 100.2]), trades: [] });
    const feed = parseDashboard(composeFeed({ now: new Date("2026-12-01T22:00:00Z"), market, base: mockDashboard }));
    expect(feed.meta).toMatchObject({ source: "remote", isSample: false });
    expect(feed.briefing.points.map((p) => [p.category, !!p.sample])).toEqual([
      ["policy", true],
      ["loan", true],
      ["market", false],
    ]);
    expect(feed.publicVoice.sample).toBe(true);
    expect(feed.articles.every((a) => a.sample)).toBe(true);
    expect(feed.indicators.map((i) => i.termId)).toEqual(["price-index", "price-index"]);
  });

  it("정책 · 여론이 있으면 그 부분만 실제로, 실제 글이 없는 탭은 예시로 채운다", () => {
    const market = buildMarket({ sale: weeks([100, 100.1]), jeonse: weeks([100, 100.1]), trades: [] });
    const policyPoint = { ...mockDashboard.briefing.points[0], id: "p-real", sample: undefined };
    const article = { ...mockDashboard.articles.find((a) => a.category === "policy")!, id: "pn-1", sample: undefined };
    const voice = { ...mockDashboard.publicVoice, sample: undefined, channels: [{ channel: "youtube" as const, share: 100 }] };
    const feed = parseDashboard(
      composeFeed({ now: new Date("2026-12-01T22:00:00Z"), market, policy: { point: policyPoint, articles: [article] }, voice, base: mockDashboard }),
    );
    expect(feed.briefing.points.map((p) => [p.category, !!p.sample])).toEqual([
      ["policy", false],
      ["loan", true],
      ["market", false],
    ]);
    expect(feed.publicVoice.sample).toBeUndefined();
    const byCat = (c: string) => feed.articles.filter((a) => a.category === c);
    expect(byCat("policy").map((a) => [a.id, !!a.sample])).toEqual([["pn-1", false]]);
    expect(byCat("loan").every((a) => a.sample)).toBe(true);
    expect(byCat("market").length).toBeGreaterThan(0);
  });

  it("시장 · 대출이 모두 없으면 만들지 않는다", () => {
    expect(() => composeFeed({ now: new Date(), base: mockDashboard })).toThrow();
  });
});
