"use client";

import { useState } from "react";
import { ChevronDown, Clock, ExternalLink } from "lucide-react";
import { TermText } from "@/components/glossary/term-text";
import { SampleTag } from "@/components/sample-tag";
import { SectionHeader } from "@/components/section-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { articlesByCategory } from "@/lib/api";
import { READING_TAB_LABEL, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { Article, Category } from "@/lib/types";

const TABS: Category[] = ["policy", "loan", "market"];

export function ReadingSection({ articles }: { articles: Article[] }) {
  const grouped = articlesByCategory(articles);

  return (
    <section aria-labelledby="reading-title" id="reading" className="scroll-mt-28">
      <SectionHeader
        id="reading-title"
        index={4}
        title="맞춤형 읽을거리"
        caption="결론부터"
        sample={articles.length > 0 && articles.every((a) => a.sample)}
      />
      <Tabs defaultValue="policy" className="gap-3">
        <TabsList className="grid h-10 w-full grid-cols-3 rounded-xl bg-muted p-1">
          {TABS.map((c) => (
            <TabsTrigger key={c} value={c} className="h-full rounded-lg text-[14px]">
              {READING_TAB_LABEL[c]}
            </TabsTrigger>
          ))}
        </TabsList>
        {TABS.map((c) => (
          <TabsContent key={c} value={c} className="space-y-2.5">
            {grouped[c].length === 0 ? (
              <p className="rounded-2xl border bg-card px-5 py-8 text-center text-[14px] text-muted-foreground">
                아직 이 분류의 글이 없어요
              </p>
            ) : (
              grouped[c].map((a) => <ArticleCard key={a.id} article={a} />)
            )}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}

function ArticleCard({ article }: { article: Article }) {
  const [open, setOpen] = useState(false);
  return (
    <article className="rounded-2xl border bg-card px-5 py-4">
      <div className="flex items-center gap-2 text-[12px] text-muted-foreground">
        <span className="inline-flex items-center gap-1 rounded-md bg-accent px-1.5 py-0.5 font-semibold text-accent-foreground">
          <Clock className="size-3.5" aria-hidden />
          {article.readMinutes}분 컷
        </span>
        <span className="truncate">{article.sourceLabel}</span>
        <span aria-hidden>·</span>
        <time dateTime={article.publishedAt} className="shrink-0">
          {formatShortDate(article.publishedAt)}
        </time>
        {article.sample && <SampleTag className="ml-auto" />}
      </div>

      {article.conclusion === article.title ? (
        // 실제 뉴스는 제목이 결론 문장이라 한 줄만 보여 준다
        <h3 className="mt-2.5 text-[16px] leading-[1.6] font-semibold">
          <TermText text={article.title} />
        </h3>
      ) : (
        <>
          <p className="mt-2.5 text-[16px] leading-[1.6] font-semibold">
            <TermText text={article.conclusion} />
          </p>
          <h3 className="mt-1.5 text-[13px] text-muted-foreground">{article.title}</h3>
        </>
      )}

      {article.points.length === 0 ? (
        article.url && <SourceLink url={article.url} />
      ) : (
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="mt-2 -ml-1 inline-flex h-8 items-center gap-0.5 rounded-md px-1 text-[13px] font-medium text-primary hover:bg-accent"
      >
        {open ? "접기" : "핵심 3줄 보기"}
        <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />
      </button>
      )}
      {open && article.points.length > 0 && (
        <div className="mt-1">
          <ol className="space-y-1.5 rounded-lg bg-muted px-4 py-3">
            {article.points.map((pt, i) => (
              <li key={i} className="flex gap-2 text-[14px] leading-relaxed">
                <span className="font-semibold text-primary tabular-nums">{i + 1}</span>
                <TermText text={pt} />
              </li>
            ))}
          </ol>
          {article.url && <SourceLink url={article.url} />}
        </div>
      )}
    </article>
  );
}

function SourceLink({ url }: { url: string }) {
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="mt-2 inline-flex h-8 items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"
    >
      원문 보기
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  );
}
