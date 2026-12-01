import { cn } from "@/lib/utils";
import type { TermCategory } from "@/lib/types";

const DOT: Record<TermCategory, string> = {
  policy: "bg-policy",
  loan: "bg-loan",
  market: "bg-market",
  economy: "bg-economy",
};

export function CategoryDot({ category, className }: { category: TermCategory; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", DOT[category], className)} />;
}
