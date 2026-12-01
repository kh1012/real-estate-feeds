"use client";

import { useState } from "react";
import { ExternalLink, MessageSquareQuote, ThumbsDown, ThumbsUp } from "lucide-react";
import { TermText } from "@/components/glossary/term-text";
import { SectionHeader } from "@/components/section-header";
import { CHANNEL_LABEL, formatChange, formatNumber, scoreLabel } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PublicIssue, PublicVoice } from "@/lib/types";
import { IssueBubbleChart } from "./issue-bubble-chart";
import { MixBar } from "./mix-bar";

export function PublicVoiceSection({ voice }: { voice: PublicVoice }) {
  const [selectedId, setSelectedId] = useState(voice.issues[0]?.id ?? "");
  const selected = voice.issues.find((it) => it.id === selectedId) ?? voice.issues[0];
  const { overall } = voice;

  return (
    <section aria-labelledby="voice-title" id="voice" className="scroll-mt-28">
      <SectionHeader
        id="voice-title"
        index={2}
        title="대중의 공통된 목소리"
        sample={voice.sample}
        caption={`최근 ${voice.windowDays}일 · 글 ${formatNumber(voice.sampleSize)}건`}
      />

      <div className="space-y-3">
        {/* 여론 온도 */}
        <div className="rounded-2xl border bg-card p-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-[13px] text-muted-foreground">전체 여론 온도</p>
              <p className="mt-0.5 text-[22px] font-bold tracking-tight">{overall.label}</p>
            </div>
            <p className="pb-1 text-right text-[13px] text-muted-foreground">
              <span className={cn("text-[17px] font-bold tabular-nums", overall.score < 0 ? "text-worry" : "text-hope")}>
                {overall.score > 0 ? "+" : ""}
                {overall.score}
              </span>
              <span className="ml-1">/ 100</span>
            </p>
          </div>
          <div className="mt-4">
            <MixBar mix={overall} />
          </div>
          <p className="mt-3 text-[12px] text-muted-foreground">
            {voice.channels.map((c) => `${CHANNEL_LABEL[c.channel]} ${c.share}%`).join(" · ")}
          </p>
          {voice.note && <p className="mt-1 text-[12px] leading-relaxed text-muted-foreground">{voice.note}</p>}
        </div>

        {/* 이슈 지도 */}
        <div className="rounded-2xl border bg-card">
          <div className="px-5 pt-5">
            <h3 className="text-[16px] font-bold">사람들이 가장 많이 하는 이야기</h3>
            <p className="mt-0.5 text-[13px] text-muted-foreground">
              원이 클수록 많이 언급됐고, 위에 있을수록 이번 주에 빠르게 늘었어요
            </p>
          </div>
          <div className="px-2 pt-2">
            <IssueBubbleChart issues={voice.issues} selectedId={selected?.id ?? ""} onSelect={setSelectedId} />
          </div>

          <ul className="grid grid-cols-2 gap-2 px-4 pt-2 pb-4" aria-label="이슈 목록">
            {voice.issues.map((it, i) => {
              const active = it.id === selected?.id;
              return (
                <li key={it.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => setSelectedId(it.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors",
                      active ? "border-primary bg-accent" : "bg-card hover:bg-muted",
                    )}
                  >
                    <span
                      className={cn(
                        "flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums text-white",
                        it.score < 0 ? "bg-worry" : "bg-hope",
                      )}
                    >
                      {i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold">{it.label}</span>
                      <span className="block text-[11px] text-muted-foreground tabular-nums">
                        {formatNumber(it.mentions)}건 · {formatChange(it.change)}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>

          {selected && <IssueDetail issue={selected} quoted={!voice.sample} />}
        </div>
      </div>
    </section>
  );
}

/** quoted: 실제 댓글을 옮긴 자료. 예시는 여러 글을 요약해 다시 쓴 문장이다 */
function IssueDetail({ issue, quoted }: { issue: PublicIssue; quoted: boolean }) {
  return (
    <div className="border-t px-5 py-5" aria-live="polite">
      <p className="text-[13px] text-muted-foreground">{scoreLabel(issue.score)}</p>
      <p className="mt-1 text-[16px] leading-[1.6] font-semibold">
        <TermText text={issue.summary} />
      </p>
      <div className="mt-3">
        <MixBar mix={issue.mix} size="sm" />
      </div>

      <div className="mt-4 grid gap-3">
        <ArgumentList tone="hope" title={quoted ? "기대 표현이 든 댓글" : "기대 · 찬성"} items={issue.pros} />
        <ArgumentList tone="worry" title={quoted ? "우려 표현이 든 댓글" : "우려 · 반대"} items={issue.cons} />
      </div>

      {issue.voices.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 flex items-center gap-1.5 text-[13px] font-semibold">
            <MessageSquareQuote className="size-4" aria-hidden />
            {quoted ? "공감이 많은 댓글" : "자주 보인 반응"}
          </p>
          <ul className="space-y-2">
            {issue.voices.map((v, i) => (
              <li key={i} className="rounded-lg bg-muted px-3.5 py-2.5">
                <p className="text-[14px] leading-relaxed">{v.text}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span>{CHANNEL_LABEL[v.channel]}</span>
                  {v.likes !== undefined && <span className="tabular-nums">· 좋아요 {formatNumber(v.likes)}</span>}
                  {v.url && (
                    <a
                      href={v.url}
                      target="_blank"
                      rel="noreferrer"
                      className="ml-auto inline-flex items-center gap-0.5 hover:text-foreground"
                    >
                      원문
                      <ExternalLink className="size-3" aria-hidden />
                    </a>
                  )}
                </p>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11px] text-muted-foreground">
            {quoted
              ? "좋아요가 많은 댓글 원문입니다. 정치인 · 정당 이름이나 욕설이 든 댓글은 뺐습니다"
              : "비슷한 글 여러 개를 한 문장으로 요약해 다시 쓴 것입니다"}
          </p>
        </div>
      )}
    </div>
  );
}

function ArgumentList({ tone, title, items }: { tone: "hope" | "worry"; title: string; items: string[] }) {
  const Icon = tone === "hope" ? ThumbsUp : ThumbsDown;
  return (
    <div className={cn("border-l-[3px] py-0.5 pl-3", tone === "hope" ? "border-hope" : "border-worry")}>
      <p className={cn("flex items-center gap-1.5 text-[13px] font-semibold", tone === "hope" ? "text-hope" : "text-worry")}>
        <Icon className="size-3.5" aria-hidden />
        {title}
      </p>
      <ul className="mt-1 space-y-1">
        {items.map((t, i) => (
          <li key={i} className="text-[14px] leading-relaxed">
            <TermText text={t} />
          </li>
        ))}
      </ul>
    </div>
  );
}
