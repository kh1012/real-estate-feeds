import { cn } from "@/lib/utils";
import type { SentimentMix } from "@/lib/types";

const PARTS: { key: keyof SentimentMix; label: string; bar: string; text: string }[] = [
  { key: "hope", label: "기대", bar: "bg-hope", text: "text-hope" },
  { key: "neutral", label: "중립", bar: "bg-calm", text: "text-muted-foreground" },
  { key: "worry", label: "우려", bar: "bg-worry", text: "text-worry" },
];

/** 기대 · 중립 · 우려 비율 막대 */
export function MixBar({ mix, size = "md" }: { mix: SentimentMix; size?: "sm" | "md" }) {
  const total = mix.hope + mix.neutral + mix.worry || 1;
  return (
    <div>
      <div
        className={cn("flex w-full gap-0.5 overflow-hidden rounded-full", size === "md" ? "h-3" : "h-2")}
        role="img"
        aria-label={`기대 ${mix.hope}%, 중립 ${mix.neutral}%, 우려 ${mix.worry}%`}
      >
        {PARTS.map((p) => (
          <div key={p.key} className={p.bar} style={{ width: `${(mix[p.key] / total) * 100}%` }} />
        ))}
      </div>
      <div className={cn("mt-1.5 flex justify-between tabular-nums", size === "md" ? "text-[13px]" : "text-[12px]")}>
        {PARTS.map((p) => (
          <span key={p.key} className="inline-flex items-baseline gap-1">
            <span className="text-muted-foreground">{p.label}</span>
            <span className={cn("font-semibold", p.text)}>{mix[p.key]}%</span>
          </span>
        ))}
      </div>
    </div>
  );
}
