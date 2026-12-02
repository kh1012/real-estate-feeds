import type { Category, Channel, TermCategory } from "./types";

// 빌드한 곳과 보는 곳의 시간대가 달라도 같은 글이 나오도록 서울 시간으로 고정
const TZ = "Asia/Seoul";

export function formatBriefingDate(iso: string): string {
  const d = new Date(iso);
  const day = new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ,
    month: "long",
    day: "numeric",
    weekday: "short",
  }).format(d);
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", hour12: false }).format(d),
  );
  const slot = hour < 12 ? "아침" : hour < 18 ? "오후" : "저녁";
  return `${day} ${slot} 브리핑`;
}

export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "numeric", day: "numeric" })
    .format(new Date(iso))
    .replace(/\.\s*$/, "");
}

/** 서울 날짜(YYYY-MM-DD)를 "12월 3일" 로 */
export function formatMonthDay(date: string): string {
  return new Intl.DateTimeFormat("ko-KR", { timeZone: TZ, month: "long", day: "numeric" }).format(
    new Date(`${date}T00:00:00+09:00`),
  );
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: TZ,
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}

export function formatNumber(n: number): string {
  return n.toLocaleString("ko-KR");
}

export function formatChange(pct: number): string {
  if (pct === 0) return "변화 없음";
  return `${pct > 0 ? "+" : ""}${pct}%`;
}

export const CATEGORY_LABEL: Record<TermCategory, string> = {
  policy: "정책",
  loan: "대출",
  market: "시장",
  economy: "경제",
};

export const READING_TAB_LABEL: Record<Category, string> = {
  policy: "정책 변화",
  loan: "대출 전략",
  market: "시장 동향",
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  community: "커뮤니티",
  sns: "SNS",
  comments: "뉴스 댓글",
  youtube: "유튜브 댓글",
};

/** 여론 점수(-100 ~ 100)를 말로 */
export function scoreLabel(score: number): string {
  if (score <= -40) return "우려가 크게 앞섬";
  if (score <= -10) return "우려 쪽";
  if (score < 10) return "의견이 갈림";
  if (score < 40) return "기대 쪽";
  return "기대가 크게 앞섬";
}
