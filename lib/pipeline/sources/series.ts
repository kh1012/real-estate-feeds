/** 수집기가 돌려주는 시계열 한 점. 오래된 것부터 정렬한다 */
export interface SeriesPoint {
  /** 원본 시점 코드 (주간 "202648", 월간 "202610", 일간 "20261127") */
  period: string;
  /** 주간 자료의 조사 기준일 (YYYY-MM-DD) */
  date?: string;
  value: number;
}

export type FetchLike = (url: string) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

export class SourceError extends Error {
  constructor(source: string, message: string) {
    super(`[${source}] ${message}`);
    this.name = "SourceError";
  }
}

/** 오류 글에 인증키가 섞여 나가지 않게 가린다 */
export function redact(text: string, secret: string): string {
  return secret ? text.split(secret).join("***") : text;
}

/** 서울 시간 기준 오늘의 연 · 월 · 일 */
export function seoulToday(now: Date): { y: number; m: number; d: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
}
