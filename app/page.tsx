import { Dashboard } from "@/components/dashboard";
import { getDashboard, resolveSource } from "@/lib/api";
import { fileSource } from "@/lib/feed-file";

// next build 때 한 번 실행돼 정적 HTML 에 자료가 들어간다.
// FEED_FILE(수집 스크립트 결과) → FEED_URL(원격 JSON) → mock 차례로 고른다
export default async function Page() {
  const file = process.env.FEED_FILE?.trim();
  const data = await getDashboard(file ? fileSource(file) : resolveSource());
  return <Dashboard initial={data} />;
}
