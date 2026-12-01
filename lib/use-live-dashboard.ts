"use client";

import { useEffect, useState } from "react";
import { getDashboard, remoteSource } from "./api";
import type { DashboardData } from "./types";

/**
 * 빌드 때 넣은 자료로 먼저 그리고, NEXT_PUBLIC_FEED_URL 이 있으면 앱을 연 뒤 최신 JSON 으로 바꾼다.
 * 원격 자료를 못 읽으면 빌드 때 자료를 그대로 둔다 (오프라인일 때 포함).
 */
export function useLiveDashboard(initial: DashboardData): DashboardData {
  const [data, setData] = useState(initial);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_FEED_URL;
    if (!url) return;
    let cancelled = false;
    getDashboard(remoteSource(url, { cache: "no-store" }))
      .then((next) => {
        if (!cancelled) setData(next);
      })
      .catch((err: unknown) => {
        console.warn("[feed] 최신 자료를 읽지 못해 빌드 때 자료를 씁니다", err);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return data;
}
