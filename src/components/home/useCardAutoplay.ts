"use client";

import { useEffect, type RefObject } from "react";
import { observeAutoplayActivity } from "@/src/lib/autoplay-activity";

export default function useCardAutoplay(
  container: RefObject<HTMLElement | null>,
  count: number,
  enabled: boolean,
  pauseUntil: RefObject<number>,
) {
  useEffect(() => {
    const element = container.current;
    if (!enabled || count < 2 || !element) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = false;
    function schedule() {
      timer = setTimeout(advance, Math.max(6000, pauseUntil.current - Date.now()));
    }
    function advance() {
      timer = undefined;
      if (!active) return;
      const remaining = pauseUntil.current - Date.now();
      if (remaining > 0) {
        timer = setTimeout(advance, remaining);
        return;
      }
      const first = element!.children[0] as HTMLElement | undefined;
      const second = element!.children[1] as HTMLElement | undefined;
      const step = first && second ? second.offsetLeft - first.offsetLeft : 0;
      if (step > 0) {
        const next = (Math.round(element!.scrollLeft / step) + 1) % count;
        element!.scrollTo({ left: next * step, behavior: "smooth" });
      }
      schedule();
    }
    const disconnect = observeAutoplayActivity(element, (next) => {
      active = next;
      clearTimeout(timer);
      timer = undefined;
      if (active) schedule();
    });
    return () => {
      disconnect();
      clearTimeout(timer);
    };
  }, [container, count, enabled, pauseUntil]);
}
