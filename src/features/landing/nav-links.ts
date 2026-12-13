/**
 * Landing-page section links. Kept in a plain module (no "use client") because
 * both the client-side header and the server-rendered footer read it, and data
 * exported from a client module is not usable from server components.
 */
export const NAV_LINKS = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#features", label: "Features" },
  { href: "#languages", label: "Languages" },
  { href: "#about", label: "About" },
] as const;
