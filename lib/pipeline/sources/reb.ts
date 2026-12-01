import { redact, SourceError, type FetchLike, type SeriesPoint } from "./series";

/**
 * 한국부동산원 R-ONE Open API.
 * 브라우저 호출(CORS)을 막아 두었으므로 수집 스크립트에서만 부른다.
 * 통계표 · 분류 코드는 real-estate 저장소 docs/api-notes.md 5절과 2026-12-01 호출로 확인했다.
 */
const BASE = "https://www.reb.or.kr/r-one/openapi/SttsApiTblData.do";

export const REB = {
  /** (주) 매매가격지수, 아파트. 항목 10001 "지수" */
  weeklySale: { statblId: "T244183132827305", cycle: "WK", itemId: "10001" },
  /** (주) 전세가격지수, 아파트 */
  weeklyJeonse: { statblId: "T247713133046872", cycle: "WK", itemId: "10001" },
  /** (월) 행정구역별 아파트매매거래현황. 항목 100001 "동(호)수" */
  monthlyTrades: { statblId: "A_2024_00554", cycle: "MM", itemId: "100001" },
} as const;

/** 주간 표와 월간 거래 표는 지역 분류 ID 가 다르다 */
export const REB_REGION = {
  weekly: { 전국: "50001", 수도권: "50002", 서울: "50008" },
  monthlyTrades: { 전국: "500001", 서울: "500002", 경기: "500010" },
} as const;

interface RebRow {
  WRTTIME_IDTFR_ID: string;
  WRTTIME_DESC?: string | null;
  DTA_VAL: number | string;
}

interface RebResult {
  CODE: string;
  MESSAGE: string;
}

/** 응답은 {SttsApiTblData:[{head:[...,{RESULT}]},{row:[...]}]} 이고, 키 오류 등은 {RESULT} 하나만 온다 */
export function parseRebData(body: unknown): SeriesPoint[] {
  const top = body as { SttsApiTblData?: unknown[]; RESULT?: RebResult };
  if (top.RESULT) {
    if (top.RESULT.CODE === "INFO-200") return [];
    throw new SourceError("R-ONE", `${top.RESULT.CODE} ${top.RESULT.MESSAGE}`);
  }
  const parts = top.SttsApiTblData;
  if (!Array.isArray(parts)) throw new SourceError("R-ONE", "응답 형식이 다릅니다");
  const head = (parts[0] as { head?: unknown[] })?.head ?? [];
  const result = (head.find((h) => (h as { RESULT?: RebResult }).RESULT) as { RESULT?: RebResult } | undefined)
    ?.RESULT;
  if (result && result.CODE !== "INFO-000") {
    if (result.CODE === "INFO-200") return [];
    throw new SourceError("R-ONE", `${result.CODE} ${result.MESSAGE}`);
  }
  const rows = ((parts[1] as { row?: RebRow[] })?.row ?? []) as RebRow[];
  return rows
    .map((r) => ({
      period: String(r.WRTTIME_IDTFR_ID),
      date: r.WRTTIME_DESC ?? undefined,
      value: Number(r.DTA_VAL),
    }))
    .filter((p) => Number.isFinite(p.value))
    .sort((a, b) => a.period.localeCompare(b.period));
}

export async function fetchRebSeries(opts: {
  key: string;
  table: (typeof REB)[keyof typeof REB];
  regionId: string;
  start: string;
  end: string;
  fetch?: FetchLike;
}): Promise<SeriesPoint[]> {
  const url = new URL(BASE);
  const params = {
    KEY: opts.key,
    Type: "json",
    pIndex: "1",
    pSize: "1000",
    STATBL_ID: opts.table.statblId,
    DTACYCLE_CD: opts.table.cycle,
    CLS_ID: opts.regionId,
    ITM_ID: opts.table.itemId,
    START_WRTTIME: opts.start,
    END_WRTTIME: opts.end,
  };
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const doFetch = opts.fetch ?? (fetch as unknown as FetchLike);
  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await doFetch(url.toString());
  } catch (err) {
    // 네트워크 오류 글에 주소(인증키 포함)가 섞일 수 있어 가린다
    throw new SourceError("R-ONE", redact(String(err instanceof Error ? err.message : err), opts.key));
  }
  if (!res.ok) throw new SourceError("R-ONE", `HTTP ${res.status}`);
  return parseRebData(await res.json());
}
