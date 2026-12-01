import type { Article, BriefingPoint, Category } from "../types";
import type { PolicyNews } from "./sources/policy-news";

/**
 * 정책브리핑 정책뉴스에서 주택 · 대출 글을 골라 브리핑 정책 줄과 읽을거리를 만든다.
 * LLM 없이 제목 · 부제목 · 본문 첫 문장을 그대로 쓴다.
 */

const HOUSING =
  /주택|부동산|아파트|전세|월세|전월세|청약|분양|주담대|주택담보|DSR|LTV|가계부채|토지거래|재건축|재개발|정비사업|임대|공공주택|보금자리|디딤돌|그린벨트|택지/g;
const KEY_MINISTRY = /국토교통부|금융위원회/;

const TOPICS: { re: RegExp; keyword: string }[] = [
  { re: /대출|DSR|LTV|가계부채|주담대|주택담보/, keyword: "대출 규제" },
  { re: /토지거래|허가구역|조정대상|투기과열|규제지역/, keyword: "규제 지역" },
  { re: /전세|월세|임대차|전월세|세입자/, keyword: "전월세 대책" },
  { re: /종부세|보유세|양도세|취득세|재산세|세제|과세/, keyword: "부동산 세제" },
  { re: /청약|분양|특공/, keyword: "청약 · 분양" },
  { re: /공급|공공주택|택지|신도시|착공|재건축|재개발|정비/, keyword: "주택 공급" },
];

const LOAN = /대출|DSR|LTV|가계부채|주담대|주택담보|금리|보금자리|디딤돌|정책금융/;
const MARKET = /동향|통계|거래량|실거래|가격|시장|미분양|입주\s?물량/;

function hits(text: string): number {
  return text.match(HOUSING)?.length ?? 0;
}

export function relevance(n: PolicyNews): number {
  const t = hits(n.title);
  const s = hits(n.subTitles.join(" "));
  const b = Math.min(hits(n.body), 6);
  if (t === 0 && s === 0 && b < 3) return 0;
  return t * 3 + s * 2 + b + (KEY_MINISTRY.test(n.ministry) ? 2 : 0);
}

export function topicOf(text: string): string {
  return TOPICS.find((t) => t.re.test(text))?.keyword ?? "부동산 정책";
}

/** 제목으로 먼저 정하고, 제목에 없을 때만 부제목을 본다. 부제목은 곁가지 낱말(공공분양 · 미분양 등)이 많다 */
export function topicOfNews(n: PolicyNews): string {
  const byTitle = topicOf(n.title);
  return byTitle !== "부동산 정책" ? byTitle : topicOf(n.subTitles.join(" "));
}

/** 분류는 제목으로만 정한다 */
export function categoryOf(n: PolicyNews): Category {
  if (LOAN.test(n.title)) return "loan";
  if (MARKET.test(n.title)) return "market";
  return "policy";
}

/** 끝에 마침표를 붙인다. 이미 문장 부호 · 닫는 따옴표 · 말줄임표로 끝나면 그대로 둔다 */
export function withPeriod(s: string): string {
  return /[.!?…"”'’)\]]$/.test(s) ? s : `${s}.`;
}

/** 문장 단위로 자른다. 너무 짧은 조각은 버린다 */
export function sentences(text: string): string[] {
  return text
    .split(/\n+|(?<=[다요음함임됨])\.\s+|(?<=\.)\s+(?=[가-힣A-Z"“'‘(])/)
    .map((s) => s.replace(/^[\s\-•·○◆■□▶▷※*]+/, "").trim())
    .map(withPeriod)
    .filter((s) => s.length >= 15 && !/^(사진|자료|출처|문의|담당)/.test(s));
}

function clip(s: string, n: number): string {
  return s.length <= n ? s : `${s.slice(0, n - 1).trimEnd()}…`;
}

function mmdd(iso: string): string {
  return `${Number(iso.slice(5, 7))}월 ${Number(iso.slice(8, 10))}일`;
}

/** 한국어 기사 1분에 약 600자로 잡는다 */
export function readMinutes(text: string): number {
  return Math.max(1, Math.round(text.replace(/\s/g, "").length / 600));
}

export function pickPolicy(news: PolicyNews[]): PolicyNews[] {
  return news
    .map((n) => ({ n, r: relevance(n) }))
    .filter((x) => x.r > 0)
    .sort((a, b) => b.r - a.r || b.n.approvedAt.localeCompare(a.n.approvedAt))
    .map((x) => x.n);
}

export interface PolicyBuilt {
  point: BriefingPoint;
  articles: Article[];
}

export function buildPolicy(news: PolicyNews[], opts: { maxArticles?: number } = {}): PolicyBuilt {
  const picked = pickPolicy(news);
  const top = picked[0];
  if (!top) throw new Error("주택 · 대출 관련 정책뉴스가 없습니다");

  const lead = (n: PolicyNews) => [...n.subTitles.map(withPeriod), ...sentences(n.body)];
  const topLead = lead(top);
  const point: BriefingPoint = {
    id: `p-policy-${top.id}`,
    category: "policy",
    keyword: topicOfNews(top),
    headline: clip(top.title, 70),
    detail: `${topLead
      .slice(0, 2)
      .map((s) => clip(s, 120))
      .join(" ")} (${top.ministry || "정부"}, ${mmdd(top.approvedAt)})`.trim(),
    signal: "flat",
    signalLabel: `${top.ministry || "정부"} 발표`,
  };

  const articles: Article[] = picked.slice(0, opts.maxArticles ?? 8).map((n) => {
    // 뉴스 제목이 곧 결론 문장이라 둘을 같게 둔다(화면은 한 줄만 보여 준다). 부제목 · 본문 첫 문장이 핵심 3줄
    const title = clip(n.title, 80);
    return {
      id: `pn-${n.id}`,
      category: categoryOf(n),
      title,
      conclusion: title,
      points: lead(n)
        .slice(0, 3)
        .map((s) => clip(s, 110)),
      readMinutes: readMinutes(n.body),
      sourceLabel: `정책브리핑 · ${n.ministry || "정부"}`,
      publishedAt: n.approvedAt,
      url: n.url,
    };
  });
  return { point, articles };
}
