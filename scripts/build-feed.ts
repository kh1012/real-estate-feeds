// 공공 통계를 받아 feed.json 을 만든다. 사용: npm run feed [-- 출력 경로]
// 키: REB_API_KEY(한국부동산원 R-ONE), ECOS_API_KEY(한국은행). 로컬은 .env, Actions 는 저장소 Secrets.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { mockDashboard } from "../data/mockData";
import { parseDashboard } from "../lib/api";
import { buildLoan, buildMarket, composeFeed, type Built } from "../lib/pipeline/indicators";
import { ECOS, fetchEcosSeries } from "../lib/pipeline/sources/ecos";
import { fetchRebSeries, REB, REB_REGION } from "../lib/pipeline/sources/reb";
import { seoulToday } from "../lib/pipeline/sources/series";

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

async function main() {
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

  const feed = parseDashboard(
    composeFeed({
      now,
      market: mk.status === "fulfilled" ? mk.value : undefined,
      loan: ln.status === "fulfilled" ? ln.value : undefined,
      base: mockDashboard,
    }),
  );
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, `${JSON.stringify(feed, null, 2)}\n`);

  console.log(`만듦: ${OUT}`);
  console.log(`브리핑: ${feed.briefing.title}`);
  for (const i of feed.indicators) console.log(`- ${i.label} ${i.value} (${i.period}, ${i.delta ?? ""})`);
}

main().catch((err: unknown) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
