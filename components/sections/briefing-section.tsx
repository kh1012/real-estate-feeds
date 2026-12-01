"use client";

import { useState } from "react";
import { ChevronDown, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { CategoryDot } from "@/components/category-dot";
import { TermText } from "@/components/glossary/term-text";
import { SectionHeader } from "@/components/section-header";
import { CATEGORY_LABEL } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Briefing, Indicator, Signal } from "@/lib/types";
import { SampleTag } from "@/components/sample-tag";
import { IndicatorGrid } from "./indicator-grid";

const SIGNAL_ICON: Record<Signal, typeof Minus> = {
  up: TrendingUp,
  down: TrendingDown,
  flat: Minus,
};

export function BriefingSection({ briefing, indicators }: { briefing: Briefing; indicators: Indicator[] }) {
  // 한 번에 하나만 펼쳐 읽을 양을 줄인다
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <section aria-labelledby="briefing-title" id="briefing" className="scroll-mt-28">
      <SectionHeader id="briefing-title" index={1} title="오늘의 핵심 브리핑" caption="3줄 요약" />
      <div className="rounded-2xl border bg-card">
        <p className="px-5 pt-5 pb-4 text-[17px] leading-[1.6] font-semibold tracking-tight">
          <TermText text={briefing.title} />
        </p>

        <ol className="border-t">
          {briefing.points.map((p, i) => {
            const Icon = SIGNAL_ICON[p.signal];
            const open = openId === p.id;
            return (
              <li key={p.id} className="border-b px-5 py-4 last:border-b-0">
                <div className="flex items-center gap-2">
                  <span className="flex size-5.5 shrink-0 items-center justify-center rounded-full bg-primary text-[12px] font-bold text-primary-foreground tabular-nums">
                    {i + 1}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[12px] text-muted-foreground">
                    <CategoryDot category={p.category} />
                    {CATEGORY_LABEL[p.category]}
                  </span>
                  <TermText text={p.keyword} className="text-[15px] font-bold" />
                  {p.sample && <SampleTag />}
                  <span className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md bg-muted px-1.5 py-0.5 text-[12px] text-muted-foreground">
                    <Icon className="size-3.5" aria-hidden />
                    {p.signalLabel}
                  </span>
                </div>

                <p className="mt-2 pl-7.5 text-[15px] leading-[1.65]">
                  <TermText text={p.headline} />
                </p>

                <div className="pl-7.5">
                  <button
                    type="button"
                    aria-expanded={open}
                    aria-controls={`${p.id}-detail`}
                    onClick={() => setOpenId(open ? null : p.id)}
                    className="mt-1.5 -ml-1 inline-flex h-8 items-center gap-0.5 rounded-md px-1 text-[13px] font-medium text-primary hover:bg-accent"
                  >
                    {open ? "접기" : "자세히"}
                    <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
                  </button>
                  {open && (
                    <p
                      id={`${p.id}-detail`}
                      className="mt-1 rounded-lg bg-muted px-3.5 py-3 text-[14px] leading-relaxed text-secondary-foreground"
                    >
                      <TermText text={p.detail} />
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ol>
      </div>
      <IndicatorGrid indicators={indicators} />
    </section>
  );
}
