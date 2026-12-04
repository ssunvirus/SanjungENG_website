"use client";

import Image from "@/src/components/shared/ProjectImage";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRef, useState } from "react";

const photos = [
  { src: "/images/fabric-duct/advantages.png", alt: "기계실에 설치된 패브릭덕트" },
  {
    src: "/api/site-images/0485e7af-ab33-4018-b45a-d20fc346a606.jpg",
    alt: "생산라인 천장에 설치된 흰색 패브릭덕트",
  },
  { src: "/images/fabric-duct/advantages-factory.jpg", alt: "공장 천장을 따라 설치된 패브릭덕트" },
  {
    src: "/images/fabric-duct/advantages-gym.png",
    alt: "실내 배드민턴 체육관에 설치된 패브릭덕트",
  },
  {
    src: "/images/fabric-duct/advantages-commercial.jpeg",
    alt: "유리 지붕 실내 공간 양쪽에 설치된 패브릭덕트",
  },
];

export default function AdvantagesGallery() {
  const [index, setIndex] = useState(0);
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const move = (direction: number) =>
    setIndex((current) => (current + direction + photos.length) % photos.length);

  return (
    <div
      role="region"
      aria-roledescription="캐러셀"
      aria-label="패브릭덕트 설치 사진"
      onTouchStart={(event) => {
        touchStart.current = null;
        if (event.touches.length !== 1 || (event.target as Element).closest("button")) return;
        const touch = event.touches[0];
        touchStart.current = { x: touch.clientX, y: touch.clientY };
      }}
      onTouchMove={(event) => {
        const start = touchStart.current;
        if (!start) return;
        if (event.touches.length !== 1) {
          touchStart.current = null;
          return;
        }
        const touch = event.touches[0];
        const deltaX = Math.abs(touch.clientX - start.x);
        const deltaY = Math.abs(touch.clientY - start.y);
        if (deltaY > 12 && deltaY > deltaX) touchStart.current = null;
      }}
      onTouchEnd={(event) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start || event.touches.length || event.changedTouches.length !== 1) return;
        const touch = event.changedTouches[0];
        const deltaX = touch.clientX - start.x;
        const deltaY = touch.clientY - start.y;
        if (Math.abs(deltaX) < 45 || Math.abs(deltaX) <= Math.abs(deltaY)) return;
        move(deltaX < 0 ? 1 : -1);
      }}
      onTouchCancel={() => {
        touchStart.current = null;
      }}
      className="relative h-[240px] w-full shrink-0 overflow-hidden rounded-2xl bg-brand-navy [touch-action:pan-y_pinch-zoom] lg:h-[528px] min-w-0"
    >
      <Image
        src={photos[index].src}
        unoptimized={photos[index].src.startsWith("/api/site-images/")}
        alt={photos[index].alt}
        fill
        sizes="(min-width: 1024px) 717px, calc(100vw - 40px)"
        quality={85}
        className="object-cover"
      />
      <button
        type="button"
        aria-label="이전 사진"
        onClick={() => move(-1)}
        className="absolute left-3 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand-navy shadow-md transition-colors hover:bg-brand-button hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue lg:flex"
      >
        <ChevronLeft aria-hidden="true" size={28} />
      </button>
      <button
        type="button"
        aria-label="다음 사진"
        onClick={() => move(1)}
        className="absolute right-3 top-1/2 hidden size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-brand-navy shadow-md transition-colors hover:bg-brand-button hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-blue lg:flex"
      >
        <ChevronRight aria-hidden="true" size={28} />
      </button>
      <div
        role="group"
        aria-label="사진 선택"
        className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center rounded-full bg-brand-navy/35 px-2 backdrop-blur-sm lg:bottom-4"
      >
        {photos.map((photo, photoIndex) => (
          <button
            key={photo.src}
            type="button"
            aria-label={`${photoIndex + 1}번째 사진 보기`}
            aria-current={index === photoIndex ? "true" : undefined}
            onClick={() => setIndex(photoIndex)}
            className="group flex h-11 w-10 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white lg:w-12"
          >
            <span
              aria-hidden="true"
              className={`h-1 w-7 rounded-full transition-colors motion-reduce:transition-none lg:w-9 ${
                index === photoIndex ? "bg-brand-blue" : "bg-white/45 group-hover:bg-white/80"
              }`}
            />
          </button>
        ))}
      </div>
      <span aria-live="polite" aria-atomic="true" className="sr-only">
        {photos[index].alt}, {index + 1} / {photos.length}
      </span>
    </div>
  );
}
