import { describe, expect, it } from "vitest";
import { buildMatcher, indexTermContexts, splitByTerms, termsInUse } from "./glossary";
import type { GlossaryTerm } from "./types";

const term = (id: string, name: string, aliases: string[] = []): GlossaryTerm => ({
  id,
  term: name,
  aliases,
  category: "loan",
  oneLiner: "-",
  analogy: "-",
  related: [],
});

const terms = [
  term("dsr", "DSR", ["총부채원리금상환비율"]),
  term("stress-dsr", "스트레스 DSR"),
  term("land", "토지거래허가구역", ["토허제"]),
];
const matcher = buildMatcher(terms);

describe("splitByTerms", () => {
  it("긴 이름을 먼저 맞춘다", () => {
    expect(splitByTerms("스트레스 DSR을 적용하면", matcher)).toEqual([
      { kind: "term", text: "스트레스 DSR", id: "stress-dsr" },
      { kind: "text", text: "을 적용하면" },
    ]);
  });

  it("같은 용어는 처음 한 번만 단추로 만들고, 안쪽 짧은 이름도 다시 맞추지 않는다", () => {
    const segs = splitByTerms("스트레스 DSR과 스트레스 DSR, 그리고 DSR", matcher);
    expect(segs.filter((s) => s.kind === "term").map((s) => s.text)).toEqual(["스트레스 DSR", "DSR"]);
    expect(segs.map((s) => s.text).join("")).toBe("스트레스 DSR과 스트레스 DSR, 그리고 DSR");
  });

  it("firstOnly 를 끄면 모두 맞춘다", () => {
    const segs = splitByTerms("토허제와 토허제", matcher, { firstOnly: false });
    expect(segs.filter((s) => s.kind === "term")).toHaveLength(2);
  });

  it("다른 이름으로 써도 같은 용어로 본다", () => {
    const segs = splitByTerms("토허제 지역", matcher);
    expect(segs[0]).toEqual({ kind: "term", text: "토허제", id: "land" });
  });

  it("영문 약어는 다른 영문 낱말 안에서 맞추지 않는다", () => {
    expect(splitByTerms("DSRX 지표", matcher)).toEqual([{ kind: "text", text: "DSRX 지표" }]);
  });

  it("한글 조사가 바로 붙어도 맞춘다", () => {
    expect(splitByTerms("DSR이", matcher)[0]).toEqual({ kind: "term", text: "DSR", id: "dsr" });
  });
});

describe("indexTermContexts · termsInUse", () => {
  it("처음 나온 차례와 문장을 기억한다", () => {
    const ctx = indexTermContexts(
      [
        { section: "briefing", text: "토허제가 이어집니다" },
        { section: "publicVoice", text: "DSR 때문에 토허제보다 힘들다" },
      ],
      matcher,
    );
    expect([...ctx.keys()]).toEqual(["land", "dsr"]);
    expect(ctx.get("dsr")).toEqual({ section: "publicVoice", text: "DSR 때문에 토허제보다 힘들다" });
    expect(termsInUse(terms, ctx).map((t) => t.id)).toEqual(["land", "dsr"]);
  });
});
