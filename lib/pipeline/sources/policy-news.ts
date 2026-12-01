import { redact, SourceError } from "./series";

/**
 * 정책브리핑 정책뉴스 (공공데이터포털 15095335, 문화체육관광부 제공).
 * 키는 DATA_GO_KR_KEY 를 쓰고, 공공데이터포털에서 이 API 를 활용신청해야 열린다.
 * 응답은 XML 이다.
 */
const URL_BASE = "https://apis.data.go.kr/1371000/policyNewsService2/policyNewsList2";

export interface PolicyNews {
  id: string;
  title: string;
  subTitles: string[];
  /** 태그를 걷어낸 본문 */
  body: string;
  ministry: string;
  /** ISO 8601 (서울 시간) */
  approvedAt: string;
  url: string;
}

export type TextFetch = (url: string) => Promise<{ ok: boolean; status: number; text(): Promise<string> }>;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  middot: "·",
  hellip: "…",
  lsquo: "‘",
  rsquo: "’",
  ldquo: "“",
  rdquo: "”",
};

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
    if (e[0] === "#") {
      const code = e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : m;
    }
    return ENTITIES[e.toLowerCase()] ?? m;
  });
}

/** HTML 본문을 문장만 남긴 글로 */
export function htmlToText(html: string): string {
  return decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/p>|<\/div>|<\/li>/gi, "\n")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t ]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

function field(item: string, tag: string): string {
  const m = item.match(new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`));
  if (!m) return "";
  const raw = m[1].trim();
  const cdata = raw.match(/^<!\[CDATA\[([\s\S]*?)\]\]>$/);
  return cdata ? cdata[1] : decodeEntities(raw);
}

/** "11/28/2026 14:30:00" → "2026-11-28T14:30:00+09:00" */
export function parseKoreaDate(s: string): string {
  const m = s.trim().match(/^(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2}):(\d{2})$/);
  if (!m) return "";
  const [, mm, dd, yyyy, hh, mi, ss] = m;
  return `${yyyy}-${mm}-${dd}T${hh}:${mi}:${ss}+09:00`;
}

export function parsePolicyNews(xml: string): PolicyNews[] {
  if (xml.includes("<OpenAPI_ServiceResponse>")) {
    const msg = field(xml, "returnAuthMsg") || field(xml, "errMsg") || "알 수 없는 오류";
    throw new SourceError("정책브리핑", msg);
  }
  const code = field(xml, "resultCode");
  if (code && !/^0+$/.test(code)) {
    if (code === "03") return []; // 자료 없음
    throw new SourceError("정책브리핑", `${code} ${field(xml, "resultMsg")}`.trim());
  }
  const items = xml.match(/<NewsItem>[\s\S]*?<\/NewsItem>/g) ?? [];
  return items
    .map((it) => {
      const id = field(it, "NewsItemId");
      const contents = field(it, "DataContents");
      const body = field(it, "ContentsType") === "T" ? contents.trim() : htmlToText(contents);
      const url = field(it, "OriginalUrl") || `https://www.korea.kr/news/policyNewsView.do?newsId=${id}`;
      return {
        id,
        title: htmlToText(field(it, "Title")),
        // 부제목 한 칸에 여러 줄이 <br> 로 이어 들어온다. 줄마다 나눈다
        subTitles: ["SubTitle1", "SubTitle2", "SubTitle3"]
          .flatMap((t) => htmlToText(field(it, t)).split("\n"))
          .map((s) => s.trim())
          .filter(Boolean),
        body,
        ministry: field(it, "MinisterCode").trim(),
        approvedAt: parseKoreaDate(field(it, "ApproveDate")),
        url,
      };
    })
    .filter((n) => n.id && n.title && n.approvedAt);
}

const ymd = (d: Date) => {
  const p = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(d)
    .replaceAll("-", "");
  return p;
};

/** 최근 days 일치를 3일씩 나눠 받는다. 한 번이라도 받으면 성공으로 본다 */
export async function fetchPolicyNews(opts: {
  key: string;
  now: Date;
  days?: number;
  fetch?: TextFetch;
}): Promise<PolicyNews[]> {
  const doFetch = opts.fetch ?? (fetch as unknown as TextFetch);
  const days = opts.days ?? 7;
  const day = 24 * 60 * 60 * 1000;
  const out = new Map<string, PolicyNews>();
  let firstError: unknown;
  let okCount = 0;
  for (let end = 0; end < days; end += 3) {
    const endDate = ymd(new Date(opts.now.getTime() - end * day));
    const startDate = ymd(new Date(opts.now.getTime() - Math.min(end + 2, days - 1) * day));
    const url = `${URL_BASE}?serviceKey=${encodeURIComponent(opts.key)}&startDate=${startDate}&endDate=${endDate}`;
    try {
      let res: Awaited<ReturnType<TextFetch>>;
      try {
        res = await doFetch(url);
      } catch (err) {
        throw new SourceError("정책브리핑", redact(String(err instanceof Error ? err.message : err), opts.key));
      }
      const text = await res.text();
      if (!res.ok && !text.includes("<")) throw new SourceError("정책브리핑", `HTTP ${res.status}`);
      for (const n of parsePolicyNews(text)) out.set(n.id, n);
      okCount++;
    } catch (err) {
      firstError ??= err;
    }
  }
  if (okCount === 0) throw firstError ?? new SourceError("정책브리핑", "응답이 없습니다");
  return [...out.values()].sort((a, b) => b.approvedAt.localeCompare(a.approvedAt));
}
