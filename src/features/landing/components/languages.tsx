import { Reveal } from "@/features/landing/components/reveal";
import { SectionHeading } from "@/features/landing/components/section-heading";

const LANGUAGES = [
  {
    name: "English",
    native: "English",
    lang: "en",
    sample: "Add two zinger burgers and a large fries.",
    note: "Indian-accented English supported",
  },
  {
    name: "Hindi",
    native: "हिन्दी",
    lang: "hi",
    sample: "मुझे दो ज़िंगर बर्गर और एक कोक चाहिए।",
    note: "Understands Hinglish too",
  },
  {
    name: "Marathi",
    native: "मराठी",
    lang: "mr",
    sample: "मला दोन झिंगर बर्गर हवे आहेत.",
    note: "Choose it before you start",
  },
] as const;

export function Languages() {
  return (
    <section id="languages" aria-labelledby="languages-title" className="mx-auto max-w-7xl px-5 py-20 md:px-8 lg:py-28">
      <div className="rounded-[40px] bg-panel p-6 sm:p-10 lg:p-14">
        <SectionHeading
          id="languages-title"
          eyebrow="Languages"
          title="Order in the language you think in"
          description="Pick English, Hindi or Marathi before you start. Say it however comes naturally; the assistant replies in kind."
        />

        <ul className="mt-12 grid gap-4 md:grid-cols-3">
          {LANGUAGES.map((l, i) => (
            <li key={l.name}>
              <Reveal delay={i * 0.1} className="h-full">
                <div className="flex h-full flex-col rounded-[28px] border border-[#f3f2f1] bg-white p-6 shadow-card">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="eyebrow">{l.name}</p>
                    <p lang={l.lang} className="text-lg font-bold text-ink">
                      {l.native}
                    </p>
                  </div>
                  <div className="mt-5 flex-1 rounded-2xl rounded-br-sm bg-brand px-4 py-3 text-white shadow-sm">
                    <p className="mb-1 text-right text-[9px] font-bold tracking-[0.12em] uppercase opacity-70">You</p>
                    <p lang={l.lang} className="text-[15px] leading-6">
                      {l.sample}
                    </p>
                  </div>
                  <p className="mt-4 text-sm text-muted">{l.note}</p>
                </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
