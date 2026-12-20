"use client";

import { Mic } from "lucide-react";
import { useEffect, useRef } from "react";

import { cn } from "@/lib/cn";
import type { ConversationMessage } from "@/types/api";

const VISIBLE_MESSAGES = 6;

function Bubble({ role, children }: { role: "user" | "assistant" | "system"; children: React.ReactNode }) {
  const isUser = role === "user";
  return (
    <div className={cn("flex w-full", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] shrink-0 rounded-2xl px-3.5 py-2.5 shadow-sm",
          isUser ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm border border-[#e5e5e5] bg-white text-ink",
        )}
      >
        <p
          className={cn(
            "mb-1 text-[9px] font-bold tracking-[0.12em] uppercase opacity-70",
            isUser ? "text-right text-white" : "text-muted",
          )}
        >
          {isUser ? "You" : "Assistant"}
        </p>
        <p className="text-[13px] leading-5">{children}</p>
      </div>
    </div>
  );
}

/** The conversation so far, plus what the browser is hearing right now. */
export function LiveChat({
  history,
  partialTranscript,
}: {
  history: ConversationMessage[];
  partialTranscript: string;
}) {
  const endRef = useRef<HTMLDivElement>(null);
  const isEmpty = history.length === 0 && !partialTranscript;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, partialTranscript]);

  return (
    <div className="shrink-0 px-5 pt-0 pb-3 md:px-6">
      <div className="flex h-[200px] flex-col rounded-[28px] bg-panel px-5 pt-4 pb-4 shadow-inner">
        <div className="mb-3 flex shrink-0 items-center gap-2">
          <span className="h-2 w-2 animate-pulse rounded-full bg-brand" aria-hidden />
          <span className="eyebrow">Live Chat</span>
        </div>

        <div
          className="scrollbar-slim mb-1 flex flex-col gap-3 overflow-y-auto pr-2 scroll-smooth"
          role="log"
          aria-live="polite"
          aria-label="Conversation"
        >
          {isEmpty && (
            <div className="mt-8 flex h-full flex-col items-center justify-center space-y-3 opacity-50">
              <Mic className="h-8 w-8 text-muted" aria-hidden />
              <p className="text-center text-sm font-medium text-muted">
                Say <b>&quot;Add a Zinger Burger&quot;</b>
                <br /> to get started
              </p>
            </div>
          )}

          {history.slice(-VISIBLE_MESSAGES).map((msg, i) => (
            <Bubble key={`${i}-${msg.role}`} role={msg.role}>
              {msg.content}
            </Bubble>
          ))}

          {/* The browser's quick guess while the customer speaks. The order uses the
              server's transcript (the "You" bubble), which can differ. */}
          {partialTranscript && (
            <div className="flex w-full flex-col items-end gap-0.5">
              <span className="pr-1 text-[10px] font-medium tracking-wide text-muted uppercase">
                Live preview
              </span>
              <div
                title="Quick preview from your browser. Your order uses the final transcript."
                className="flex max-w-[85%] shrink-0 items-center gap-2 rounded-2xl rounded-br-sm border border-tint-line bg-tint-strong px-3.5 py-2 text-brand shadow-sm"
              >
                <div className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand" aria-hidden />
                <p className="text-[13px] italic">{partialTranscript}...</p>
              </div>
            </div>
          )}
          <div ref={endRef} className="h-1 shrink-0" />
        </div>
      </div>
    </div>
  );
}
