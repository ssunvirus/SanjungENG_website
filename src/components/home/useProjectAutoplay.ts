"use client";

import { useEffect, type RefObject } from "react";
import { observeAutoplayActivity } from "@/src/lib/autoplay-activity";

export default function useProjectAutoplay(
  container: RefObject<HTMLElement | null>,
  count: number,
  enabled: boolean,
) {
  useEffect(() => {
    const element = container.current;
    if (!enabled || !element || count < 2) return;
    let frame: number | undefined;
    let previous = 0;
    let position = element.scrollLeft;
    let written = position;
    let active = false;
    let distance = 0;
    function measure() {
      const first = element!.children[0] as HTMLElement | undefined;
      const repeat = element!.children[count] as HTMLElement | undefined;
      distance = first && repeat ? repeat.offsetLeft - first.offsetLeft : 0;
      if (active && distance > 0 && frame === undefined) {
        previous = 0;
        frame = window.requestAnimationFrame(animate);
      }
    }
    function animate(time: number) {
      frame = undefined;
      if (!active || distance <= 0) return;
      const elapsed = previous ? Math.min(time - previous, 64) : 0;
      previous = time;
      if (Math.abs(element!.scrollLeft - written) > 1) position = element!.scrollLeft;
      position = (position + elapsed * 0.028) % distance;
      element!.scrollLeft = position;
      written = element!.scrollLeft;
      frame = window.requestAnimationFrame(animate);
    }
    const disconnect = observeAutoplayActivity(element, (next) => {
      active = next;
      if (frame !== undefined) window.cancelAnimationFrame(frame);
      frame = undefined;
      previous = 0;
      if (active) {
        position = written = element.scrollLeft;
        measure();
      }
    });
    const resize = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : undefined;
    resize?.observe(element);
    return () => {
      disconnect();
      resize?.disconnect();
      if (frame !== undefined) window.cancelAnimationFrame(frame);
    };
  }, [container, count, enabled]);
}
