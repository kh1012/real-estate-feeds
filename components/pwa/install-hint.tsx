"use client";

import { useEffect, useState } from "react";
import { Share, SquarePlus, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "ref.install-hint.dismissed";

function readDismissed(): boolean {
  try {
    return localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return false;
  }
}

function isStandalone(): boolean {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

/** 홈 화면에 아직 추가하지 않았을 때만 보이는 안내. Chrome 계열은 설치 단추, iPhone Safari 는 공유 메뉴 안내 */
export function InstallHint() {
  const [mode, setMode] = useState<"hidden" | "prompt" | "ios">("hidden");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    if (isStandalone() || readDismissed()) return;
    const ua = navigator.userAgent;
    const ios = /iphone|ipad|ipod/i.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
    let frame = 0;
    if (ios) frame = requestAnimationFrame(() => setMode("ios"));

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setMode("prompt");
    };
    const onInstalled = () => setMode("hidden");
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (mode === "hidden") return null;

  const dismiss = () => {
    setMode("hidden");
    try {
      localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // 저장이 막힌 브라우저면 이번 화면에서만 숨긴다
    }
  };

  return (
    <div className="flex items-start gap-3 rounded-2xl border bg-card p-4">
      <SquarePlus className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
      <div className="min-w-0 flex-1 text-[14px] leading-relaxed">
        <p className="font-semibold">홈 화면에 추가하면 앱처럼 열려요</p>
        {mode === "ios" ? (
          <p className="mt-0.5 text-muted-foreground">
            Safari 아래쪽 <Share className="mb-0.5 inline size-4" aria-label="공유" /> 단추를 누르고 <b className="font-semibold text-foreground">홈 화면에 추가</b>를 고르세요.
          </p>
        ) : (
          <button
            type="button"
            onClick={async () => {
              if (!deferred) return;
              await deferred.prompt();
              await deferred.userChoice;
              setDeferred(null);
              setMode("hidden");
            }}
            className="mt-2 inline-flex h-9 items-center rounded-lg bg-primary px-3.5 text-[14px] font-semibold text-primary-foreground"
          >
            앱 설치
          </button>
        )}
      </div>
      <button
        type="button"
        onClick={dismiss}
        aria-label="안내 닫기"
        className="-mt-1 -mr-1 inline-flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
