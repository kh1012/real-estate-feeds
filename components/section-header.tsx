import { SampleTag } from "@/components/sample-tag";

export function SectionHeader({
  id,
  index,
  title,
  caption,
  sample,
}: {
  id: string;
  index: number;
  title: string;
  caption?: string;
  /** 섹션 전체가 예시 자료면 true */
  sample?: boolean;
}) {
  return (
    <header className="mb-3 flex items-baseline gap-2 px-1">
      <span className="text-[13px] font-semibold text-primary tabular-nums" aria-hidden>
        {String(index).padStart(2, "0")}
      </span>
      <h2 id={id} className="text-[19px] font-bold tracking-tight">
        {title}
      </h2>
      {sample && <SampleTag className="self-center" />}
      {caption && <span className="ml-auto text-[12px] text-muted-foreground">{caption}</span>}
    </header>
  );
}
