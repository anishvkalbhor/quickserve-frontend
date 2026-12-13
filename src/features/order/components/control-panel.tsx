import { Loader2, Mic, MicOff, Radio, Volume2 } from "lucide-react";

import { Logo } from "@/components/ui/logo";
import { LANGUAGES } from "@/features/order/constants";
import type { OrderController } from "@/features/order/hooks/use-order-controller";
import { cn } from "@/lib/cn";
import type { StreamStatus } from "@/hooks/use-audio-stream";
import type { SupportedLanguage } from "@/types/api";

const STATUS_COLOR: Record<StreamStatus, string> = {
  idle: "text-muted",
  connecting: "text-amber-600",
  listening: "text-green-700",
  speaking: "text-green-700",
  processing: "text-blue-600",
  error: "text-red-600",
};

/** Top of the left column: identity, status, the microphone and the language choice. */
export function ControlPanel({ control }: { control: OrderController["control"] }) {
  const { sessionId, status, statusLabel, isStreaming, isTtsPlaying, micDisabled, clock, language, error } = control;
  const busy = status === "connecting" || status === "processing";

  return (
    <div className="relative shrink-0 px-6 pt-5 pb-4 md:px-7 md:pt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
        <Logo subtitle={sessionId ? `SES-${sessionId.slice(-8).toUpperCase()}` : "New Session"} />
        <div
          className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs"
          role="status"
          aria-live="polite"
        >
          <Radio className="h-3.5 w-3.5 text-brand" aria-hidden />
          <span className={cn("font-semibold", STATUS_COLOR[status])}>{statusLabel}</span>
        </div>
      </div>

      <p className="text-center text-sm text-muted">
        Say &quot;Add a Zinger Box&quot; or &quot;Show me sides&quot;
      </p>

      <div className="mt-2 flex items-center justify-center">
        <button
          type="button"
          onClick={control.toggleMic}
          disabled={micDisabled}
          aria-label={isStreaming ? "Pause the microphone" : "Start the microphone"}
          aria-pressed={isStreaming}
          className="relative flex h-22 w-22 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-bright shadow-mic transition-transform duration-200 hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-50 md:h-25 md:w-25"
        >
          {isStreaming && status !== "processing" && (
            <span className="absolute -inset-4 animate-pulse rounded-full bg-brand/20" aria-hidden />
          )}
          {busy ? (
            <Loader2 className="h-10 w-10 animate-spin text-white" aria-hidden />
          ) : isStreaming ? (
            <Mic className="h-10 w-10 text-white" aria-hidden />
          ) : (
            <MicOff className="h-10 w-10 text-white" aria-hidden />
          )}
        </button>
      </div>

      {/* fixed-height rows so nothing below jumps when the status changes */}
      <div className="mt-3 flex flex-col items-center gap-1 text-xs text-muted">
        <p className="h-[18px] leading-[18px]">
          {isStreaming ? "Speak your order, tap mic to pause" : "Tap mic to start"}
        </p>
        <span className="h-[16px] text-[11px] leading-[16px] font-semibold tracking-[0.12em] text-subtle uppercase">
          {clock}
        </span>
        <div
          className={cn(
            "inline-flex h-[26px] items-center gap-1.5 rounded-full bg-tint px-3 text-brand transition-opacity duration-200",
            isTtsPlaying ? "opacity-100" : "pointer-events-none opacity-0",
          )}
          aria-hidden={!isTtsPlaying}
        >
          <Volume2 className="h-3.5 w-3.5 animate-pulse" aria-hidden />
          <span>AI Speaking</span>
        </div>
      </div>

      <div className="flex items-center justify-center">
        <select
          value={language}
          onChange={(e) => control.setLanguage(e.target.value as SupportedLanguage)}
          disabled={isStreaming}
          aria-label="Ordering language"
          className="rounded-full border border-[#e7e5e4] bg-white px-4 py-2 text-xs font-semibold tracking-[0.08em] text-[#44403c] uppercase transition outline-none focus-visible:ring-2 focus-visible:ring-brand disabled:opacity-50"
        >
          {LANGUAGES.map((l) => (
            <option key={l.value} value={l.value}>
              {l.label}
            </option>
          ))}
        </select>
      </div>

      {/* overlay: no effect on the layout height */}
      {error && (
        <div
          role="alert"
          className="absolute inset-x-6 top-full z-10 mt-1 rounded-2xl border border-[#fecaca] bg-tint px-4 py-3 text-xs text-[#b91c1c] shadow-lg"
        >
          {error}
        </div>
      )}
    </div>
  );
}
