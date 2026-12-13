import { Activity, AudioLines, BookOpenCheck, Languages, QrCode, ShieldCheck } from "lucide-react";

import { Reveal } from "@/features/landing/components/reveal";
import { SectionHeading } from "@/features/landing/components/section-heading";
import { cn } from "@/lib/cn";

type Feature = {
  icon: typeof AudioLines;
  title: string;
  body: string;
  /** The tall brand-coloured hero card. */
  featured?: boolean;
  /** Spans the full row (completes the bento grid). */
  wide?: boolean;
};

const FEATURES: Feature[] = [
  {
    icon: AudioLines,
    title: "Natural voice ordering",
    body: "Talk the way you normally do: change your mind, add things, ask what's on the menu. The assistant keeps the whole conversation in mind.",
    featured: true,
  },
  {
    icon: Languages,
    title: "Hindi, Marathi & Hinglish",
    body: "Switch language before you start, or just mix them mid-sentence.",
  },
  {
    icon: BookOpenCheck,
    title: "Only what's on the menu",
    body: "Items and prices come straight from the menu, so nothing gets invented and the total is always right.",
  },
  {
    icon: Activity,
    title: "A live order panel",
    body: "Every change shows up on screen immediately, with a running total, so you can see exactly what you're getting.",
  },
  {
    icon: ShieldCheck,
    title: "Tuned for Indian accents",
    body: "The speech model is fine-tuned on Indian-accented English, because kiosks that misunderstand you are no fun.",
  },
  {
    icon: QrCode,
    title: "UPI QR checkout",
    body: "Confirm out loud, scan the QR code, done. A demo mode lets you try the whole flow without paying.",
    wide: true,
  },
];

const WAVE = [0.4, 0.8, 0.55, 1, 0.65, 0.9, 0.45, 0.75, 0.5, 0.85, 0.4];

export function Features() {
  return (
    <section id="features" aria-labelledby="features-title" className="bg-white py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <SectionHeading
          id="features-title"
          eyebrow="Why QuickServe"
          title="Built for the way people actually order"
          description="Fast, forgiving and easy to check. Everything you say is visible, so you're always in control."
        />

        <ul className="mt-14 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <li
              key={f.title}
              className={cn(
                f.featured && "md:col-span-2 lg:col-span-1 lg:row-span-2",
                f.wide && "md:col-span-2 lg:col-span-3",
              )}
            >
              <Reveal delay={(i % 3) * 0.08} className="h-full">
                <article
                  className={cn(
                    "flex h-full flex-col rounded-[30px] p-7 transition hover:-translate-y-0.5",
                    f.featured
                      ? "bg-gradient-to-br from-brand to-brand-bright text-white shadow-brand"
                      : "border border-line bg-canvas hover:shadow-card-hover",
                    f.wide && "lg:flex-row lg:items-center lg:gap-6",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl",
                      f.featured ? "bg-white/15 text-white" : "bg-tint text-brand",
                    )}
                  >
                    <f.icon className="h-6 w-6" aria-hidden />
                  </span>

                  <div className={cn("mt-6", f.wide && "lg:mt-0")}>
                    <h3 className={cn("text-xl font-bold tracking-[-0.02em]", f.featured ? "text-white" : "text-ink")}>
                      {f.title}
                    </h3>
                    <p className={cn("mt-2.5 leading-7", f.featured ? "text-white/85" : "text-muted")}>{f.body}</p>
                  </div>

                  {f.featured && (
                    <div className="mt-auto pt-10" aria-hidden>
                      <div className="flex h-10 items-end gap-1.5">
                        {WAVE.map((h, idx) => (
                          <span
                            key={idx}
                            className="animate-wave w-1.5 origin-bottom rounded-full bg-white/70"
                            style={{ height: `${h * 100}%`, animationDelay: `${idx * 0.09}s` }}
                          />
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
