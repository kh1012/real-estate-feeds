"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { splitByTerms } from "@/lib/glossary";
import { useGlossary } from "./glossary-provider";

/**
 * 글 속 경제 용어를 눌러 볼 수 있는 단추로 바꿔 그린다.
 * 같은 글 안에서는 처음 나온 한 번만 단추로 만들어 밑줄이 너무 많아지지 않게 한다.
 */
export function TermText({ text, className }: { text: string; className?: string }) {
  const { matcher, byId, openTerm } = useGlossary();
  const segments = useMemo(() => splitByTerms(text, matcher), [text, matcher]);

  return (
    <span className={className}>
      {segments.map((seg, i) =>
        seg.kind === "text" ? (
          <span key={i}>{seg.text}</span>
        ) : (
          <button
            key={i}
            type="button"
            onClick={() => openTerm(seg.id)}
            aria-label={`${byId.get(seg.id)?.term ?? seg.text} 뜻 보기`}
            className={cn(
              "inline cursor-pointer rounded-[3px] px-px font-[inherit] text-[inherit]",
              "underline decoration-primary/50 decoration-dotted decoration-[1.5px] underline-offset-[5px]",
              "hover:bg-accent hover:decoration-solid focus-visible:bg-accent focus-visible:outline-none",
            )}
          >
            {seg.text}
          </button>
        ),
      )}
    </span>
  );
}
