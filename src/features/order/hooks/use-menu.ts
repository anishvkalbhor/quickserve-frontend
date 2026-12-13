"use client";

import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { MenuData } from "@/types/api";

/** Loads the menu once, with a retry for when the backend was not reachable yet. */
export function useMenu() {
  const [menu, setMenu] = useState<MenuData>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);

    api
      .getMenu(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setMenu(data);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Failed to fetch menu:", err);
        setError("We couldn't load the menu. Check that the backend is running.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);

  return { menu, loading, error, retry };
}
