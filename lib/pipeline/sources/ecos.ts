import { redact, SourceError, type FetchLike, type SeriesPoint } from "./series";

/**
 * 한국은행 ECOS Open API. 경로에 인증키가 들어가므로 주소를 기록에 남기지 않는다.
 * 통계 코드는 real-estate 저장소 docs/api-notes.md 6절.
 */
export const ECOS = {
  /** 한국은행 기준금리 (연%) */
  baseRate: { stat: "722Y001", item: "0101000" },
  /** 예금은행 주택담보대출 금리, 신규취급액 기준 (연%) */
  mortgage: { stat: "121Y006", item: "BECBLA0302" },
} as const;

interface EcosRow {
  TIME: string;
  DATA_VALUE: string;
}

export function parseEcos(body: unknown): SeriesPoint[] {
  const top = body as {
    StatisticSearch?: { row?: EcosRow[] };
    RESULT?: { CODE: string; MESSAGE: string };
  };
  if (top.RESULT) {
    if (top.RESULT.CODE === "INFO-200") return [];
    throw new SourceError("ECOS", `${top.RESULT.CODE} ${top.RESULT.MESSAGE}`);
  }
  const rows = top.StatisticSearch?.row;
  if (!Array.isArray(rows)) throw new SourceError("ECOS", "응답 형식이 다릅니다");
  return rows
    .map((r) => ({ period: String(r.TIME), value: Number(r.DATA_VALUE) }))
    .filter((p) => Number.isFinite(p.value))
    .sort((a, b) => a.period.localeCompare(b.period));
}

export async function fetchEcosSeries(opts: {
  key: string;
  series: (typeof ECOS)[keyof typeof ECOS];
  /** M 월, D 일 */
  cycle: "M" | "D";
  start: string;
  end: string;
  fetch?: FetchLike;
}): Promise<SeriesPoint[]> {
  const path = [
    "https://ecos.bok.or.kr/api/StatisticSearch",
    encodeURIComponent(opts.key),
    "json/kr/1/1000",
    opts.series.stat,
    opts.cycle,
    opts.start,
    opts.end,
    opts.series.item,
  ].join("/");
  const doFetch = opts.fetch ?? (fetch as unknown as FetchLike);
  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await doFetch(path);
  } catch (err) {
    // 네트워크 오류 글에 주소(인증키 포함)가 섞일 수 있어 가린다
    throw new SourceError("ECOS", redact(String(err instanceof Error ? err.message : err), opts.key));
  }
  if (!res.ok) throw new SourceError("ECOS", `HTTP ${res.status}`);
  return parseEcos(await res.json());
}
