import Link from "next/link";

import { Logo } from "@/components/ui/logo";
import { NAV_LINKS } from "@/features/landing/nav-links";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-canvas">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-5 py-12 md:flex-row md:items-start md:justify-between md:px-8">
        <div className="max-w-sm">
          <Link href="/" aria-label="QuickServe home" className="inline-block rounded-lg">
            <Logo />
          </Link>
          <p className="mt-4 text-sm leading-6 text-muted">
            Voice-first ordering for restaurants. Speak your order, watch it build, pay with a QR code.
          </p>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-3 text-sm font-semibold text-body">
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="hover:text-brand">
              {link.label}
            </a>
          ))}
          <Link href="/order" className="text-brand hover:underline">
            Start ordering
          </Link>
        </nav>
      </div>

      <div className="border-t border-line">
        <p className="mx-auto max-w-7xl px-5 py-5 text-xs text-subtle md:px-8">
          © {new Date().getFullYear()} QuickServe. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
