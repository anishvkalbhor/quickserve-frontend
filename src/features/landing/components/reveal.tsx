import type { CSSProperties } from "react";

import { cn } from "@/lib/cn";

/**
 * Fades content in as it scrolls into view.
 *
 * Pure CSS (see `.reveal` in globals.css), as progressive enhancement: where
 * scroll-driven animation is unsupported, or the user prefers reduced motion,
 * or JavaScript has not run, the content is simply visible. (A JS-driven
 * `whileInView` version rendered everything at opacity 0 until hydration.)
 *
 * `delay` (seconds) staggers siblings by shifting when each one starts.
 */
export function Reveal({
  children,
  delay = 0,
  className,
}: {
  children: React.ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <div
      className={cn("reveal", className)}
      style={{ "--reveal-offset": `${Math.round(delay * 40)}%` } as CSSProperties}
    >
      {children}
    </div>
  );
}
