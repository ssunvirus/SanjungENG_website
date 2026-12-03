"use client";
import { useEffect, useState } from "react";

// One responsive Hero owns one carousel, regardless of viewport width.
export function useHeroCarousel(length: number) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isInteracting, setIsInteracting] = useState(false);
  useEffect(() => {
    if (!isPlaying || isInteracting || length < 2) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: number | undefined;
    const schedule = () => {
      window.clearTimeout(timer);
      if (document.hidden || reduced.matches) return;
      timer = window.setTimeout(() => setCurrentSlide((current) => (current + 1) % length), 6000);
    };
    schedule();
    document.addEventListener("visibilitychange", schedule);
    reduced.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      reduced.removeEventListener("change", schedule);
    };
  }, [currentSlide, isPlaying, isInteracting, length]);
  function move(direction: number) {
    if (length > 0) setCurrentSlide((current) => (current + direction + length) % length);
  }
  return { currentSlide, setCurrentSlide, isPlaying, setIsPlaying, setIsInteracting, move };
}
