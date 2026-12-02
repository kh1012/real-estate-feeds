// 공공 통계 · 정책뉴스 · 유튜브 댓글을 받아 feed.json 을 만든다. 사용: npm run feed [-- 출력 경로]
// 키: REB_API_KEY(한국부동산원 R-ONE), ECOS_API_KEY(한국은행), DATA_GO_KR_KEY(정책브리핑),
//     YOUTUBE_API_KEY(유튜브). 로컬은 .env, Actions 는 저장소 Secrets.
// 정책 · 여론은 실패하면 직전 배포본(PREV_FEED_URL)의 실제 자료를 72시간까지 이어 쓰고, 그것도 없으면 예시로 둔다.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { mockDashboard } from "../data/mockData";
import { parseDashboard } from "../lib/api";
import { buildLoan, buildMarket, composeFeed, type Built } from "../lib/pipeline/indicators";
import { buildPolicy, type PolicyBuilt } from "../lib/pipeline/policy";
import { ECOS, fetchEcosSeries } from "../lib/pipeline/sources/ecos";
import { fetchPolicyNews } from "../lib/pipeline/sources/policy-news";
import { fetchRebSeries, REB, REB_REGION } from "../lib/pipeline/sources/reb";
import { seoulToday } from "../lib/pipeline/sources/series";
import { collectCohort } from "../lib/pipeline/sources/youtube";
import { buildVoice } from "../lib/pipeline/voice";
import type { DashboardData, PublicVoice, VisitStats } from "../lib/types";
import { collectVisits } from "../lib/visits";

try {
  process.loadEnvFile(".env");
} catch {
  // .env 가 없으면 환경 변수(Actions Secrets)를 쓴다
}

const OUT = process.argv[2] ?? "public/feed.json";
const now = new Date();
const { y, m, d } = seoulToday(now);
const pad = (n: number) => String(n).padStart(2, "0");

function need(name: string): string {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`${name} 가 없습니다`);
  return v;
}

async function market(): Promise<Built> {
  const key = need("REB_API_KEY");
  // 한 번에 하나씩 부른다 (R-ONE 은 일별 호출 한도가 있다)
  const sale = await fetchRebSeries({
    key,
    table: REB.weeklySale,
    regionId: REB_REGION.weekly.서울,
    start: `${y - 1}01`,
    end: `${y}53`,
  });
  const jeonse = await fetchRebSeries({
    key,
    table: REB.weeklyJeonse,
    regionId: REB_REGION.weekly.서울,
    start: `${y - 1}01`,
    end: `${y}53`,
  });
  const trades = await fetchRebSeries({
    key,
    table: REB.monthlyTrades,
    regionId: REB_REGION.monthlyTrades.서울,
    start: `${y - 1}01`,
    end: `${y}12`,
  }).catch((err: unknown) => {
    console.warn(`거래량을 받지 못해 빼고 만듭니다: ${err instanceof Error ? err.message : err}`);
    return [];
  });
  return buildMarket({ sale, jeonse, trades });
}

async function loan(): Promise<Built> {
  const key = need("ECOS_API_KEY");
  const baseRate = await fetchEcosSeries({
    key,
    series: ECOS.baseRate,
    cycle: "D",
    start: `${y - 1}0101`,
    end: `${y}${pad(m)}${pad(d)}`,
  });
  const mortgage = await fetchEcosSeries({
    key,
    series: ECOS.mortgage,
    cycle: "M",
    start: `${y - 1}01`,
    end: `${y}12`,
  });
  return buildLoan({ baseRate, mortgage });
}

const HOUR = 60 * 60 * 1000;
const REUSE_ON_FAIL_H = 72;
/** push 로 다시 배포할 때는 이 시간 안의 여론을 그대로 써서 유튜브 한도를 아낀다 */
const REUSE_ON_PUSH_H = 26;

function prevFeedUrl(): string | undefined {
  const explicit = process.env.PREV_FEED_URL?.trim();
  if (explicit) return explicit;
  const repo = process.env.GITHUB_REPOSITORY;
  if (!repo) return undefined;
  const [owner, name] = repo.split("/");
  return `https://${owner}.github.io/${name}/feed.json`;
}

async function loadPrev(): Promise<DashboardData | undefined> {
  const url = prevFeedUrl();
  if (!url) return undefined;
  try {
    const res = await fetch(url, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return parseDashboard(await res.json());
  } catch (err) {
    console.warn(`직전 배포본을 읽지 못했습니다: ${err instanceof Error ? err.message : err}`);
    return undefined;
  }
}

const ageH = (iso: string | undefined) => (iso ? (now.getTime() - Date.parse(iso)) / HOUR : Infinity);

function prevVoice(prev: DashboardData | undefined, maxH: number): PublicVoice | undefined {
  const v = prev?.publicVoice;
  return v && !v.sample && ageH(v.collectedAt) < maxH ? v : undefined;
}

function prevPolicy(prev: DashboardData | undefined, maxH: number): PolicyBuilt | undefined {
  const point = prev?.briefing.points.find((p) => p.category === "policy" && !p.sample);
  if (!prev || !point || ageH(prev.meta.generatedAt) >= maxH) return undefined;
  return { point, articles: prev.articles.filter((a) => !a.sample) };
}

async function voice(prev: DashboardData | undefined): Promise<PublicVoice | undefined> {
  const key = process.env.YOUTUBE_API_KEY?.trim();
  if (!key) {
    console.warn("YOUTUBE_API_KEY 가 없어 여론은 예시로 둡니다");
    return undefined;
  }
  if (process.env.GITHUB_EVENT_NAME === "push") {
    const kept = prevVoice(prev, REUSE_ON_PUSH_H);
    if (kept) {
      console.log(`여론: push 배포라 직전 수집(${kept.collectedAt})을 그대로 씁니다`);
      return kept;
    }
  }
  try {
    const day = 24 * HOUR;
    const cur = await collectCohort({ key, after: new Date(now.getTime() - 7 * day), before: now });
    const last = await collectCohort({
      key,
      after: new Date(now.getTime() - 14 * day),
      before: new Date(now.getTime() - 7 * day),
    });
    return buildVoice({ cur, prev: last, now });
  } catch (err) {
    const kept = prevVoice(prev, REUSE_ON_FAIL_H);
    console.warn(
      `여론(유튜브) 실패, ${kept ? "직전 배포본을 이어 씁니다" : "예시로 둡니다"}: ${err instanceof Error ? err.message : err}`,
    );
    return kept;
  }
}

async function policy(prev: DashboardData | undefined): Promise<PolicyBuilt | undefined> {
  const key = process.env.DATA_GO_KR_KEY?.trim();
  try {
    if (!key) throw new Error("DATA_GO_KR_KEY 가 없습니다");
    return buildPolicy(await fetchPolicyNews({ key, now }));
  } catch (err) {
    const kept = prevPolicy(prev, REUSE_ON_FAIL_H);
    console.warn(
      `정책(정책브리핑) 실패, ${kept ? "직전 배포본을 이어 씁니다" : "예시로 둡니다"}: ${err instanceof Error ? err.message : err}`,
    );
    return kept;
  }
}

/** 날짜별 접속자 수. 카운터에 닿지 못하면 직전 배포본 값을 쓰고, 그것도 없으면 뺀다 (화면은 지금 값만 보여 준다) */
async function visits(prev: DashboardData | undefined): Promise<VisitStats | undefined> {
  try {
    return await collectVisits({ now });
  } catch (err) {
    console.warn(
      `접속자 수를 받지 못해 ${prev?.visits ? "직전 배포본 값을 씁니다" : "뺍니다"}: ${err instanceof Error ? err.message : err}`,
    );
    return prev?.visits;
  }
}

async function main() {
  const prev = await loadPrev();
  const [mk, ln] = await Promise.allSettled([market(), loan()]);
  for (const [name, r] of [
    ["시장(한국부동산원)", mk],
    ["대출(한국은행)", ln],
  ] as const) {
    if (r.status === "rejected") console.warn(`${name} 실패, 이 부분은 예시로 둡니다: ${r.reason instanceof Error ? r.reason.message : r.reason}`);
  }
  if (mk.status === "rejected" && ln.status === "rejected") {
    console.error("공공 통계를 하나도 받지 못해 피드를 만들지 않습니다");
    process.exit(1);
  }

  // 유튜브와 정책브리핑은 따로 돌린다 (둘 다 실패해도 피드는 만든다)
  const [pv, pl, vs] = await Promise.all([voice(prev), policy(prev), visits(prev)]);

  const feed = parseDashboard({
    ...composeFeed({
      now,
      market: mk.status === "fulfilled" ? mk.value : undefined,
      loan: ln.status === "fulfilled" ? ln.value : undefined,
      policy: pl,
      voice: pv,
      base: mockDashboard,
    }),
    visits: vs,
  });
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(feed, null, 2)}\n`);

  console.log(`만듦: ${OUT}`);
  console.log(`브리핑: ${feed.briefing.title}`);
  for (const i of feed.indicators) console.log(`- ${i.label} ${i.value} (${i.period}, ${i.delta ?? ""})`);
  const policyPoint = feed.briefing.points[0];
  console.log(`정책: ${policyPoint.sample ? "예시" : `${policyPoint.keyword} | ${policyPoint.headline}`}`);
  console.log(`읽을거리: 실제 ${feed.articles.filter((a) => !a.sample).length}개, 예시 ${feed.articles.filter((a) => a.sample).length}개`);
  console.log(
    feed.visits
      ? `접속자: 누적 ${feed.visits.total}명, 날짜 ${feed.visits.days.length}개 (${feed.visits.days.map((x) => x.count).join(" ")})`
      : "접속자: 받지 못함",
  );
  const v = feed.publicVoice;
  console.log(
    v.sample
      ? "여론: 예시"
      : `여론: 댓글 ${v.sampleSize}건, ${v.overall.label}(${v.overall.score}), 이슈 ${v.issues.map((i) => `${i.label} ${i.mentions}`).join(" · ")}`,
  );
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
