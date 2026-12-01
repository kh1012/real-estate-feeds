"use client";

import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Line, LineChart, ResponsiveContainer, YAxis } from "recharts";
import { useGlossary } from "@/components/glossary/glossary-provider";
import { cn } from "@/lib/utils";
import type { Indicator, Signal } from "@/lib/types";

const ICON: Record<Signal, typeof Minus> = { up: TrendingUp, down: TrendingDown, flat: Minus };

/** 숫자로 보는 지표 2열 타일. 누르면 그 지표의 용어 설명이 열린다 */
export function IndicatorGrid({ indicators }: { indicators: Indicator[] }) {
  const { openTerm } = useGlossary();
  if (indicators.length === 0) return null;

  return (
    <div className="mt-3">
      <ul className="grid grid-cols-2 gap-2">
        {indicators.map((ind) => {
          const Icon = ICON[ind.signal];
          const body = (
            <>
              <span className="block truncate text-[12px] text-muted-foreground">{ind.label}</span>
              <span className="mt-1 flex items-center gap-1">
                <span className="text-[21px] leading-none font-bold tracking-tight tabular-nums">{ind.value}</span>
                <Icon className="size-4 text-muted-foreground" aria-hidden />
              </span>
              <span className="mt-1 block truncate text-[11px] text-muted-foreground">
                {ind.caption} · {ind.period}
              </span>
              <Sparkline values={ind.series.map((p) => p.value)} />
              {ind.delta && (
                <span className="block truncate text-[11px] text-muted-foreground tabular-nums">{ind.delta}</span>
              )}
              {ind.note && (
                <span className="block truncate text-[11px] font-medium text-foreground tabular-nums">{ind.note}</span>
              )}
            </>
          );
          return (
            <li key={ind.id}>
              {ind.termId ? (
                <button
                  type="button"
                  onClick={() => openTerm(ind.termId!)}
                  aria-label={`${ind.label} ${ind.value}, 뜻 보기`}
                  className="block h-full w-full rounded-xl border bg-card px-3 pt-3 pb-2.5 text-left hover:bg-muted"
                >
                  {body}
                </button>
              ) : (
                <div className="h-full rounded-xl border bg-card px-3 pt-3 pb-2.5">{body}</div>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-2 px-1 text-[11px] text-muted-foreground">
        {[...new Set(indicators.map((i) => i.source))].join(" · ")} 공개 통계
      </p>
    </div>
  );
}

function Sparkline({ values }: { values: number[] }) {
  if (values.length < 2) return <div className={cn("h-8")} />;
  const data = values.map((v, i) => ({ i, v }));
  return (
    <div className="my-1 h-8" aria-hidden>
      <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 140, height: 32 }}>
        <LineChart data={data} margin={{ top: 3, right: 2, bottom: 3, left: 2 }}>
          <YAxis hide domain={["dataMin", "dataMax"]} />
          <Line
            type="monotone"
            dataKey="v"
            stroke="var(--primary)"
            strokeWidth={1.75}
            dot={false}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
