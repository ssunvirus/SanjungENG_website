"use client";
import { useEffect, useState, type RefObject } from "react";
import { observeAutoplayActivity } from "@/src/lib/autoplay-activity";

// One responsive Hero owns one carousel, regardless of viewport width.
export function useHeroCarousel(length: number, container?: RefObject<HTMLElement | null>) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isInteracting, setIsInteracting] = useState(false);
  useEffect(() => {
    if (!isPlaying || isInteracting || length < 2) return;
    let timer: number | undefined;
    const disconnect = observeAutoplayActivity(container?.current ?? undefined, (active) => {
      window.clearTimeout(timer);
      timer = undefined;
      if (!active) return;
      timer = window.setTimeout(() => setCurrentSlide((current) => (current + 1) % length), 6000);
    });
    return () => {
      window.clearTimeout(timer);
      disconnect();
    };
  }, [currentSlide, isPlaying, isInteracting, length, container]);
  function move(direction: number) {
    if (length > 0) setCurrentSlide((current) => (current + direction + length) % length);
  }
  return { currentSlide, setCurrentSlide, isPlaying, setIsPlaying, setIsInteracting, move };
}
