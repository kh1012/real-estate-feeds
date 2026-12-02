"use client";

import { useRef, useState } from "react";
import { formatMonthDay, formatNumber, formatShortDate } from "@/lib/format";
import type { VisitStats } from "@/lib/types";
import { sparkGeometry } from "@/lib/visits";

/**
 * 누적 접속자 수와 날짜별 누적 그래프.
 * 그래프를 손가락이나 마우스로 짚으면 왼쪽 숫자가 그 날짜의 값으로 바뀐다 (좌우 화살표 키도 같다).
 */
export function VisitsCard({
  stats,
  live,
  className,
}: {
  stats: VisitStats | undefined;
  /** 지금 받은 값이면 true. false 면 빌드 때 값이라 마지막 날짜가 오늘이 아닐 수 있다 */
  live: boolean;
  className?: string;
}) {
  const [active, setActive] = useState<number | null>(null);
  const plot = useRef<HTMLDivElement>(null);
  if (!stats || stats.days.length === 0) return null;

  const days = stats.days;
  const last = days.length - 1;
  const shown = active !== null && active <= last ? active : null;
  const index = shown ?? last;
  const day = days[index];
  const g = sparkGeometry(days.map((d) => d.total));
  const point = g.points[index];
  const lastWord = live ? "오늘" : formatMonthDay(days[last].date);
  const dayWord = index === last ? lastWord : "그날";

  const pick = (clientX: number) => {
    const rect = plot.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    setActive(Math.round(ratio * last));
  };
  const clear = () => setActive(null);

  return (
    <section aria-label="접속자" className={`flex gap-4 rounded-xl border bg-card px-4 py-3 ${className ?? ""}`}>
      <div className="w-28 shrink-0" aria-live="off">
        <p className="truncate text-[12px] text-muted-foreground">
          {shown === null ? "누적 접속자" : `${formatMonthDay(day.date)}까지`}
        </p>
        <p className="mt-0.5 text-[21px] leading-tight font-bold tracking-tight tabular-nums">
          {formatNumber(day.total)}명
        </p>
        <p className="truncate text-[11px] text-muted-foreground tabular-nums">
          {dayWord} {formatNumber(day.count)}명
        </p>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div
          role="slider"
          tabIndex={0}
          aria-label="날짜별 누적 접속자"
          aria-valuemin={0}
          aria-valuemax={last}
          aria-valuenow={index}
          aria-valuetext={`${formatMonthDay(day.date)}까지 누적 ${formatNumber(day.total)}명, ${dayWord} ${formatNumber(day.count)}명`}
          className="relative min-h-11 flex-1 touch-pan-y rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onPointerDown={(e) => pick(e.clientX)}
          onPointerMove={(e) => pick(e.clientX)}
          onPointerLeave={clear}
          onPointerCancel={clear}
          onPointerUp={(e) => {
            if (e.pointerType !== "mouse") clear();
          }}
          onBlur={clear}
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") setActive(Math.max(0, index - 1));
            else if (e.key === "ArrowRight") setActive(Math.min(last, index + 1));
            else if (e.key === "Escape") clear();
            else return;
            e.preventDefault();
          }}
        >
          {/* 점이 잘리지 않게 사방 6px 안쪽에 그린다 */}
          <div ref={plot} className="absolute inset-1.5">
            <span className="absolute inset-x-0 bottom-0 border-b" aria-hidden />
            {g.line && (
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 size-full overflow-visible" aria-hidden>
                <path d={g.area} fill="var(--primary)" fillOpacity={0.1} />
                <path
                  d={g.line}
                  fill="none"
                  stroke="var(--primary)"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            )}
            {shown !== null && (
              <span className="absolute -inset-y-1.5 w-px bg-foreground/25" style={{ left: `${point.x}%` }} aria-hidden />
            )}
            <span
              className="absolute size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-primary ring-2 ring-card"
              style={{ left: `${point.x}%`, top: `${point.y}%` }}
              aria-hidden
            />
          </div>
        </div>
        <div className="flex justify-between px-1.5 text-[10px] text-muted-foreground tabular-nums" aria-hidden>
          <span>{last > 0 ? formatShortDate(`${days[0].date}T00:00:00+09:00`) : `${formatMonthDay(days[0].date)}부터 집계`}</span>
          <span>{last > 0 ? (live ? "오늘" : formatShortDate(`${days[last].date}T00:00:00+09:00`)) : ""}</span>
        </div>
      </div>
    </section>
  );
}
