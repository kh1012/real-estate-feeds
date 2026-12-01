"use client";

import { ArrowLeft, Calculator, Lightbulb, Quote, X } from "lucide-react";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { CategoryDot } from "@/components/category-dot";
import { CATEGORY_LABEL } from "@/lib/format";
import type { TermContext } from "@/lib/glossary";
import type { GlossaryTerm } from "@/lib/types";

const SECTION_LABEL: Record<TermContext["section"], string> = {
  briefing: "오늘 브리핑",
  publicVoice: "오늘 여론",
  articles: "읽을거리",
};

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  term?: GlossaryTerm;
  previous?: GlossaryTerm;
  context?: TermContext;
  related: GlossaryTerm[];
  onSelectRelated: (id: string) => void;
  onBack: () => void;
}

/** 용어를 누르면 화면 이동 없이 아래에서 올라오는 설명 시트 */
export function GlossarySheet({
  open,
  onOpenChange,
  term,
  previous,
  context,
  related,
  onSelectRelated,
  onBack,
}: Props) {
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <DrawerContent className="mx-auto max-h-[88dvh] max-w-lg">
        {term ? (
          <div className="flex min-h-0 flex-col">
            <DrawerHeader className="gap-1 px-5 pt-3 pb-2 text-left group-data-[vaul-drawer-direction=bottom]/drawer-content:text-left">
              <div className="flex h-8 items-center justify-between">
                {previous ? (
                  <button
                    type="button"
                    onClick={onBack}
                    className="-ml-2 inline-flex h-8 items-center gap-1 rounded-md px-2 text-[13px] text-muted-foreground hover:bg-muted"
                  >
                    <ArrowLeft className="size-4" aria-hidden />
                    {previous.term}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-[13px] text-muted-foreground">
                    <CategoryDot category={term.category} />
                    {CATEGORY_LABEL[term.category]} 용어
                  </span>
                )}
                <DrawerClose
                  className="-mr-2 inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted"
                  aria-label="닫기"
                >
                  <X className="size-4.5" aria-hidden />
                </DrawerClose>
              </div>
              <DrawerTitle className="text-2xl font-bold tracking-tight">{term.term}</DrawerTitle>
              {term.aliases.length > 0 && (
                <p className="text-[13px] text-muted-foreground">{term.aliases.join(", ")}</p>
              )}
              <DrawerDescription className="pt-2 text-[16px] leading-relaxed font-medium text-foreground">
                {term.oneLiner}
              </DrawerDescription>
            </DrawerHeader>

            {/* key 로 용어가 바뀔 때마다 스크롤을 맨 위로 되돌린다 */}
            <div
              key={term.id}
              className="min-h-0 space-y-3 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            >
              <InfoBlock icon={Lightbulb} title="쉽게 말하면" tone="accent">
                {term.analogy}
              </InfoBlock>

              {term.example && (
                <InfoBlock icon={Calculator} title="숫자로 보면">
                  {term.example}
                </InfoBlock>
              )}

              {term.whyNow && (
                <p className="px-1 text-[14px] leading-relaxed text-muted-foreground">
                  <span className="font-semibold text-foreground">요즘 왜 중요할까 </span>
                  {term.whyNow}
                </p>
              )}

              {context && (
                <figure className="rounded-xl border px-4 py-3">
                  <figcaption className="mb-1 flex items-center gap-1.5 text-[12px] text-muted-foreground">
                    <Quote className="size-3.5" aria-hidden />
                    {SECTION_LABEL[context.section]}에서 이렇게 나왔어요
                  </figcaption>
                  <blockquote className="text-[14px] leading-relaxed">{context.text}</blockquote>
                </figure>
              )}

              {related.length > 0 && (
                <div className="pt-1">
                  <p className="mb-2 px-1 text-[13px] font-semibold">같이 보면 좋은 용어</p>
                  <div className="flex flex-wrap gap-2">
                    {related.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onSelectRelated(r.id)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border bg-card px-3 text-[14px] hover:bg-muted"
                      >
                        <CategoryDot category={r.category} />
                        {r.term}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <DrawerHeader className="sr-only">
            <DrawerTitle>용어 설명</DrawerTitle>
            <DrawerDescription>선택한 용어가 없습니다</DrawerDescription>
          </DrawerHeader>
        )}
      </DrawerContent>
    </Drawer>
  );
}

function InfoBlock({
  icon: Icon,
  title,
  tone,
  children,
}: {
  icon: typeof Lightbulb;
  title: string;
  tone?: "accent";
  children: React.ReactNode;
}) {
  return (
    <section
      className={
        tone === "accent"
          ? "rounded-xl bg-accent px-4 py-3 text-accent-foreground"
          : "rounded-xl bg-muted px-4 py-3"
      }
    >
      <h3 className="mb-1 flex items-center gap-1.5 text-[13px] font-semibold">
        <Icon className="size-4" aria-hidden />
        {title}
      </h3>
      <p className="text-[15px] leading-relaxed">{children}</p>
    </section>
  );
}
