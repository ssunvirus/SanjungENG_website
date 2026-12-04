"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";

import { useRef } from "react";
import { desktopMediaQuery } from "@/src/lib/responsive-breakpoints";

import { heroSlides as slides } from "./hero-slides";
import { useHeroCarousel } from "@/src/hooks/use-hero-carousel";

export default function Hero() {
  const { currentSlide, setCurrentSlide, isPlaying, setIsPlaying, setIsInteracting, move } =
    useHeroCarousel(slides.length);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const showPreviousSlide = () => {
    setIsPlaying(false);
    move(-1);
  };

  const showNextSlide = () => {
    setIsPlaying(false);
    move(1);
  };

  const showSlide = (index: number) => {
    setIsPlaying(false);
    setCurrentSlide(index);
  };

  const slide = slides[currentSlide];

  return (
    <section
      className="relative isolate mx-auto flex min-h-[480px] flex-col justify-center overflow-hidden px-6 pb-20 pt-16 text-white lg:block lg:min-h-0 lg:h-[900px] w-full lg:px-0 lg:py-0 bg-brand-navy"
      onTouchStart={(event) => {
        if (window.matchMedia(desktopMediaQuery).matches || event.touches.length !== 1) {
          touchStart.current = null;
          return;
        }
        const touch = event.touches[0];
        touchStart.current = { x: touch.clientX, y: touch.clientY };
        setIsInteracting(true);
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        setIsInteracting(false);
        if (!start || event.changedTouches.length === 0) return;
        const touch = event.changedTouches[0],
          dx = touch.clientX - start.x,
          dy = touch.clientY - start.y;
        if (Math.abs(dx) < 50 || Math.abs(dx) <= Math.abs(dy)) return;
        if (event.cancelable) event.preventDefault();
        move(dx < 0 ? 1 : -1);
      }}
      onTouchCancel={() => {
        touchStart.current = null;
        setIsInteracting(false);
      }}
      aria-roledescription="carousel"
      aria-label="산정엔지니어링 주요 서비스"
    >
      {slides.map((item, index) => (
        <div
          key={item.image}
          className={`pointer-events-none absolute inset-0 bg-[#082d56] lg:transition-opacity lg:duration-700 ${index === currentSlide ? "opacity-100" : "opacity-0"}`}
        >
          <div
            className={
              index === 1
                ? "absolute inset-0 lg:inset-y-0 lg:left-[20%] lg:right-auto lg:w-[80%]"
                : "absolute inset-0"
            }
          >
            <Image
              src={item.image}
              alt={index === currentSlide ? item.imageAlt : ""}
              fill
              priority={index === 0}
              sizes={index === 1 ? "(min-width: 64rem) 80vw, 100vw" : "100vw"}
              className={`pointer-events-none z-0 object-cover ${item.imagePosition} ${index === 1 ? "lg:object-[center_42%]" : "lg:object-center"}`}
            />
          </div>
          {index === 1 && (
            <div
              aria-hidden="true"
              className="hidden lg:block absolute inset-0 bg-[linear-gradient(90deg,#082d56_0%,#082d56_20%,rgba(8,45,86,0.75)_28%,rgba(8,45,86,0.4)_38%,rgba(8,45,86,0.1)_50%,transparent_60%)]"
            />
          )}
        </div>
      ))}

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-r from-brand-navy/95 via-brand-navy/60 to-brand-navy/20 lg:hidden"
      />
      <div className="relative z-10 mx-auto w-full max-w-[600px] lg:hidden">
        <p className="text-base font-bold text-brand-blue">{slide.category}</p>
        <h2 className="mt-6 text-[34px] font-extrabold leading-[1.3]">
          {slide.title[0]}
          <br />
          {slide.title[1]}
        </h2>
        <p className="mt-3 text-base font-semibold leading-7">{slide.mobileDescription}</p>
        <div className="mt-6 flex max-w-[210px] flex-col gap-3">
          <Link
            href={slide.projectsHref}
            className="flex min-h-12 items-center justify-center gap-3 rounded-full bg-brand-button font-bold text-white"
          >
            시공사례 보기
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <Link
            href="/contact"
            className="flex min-h-12 items-center justify-center gap-3 rounded-full border border-white font-bold"
          >
            견적문의
            <ArrowRight size={18} aria-hidden="true" />
          </Link>
        </div>
        <div className="mt-10 flex items-center gap-6">
          <span className="text-sm tracking-widest">
            0{currentSlide + 1} / {String(slides.length).padStart(2, "0")}
          </span>
          <div className="flex gap-2">
            {slides.map((item, index) => (
              <button
                key={item.category}
                onClick={() => setCurrentSlide(index)}
                aria-label={`${item.category} 보기`}
                aria-pressed={currentSlide === index}
                className="flex size-11 items-center justify-center"
              >
                <span
                  className={`h-[6px] w-6 rounded-full ${
                    currentSlide === index ? "bg-brand-blue" : "bg-white/40"
                  }`}
                />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="relative mx-auto h-full w-full max-w-[1920px] hidden lg:block">
        <div
          key={currentSlide}
          className="absolute top-[178px] left-[239px] z-10 animate-[hero-content_700ms_ease-out]"
          aria-live="polite"
        >
          <p className="text-[23px] font-bold leading-[29px] text-brand-blue">{slide.category}</p>

          <h2 className="mt-[34px] text-[45px] font-extrabold leading-[56px]">
            {slide.title[0]}
            <br />
            {slide.title[1]}
          </h2>

          <p className="mt-[34px] text-[34px] font-medium leading-[42px]">{slide.subtitle}</p>

          <p className="mt-[34px] whitespace-pre text-[23px] font-normal leading-[29px]">
            {slide.details}
          </p>

          <div className="mt-[34px] flex gap-[26px]">
            <Link
              href={slide.projectsHref}
              className="flex h-[65px] w-[210px] items-center justify-center rounded-[23px] bg-brand-button text-[30px] font-semibold"
            >
              시공사례&nbsp; →
            </Link>
            <Link
              href="/contact"
              className="flex h-[65px] w-[210px] items-center justify-center rounded-[23px] border border-white bg-white/30 text-[30px] font-semibold"
            >
              견적 문의&nbsp; →
            </Link>
          </div>
        </div>

        <div
          className="pointer-events-auto absolute bottom-[60px] left-[237px] z-20 flex h-12 items-center gap-2"
          aria-label="Hero 슬라이드 컨트롤"
        >
          <div className="mr-5 flex gap-3">
            {slides.map((item, index) => (
              <button
                key={item.image}
                type="button"
                onClick={() => showSlide(index)}
                className="group flex h-12 w-20 cursor-pointer items-center rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                aria-label={`${index + 1}번 슬라이드 보기`}
                aria-current={index === currentSlide}
              >
                <span
                  aria-hidden="true"
                  className={`h-[3px] w-full transition-colors ${
                    index === currentSlide ? "bg-brand-blue" : "bg-white/75 group-hover:bg-white"
                  }`}
                />
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsPlaying((playing) => !playing)}
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-brand-navy text-white transition-colors hover:bg-brand-button focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            aria-label={isPlaying ? "슬라이드 일시 정지" : "슬라이드 자동 재생"}
          >
            {isPlaying ? (
              <Pause size={18} aria-hidden="true" />
            ) : (
              <Play size={18} aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={showPreviousSlide}
            aria-label="이전 슬라이드"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-brand-navy text-white transition-colors hover:bg-brand-button focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ChevronLeft size={24} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={showNextSlide}
            aria-label="다음 슬라이드"
            className="flex size-11 cursor-pointer items-center justify-center rounded-full bg-brand-navy text-white transition-colors hover:bg-brand-button focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <ChevronRight size={24} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}
