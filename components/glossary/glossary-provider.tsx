"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import {
  buildMatcher,
  dashboardTexts,
  indexTermContexts,
  termsInUse,
  type TermContext,
  type TermMatcher,
} from "@/lib/glossary";
import type { DashboardData, GlossaryTerm } from "@/lib/types";
import { GlossarySheet } from "./glossary-sheet";

interface GlossaryValue {
  matcher: TermMatcher;
  terms: GlossaryTerm[];
  byId: Map<string, GlossaryTerm>;
  /** 오늘 대시보드에 나온 용어 (처음 나온 차례) */
  inUse: GlossaryTerm[];
  contexts: Map<string, TermContext>;
  openTerm: (id: string) => void;
}

const GlossaryContext = createContext<GlossaryValue | null>(null);

export function useGlossary(): GlossaryValue {
  const v = useContext(GlossaryContext);
  if (!v) throw new Error("useGlossary 는 GlossaryProvider 안에서만 씁니다");
  return v;
}

export function GlossaryProvider({ data, children }: { data: DashboardData; children: ReactNode }) {
  // 시트 안에서 관련 용어로 옮겨 가면 쌓고, 뒤로 가기로 하나씩 뺀다
  const [stack, setStack] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  const base = useMemo(() => {
    const matcher = buildMatcher(data.glossary);
    const contexts = indexTermContexts(dashboardTexts(data), matcher);
    return {
      matcher,
      terms: data.glossary,
      byId: new Map(data.glossary.map((t) => [t.id, t])),
      contexts,
      inUse: termsInUse(data.glossary, contexts),
    };
  }, [data]);

  const openTerm = useCallback((id: string) => {
    setStack([id]);
    setOpen(true);
  }, []);

  const value = useMemo(() => ({ ...base, openTerm }), [base, openTerm]);
  const current = stack.length ? base.byId.get(stack[stack.length - 1]) : undefined;
  const previous = stack.length > 1 ? base.byId.get(stack[stack.length - 2]) : undefined;

  return (
    <GlossaryContext.Provider value={value}>
      {children}
      <GlossarySheet
        open={open}
        onOpenChange={setOpen}
        term={current}
        previous={previous}
        context={current ? base.contexts.get(current.id) : undefined}
        related={(current?.related ?? []).map((id) => base.byId.get(id)).filter((t) => !!t)}
        onSelectRelated={(id) => setStack((s) => [...s, id])}
        onBack={() => setStack((s) => s.slice(0, -1))}
      />
    </GlossaryContext.Provider>
  );
}
