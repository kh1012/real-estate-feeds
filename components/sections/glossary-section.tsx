"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { CategoryDot } from "@/components/category-dot";
import { useGlossary } from "@/components/glossary/glossary-provider";
import { SectionHeader } from "@/components/section-header";
import { cn } from "@/lib/utils";
import type { GlossaryTerm } from "@/lib/types";

const TODAY_LIMIT = 8;

export function GlossarySection() {
  const { terms, inUse, openTerm } = useGlossary();
  const [showAll, setShowAll] = useState(false);

  const today = inUse.slice(0, TODAY_LIMIT);
  const todayIds = new Set(today.map((t) => t.id));
  const rest = terms.filter((t) => !todayIds.has(t.id));

  return (
    <section aria-labelledby="glossary-title" id="glossary" className="scroll-mt-28">
      <SectionHeader id="glossary-title" index={3} title="쏙쏙 개념 사전" caption={`용어 ${terms.length}개`} />
      <div className="rounded-2xl border bg-card p-4">
        <p className="px-1 pb-3 text-[14px] text-muted-foreground">
          오늘 브리핑과 여론에 나온 용어예요. 본문의 <span className="underline decoration-primary/50 decoration-dotted decoration-[1.5px] underline-offset-[5px]">점선 밑줄</span>을 눌러도 볼 수 있어요.
        </p>
        <TermGrid terms={today} onOpen={openTerm} />

        {rest.length > 0 && (
          <>
            <button
              type="button"
              aria-expanded={showAll}
              onClick={() => setShowAll((v) => !v)}
              className="mt-3 flex h-10 w-full items-center justify-center gap-1 rounded-lg bg-muted text-[14px] font-medium hover:bg-secondary"
            >
              {showAll ? "접기" : `다른 용어 ${rest.length}개 더 보기`}
              <ChevronDown className={cn("size-4 transition-transform", showAll && "rotate-180")} aria-hidden />
            </button>
            {showAll && (
              <div className="mt-3">
                <TermGrid terms={rest} onOpen={openTerm} />
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function TermGrid({ terms, onOpen }: { terms: GlossaryTerm[]; onOpen: (id: string) => void }) {
  return (
    <ul className="grid grid-cols-2 gap-2">
      {terms.map((t) => (
        <li key={t.id}>
          <button
            type="button"
            onClick={() => onOpen(t.id)}
            className="flex h-full w-full flex-col items-start gap-1 rounded-xl border bg-card p-3 text-left hover:bg-muted"
          >
            <span className="flex items-center gap-1.5 text-[15px] font-semibold">
              <CategoryDot category={t.category} />
              {t.term}
            </span>
            <span className="line-clamp-2 text-[12px] leading-snug text-muted-foreground">{t.oneLiner}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
