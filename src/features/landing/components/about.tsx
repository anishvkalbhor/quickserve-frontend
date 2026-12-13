import { Eye, Target } from "lucide-react";

import { Reveal } from "@/features/landing/components/reveal";
import { SectionHeading } from "@/features/landing/components/section-heading";

const PILLARS = [
  {
    icon: Eye,
    title: "Our vision",
    body: "To be the AI-powered ordering platform that makes seamless order processing available to businesses of every size.",
  },
  {
    icon: Target,
    title: "Our mission",
    body: "To give businesses intelligent automation that cuts order errors and operating costs, and leaves customers happier.",
  },
] as const;

export function About() {
  return (
    <section id="about" aria-labelledby="about-title" className="bg-white py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 md:px-8">
        <SectionHeading
          id="about-title"
          eyebrow="About us"
          title="Taking orders should be the easy part"
          description="At QuickServe we're changing how businesses handle customer orders: using speech recognition and AI to keep ordering accurate, quick and pleasant, so people can focus on what they do best."
        />

        <ul className="mx-auto mt-12 grid max-w-4xl gap-4 md:grid-cols-2">
          {PILLARS.map((p, i) => (
            <li key={p.title}>
              <Reveal delay={i * 0.1} className="h-full">
                <div className="h-full rounded-[30px] border border-line bg-canvas p-7">
                  <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-tint text-brand">
                    <p.icon className="h-6 w-6" aria-hidden />
                  </span>
                  <h3 className="mt-5 text-xl font-bold tracking-[-0.02em] text-ink">{p.title}</h3>
                  <p className="mt-2.5 leading-7 text-muted">{p.body}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
