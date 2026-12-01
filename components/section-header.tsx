export function SectionHeader({
  id,
  index,
  title,
  caption,
}: {
  id: string;
  index: number;
  title: string;
  caption?: string;
}) {
  return (
    <header className="mb-3 flex items-baseline gap-2 px-1">
      <span className="text-[13px] font-semibold text-primary tabular-nums" aria-hidden>
        {String(index).padStart(2, "0")}
      </span>
      <h2 id={id} className="text-[19px] font-bold tracking-tight">
        {title}
      </h2>
      {caption && <span className="ml-auto text-[12px] text-muted-foreground">{caption}</span>}
    </header>
  );
}
