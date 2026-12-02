"use client";

import { useEffect, useState } from "react";
import type { VisitStats } from "./types";
import { recordVisit, seoulDate, withLive, type LiveVisits } from "./visits";

/** 이 기기가 마지막으로 접속자 수를 올린 서울 날짜 */
const COUNTED_KEY = "ref.visits.counted";
/** 화면으로 돌아왔을 때 이 간격보다 자주 다시 받지 않는다 */
const REFETCH_GAP_MS = 10 * 60 * 1000;

function readCounted(): string | null {
  try {
    return localStorage.getItem(COUNTED_KEY);
  } catch {
    return null;
  }
}

function writeCounted(date: string | null): void {
  try {
    if (date === null) localStorage.removeItem(COUNTED_KEY);
    else localStorage.setItem(COUNTED_KEY, date);
  } catch {
    // 저장이 막힌 브라우저는 열 때마다 한 번씩 센다
  }
}

/** 배포본을 사람이 연 때만 센다. 개발 서버, 로컬에서 띄운 빌드, 자동 조작 브라우저는 읽기만 한다 */
function shouldCount(): boolean {
  if (process.env.NODE_ENV !== "production" || navigator.webdriver) return false;
  return !/^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname);
}

/**
 * 접속자 수를 올리고(기기마다 하루 한 번) 지금 값을 받아, 빌드 때 받은 날짜별 자료에 얹어 돌려준다.
 * 홈 화면 앱은 며칠씩 메모리에 남아 있다가 다시 보이므로, 화면으로 돌아올 때도 날짜가 바뀌었으면 센다.
 * 카운터에 닿지 못하면 빌드 때 자료를 그대로 돌려준다.
 */
export function useVisits(built: VisitStats | undefined): { stats: VisitStats | undefined; live: boolean } {
  const [live, setLive] = useState<LiveVisits | null>(null);

  useEffect(() => {
    let cancelled = false;
    let running = false;
    let fetchedDate: string | null = null;
    let fetchedAt = 0;

    const run = () => {
      const now = new Date();
      const today = seoulDate(now);
      if (running || (fetchedDate === today && now.getTime() - fetchedAt < REFETCH_GAP_MS)) return;
      running = true;
      const before = readCounted();
      const willCount = shouldCount() && before !== today;
      // 탭 둘이 함께 열려도 한 번만 올리게 먼저 적어 두고, 실패하면 되돌린다
      if (willCount) writeCounted(today);
      recordVisit({ now, lastCounted: before, count: willCount })
        .then((result) => {
          fetchedDate = result.date;
          fetchedAt = now.getTime();
          if (!cancelled) setLive({ date: result.date, total: result.total, today: result.today, yesterday: result.yesterday });
        })
        .catch((err: unknown) => {
          if (willCount) writeCounted(before);
          console.warn("[visits] 접속자 수를 받지 못했습니다", err);
        })
        .finally(() => {
          running = false;
        });
    };

    run();
    const onVisible = () => {
      if (document.visibilityState === "visible") run();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  // live 가 false 면 마지막 날짜가 오늘이 아닐 수 있다 (빌드한 날의 값)
  return live ? { stats: withLive(built, live), live: true } : { stats: built, live: false };
}
