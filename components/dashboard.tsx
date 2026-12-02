"use client";

import { GlossaryProvider } from "@/components/glossary/glossary-provider";
import { RefreshCw } from "lucide-react";
import { InstallHint } from "@/components/pwa/install-hint";
import { BriefingSection } from "@/components/sections/briefing-section";
import { GlossarySection } from "@/components/sections/glossary-section";
import { PublicVoiceSection } from "@/components/sections/public-voice-section";
import { ReadingSection } from "@/components/sections/reading-section";
import { VisitsCard } from "@/components/sections/visits-card";
import { Button } from "@/components/ui/button";
import { formatBriefingDate, formatDateTime } from "@/lib/format";
import type { DashboardData } from "@/lib/types";
import { useFeedRefresh } from "@/lib/use-feed-refresh";
import { useLiveDashboard } from "@/lib/use-live-dashboard";
import { useVisits } from "@/lib/use-visits";

const NAV = [
  { href: "#briefing", label: "브리핑" },
  { href: "#voice", label: "여론" },
  { href: "#glossary", label: "용어" },
  { href: "#reading", label: "읽을거리" },
];

export function Dashboard({ initial }: { initial: DashboardData }) {
  const data = useLiveDashboard(initial);
  const { busy, notice, refresh } = useFeedRefresh(data.meta.generatedAt);
  const visits = useVisits(data.visits);
  const partlySample =
    !data.meta.isSample &&
    (data.briefing.points.some((p) => p.sample) || !!data.publicVoice.sample || data.articles.some((a) => a.sample));

  return (
    <GlossaryProvider data={data}>
      <div className="mx-auto min-h-dvh max-w-lg">
        <header className="sticky top-0 z-30 border-b bg-background/90 pt-[env(safe-area-inset-top)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-2 px-4 pt-3">
            <div className="min-w-0">
              <h1 className="text-[18px] font-bold tracking-tight">부동산 피드</h1>
              {/* 새로고침 결과는 날짜 자리에 잠깐 보인다 */}
              <p role="status" className="truncate text-[12px] text-muted-foreground">
                {notice ?? formatBriefingDate(data.briefing.date)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {(data.meta.isSample || partlySample) && (
                <span className="rounded-md border border-dashed px-2 py-1 text-[11px] font-medium text-muted-foreground">
                  {data.meta.isSample ? "예시 데이터" : "일부 예시"}
                </span>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="-mr-2 text-muted-foreground"
                aria-label="새로고침"
                aria-busy={busy}
                onClick={refresh}
              >
                <RefreshCw className={`size-[18px] ${busy ? "animate-spin motion-reduce:animate-none" : ""}`} />
              </Button>
            </div>
          </div>
          <nav aria-label="섹션 바로가기" className="mt-2 flex gap-1 px-3 pb-2">
            {NAV.map((n) => (
              <a
                key={n.href}
                href={n.href}
                className="inline-flex h-8 items-center rounded-md px-2.5 text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {n.label}
              </a>
            ))}
          </nav>
        </header>

        <main className="px-4 pt-5 pb-8">
          <VisitsCard stats={visits.stats} live={visits.live} className="mb-5" />
          <div className="space-y-9">
            <BriefingSection briefing={data.briefing} indicators={data.indicators} />
            <PublicVoiceSection voice={data.publicVoice} />
            <GlossarySection />
            <ReadingSection articles={data.articles} />
          </div>
        </main>

        <footer className="space-y-3 px-4 pb-[max(2rem,env(safe-area-inset-bottom))]">
          <InstallHint />
          <div className="space-y-1 px-1 text-[12px] leading-relaxed text-muted-foreground">
            <p>{formatDateTime(data.meta.generatedAt)} 기준</p>
            {data.meta.isSample && (
              <p>지금 보이는 내용은 화면 확인용 예시 자료입니다. 실제 뉴스 · SNS 연결 전이라 수치와 반응은 만든 값입니다.</p>
            )}
            {!data.meta.isSample && data.indicators.length > 0 && (
              <p>
                지표와 브리핑의 시장 · 대출 줄은 {[...new Set(data.indicators.map((i) => i.source))].join(" · ")} 공개
                통계로 매일 아침 다시 만듭니다.
              </p>
            )}
            {!data.meta.isSample && !data.briefing.points[0]?.sample && (
              <p>정책 줄과 읽을거리는 정책브리핑 정책뉴스에서 주택 · 대출 글을 골라 제목과 첫 문장을 그대로 옮깁니다.</p>
            )}
            {!data.meta.isSample && !data.publicVoice.sample && (
              <p>여론은 유튜브 부동산 영상 댓글을 낱말 규칙으로 센 값이라, 실제 여론 조사와 다를 수 있습니다.</p>
            )}
            {partlySample && <p>점선 테두리의 예시 표시가 붙은 부분은 아직 실제 자료를 연결하지 않은 예시입니다.</p>}
            {visits.stats && <p>접속자 수는 기기마다 하루 한 번 센 값이고, 공개 카운터(Abacus)에 숫자만 저장합니다.</p>}
            <p>요약 정보이며 투자 권유가 아닙니다. 대출 조건은 은행 상담으로 다시 확인하세요.</p>
          </div>
        </footer>
      </div>
    </GlossaryProvider>
  );
}
