import type { Article, BriefingPoint, DashboardData, Indicator, PublicVoice, Signal } from "../types";
import type { SeriesPoint } from "./sources/series";

/**
 * 공공 통계 값으로 지표 타일과 브리핑 문장을 만든다. LLM 없이 정해진 문장 틀로 쓴다.
 * - 시장: 한국부동산원 주간 매매 · 전세 가격지수, 월간 아파트 매매 거래량 (서울)
 * - 대출: 한국은행 기준금리(일간), 예금은행 주택담보대출 금리(월간)
 */

/** 이보다 작게 움직이면 보합으로 본다 */
export const WEEK_FLAT_PCT = 0.02;
export const TRADE_FLAT_PCT = 3;
export const RATE_FLAT_PP = 0.02;
const SERIES_LEN = 12;

export function round(v: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round(v * f) / f;
}

export function pctChange(prev: number, cur: number): number {
  return (cur / prev - 1) * 100;
}

/** "+0.01%" · "-0.12%p" · "0.00%" */
export function fmtSigned(v: number, digits: number, unit: string): string {
  const r = round(v, digits);
  const s = Math.abs(r).toFixed(digits);
  if (r === 0) return `${s}${unit}`;
  return `${r > 0 ? "+" : "-"}${s}${unit}`;
}

export function signalOf(v: number, threshold: number): Signal {
  if (round(v, 2) >= threshold) return "up";
  if (round(v, 2) <= -threshold) return "down";
  return "flat";
}

/** 조사 기준일 2026-11-23 → "11월 4주" */
export function weekLabel(point: SeriesPoint): string {
  if (point.date && /^\d{4}-\d{2}-\d{2}$/.test(point.date)) {
    const [, m, d] = point.date.split("-").map(Number);
    return `${m}월 ${Math.ceil(d / 7)}주`;
  }
  return `${point.period.slice(0, 4)}년 ${Number(point.period.slice(4))}주차`;
}

/** "202610" → "10월" */
export function monthLabel(period: string): string {
  return `${Number(period.slice(4, 6))}월`;
}

/** "20260828" → "8월 28일" */
export function dayLabel(period: string): string {
  return `${Number(period.slice(4, 6))}월 ${Number(period.slice(6, 8))}일`;
}

/** 끝에서부터 같은 방향으로 이어진 횟수 */
export function streak(values: number[]): { dir: Signal; count: number } {
  const diff = (i: number) => round(values[i] - values[i - 1], 6);
  const n = values.length;
  if (n < 2 || diff(n - 1) === 0) return { dir: "flat", count: 0 };
  const dir: Signal = diff(n - 1) > 0 ? "up" : "down";
  let count = 0;
  for (let i = n - 1; i > 0; i--) {
    const d = diff(i);
    if ((dir === "up" && d > 0) || (dir === "down" && d < 0)) count += 1;
    else break;
  }
  return { dir, count };
}

/** 이 날수 안에 바뀐 기준금리는 "최근 변경" 으로 앞세운다 */
export const RECENT_DAYS = 31;

/** "20261126" 과 "20261127" 사이 날수 */
export function daysBetween(a: string, b: string): number {
  const toTime = (p: string) => Date.UTC(Number(p.slice(0, 4)), Number(p.slice(4, 6)) - 1, Number(p.slice(6, 8)));
  return Math.round(Math.abs(toTime(b) - toTime(a)) / 86_400_000);
}

/** 마지막으로 값이 바뀐 점과 바뀌기 전 값 */
export function lastChange(points: SeriesPoint[]): { at: SeriesPoint; from: number } | undefined {
  for (let i = points.length - 1; i > 0; i--) {
    if (points[i].value !== points[i - 1].value) return { at: points[i], from: points[i - 1].value };
  }
  return undefined;
}

const TREND_WORD: Record<Signal, string> = { up: "오름세", down: "내림세", flat: "보합" };
const fmtCount = (n: number) => Math.round(n).toLocaleString("ko-KR");

export interface Built {
  indicators: Indicator[];
  point: BriefingPoint;
  /** 브리핑 맨 위 한 문장에 넣을 부분 */
  title: string;
}

// ---------------------------------------------------------------- 시장

export interface MarketInput {
  /** 주간 매매가격지수 수준 */
  sale: SeriesPoint[];
  /** 주간 전세가격지수 수준 */
  jeonse: SeriesPoint[];
  /** 월간 매매 거래량 (없으면 빈 배열) */
  trades: SeriesPoint[];
}

/** 주간 지수 문장의 한 마디. last 면 문장을 끝맺는다 */
function weekClause(change: number, last: boolean): string {
  const r = round(change, 2);
  if (r === 0) return last ? "변동이 없습니다" : "변동이 없고";
  const abs = Math.abs(r).toFixed(2);
  const up = r > 0;
  if (Math.abs(r) < WEEK_FLAT_PCT) return `${abs}% ${up ? "올라" : "내려"} 보합 수준${last ? "입니다" : "이고"}`;
  return `${abs}% ${up ? "올랐" : "내렸"}${last ? "습니다" : "고"}`;
}

function weeklyIndicator(id: string, label: string, points: SeriesPoint[]): { ind: Indicator; change: number } {
  const n = points.length;
  const cur = points[n - 1];
  const prev = points[n - 2];
  const change = pctChange(prev.value, cur.value);
  const before = n >= 3 ? pctChange(points[n - 3].value, prev.value) : undefined;
  return {
    change,
    ind: {
      id,
      label,
      value: fmtSigned(change, 2, "%"),
      caption: "지난주 대비",
      delta: before === undefined ? undefined : `전주 ${fmtSigned(before, 2, "%")}`,
      signal: signalOf(change, WEEK_FLAT_PCT),
      period: weekLabel(cur),
      source: "한국부동산원",
      series: points.slice(-SERIES_LEN).map((p) => ({ label: weekLabel(p), value: round(p.value, 3) })),
      termId: "price-index",
    },
  };
}

export function buildMarket(input: MarketInput): Built {
  if (input.sale.length < 2 || input.jeonse.length < 2) throw new Error("주간 가격지수가 두 주 이상 필요합니다");
  const sale = weeklyIndicator("seoul-sale", "서울 아파트 매매가격지수", input.sale);
  const jeonse = weeklyIndicator("seoul-jeonse", "서울 아파트 전세가격지수", input.jeonse);
  const saleSignal = sale.ind.signal;
  const jeonseSignal = jeonse.ind.signal;
  const indicators = [sale.ind, jeonse.ind];

  const details: string[] = [];
  if (input.trades.length >= 2) {
    const t = input.trades;
    const cur = t[t.length - 1];
    const prev = t[t.length - 2];
    const change = pctChange(prev.value, cur.value);
    const recent = t.slice(-SERIES_LEN);
    indicators.push({
      id: "seoul-trades",
      label: "서울 아파트 매매 거래량",
      value: `${fmtCount(cur.value)}건`,
      caption: "월간",
      delta: `전달보다 ${fmtSigned(change, 0, "%")}`,
      signal: signalOf(change, TRADE_FLAT_PCT),
      period: monthLabel(cur.period),
      source: "한국부동산원",
      series: recent.map((p) => ({ label: monthLabel(p.period), value: p.value })),
      termId: "transaction-volume",
    });

    const pct = Math.abs(round(change, 0));
    const vsPrev =
      pct === 0
        ? `${monthLabel(prev.period)}과 비슷합니다`
        : `${monthLabel(prev.period)}보다 ${pct}% ${change > 0 ? "늘었" : "줄었"}습니다`;
    details.push(`${monthLabel(cur.period)} 서울 아파트 매매 거래량은 ${fmtCount(cur.value)}건으로 ${vsPrev}.`);
    const max = recent.reduce((a, b) => (b.value > a.value ? b : a));
    details.push(
      max === cur
        ? "최근 12개월 중 가장 많습니다."
        : `최근 12개월 중 가장 많았던 ${monthLabel(max.period)}(${fmtCount(max.value)}건)의 ${round((cur.value / max.value) * 100, 0)}% 수준입니다.`,
    );
  }
  const js = streak(input.jeonse.map((p) => p.value));
  if (js.count >= 52) details.push(`전세가격지수는 1년 넘게 매주 ${js.dir === "up" ? "올랐" : "내렸"}습니다.`);
  else if (js.count >= 3) details.push(`전세가격지수는 ${js.count}주 연속 ${js.dir === "up" ? "올랐" : "내렸"}습니다.`);
  if (details.length === 0) details.push("한국부동산원이 매주 조사하는 서울 아파트 표본 시세 기준입니다.");

  return {
    indicators,
    title: `서울 아파트 매매가격은 ${TREND_WORD[saleSignal]}, 전세가격은 ${TREND_WORD[jeonseSignal]}입니다.`,
    point: {
      id: "b-market",
      category: "market",
      keyword: `매매 ${TREND_WORD[saleSignal]}`,
      headline: `서울 아파트 매매가격지수는 지난주보다 ${weekClause(sale.change, false)}, 전세가격지수는 ${weekClause(jeonse.change, true)}.`,
      detail: details.join(" "),
      signal: saleSignal,
      signalLabel: `전세 ${TREND_WORD[jeonseSignal]}`,
    },
  };
}

// ---------------------------------------------------------------- 대출

export interface LoanInput {
  /** 일간 기준금리 */
  baseRate: SeriesPoint[];
  /** 월간 주택담보대출 금리 */
  mortgage: SeriesPoint[];
}

export function buildLoan(input: LoanInput): Built {
  const mg = input.mortgage;
  if (mg.length < 2) throw new Error("주택담보대출 금리가 두 달 이상 필요합니다");
  const cur = mg[mg.length - 1];
  const prev = mg[mg.length - 2];
  const change = round(cur.value - prev.value, 2);
  const signal = signalOf(change, RATE_FLAT_PP);
  const run = streak(mg.map((p) => p.value));
  const rate = cur.value.toFixed(2);
  const base = input.baseRate.at(-1);

  const indicators: Indicator[] = [
    {
      id: "mortgage-rate",
      label: "주택담보대출 금리",
      value: `${rate}%`,
      caption: "은행 신규 대출 평균",
      delta: `전달보다 ${fmtSigned(change, 2, "%p")}`,
      note: base ? `기준금리 ${base.value.toFixed(2)}%` : undefined,
      signal,
      period: monthLabel(cur.period),
      source: "한국은행",
      series: mg.slice(-SERIES_LEN).map((p) => ({ label: monthLabel(p.period), value: p.value })),
      termId: "mortgage-rate",
    },
  ];

  const verb = change > 0 ? "올랐" : "내렸";
  let mortgageSentence: string;
  let short: string;
  if (change === 0) {
    mortgageSentence = `주택담보대출 금리는 평균 ${rate}%로 전달과 같습니다.`;
    short = "대출 금리는 전달과 같습니다.";
  } else if (run.count >= 2) {
    mortgageSentence = `주택담보대출 금리가 평균 ${rate}%로 ${run.count}개월 연속 ${verb}습니다.`;
    short = `대출 금리는 ${run.count}개월 연속 ${verb}습니다.`;
  } else {
    mortgageSentence = `주택담보대출 금리가 평균 ${rate}%로 전달보다 ${Math.abs(change).toFixed(2)}%p ${verb}습니다.`;
    short = `대출 금리는 전달보다 ${verb}습니다.`;
  }

  let baseSentence = "";
  let recentBase: { up: boolean; day: string; from: string; to: string } | undefined;
  if (base) {
    const lc = lastChange(input.baseRate);
    const to = base.value.toFixed(2);
    if (lc && daysBetween(lc.at.period, base.period) <= RECENT_DAYS) {
      recentBase = { up: lc.at.value > lc.from, day: dayLabel(lc.at.period), from: lc.from.toFixed(2), to };
      baseSentence = ` 기준금리는 ${recentBase.day} ${recentBase.from}%에서 ${to}%로 ${recentBase.up ? "올랐" : "내렸"}습니다.`;
    } else if (lc) {
      baseSentence = ` 기준금리는 ${dayLabel(lc.at.period)} ${to}%로 ${lc.at.value > lc.from ? "오른" : "내린"} 뒤 그대로입니다.`;
    } else {
      baseSentence = ` 기준금리는 ${to}%로 그대로입니다.`;
    }
  }
  if (recentBase) {
    // 최근 기준금리 변경이 가장 큰 소식이므로 키워드와 한 문장 요약 앞에 둔다
    short = `기준금리가 ${recentBase.day} ${recentBase.to}%로 ${recentBase.up ? "올랐" : "내렸"}고, ${short}`;
  }

  const limitNote =
    signal === "up"
      ? "실제 대출 한도는 이 금리에 스트레스 금리를 더해 DSR로 계산하므로, 금리가 오르면 빌릴 수 있는 돈이 더 줄어듭니다."
      : signal === "down"
        ? "금리가 내려도 한도 계산에는 스트레스 금리가 더해져, 빌릴 수 있는 돈이 늘어나는 폭은 작습니다."
        : "실제 대출 한도는 이 금리에 스트레스 금리를 더해 DSR로 계산합니다.";

  const keyword: Record<Signal, string> = { up: "대출 금리 상승", down: "대출 금리 하락", flat: "대출 금리 보합" };
  const label: Record<Signal, string> = { up: "이자 부담 증가", down: "이자 부담 감소", flat: "변화 작음" };

  return {
    indicators,
    title: short,
    point: {
      id: "b-loan",
      category: "loan",
      keyword: recentBase ? `기준금리 ${recentBase.up ? "인상" : "인하"}` : keyword[signal],
      headline: recentBase
        ? `${baseSentence.trim()} ${mortgageSentence}`
        : `${mortgageSentence}${baseSentence}`,
      detail: `주택담보대출 금리는 한국은행이 집계한 ${monthLabel(cur.period)} 예금은행 신규 대출의 평균입니다. ${limitNote}`,
      signal: recentBase ? (recentBase.up ? "up" : "down") : signal,
      signalLabel: recentBase ? `${recentBase.from}% → ${recentBase.to}%` : label[signal],
    },
  };
}

// ---------------------------------------------------------------- 한 장으로

/**
 * 공공 통계로 만든 부분과, 아직 실제 자료가 없는 부분(예시)을 합친다.
 * 정책 줄 · 여론 · 읽을거리는 2단계(뉴스 · LLM 요약) 전까지 예시로 두고 sample 표시를 붙인다.
 */
export function composeFeed(opts: {
  now: Date;
  market?: Built;
  loan?: Built;
  /** 정책브리핑에서 고른 정책 줄과 읽을거리 */
  policy?: { point: BriefingPoint; articles: Article[] };
  /** 유튜브 댓글로 만든 여론 */
  voice?: PublicVoice;
  base: DashboardData;
}): DashboardData {
  const { now, market, loan, policy, voice, base } = opts;
  if (!market && !loan) throw new Error("시장 · 대출 자료가 모두 없습니다");
  const sample = (category: BriefingPoint["category"]): BriefingPoint => {
    const p = base.briefing.points.find((x) => x.category === category);
    if (!p) throw new Error(`예시 브리핑에 ${category} 줄이 없습니다`);
    return { ...p, sample: true };
  };
  // 실제 글이 없는 탭만 예시 글로 채운다
  const real = policy?.articles ?? [];
  const covered = new Set(real.map((a) => a.category));
  const articles = [
    ...real,
    ...base.articles.filter((a) => !covered.has(a.category)).map((a) => ({ ...a, sample: true })),
  ];
  return {
    meta: { generatedAt: now.toISOString(), source: "remote", isSample: false },
    briefing: {
      date: now.toISOString(),
      title: [market?.title, loan?.title].filter(Boolean).join(" "),
      points: [policy?.point ?? sample("policy"), loan?.point ?? sample("loan"), market?.point ?? sample("market")],
    },
    indicators: [...(market?.indicators ?? []), ...(loan?.indicators ?? [])],
    publicVoice: voice ?? { ...base.publicVoice, sample: true },
    glossary: base.glossary,
    articles,
  };
}
