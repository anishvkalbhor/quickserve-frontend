import { ArrowRight, Languages, QrCode, Radio, Zap } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { ProductPreview } from "@/features/landing/components/product-preview";

const HIGHLIGHTS = [
  { icon: Languages, text: "English, हिन्दी, मराठी & Hinglish" },
  { icon: Zap, text: "Cart updates as you speak" },
  { icon: QrCode, text: "UPI QR checkout" },
] as const;

export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative overflow-hidden">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 -top-32 -z-10 h-[640px] bg-[radial-gradient(55%_60%_at_78%_28%,rgba(228,0,43,0.09),transparent_70%)]"
      />

      <div className="mx-auto grid max-w-7xl items-center gap-14 px-5 pt-12 pb-20 md:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-10 lg:pt-20 lg:pb-28">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3.5 py-1.5 text-xs font-bold tracking-[0.12em] text-brand uppercase shadow-sm">
            <Radio className="h-3.5 w-3.5" aria-hidden />
            Voice-first ordering
          </p>

          <h1
            id="hero-title"
            className="mt-6 text-[40px] leading-[1.02] font-black tracking-[-0.045em] text-balance text-ink sm:text-5xl lg:text-[64px]"
          >
            AI that listens.{" "}
            <span className="bg-gradient-to-r from-brand to-brand-bright bg-clip-text text-transparent">
              Service that delivers.
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-lg leading-8 text-pretty text-muted">
            Order the way you talk. QuickServe turns your voice into a live order, in English, Hindi, Marathi or a
            mix of them, and checks out with a UPI QR code. No kiosk to tap, nothing to type.
          </p>

          <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <ButtonLink href="/order" size="lg" className="w-full sm:w-auto">
              Start ordering
              <ArrowRight className="h-5 w-5" aria-hidden />
            </ButtonLink>
            <ButtonLink href="#how-it-works" variant="secondary" size="lg" className="w-full sm:w-auto">
              See how it works
            </ButtonLink>
          </div>

          <ul className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:gap-x-7">
            {HIGHLIGHTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2.5 text-sm font-semibold text-body">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-tint text-brand">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>

        <ProductPreview />
      </div>
    </section>
  );
}
