import { Utensils } from "lucide-react";

import { cn } from "@/lib/cn";

/** The QuickServe mark: red tile + wordmark, with an optional second line. */
export function Logo({
  subtitle,
  className,
  wordmarkClassName,
}: {
  subtitle?: string;
  className?: string;
  wordmarkClassName?: string;
}) {
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand text-white">
        <Utensils className="h-4 w-4" aria-hidden />
      </div>
      <div>
        <p className={cn("text-base leading-tight font-bold tracking-[0.15em] text-[#242323]", wordmarkClassName)}>
          Quickserve
        </p>
        {subtitle && <p className="text-xs font-semibold text-ink">{subtitle}</p>}
      </div>
    </div>
  );
}
