import { ArrowRight, Mic } from "lucide-react";

import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/features/landing/components/reveal";

export function CtaBand() {
  return (
    <section aria-labelledby="cta-title" className="mx-auto max-w-7xl px-5 py-20 md:px-8 lg:py-28">
      <Reveal>
        <div className="relative overflow-hidden rounded-[40px] bg-gradient-to-br from-brand via-brand to-brand-bright px-6 py-14 text-center text-white shadow-brand sm:px-12 sm:py-20">
          <div
            aria-hidden
            className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/10 blur-2xl"
          />
          <div
            aria-hidden
            className="absolute -bottom-32 -left-16 h-80 w-80 rounded-full bg-black/10 blur-2xl"
          />

          <div className="relative">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-white/15">
              <Mic className="h-7 w-7" aria-hidden />
            </span>
            <h2
              id="cta-title"
              className="mx-auto mt-6 max-w-2xl text-3xl font-black tracking-[-0.03em] text-balance md:text-5xl md:leading-[1.05]"
            >
              Hungry? Just say so.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-white/85">
              Try the voice ordering demo. Allow the microphone, say what you&apos;d like, and see your order appear.
              It takes about a minute.
            </p>
            <div className="mt-9 flex justify-center">
              <ButtonLink href="/order" variant="inverse" size="lg">
                Start ordering
                <ArrowRight className="h-5 w-5" aria-hidden />
              </ButtonLink>
            </div>
          </div>
        </div>
      </Reveal>
    </section>
  );
}
