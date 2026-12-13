"use client";

import { useEffect, useState } from "react";

const format = () =>
  new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });

/** Current time as "09:41 AM". Empty on the server render to avoid a hydration mismatch. */
export function useClock(): string {
  const [clock, setClock] = useState("");

  useEffect(() => {
    setClock(format());
    const timer = setInterval(() => setClock(format()), 1000);
    return () => clearInterval(timer);
  }, []);

  return clock;
}
