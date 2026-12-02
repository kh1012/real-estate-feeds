"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { checkFeed, feedCheckUrl } from "./refresh";

const NOTICE_MS = 3000;

/**
 * 새로고침 단추의 동작. 홈 화면에 추가한 앱은 브라우저의 새로고침 단추가 없고,
 * 다시 열어도 메모리에 남은 화면을 그대로 보여 줄 때가 있어 앱 안에 둔다.
 * 배포된 자료가 화면 것보다 뒤에 만든 것일 때만 화면을 다시 연다.
 */
export function useFeedRefresh(current: string): { busy: boolean; notice: string | null; refresh: () => void } {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const running = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  const refresh = useCallback(() => {
    if (running.current) return;
    running.current = true;
    clearTimeout(timer.current);
    setBusy(true);
    setNotice("새 자료 확인 중");
    const url = feedCheckUrl(process.env.NEXT_PUBLIC_BASE_PATH ?? "", Date.now());
    void checkFeed({ url, current }).then((result) => {
      if (result === "newer") {
        setNotice("새 자료를 불러오는 중");
        window.location.reload();
        return;
      }
      running.current = false;
      setBusy(false);
      setNotice(result === "same" ? "이미 최신 자료입니다" : "새 자료를 받지 못했습니다");
      timer.current = setTimeout(() => setNotice(null), NOTICE_MS);
    });
  }, [current]);

  return { busy, notice, refresh };
}
