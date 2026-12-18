"use client";

import { useEffect, useRef } from "react";

// Sends a "page opened" event once per `key` (e.g. once per product), on mount and again
// only when the key changes. The ref also absorbs React Strict Mode's double effect in dev.
// `send` may close over the latest render's values; it is read at effect time.
export function useTrackOnce(key: string, send: () => void): void {
  const sentFor = useRef<string | null>(null);
  const latestSend = useRef(send);
  latestSend.current = send;

  useEffect(() => {
    if (sentFor.current === key) return;
    sentFor.current = key;
    latestSend.current();
  }, [key]);
}
