import { Logo } from "@/components/ui/logo";
import { ButtonLink } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 bg-canvas px-5 text-center">
      <Logo />
      <p className="eyebrow">404</p>
      <h1 className="text-4xl font-black tracking-[-0.03em] text-ink">We couldn&apos;t find that page</h1>
      <p className="max-w-md text-muted">The link may be broken, or the page may have moved.</p>
      <ButtonLink href="/">Back to home</ButtonLink>
    </main>
  );
}
