/** 새로고침 단추가 쓰는 확인: 배포된 feed.json 이 지금 화면의 자료보다 뒤에 만든 것인지 본다 */
export type FeedCheck = "newer" | "same" | "failed";

/** 배포된 feed.json 주소. 캐시에 남은 옛 응답을 받지 않도록 요청마다 주소 끝을 바꾼다 */
export function feedCheckUrl(basePath: string, now: number): string {
  return `${basePath}/feed.json?t=${now}`;
}

/**
 * 화면을 그린 코드가 새 자료 형식을 모를 수 있어 형식 확인(parseDashboard)은 하지 않고 만든 시각만 읽는다.
 * 뒤에 만든 것이면 화면을 다시 열어 새 코드와 새 자료를 함께 받는다.
 */
export async function checkFeed(opts: {
  url: string;
  /** 지금 화면 자료의 meta.generatedAt */
  current: string;
  fetch?: (url: string, init: RequestInit) => Promise<Response>;
}): Promise<FeedCheck> {
  try {
    const res = await (opts.fetch ?? fetch)(opts.url, { cache: "no-store", headers: { accept: "application/json" } });
    if (!res.ok) return "failed";
    const body = (await res.json()) as { meta?: { generatedAt?: unknown } } | null;
    const at = body?.meta?.generatedAt;
    const next = typeof at === "string" ? Date.parse(at) : NaN;
    if (Number.isNaN(next)) return "failed";
    return next > Date.parse(opts.current) ? "newer" : "same";
  } catch {
    return "failed";
  }
}
