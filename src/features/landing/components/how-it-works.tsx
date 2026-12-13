import { CreditCard, Mic, ShoppingCart } from "lucide-react";

import { Reveal } from "@/features/landing/components/reveal";
import { SectionHeading } from "@/features/landing/components/section-heading";

const STEPS = [
  {
    icon: Mic,
    title: "Tap the mic and speak",
    body: "Say it your way: “Add two zinger burgers”, “मुझे एक कोक चाहिए”. The assistant listens until you pause, then gets to work.",
  },
  {
    icon: ShoppingCart,
    title: "Watch your order build",
    body: "Your speech is transcribed, matched against the real menu and added to your cart on screen, with prices, as you talk.",
  },
  {
    icon: CreditCard,
    title: "Confirm and pay",
    body: "Say “that's it, confirm and pay”, then scan the UPI QR code to place the order.",
  },
] as const;

export function HowItWorks() {
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="mx-auto max-w-7xl px-5 py-20 md:px-8 lg:py-28">
      <SectionHeading
        id="how-title"
        eyebrow="How it works"
        title="From “I'd like…” to paid, in three steps"
        description="No menus to scroll, no forms to fill. Just talk to it like you would to the person at the counter."
      />

      <ol className="mt-14 grid gap-5 md:grid-cols-3">
        {STEPS.map((step, i) => (
          <li key={step.title}>
            <Reveal delay={i * 0.1} className="h-full">
              <div className="relative h-full rounded-[30px] border border-[#f3f2f1] bg-white p-7 shadow-card transition hover:-translate-y-0.5 hover:shadow-card-hover">
                <span className="absolute top-6 right-7 text-5xl font-black tracking-tighter text-line" aria-hidden>
                  {i + 1}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-brand to-brand-bright text-white shadow-brand">
                  <step.icon className="h-6 w-6" aria-hidden />
                </span>
                <h3 className="mt-6 text-xl font-bold tracking-[-0.02em] text-ink">
                  <span className="sr-only">Step {i + 1}: </span>
                  {step.title}
                </h3>
                <p className="mt-2.5 leading-7 text-muted">{step.body}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}
