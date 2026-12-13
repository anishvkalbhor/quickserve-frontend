import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import HomePage from "@/app/page";
import { ProductPreview } from "@/features/landing/components/product-preview";
import { SiteHeader } from "@/features/landing/components/site-header";
import { NAV_LINKS } from "@/features/landing/nav-links";

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: reduce && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }));
  window.matchMedia = globalThis.matchMedia;
}

afterEach(() => vi.unstubAllGlobals());

describe("landing page", () => {
  it("has one h1 and the section structure the nav links point to", () => {
    render(<HomePage />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("AI that listens. Service that delivers.");

    for (const { href } of NAV_LINKS) {
      expect(document.querySelector(href), `section for ${href}`).not.toBeNull();
    }
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(document.querySelector("header")).not.toBeNull();
    expect(document.querySelector("footer")).not.toBeNull();
  });

  it("sends every 'Start ordering' call to action to the order screen", () => {
    render(<HomePage />);
    const ctas = screen.getAllByRole("link", { name: /start ordering/i });
    expect(ctas.length).toBeGreaterThanOrEqual(3); // header, hero, closing band (+ footer)
    for (const cta of ctas) expect(cta).toHaveAttribute("href", "/order");
  });

  it("offers a skip link and in-page navigation", () => {
    render(<HomePage />);
    expect(screen.getByRole("link", { name: /skip to content/i })).toHaveAttribute("href", "#main");
    const primary = screen.getByRole("navigation", { name: "Primary" });
    for (const link of NAV_LINKS) {
      expect(within(primary).getByRole("link", { name: link.label })).toHaveAttribute("href", link.href);
    }
  });

  it("describes what is on offer, honestly", () => {
    render(<HomePage />);
    expect(screen.getByRole("heading", { name: /Built for the way people actually order/ })).toBeInTheDocument();
    const features = document.querySelector("#features")!;
    expect(within(features as HTMLElement).getAllByRole("article")).toHaveLength(6);

    // the old page advertised a feature that does not exist and carried copy from another product
    const text = document.body.textContent ?? "";
    expect(text).not.toMatch(/analytics/i);
    expect(text).not.toMatch(/laborator/i);
    expect(text).not.toMatch(/yum/i);
  });

  it("shows all three languages with native-script samples", () => {
    render(<HomePage />);
    const section = document.querySelector("#languages") as HTMLElement;
    for (const name of ["English", "हिन्दी", "मराठी"]) {
      expect(within(section).getAllByText(name).length).toBeGreaterThan(0);
    }
    expect(within(section).getAllByRole("listitem")).toHaveLength(3);
    expect(within(section).getByText(/मुझे दो ज़िंगर बर्गर/)).toBeInTheDocument();
    expect(within(section).getByText(/मला दोन झिंगर बर्गर/)).toBeInTheDocument();
    expect(section.querySelector('[lang="hi"]')).not.toBeNull();
    expect(section.querySelector('[lang="mr"]')).not.toBeNull();
  });

  it("describes the decorative product preview for assistive tech", () => {
    render(<HomePage />);
    const preview = screen.getByRole("img", { name: /illustration of the quickserve ordering screen/i });
    expect(preview).toHaveAccessibleName(/chicken zinger burgers/i);
  });
});

describe("site header", () => {
  it("toggles the mobile menu and closes it on selection or Escape", () => {
    render(<SiteHeader />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();

    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
    const mobile = screen.getByRole("navigation", { name: "Mobile" });
    expect(within(mobile).getAllByRole("link")).toHaveLength(NAV_LINKS.length + 1); // + Start ordering

    fireEvent.click(within(mobile).getByRole("link", { name: "Features" }));
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByRole("navigation", { name: "Mobile" })).toBeNull();
  });
});

describe("product preview", () => {
  it("shows the finished conversation straight away for reduced-motion users", () => {
    mockReducedMotion(true);
    render(<ProductPreview />);
    expect(screen.getByText("LISTENING")).toBeInTheDocument();
    expect(screen.getByText("Chicken Zinger Burger")).toBeInTheDocument();
    expect(screen.getByText("Large Fries")).toBeInTheDocument();
    expect(screen.getByText("₹467")).toBeInTheDocument(); // subtotal: 2 x 169 + 129
    expect(screen.getByText("₹504")).toBeInTheDocument(); // + 8% tax
    expect(screen.getByText(/Added 2 Chicken Zinger Burgers/)).toBeInTheDocument();
  });

  it("plays speak -> think -> answer -> reset when motion is allowed", async () => {
    mockReducedMotion(false);
    vi.useFakeTimers();
    render(<ProductPreview />);

    expect(screen.getByText("Order is empty.", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("LISTENING")).toBeInTheDocument();

    await act(async () => void (await vi.advanceTimersByTimeAsync(1500)));
    expect(screen.getByText("VOICE INPUT")).toBeInTheDocument(); // words appear one by one
    expect(screen.getByText(/^Two chicken/)).toBeInTheDocument();

    await act(async () => void (await vi.advanceTimersByTimeAsync(2000))); // ~3.5s: utterance finished
    expect(screen.getByText("PROCESSING")).toBeInTheDocument();

    await act(async () => void (await vi.advanceTimersByTimeAsync(1500))); // ~5s: answered
    expect(screen.getByText(/Added 2 Chicken Zinger Burgers/)).toBeInTheDocument();
    expect(screen.getByText("₹504")).toBeInTheDocument();

    await act(async () => void (await vi.advanceTimersByTimeAsync(8000))); // loops back to the start
    expect(screen.queryByText(/Added 2 Chicken Zinger Burgers/)).toBeNull();
    expect(screen.getByText("Order is empty.", { exact: false })).toBeInTheDocument();
  });

  it("follows the OS setting live (hooks subscribes to the media query)", () => {
    mockReducedMotion(false);
    const { unmount } = render(<ProductPreview />);
    expect(screen.queryByText(/Added 2 Chicken Zinger Burgers/)).toBeNull(); // starts the animation
    unmount();
    mockReducedMotion(true);
    render(<ProductPreview />);
    expect(screen.getByText(/Added 2 Chicken Zinger Burgers/)).toBeInTheDocument(); // new preference honoured
  });

  it("cleans up its timers on unmount", async () => {
    mockReducedMotion(false);
    vi.useFakeTimers();
    const { unmount } = render(<ProductPreview />);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });
});
