import type { VisitDay, VisitStats } from "./types";

/**
 * 접속자 집계.
 * 정적 사이트라 수를 둘 서버가 없어 공개 카운터 Abacus(https://jasoncameron.dev/abacus/)를 쓴다.
 * - 키 `total` 은 누적, `dYYYYMMDD` 는 서울 날짜 하루치
 * - 한 기기는 하루에 한 번만 올린다 (어느 날짜에 올렸는지는 그 기기의 localStorage 에 둔다)
 * - 이름과 주소가 공개돼 있어 누구나 값을 올릴 수 있다. 정확한 통계가 아니라 대략의 규모를 보는 용도다
 */
export const VISITS_API = "https://abacus.jasoncameron.dev";
/** 카운터 묶음 이름. 시험할 때는 NEXT_PUBLIC_VISITS_NS 로 다른 이름을 준다 */
export const VISITS_NS = process.env.NEXT_PUBLIC_VISITS_NS?.trim() || "ref-e988641d71d0";
/** 집계를 시작한 서울 날짜. 그래프는 이 날부터 그린다 */
export const VISITS_SINCE = "2026-12-03";
/** 그래프에 담는 날 수 */
export const VISITS_WINDOW_DAYS = 30;
const TOTAL_KEY = "total";
const DAY_MS = 24 * 60 * 60 * 1000;

export type VisitsFetch = (url: string, init?: RequestInit) => Promise<Response>;

/** 서울 날짜 (YYYY-MM-DD) */
export function seoulDate(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function dayKey(date: string): string {
  return `d${date.replaceAll("-", "")}`;
}

/** YYYY-MM-DD 에 날 수를 더한다 */
function addDays(date: string, n: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** 집계를 시작한 날부터 오늘까지의 서울 날짜, 오래된 것부터. max 를 넘으면 최근 것만 */
export function recentDates(now: Date, max = VISITS_WINDOW_DAYS, since = VISITS_SINCE): string[] {
  const today = seoulDate(now);
  const out: string[] = [];
  for (let d = today; d >= since && out.length < max; d = addDays(d, -1)) out.unshift(d);
  return out;
}

async function call(op: "hit" | "get", key: string, fetchImpl: VisitsFetch): Promise<number> {
  const res = await fetchImpl(`${VISITS_API}/${op}/${VISITS_NS}/${key}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  // 한 번도 올린 적 없는 키
  if (op === "get" && res.status === 404) return 0;
  if (!res.ok) throw new Error(`접속자 카운터 응답 ${res.status}: ${op} ${key}`);
  const body = (await res.json()) as { value?: unknown } | null;
  if (typeof body?.value !== "number" || !Number.isFinite(body.value)) throw new Error(`접속자 카운터 응답 형식: ${op} ${key}`);
  return body.value;
}

export interface LiveVisits {
  /** 오늘 (서울 날짜) */
  date: string;
  total: number;
  today: number;
  yesterday: number;
}

/**
 * 앱을 열 때 부른다. 그날 처음이고 세는 환경이면 누적과 그날 키를 하나씩 올리고, 아니면 읽기만 한다.
 * 실패하면 던진다. 호출한 쪽은 counted 가 true 일 때만 센 날짜를 저장한다.
 */
export async function recordVisit(opts: {
  now: Date;
  /** 이 기기가 마지막으로 올린 서울 날짜 */
  lastCounted: string | null;
  /** false 면 읽기만 한다 (개발 서버 · 로컬에서 띄운 빌드) */
  count: boolean;
  fetch?: VisitsFetch;
}): Promise<LiveVisits & { counted: boolean }> {
  const fetchImpl = opts.fetch ?? fetch;
  const date = seoulDate(opts.now);
  const counted = opts.count && opts.lastCounted !== date;
  const op = counted ? "hit" : "get";
  const [total, today, yesterday] = await Promise.all([
    call(op, TOTAL_KEY, fetchImpl),
    call(op, dayKey(date), fetchImpl),
    call("get", dayKey(addDays(date, -1)), fetchImpl),
  ]);
  return { date, total, today, yesterday, counted };
}

/**
 * 빌드 때 부른다. 최근 날짜별 수와 누적을 읽어 날짜마다 그날까지의 누적을 붙인다.
 * 하나라도 실패하면 던진다 (받지 못한 날을 0 으로 그리지 않게).
 */
export async function collectVisits(opts: {
  now: Date;
  since?: string;
  max?: number;
  fetch?: VisitsFetch;
  /** 요청 사이를 띄운다. Abacus 한도는 10초에 30건 */
  wait?: (ms: number) => Promise<void>;
}): Promise<VisitStats> {
  const fetchImpl = opts.fetch ?? fetch;
  const wait = opts.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const dates = recentDates(opts.now, opts.max, opts.since);
  const total = await call("get", TOTAL_KEY, fetchImpl);
  const counts: number[] = [];
  for (const date of dates) {
    await wait(400);
    counts.push(await call("get", dayKey(date), fetchImpl));
  }
  // 뒤에서부터: 마지막 날의 누적이 total, 그 앞 날은 뒤 날짜 수를 뺀 값
  const days: VisitDay[] = [];
  let running = total;
  for (let i = dates.length - 1; i >= 0; i -= 1) {
    days.unshift({ date: dates[i], count: counts[i], total: Math.max(0, running) });
    running -= counts[i];
  }
  return { total, days };
}

/**
 * 빌드 때 자료에 지금 받은 값을 얹는다.
 * 오늘과 어제는 지금 값으로 바꾼다 (빌드 때의 어제 값은 빌드한 시각까지만 센 것일 수 있다).
 */
export function withLive(built: VisitStats | undefined, live: LiveVisits, since = VISITS_SINCE): VisitStats {
  const yesterdayDate = addDays(live.date, -1);
  const tail: VisitDay[] = [];
  let before = Math.max(0, live.total - live.today);
  if (yesterdayDate >= since) {
    tail.push({ date: yesterdayDate, count: live.yesterday, total: before });
    before = Math.max(0, before - live.yesterday);
  }
  tail.push({ date: live.date, count: live.today, total: live.total });
  const firstLive = tail[0].date;
  const head = (built?.days ?? [])
    .filter((d) => d.date < firstLive && d.date >= since)
    .map((d) => ({ ...d, total: Math.min(d.total, before) }));
  return { total: live.total, days: [...head, ...tail].slice(-VISITS_WINDOW_DAYS) };
}

/** feed.json 의 visits 를 확인한다. 틀리면 버린다 (접속자 수는 곁들이는 자료라 화면을 막지 않는다) */
export function parseVisits(raw: unknown): VisitStats | undefined {
  if (typeof raw !== "object" || raw === null) return undefined;
  const { total, days } = raw as { total?: unknown; days?: unknown };
  const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
  if (!num(total) || !Array.isArray(days)) return undefined;
  const out: VisitDay[] = [];
  for (const d of days as { date?: unknown; count?: unknown; total?: unknown }[]) {
    if (typeof d !== "object" || d === null) return undefined;
    if (typeof d.date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d.date) || !num(d.count) || !num(d.total)) return undefined;
    out.push({ date: d.date, count: d.count, total: d.total });
  }
  return { total, days: out };
}

// ---------------------------------------------------------------- 그래프 좌표

export interface SparkGeometry {
  /** 0 ~ 100 좌표 (왼쪽 위가 0,0). 값마다 하나 */
  points: { x: number; y: number }[];
  /** 선의 path. 값이 하나면 빈 글 */
  line: string;
  /** 선 아래를 채우는 path */
  area: string;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** 누적 값 목록을 작은 그래프 좌표로 바꾼다. 세로는 0 에서 가장 큰 값까지 */
export function sparkGeometry(values: number[]): SparkGeometry {
  const max = Math.max(0, ...values);
  const last = values.length - 1;
  const points = values.map((v, i) => ({
    x: last === 0 ? 100 : round((i / last) * 100),
    y: max > 0 ? round(100 - (Math.max(0, v) / max) * 100) : 100,
  }));
  if (points.length < 2) return { points, line: "", area: "" };
  const line = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.x},${p.y}`).join(" ");
  return { points, line, area: `${line} L100,100 L0,100 Z` };
}
