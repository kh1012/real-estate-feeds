import { cn } from "@/lib/utils";

/** 실제 자료 연결 전 예시라는 표시 */
export function SampleTag({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded border border-dashed px-1.5 py-px text-[11px] font-medium text-muted-foreground",
        className,
      )}
      title="실제 자료 연결 전 예시입니다"
    >
      예시
    </span>
  );
}
