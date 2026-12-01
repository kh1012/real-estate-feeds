import { redact, SourceError, type FetchLike } from "./series";

/**
 * YouTube Data API v3. 하루 무료 한도 10,000 단위.
 * 검색 1회 100 단위, 영상 정보 · 댓글 1회 1 단위.
 * 주소에 키가 들어가므로 오류 글에서 가린다.
 */
const BASE = "https://www.googleapis.com/youtube/v3";

export interface YtVideo {
  id: string;
  title: string;
  channel: string;
  publishedAt: string;
  views: number;
  comments: number;
}

export interface YtComment {
  id: string;
  videoId: string;
  text: string;
  likes: number;
  publishedAt: string;
}

interface YtError {
  error?: { code?: number; message?: string; errors?: { reason?: string }[] };
}

async function call(path: string, params: Record<string, string>, key: string, doFetch?: FetchLike): Promise<unknown> {
  const qs = new URLSearchParams({ ...params, key }).toString();
  const f = doFetch ?? (fetch as unknown as FetchLike);
  let res: Awaited<ReturnType<FetchLike>>;
  try {
    res = await f(`${BASE}/${path}?${qs}`);
  } catch (err) {
    throw new SourceError("YouTube", redact(String(err instanceof Error ? err.message : err), key));
  }
  const body = (await res.json().catch(() => ({}))) as YtError;
  if (!res.ok || body.error) {
    const reason = body.error?.errors?.[0]?.reason ?? "";
    const msg = redact(body.error?.message ?? "", key).slice(0, 160);
    throw new YtApiError(res.status, reason, msg);
  }
  return body;
}

export class YtApiError extends SourceError {
  constructor(
    readonly status: number,
    readonly reason: string,
    message: string,
  ) {
    super("YouTube", `HTTP ${status} ${reason} ${message}`.trim());
  }
}

/** 기간 안에 올라온 한국어 영상 id. 관련도 순 */
export async function searchVideos(opts: {
  key: string;
  query: string;
  after: Date;
  before: Date;
  max?: number;
  fetch?: FetchLike;
}): Promise<string[]> {
  const body = (await call(
    "search",
    {
      part: "id",
      type: "video",
      q: opts.query,
      order: "relevance",
      regionCode: "KR",
      relevanceLanguage: "ko",
      maxResults: String(opts.max ?? 15),
      publishedAfter: opts.after.toISOString(),
      publishedBefore: opts.before.toISOString(),
    },
    opts.key,
    opts.fetch,
  )) as { items?: { id?: { videoId?: string } }[] };
  return (body.items ?? []).map((it) => it.id?.videoId).filter((id): id is string => !!id);
}

/** 영상 제목 · 채널 · 조회 수 · 댓글 수. 50개씩 나눠 부른다 */
export async function videoDetails(opts: { key: string; ids: string[]; fetch?: FetchLike }): Promise<YtVideo[]> {
  const out: YtVideo[] = [];
  for (let i = 0; i < opts.ids.length; i += 50) {
    const body = (await call(
      "videos",
      { part: "snippet,statistics", id: opts.ids.slice(i, i + 50).join(","), maxResults: "50" },
      opts.key,
      opts.fetch,
    )) as {
      items?: {
        id: string;
        snippet?: { title?: string; channelTitle?: string; publishedAt?: string };
        statistics?: { viewCount?: string; commentCount?: string };
      }[];
    };
    for (const it of body.items ?? []) {
      out.push({
        id: it.id,
        title: it.snippet?.title ?? "",
        channel: it.snippet?.channelTitle ?? "",
        publishedAt: it.snippet?.publishedAt ?? "",
        views: Number(it.statistics?.viewCount ?? 0),
        comments: Number(it.statistics?.commentCount ?? 0),
      });
    }
  }
  return out;
}

/** 영상 한 개의 관련도 높은 댓글(답글 제외). 댓글을 막은 영상은 빈 목록 */
export async function topComments(opts: {
  key: string;
  videoId: string;
  max?: number;
  fetch?: FetchLike;
}): Promise<YtComment[]> {
  let body: unknown;
  try {
    body = await call(
      "commentThreads",
      {
        part: "snippet",
        videoId: opts.videoId,
        order: "relevance",
        textFormat: "plainText",
        maxResults: String(opts.max ?? 100),
      },
      opts.key,
      opts.fetch,
    );
  } catch (err) {
    if (err instanceof YtApiError && (err.reason === "commentsDisabled" || err.status === 404)) return [];
    throw err;
  }
  const items = (body as {
    items?: {
      id: string;
      snippet?: {
        topLevelComment?: { snippet?: { textDisplay?: string; likeCount?: number; publishedAt?: string } };
      };
    }[];
  }).items;
  return (items ?? []).map((it) => {
    const s = it.snippet?.topLevelComment?.snippet;
    return {
      id: it.id,
      videoId: opts.videoId,
      text: s?.textDisplay ?? "",
      likes: s?.likeCount ?? 0,
      publishedAt: s?.publishedAt ?? "",
    };
  });
}

/** 여론 검색어. 검색 1회가 100 단위라 수를 늘리면 하루 한도를 먼저 본다 */
export const VOICE_QUERIES = ["부동산 정책", "주택담보대출 금리", "서울 아파트값", "전세 시장", "부동산 대출 규제"];

/**
 * 기간 하나(예: 최근 7일)의 영상과 댓글. 조회 수가 많은 영상부터 topVideos 개의 댓글을 받는다.
 * 검색의 기간 조건이 느슨해 영상 게시 시각으로 한 번 더 거른다.
 * 한 번 돌 때 약 (검색어 수 × 100) + 영상 수 단위를 쓴다.
 */
export async function collectCohort(opts: {
  key: string;
  after: Date;
  before: Date;
  queries?: string[];
  perQuery?: number;
  topVideos?: number;
  fetch?: FetchLike;
}): Promise<{ videos: YtVideo[]; comments: YtComment[] }> {
  const ids = new Set<string>();
  for (const query of opts.queries ?? VOICE_QUERIES) {
    for (const id of await searchVideos({
      key: opts.key,
      query,
      after: opts.after,
      before: opts.before,
      max: opts.perQuery ?? 15,
      fetch: opts.fetch,
    })) {
      ids.add(id);
    }
  }
  const inWindow = (v: YtVideo) => {
    const t = Date.parse(v.publishedAt);
    return t >= opts.after.getTime() && t < opts.before.getTime();
  };
  const videos = (await videoDetails({ key: opts.key, ids: [...ids], fetch: opts.fetch }))
    .filter(inWindow)
    .filter((v) => v.comments > 0)
    .sort((a, b) => b.views - a.views)
    .slice(0, opts.topVideos ?? 20);
  const comments: YtComment[] = [];
  for (const v of videos) comments.push(...(await topComments({ key: opts.key, videoId: v.id, fetch: opts.fetch })));
  return { videos, comments };
}
