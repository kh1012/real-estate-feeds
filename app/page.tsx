import { Dashboard } from "@/components/dashboard";
import { getDashboard } from "@/lib/api";

// next build 때 한 번 실행돼 정적 HTML 에 자료가 들어간다 (FEED_URL 이 있으면 원격 JSON)
export default async function Page() {
  const data = await getDashboard();
  return <Dashboard initial={data} />;
}
