"use client";

import { useEffect } from "react";

/** 배포 빌드에서만 서비스 워커를 등록한다. 개발 중에는 캐시 때문에 고친 화면이 안 보이는 일을 막는다 */
export function ServiceWorkerRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
    navigator.serviceWorker.register(`${base}/sw.js`, { scope: `${base}/` }).catch((err: unknown) => {
      console.warn("[sw] 등록 실패", err);
    });
  }, []);
  return null;
}
