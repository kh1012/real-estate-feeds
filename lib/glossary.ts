import type { DashboardData, GlossaryTerm } from "./types";

/** 본문에서 용어를 찾는 데 쓰는 목록. 긴 이름이 먼저 오도록 정렬돼 있다 */
export interface TermMatcher {
  entries: { alias: string; id: string }[];
}

export type Segment =
  | { kind: "text"; text: string }
  | { kind: "term"; text: string; id: string };

export function buildMatcher(terms: GlossaryTerm[]): TermMatcher {
  const seen = new Set<string>();
  const entries: TermMatcher["entries"] = [];
  for (const t of terms) {
    for (const alias of [t.term, ...t.aliases]) {
      const a = alias.trim();
      if (!a || seen.has(a)) continue;
      seen.add(a);
      entries.push({ alias: a, id: t.id });
    }
  }
  // "스트레스 DSR" 이 "DSR" 보다 먼저 맞도록 긴 이름부터
  entries.sort((a, b) => b.alias.length - a.alias.length);
  return { entries };
}

const ASCII_WORD = /^[A-Za-z0-9]+$/;
const ASCII_CHAR = /[A-Za-z0-9]/;

/** 영문 약어는 앞뒤가 영문 · 숫자면 맞지 않은 것으로 본다 (DSR 이 DSRs 안에서 맞지 않게) */
function boundaryOk(text: string, start: number, alias: string): boolean {
  if (!ASCII_WORD.test(alias)) return true;
  const before = text[start - 1];
  const after = text[start + alias.length];
  return !(before && ASCII_CHAR.test(before)) && !(after && ASCII_CHAR.test(after));
}

/**
 * 글을 일반 글 조각과 용어 조각으로 나눈다.
 * firstOnly 가 true 면 같은 용어는 처음 한 번만 용어 조각으로 만든다.
 */
export function splitByTerms(
  text: string,
  matcher: TermMatcher,
  { firstOnly = true }: { firstOnly?: boolean } = {},
): Segment[] {
  const out: Segment[] = [];
  const used = new Set<string>();
  let buf = "";
  let i = 0;
  while (i < text.length) {
    const hit = matcher.entries.find(
      (e) => text.startsWith(e.alias, i) && boundaryOk(text, i, e.alias),
    );
    if (!hit) {
      buf += text[i];
      i += 1;
      continue;
    }
    if (firstOnly && used.has(hit.id)) {
      // 이미 표시한 용어는 글로 넘긴다. 안쪽의 짧은 이름이 다시 맞지 않게 통째로 건너뛴다
      buf += hit.alias;
    } else {
      if (buf) out.push({ kind: "text", text: buf });
      buf = "";
      out.push({ kind: "term", text: hit.alias, id: hit.id });
      used.add(hit.id);
    }
    i += hit.alias.length;
  }
  if (buf) out.push({ kind: "text", text: buf });
  return out;
}

export type TextSection = "briefing" | "publicVoice" | "articles";

export interface TermContext {
  section: TextSection;
  /** 용어가 처음 나온 문장 */
  text: string;
}

/** 화면에 보이는 차례대로 대시보드의 글을 모은다 */
export function dashboardTexts(data: DashboardData): { section: TextSection; text: string }[] {
  const out: { section: TextSection; text: string }[] = [];
  const add = (section: TextSection, text: string) => out.push({ section, text });
  add("briefing", data.briefing.title);
  for (const p of data.briefing.points) {
    add("briefing", p.keyword);
    add("briefing", p.headline);
    add("briefing", p.detail);
  }
  for (const issue of data.publicVoice.issues) {
    add("publicVoice", issue.summary);
    issue.pros.forEach((t) => add("publicVoice", t));
    issue.cons.forEach((t) => add("publicVoice", t));
  }
  for (const a of data.articles) {
    add("articles", a.conclusion);
    a.points.forEach((t) => add("articles", t));
  }
  return out;
}

/** 용어 id → 처음 나온 곳. Map 의 순서가 처음 나온 차례다 */
export function indexTermContexts(
  texts: { section: TextSection; text: string }[],
  matcher: TermMatcher,
): Map<string, TermContext> {
  const index = new Map<string, TermContext>();
  for (const { section, text } of texts) {
    for (const seg of splitByTerms(text, matcher)) {
      if (seg.kind === "term" && !index.has(seg.id)) index.set(seg.id, { section, text });
    }
  }
  return index;
}

/** 오늘 대시보드에 나온 용어를 처음 나온 차례로 */
export function termsInUse(
  terms: GlossaryTerm[],
  contexts: Map<string, TermContext>,
): GlossaryTerm[] {
  const byId = new Map(terms.map((t) => [t.id, t]));
  return [...contexts.keys()].map((id) => byId.get(id)).filter((t): t is GlossaryTerm => !!t);
}
