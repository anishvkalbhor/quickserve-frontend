"use client";

import { Mic, Radio, ShoppingCart } from "lucide-react";
import Image from "next/image";
import { useEffect, useState } from "react";

import { Logo } from "@/components/ui/logo";
import { calculateTotals, formatRupees } from "@/features/order/lib/order-math";
import { usePrefersReducedMotion } from "@/hooks/use-prefers-reduced-motion";
import { cn } from "@/lib/cn";

/**
 * A small, animated replica of the order screen for the hero: a customer
 * speaks, the assistant answers, the cart fills in. It is decorative (hidden
 * from assistive tech behind a text description) and static for reduced-motion users.
 */

const SPOKEN = "Two chicken zinger burgers and a large fries, please".split(" ");
const REPLY = "Added 2 Chicken Zinger Burgers and 1 Large Fries. Anything else?";

const CART = [
  { name: "Chicken Zinger Burger", category: "Burgers", qty: 2, price: 169, image: "/menu-images/chicken_zinger_burger.jpg" },
  { name: "Large Fries", category: "Sides", qty: 1, price: 129, image: "/menu-images/large_fries.jpg" },
] as const;

type Stage = "idle" | "speaking" | "thinking" | "answered";

const WORD_MS = 200;
const START_DELAY = 900;
const THINK_DELAY = START_DELAY + SPOKEN.length * WORD_MS + 500;
const ANSWER_DELAY = THINK_DELAY + 1200;
const LOOP_DELAY = ANSWER_DELAY + 7000;

const STATUS: Record<Stage, { label: string; color: string }> = {
  idle: { label: "LISTENING", color: "text-green-700" },
  speaking: { label: "VOICE INPUT", color: "text-green-700" },
  thinking: { label: "PROCESSING", color: "text-blue-600" },
  answered: { label: "LISTENING", color: "text-green-700" },
};

export function ProductPreview() {
  const reduce = usePrefersReducedMotion();
  const [stage, setStage] = useState<Stage>("idle");
  const [words, setWords] = useState(0);

  useEffect(() => {
    if (reduce) {
      setStage("answered");
      setWords(SPOKEN.length);
      return;
    }

    const timers: ReturnType<typeof setTimeout>[] = [];
    let ticker: ReturnType<typeof setInterval> | undefined;

    const run = () => {
      setStage("idle");
      setWords(0);
      timers.push(
        setTimeout(() => {
          setStage("speaking");
          let n = 0;
          ticker = setInterval(() => {
            n += 1;
            setWords(n);
            if (n >= SPOKEN.length) clearInterval(ticker);
          }, WORD_MS);
        }, START_DELAY),
        setTimeout(() => setStage("thinking"), THINK_DELAY),
        setTimeout(() => setStage("answered"), ANSWER_DELAY),
        setTimeout(run, LOOP_DELAY),
      );
    };
    run();

    return () => {
      timers.forEach(clearTimeout);
      if (ticker) clearInterval(ticker);
    };
  }, [reduce]);

  const subtotal = CART.reduce((sum, i) => sum + i.price * i.qty, 0);
  const totals = calculateTotals(subtotal);
  const showCart = stage === "answered";
  const itemCount: number = showCart ? CART.length : 0;
  const heard = SPOKEN.slice(0, words).join(" ");
  const userSaid = stage === "thinking" || stage === "answered";
  const status = STATUS[stage];

  return (
    <div className="relative">
      <div
        aria-hidden
        className="absolute -inset-6 -z-10 rounded-[56px] bg-[radial-gradient(circle_at_30%_20%,rgba(228,0,43,0.14),transparent_60%)] blur-2xl"
      />

      <div
        role="img"
        aria-label="Illustration of the QuickServe ordering screen: a customer says 'Two chicken zinger burgers and a large fries, please', the assistant confirms, and the order panel shows 2 Chicken Zinger Burgers and 1 Large Fries."
        className="relative rounded-[36px] border border-line bg-white p-2.5 shadow-float sm:p-3"
      >
        <div aria-hidden className="overflow-hidden rounded-[28px] bg-canvas">
          {/* app bar */}
          <div className="flex items-center justify-between gap-3 border-b border-line bg-white/80 px-4 py-3 sm:px-5">
            <Logo wordmarkClassName="text-sm" />
            <div className="flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs">
              <Radio className="h-3.5 w-3.5 text-brand" />
              <span className={cn("font-semibold", status.color)}>{status.label}</span>
            </div>
          </div>

          <div className="grid sm:grid-cols-[1.05fr_0.95fr]">
            {/* voice + chat */}
            <div className="p-3.5 sm:p-4">
              <div className="flex flex-col items-center py-2">
                <div className="relative flex h-16 w-16 items-center justify-center">
                  {(stage === "idle" || stage === "speaking") && (
                    <>
                      <span className="absolute inset-0 animate-ring rounded-full bg-brand/25" />
                      <span className="absolute inset-0 animate-ring rounded-full bg-brand/20 [animation-delay:1.2s]" />
                    </>
                  )}
                  <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-brand to-brand-bright shadow-mic">
                    <Mic className="h-7 w-7 text-white" />
                  </span>
                </div>
                <div className="mt-3 flex h-5 items-end gap-1">
                  {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                    <span
                      key={i}
                      className={cn(
                        "w-1 origin-bottom rounded-full bg-brand",
                        stage === "speaking" ? "animate-wave h-5" : "h-1.5 opacity-40",
                      )}
                      style={{ animationDelay: `${i * 0.12}s` }}
                    />
                  ))}
                </div>
              </div>

              <div className="mt-1 rounded-[22px] bg-panel p-3.5">
                <div className="mb-2.5 flex items-center gap-2">
                  <span className="h-2 w-2 animate-pulse rounded-full bg-brand" />
                  <span className="eyebrow">Live Chat</span>
                </div>
                <div className="flex min-h-[148px] flex-col justify-end gap-2.5">
                  {stage === "speaking" && heard && (
                    <div className="flex justify-end">
                      <div className="flex max-w-[88%] items-center gap-2 rounded-2xl rounded-br-sm border border-tint-line bg-tint-strong px-3 py-2 text-brand">
                        <span className="h-1.5 w-1.5 shrink-0 animate-bounce rounded-full bg-brand" />
                        <p className="text-xs italic">{heard}...</p>
                      </div>
                    </div>
                  )}
                  {userSaid && (
                    <div className="flex justify-end">
                      <div className="max-w-[88%] rounded-2xl rounded-br-sm bg-brand px-3 py-2 text-white shadow-sm">
                        <p className="mb-0.5 text-right text-[9px] font-bold tracking-[0.12em] uppercase opacity-70">You</p>
                        <p className="text-xs leading-5">{SPOKEN.join(" ")}</p>
                      </div>
                    </div>
                  )}
                  {stage === "answered" && (
                    <div className="flex justify-start">
                      <div className="max-w-[88%] rounded-2xl rounded-bl-sm border border-[#e5e5e5] bg-white px-3 py-2 text-ink shadow-sm">
                        <p className="mb-0.5 text-[9px] font-bold tracking-[0.12em] text-muted uppercase opacity-70">
                          Assistant
                        </p>
                        <p className="text-xs leading-5">{REPLY}</p>
                      </div>
                    </div>
                  )}
                  {stage === "idle" && (
                    <p className="pb-6 text-center text-xs font-medium text-muted/70">
                      Say <b>&quot;Add a Zinger Burger&quot;</b> to get started
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* cart */}
            <div className="border-t border-line p-3.5 sm:border-t-0 sm:border-l sm:p-4">
              <div className="mb-3 flex items-center justify-between">
                <h3 className="text-lg font-black tracking-[-0.03em] text-ink">Your Order</h3>
                <span className="rounded-full bg-[#f7e7eb] px-3 py-0.5 text-xs font-bold text-brand">
                  {itemCount} item{itemCount === 1 ? "" : "s"}
                </span>
              </div>

              <div className="min-h-[176px]">
                {showCart ? (
                  <ul className="space-y-3">
                    {CART.map((item, i) => (
                      <li
                        key={item.name}
                        className="flex animate-[fade-up_0.5s_ease-out_both] items-start gap-3"
                        style={{ animationDelay: reduce ? "0s" : `${i * 0.25}s` }}
                      >
                        <Image
                          src={item.image}
                          alt=""
                          width={96}
                          height={96}
                          className="h-12 w-12 rounded-2xl object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-ink">{item.name}</p>
                          <p className="text-xs text-subtle">{item.category}</p>
                          <div className="mt-0.5 flex items-center justify-between">
                            <p className="text-xs font-semibold text-body">Qty: {item.qty}</p>
                            <p className="text-sm font-bold text-ink">{formatRupees(item.price * item.qty)}</p>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="flex h-[176px] flex-col items-center justify-center rounded-[24px] border-[1.5px] border-dashed border-[#ddd6d3] bg-white/60 px-4 text-center">
                    <ShoppingCart className="h-8 w-8 text-subtle" />
                    <p className="mt-2 text-xs text-muted">
                      Order is empty.
                      <br />
                      Speak to add items.
                    </p>
                  </div>
                )}
              </div>

              <div className="mt-3 border-t border-line pt-3">
                <div className="space-y-1.5 text-xs text-muted">
                  <div className="flex justify-between">
                    <span>Subtotal</span>
                    <span className="font-semibold">{formatRupees(showCart ? totals.subtotal : 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Tax (8%)</span>
                    <span className="font-semibold">{formatRupees(showCart ? totals.tax : 0)}</span>
                  </div>
                  <div className="flex justify-between pt-1 text-base font-black">
                    <span className="text-ink">Total Payable</span>
                    <span className="text-brand">{formatRupees(showCart ? totals.grandTotal : 0)}</span>
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-center rounded-lg bg-gradient-to-r from-brand to-brand-bright px-4 py-2.5 text-sm font-bold text-white opacity-60 shadow-brand">
                  Say &apos;confirm order&apos; to pay
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
