import { scoreLabel } from "../format";
import type { PublicIssue, PublicVoice, SentimentMix, Voice } from "../types";
import type { YtComment, YtVideo } from "./sources/youtube";

/**
 * 유튜브 부동산 영상 댓글로 여론 부분을 만든다. LLM 없이 낱말 규칙으로 센다.
 * - 이슈: 정해 둔 낱말 묶음이 든 댓글 수
 * - 기대 · 우려: 댓글에 든 기대 낱말과 우려 낱말 수를 견줌
 * - 증감: 지난주에 올라온 영상의 댓글과 견준 언급 비중의 차이
 * - 대표 반응: 좋아요가 많은 댓글 원문. 정치인 · 정당 이름, 욕설, 주소가 든 댓글은 보여 주지 않는다
 */

export interface Cohort {
  videos: YtVideo[];
  comments: YtComment[];
}

export interface IssueRule {
  id: string;
  /** 화면 태그. 사전에 있는 용어를 쓰면 밑줄이 그어진다 */
  label: string;
  re: RegExp;
}

export const ISSUE_RULES: IssueRule[] = [
  { id: "loan-limit", label: "대출 한도 · DSR", re: /대출|DSR|디에스알|LTV|한도|영끌|갭투/i },
  { id: "rate", label: "대출 이자 부담", re: /금리|이자|주담대|변동/ },
  { id: "price", label: "집값 흐름", re: /집값|아파트\s?값|매매가|시세|가격|폭락|급매|호가|신고가|폭등|거품|버블|반토막|하락장|상승장/ },
  { id: "jeonse", label: "전세 · 월세", re: /전세|월세|세입자|임대|보증금/ },
  { id: "tax", label: "보유세 · 세금", re: /보유세|종부세|재산세|양도세|취득세|세금|증세|과세/ },
  { id: "polarization", label: "지역 양극화", re: /양극화|강남|상급지|외곽|지방|노도강|한강벨트|핵심지/ },
  { id: "supply", label: "공급 · 재건축", re: /공급|재건축|재개발|신도시|착공|입주|정비사업/ },
  { id: "land-permit", label: "토허제 · 실거주", re: /토허|토지거래|허가구역|실거주/ },
  { id: "subscription", label: "청약 · 분양", re: /청약|분양|당첨|가점|특공/ },
];

const HOPE =
  /기대|좋[다아은네겠]|다행|환영|잘[했한하]|잘\s?됐|찬성|기회|희망|감사|안정|반갑|정상화|떨어져야|더 떨어|반토막|내려[야가와]|싸[게지]|살\s?수\s?있|회복|반등/g;
const WORRY =
  /걱정|불안|무섭|무서|힘들|부담|못\s?사|포기|망[했하친치쳐]|말아먹|최악|답답|억울|화[가나]|미[쳤친]|곡소리|폭탄|죽[겠는어]|반대|실패|비싸|폭등|거지|노예|한숨|절망|어렵|무너|처참|고통|가난|끝났|폭망|난감|비명|큰일|위험|공포|비상|막막|파산|깡통|사기/g;

/** 보여 주지 않을 댓글: 정치인 · 정당 · 진영 낱말 */
const POLITICAL =
  /이재명|이죄명|재명|잼|윤석열|석열|문재인|문재앙|박근혜|이명박|한동훈|이준석|김건희|민주당|국힘|국민의힘|더불어|정의당|좌파|우파|좌빨|빨갱|공산|사회주의|베네수엘라|탄핵|정권|선거|선관위|투표|개딸|수박|중공|중국|짱깨|신천지|공소|사법부|대통령|여당|야당|국회|총선|대선|지선|정치/;
/** 보여 주지 않을 댓글: 욕설 · 비하 */
const PROFANE = /시발|씨발|ㅅㅂ|썅|개새|병신|ㅂㅅ|지랄|좆|존나|졸라|새끼|놈|ㅁㅊ|꺼져|쓰레기|죽어라|매국|역적|미친|미쳤|인간들|한심|멍청|븅/;
const NOISE = /https?:|www\.|@\S|\d{1,2}:\d{2}|ㅋ{4,}|ㅎ{4,}|ㅠ{4,}|ㅜ{4,}/;

export const VOICE_TOP_ISSUES = 6;
/** 이슈 하나로 치려면 이만큼은 언급돼야 한다 */
export const MIN_MENTIONS = 5;

function count(re: RegExp, text: string): number {
  return text.match(re)?.length ?? 0;
}

export function sentimentOf(text: string): "hope" | "worry" | "neutral" {
  const h = count(HOPE, text);
  const w = count(WORRY, text);
  if (h > w) return "hope";
  if (w > h) return "worry";
  return "neutral";
}

/** 화면에 원문으로 보여도 되는 댓글인지 */
export function displayable(text: string): boolean {
  const t = text.trim();
  if (t.length < 12 || t.length > 110) return false;
  if (POLITICAL.test(t) || PROFANE.test(t) || NOISE.test(t)) return false;
  const letters = t.replace(/\s/g, "");
  const hangul = letters.match(/[가-힣]/g)?.length ?? 0;
  return hangul / letters.length >= 0.5;
}

export function cleanText(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

/** 합이 100 이 되게 반올림 */
export function toMix(hope: number, worry: number, total: number): SentimentMix {
  if (total <= 0) return { hope: 0, neutral: 100, worry: 0 };
  const h = Math.round((hope / total) * 100);
  const w = Math.round((worry / total) * 100);
  return { hope: h, worry: w, neutral: Math.max(0, 100 - h - w) };
}

function share(n: number, total: number): number {
  return total > 0 ? n / total : 0;
}

/** 지난주보다 비중이 몇 % 늘었는지. 지난주 언급이 없으면 100 으로 묶는다 */
export function shareChange(cur: number, curTotal: number, prev: number, prevTotal: number): number {
  const a = share(cur, curTotal);
  const b = share(prev, prevTotal);
  if (b === 0) return a > 0 ? 100 : 0;
  return Math.max(-99, Math.min(300, Math.round((a / b - 1) * 100)));
}

const fmt = (n: number) => n.toLocaleString("ko-KR");

export function issueSummary(o: {
  label: string;
  mentions: number;
  total: number;
  change: number;
  hope: number;
  worry: number;
  hasPrev: boolean;
}): string {
  const pct = Math.round(share(o.mentions, o.total) * 100);
  const head = `${o.label} 이야기가 댓글 ${fmt(o.mentions)}건(${pct}%)에 나왔고`;
  const trend = !o.hasPrev
    ? ""
    : Math.abs(o.change) < 5
      ? ", 지난주 영상 댓글과 비중이 비슷합니다."
      : `, 지난주 영상 댓글보다 비중이 ${Math.abs(o.change)}% ${o.change > 0 ? "늘었습니다" : "줄었습니다"}.`;
  const tone =
    o.worry > o.hope * 1.5
      ? "우려 표현이 기대보다 많습니다."
      : o.hope > o.worry * 1.5
        ? "기대 표현이 우려보다 많습니다."
        : "기대와 우려 표현이 비슷합니다.";
  return `${head}${trend || "."} ${tone}`.replace("나왔고.", "나왔습니다.");
}

export function commentUrl(c: YtComment): string {
  return `https://www.youtube.com/watch?v=${c.videoId}&lc=${c.id}`;
}

export function buildVoice(opts: { cur: Cohort; prev?: Cohort; now: Date }): PublicVoice {
  const { cur, prev, now } = opts;
  const comments = cur.comments.filter((c) => c.text.trim() !== "");
  const total = comments.length;
  if (total === 0) throw new Error("댓글이 없습니다");
  const prevComments = prev?.comments ?? [];
  const hasPrev = prevComments.length > 0;

  const tone = new Map(comments.map((c) => [c.id, sentimentOf(c.text)]));
  const overallHope = comments.filter((c) => tone.get(c.id) === "hope").length;
  const overallWorry = comments.filter((c) => tone.get(c.id) === "worry").length;
  const overallMix = toMix(overallHope, overallWorry, total);
  const overallScore = overallMix.hope - overallMix.worry;

  const ranked = ISSUE_RULES.map((rule) => ({
    rule,
    hits: comments.filter((c) => rule.re.test(c.text)),
    prevHits: prevComments.filter((c) => rule.re.test(c.text)).length,
  }))
    .filter((x) => x.hits.length >= MIN_MENTIONS)
    .sort((a, b) => b.hits.length - a.hits.length)
    .slice(0, VOICE_TOP_ISSUES);
  if (ranked.length < 3) throw new Error(`이슈로 묶을 댓글이 모자랍니다 (${ranked.length}개)`);

  // 같은 댓글을 여러 이슈에 겹쳐 보여 주지 않는다. 많이 나온 이슈가 먼저 고른다
  const used = new Set<string>();
  const pick = (list: YtComment[], n: number): YtComment[] => {
    const out: YtComment[] = [];
    const seenText = new Set<string>();
    for (const c of list) {
      const t = cleanText(c.text);
      if (used.has(c.id) || seenText.has(t) || !displayable(t)) continue;
      out.push(c);
      used.add(c.id);
      seenText.add(t);
      if (out.length >= n) break;
    }
    return out;
  };

  const issues: PublicIssue[] = ranked.map(({ rule, hits, prevHits }) => {
    const byLikes = [...hits].sort((a, b) => b.likes - a.likes);
    const hope = hits.filter((c) => tone.get(c.id) === "hope");
    const worry = hits.filter((c) => tone.get(c.id) === "worry");
    const mix = toMix(hope.length, worry.length, hits.length);
    const change = hasPrev ? shareChange(hits.length, total, prevHits, prevComments.length) : 0;
    const pros = pick(
      byLikes.filter((c) => tone.get(c.id) === "hope"),
      2,
    ).map((c) => cleanText(c.text));
    const cons = pick(
      byLikes.filter((c) => tone.get(c.id) === "worry"),
      2,
    ).map((c) => cleanText(c.text));
    const voices: Voice[] = pick(byLikes, 2).map((c) => ({
      text: cleanText(c.text),
      channel: "youtube",
      url: commentUrl(c),
      likes: c.likes,
    }));
    return {
      id: rule.id,
      label: rule.label,
      summary: issueSummary({
        label: rule.label,
        mentions: hits.length,
        total,
        change,
        hope: hope.length,
        worry: worry.length,
        hasPrev,
      }),
      mentions: hits.length,
      change,
      score: mix.hope - mix.worry,
      mix,
      pros: pros.length ? pros : ["기대 쪽 낱말이 든 댓글이 적었습니다."],
      cons: cons.length ? cons : ["우려 쪽 낱말이 든 댓글이 적었습니다."],
      voices,
    };
  });

  const videoIds = new Set(comments.map((c) => c.videoId));
  return {
    collectedAt: now.toISOString(),
    sampleSize: total,
    windowDays: 7,
    channels: [{ channel: "youtube", share: 100 }],
    overall: { ...overallMix, score: overallScore, label: scoreLabel(overallScore) },
    issues,
    note: `최근 7일 유튜브 부동산 영상 ${videoIds.size}개의 댓글을 낱말 규칙으로 센 값입니다. 기대와 우려는 댓글에 든 낱말로 가른 대략 값입니다.`,
  };
}
