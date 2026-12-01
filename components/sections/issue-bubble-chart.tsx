"use client";

import { ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, XAxis, YAxis } from "recharts";
import type { PublicIssue } from "@/lib/types";

interface Props {
  issues: PublicIssue[];
  selectedId: string;
  onSelect: (id: string) => void;
}

interface Datum {
  id: string;
  rank: number;
  score: number;
  change: number;
  mentions: number;
}

/**
 * 여론 이슈 버블 차트.
 * 가로는 여론 온도(왼쪽 우려, 오른쪽 기대), 세로는 지난주보다 언급이 늘어난 정도, 크기는 언급량.
 * 버블 안 숫자는 아래 태그 목록의 순서와 같다.
 */
export function IssueBubbleChart({ issues, selectedId, onSelect }: Props) {
  const data: Datum[] = issues.map((it, i) => ({
    id: it.id,
    rank: i + 1,
    score: it.score,
    change: it.change,
    mentions: it.mentions,
  }));
  const maxMentions = Math.max(...data.map((d) => d.mentions), 1);
  const changes = data.map((d) => d.change);
  const yMin = Math.min(0, ...changes) - 12;
  const yMax = Math.max(0, ...changes) + 12;
  // 점수가 가운데에 몰려 있으면 가로 폭을 좁혀 차이가 보이게 한다
  const xSpan = Math.min(100, Math.max(30, Math.ceil((Math.max(...data.map((d) => Math.abs(d.score)), 0) + 10) / 10) * 10));

  const radius = (m: number) => 9 + 14 * Math.sqrt(m / maxMentions);

  return (
    <div className="relative">
      <ResponsiveContainer width="100%" height={230} initialDimension={{ width: 320, height: 230 }}>
        <ScatterChart margin={{ top: 12, right: 18, bottom: 0, left: 18 }}>
          <XAxis
            type="number"
            dataKey="score"
            domain={[-xSpan, xSpan]}
            ticks={[-xSpan, 0, xSpan]}
            tickFormatter={(v: number) => (v < 0 ? "우려" : v > 0 ? "기대" : "중립")}
            tick={{ fontSize: 12, fill: "var(--muted-foreground)" }}
            axisLine={false}
            tickLine={false}
          />
          <YAxis type="number" dataKey="change" domain={[yMin, yMax]} hide />
          <ReferenceLine x={0} stroke="var(--border)" strokeWidth={1.5} />
          <ReferenceLine y={0} stroke="var(--border)" strokeDasharray="3 4" />
          <Scatter
            data={data}
            isAnimationActive={false}
            shape={(props: unknown) => {
              const { cx = 0, cy = 0, payload } = props as { cx?: number; cy?: number; payload: Datum };
              const r = radius(payload.mentions);
              const selected = payload.id === selectedId;
              const color = payload.score < 0 ? "var(--worry)" : "var(--hope)";
              return (
                <g
                  role="button"
                  tabIndex={-1}
                  aria-label={`${payload.rank}번 이슈 선택`}
                  onClick={() => onSelect(payload.id)}
                  style={{ cursor: "pointer" }}
                >
                  <circle
                    cx={cx}
                    cy={cy}
                    r={r}
                    fill={color}
                    fillOpacity={selected ? 0.9 : 0.28}
                    stroke={color}
                    strokeWidth={selected ? 2.5 : 1}
                  />
                  <text
                    x={cx}
                    y={cy}
                    dy="0.35em"
                    textAnchor="middle"
                    fontSize={12}
                    fontWeight={700}
                    fill={selected ? "var(--card)" : "var(--foreground)"}
                  >
                    {payload.rank}
                  </text>
                </g>
              );
            }}
          />
        </ScatterChart>
      </ResponsiveContainer>
      <p className="pointer-events-none absolute top-0 left-1 text-[11px] text-muted-foreground">↑ 언급 급증</p>
    </div>
  );
}
