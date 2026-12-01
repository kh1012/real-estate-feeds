import { describe, expect, it } from "vitest";
import { buildVoice, displayable, issueSummary, sentimentOf, shareChange, toMix } from "./voice";
import type { YtComment } from "./sources/youtube";

let seq = 0;
const c = (text: string, likes = 0, videoId = "v1"): YtComment => ({
  id: `c${++seq}`,
  videoId,
  text,
  likes,
  publishedAt: "2026-11-30T00:00:00Z",
});

describe("낱말 규칙", () => {
  it("기대 · 우려 낱말 수를 견준다", () => {
    expect(sentimentOf("이자 부담이 너무 커서 걱정입니다")).toBe("worry");
    expect(sentimentOf("집값이 더 떨어져야 젊은 사람도 살 수 있다")).toBe("hope");
    expect(sentimentOf("서울 아파트 거래량 통계가 나왔네요")).toBe("neutral");
  });

  it("정치 · 욕설 · 주소 · 너무 짧은 댓글은 보여 주지 않는다", () => {
    expect(displayable("전세 매물이 단지 전체에 두세 개뿐이에요")).toBe(true);
    expect(displayable("민주당 때문에 전세가 없어졌다")).toBe(false);
    expect(displayable("이런 미친 정책이 어디 있냐 진짜")).toBe(false);
    expect(displayable("자세한 건 https://example.com 에서 보세요")).toBe(false);
    expect(displayable("짧은 글")).toBe(false);
    expect(displayable("😅😅😅😅😅😅😅😅😅😅 좋아요 좋아요")).toBe(false);
  });

  it("toMix 는 합 100", () => {
    expect(toMix(1, 2, 3)).toEqual({ hope: 33, worry: 67, neutral: 0 });
    expect(toMix(0, 0, 0)).toEqual({ hope: 0, neutral: 100, worry: 0 });
  });

  it("shareChange 는 비중의 증감", () => {
    expect(shareChange(20, 100, 10, 100)).toBe(100);
    expect(shareChange(10, 100, 20, 100)).toBe(-50);
    expect(shareChange(5, 100, 0, 100)).toBe(100);
  });

  it("요약 문장", () => {
    expect(
      issueSummary({ label: "전세 · 월세", mentions: 234, total: 1875, change: 16, hope: 20, worry: 60, hasPrev: true }),
    ).toBe("전세 · 월세 이야기가 댓글 234건(12%)에 나왔고, 지난주 영상 댓글보다 비중이 16% 늘었습니다. 우려 표현이 기대보다 많습니다.");
    expect(
      issueSummary({ label: "청약 · 분양", mentions: 9, total: 100, change: 0, hope: 3, worry: 3, hasPrev: false }),
    ).toBe("청약 · 분양 이야기가 댓글 9건(9%)에 나왔습니다. 기대와 우려 표현이 비슷합니다.");
  });
});

describe("buildVoice", () => {
  const cur = [
    ...Array.from({ length: 6 }, (_, i) => c(`전세 매물이 없어서 걱정이 많습니다 ${i}번째 이야기`, 10 + i)),
    ...Array.from({ length: 8 }, (_, i) => c(`금리가 계속 올라 이자 부담이 커졌습니다 ${i}번째`, i)),
    ...Array.from({ length: 5 }, (_, i) => c(`대출 한도가 줄어서 갈아타기 계획이 꼬였어요 ${i}번째`, i)),
    c("민주당이 전세를 망쳤다 이자 부담 걱정", 999),
    c("오늘 날씨가 좋네요 다들 힘내세요"),
  ];
  const prev = [
    ...Array.from({ length: 2 }, () => c("전세 이야기 지난주")),
    ...Array.from({ length: 8 }, () => c("금리 이야기 지난주")),
  ];

  it("많이 나온 이슈부터, 증감과 대표 댓글을 붙인다", () => {
    const v = buildVoice({
      cur: { videos: [], comments: cur },
      prev: { videos: [], comments: prev },
      now: new Date("2026-12-01T00:00:00Z"),
    });
    expect(v.sampleSize).toBe(21);
    expect(v.channels).toEqual([{ channel: "youtube", share: 100 }]);
    expect(v.issues.map((i) => [i.id, i.mentions])).toEqual([
      ["rate", 9],
      ["jeonse", 7],
      ["loan-limit", 5],
    ]);
    const jeonse = v.issues.find((i) => i.id === "jeonse")!;
    expect(jeonse.change).toBeGreaterThan(0);
    expect(jeonse.score).toBe(jeonse.mix.hope - jeonse.mix.worry);
    // 좋아요가 가장 많아도 정치 낱말이 든 댓글은 고르지 않는다
    const shown = v.issues.flatMap((i) => [...i.pros, ...i.cons, ...i.voices.map((x) => x.text)]);
    expect(shown.some((t) => t.includes("민주당"))).toBe(false);
    // 같은 댓글을 두 이슈에 겹쳐 보여 주지 않는다 (해당 댓글이 없을 때의 안내 문장은 빼고 센다)
    const quotes = shown.filter((t) => !t.endsWith("적었습니다."));
    expect(new Set(quotes).size).toBe(quotes.length);
    expect(jeonse.voices[0]?.url).toMatch(/^https:\/\/www\.youtube\.com\/watch\?v=v1&lc=c\d+$/);
    expect(v.note).toContain("유튜브");
  });

  it("이슈로 묶을 댓글이 모자라면 만들지 않는다", () => {
    expect(() =>
      buildVoice({ cur: { videos: [], comments: [c("전세 이야기 하나")] }, now: new Date() }),
    ).toThrow("모자랍니다");
  });
});
