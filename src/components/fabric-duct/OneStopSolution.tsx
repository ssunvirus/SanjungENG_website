"use client";

import { useEffect, useId, useRef, useState } from "react";
import { startVisibleInterval } from "@/src/lib/autoplay-activity";
import styles from "./LaptopLayout.module.css";
import Image from "next/image";
import { ChevronDown } from "lucide-react";
import cardStyles from "./OneStopCards.module.css";

const steps = [
  {
    number: "01",
    title: "냉동공조설비 설치",
    mobileTitle: "설비 연결",
    description: "CDU/유니트쿨러 설치, 냉매 배관 연결",
    image: "/images/fabric-duct/one-stop-equipment-installation.webp",
  },
  {
    number: "02",
    title: "패브릭덕트 설계/설치",
    mobileTitle: "패브릭덕트 설치",
    description: "패브릭덕트 배치 설계, 제작 및 현장 설치",
    image: "/images/fabric-duct/one-stop-design-huiji.webp",
  },
  {
    number: "03",
    title: "세척 및 유지보수",
    mobileTitle: "세척 관리",
    description: "덕트 탈착/세척, 설비 정기점검",
    image: "/images/fabric-duct/one-stop-maintenance-lottemart.webp",
  },
];

export default function OneStopSolution() {
  const stepsRef = useRef<HTMLOListElement>(null);
  const listId = useId();
  const [mobileStep, setMobileStep] = useState(0);
  function moveTo(index: number) {
    const list = stepsRef.current;
    const card = list?.children[index] as HTMLElement | undefined;
    const first = list?.children[0] as HTMLElement | undefined;
    if (!list || !card || !first) return;
    list.scrollTo({
      left: card.offsetLeft - first.offsetLeft,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  const [activeStep, setActiveStep] = useState(0);
  useEffect(
    () =>
      startVisibleInterval(
        stepsRef.current,
        () => setActiveStep((current) => (current + 1) % steps.length),
        1800,
      ),
    [],
  );
  return (
    <section
      aria-labelledby="one-stop-heading"
      className={`${styles.oneStop} mx-auto grid pb-6 px-5 lg:px-0 lg:pl-[65px] h-auto lg:h-[817px] w-full lg:max-w-[1440px] grid-cols-1 lg:grid-cols-[485px_734px] gap-[28px] lg:gap-[52px] pt-[24px] lg:pt-[47.12px]`}
    >
      <div>
        <p
          data-section-eyebrow
          className="text-[14px] lg:text-[20px] font-bold leading-[24px] tracking-[3px] lg:tracking-[6px] text-brand-blue"
        >
          ONE-STOP SOLUTION
        </p>
        <h2
          data-section-title
          id="one-stop-heading"
          className="mt-[24px] lg:mt-[41px] lg:whitespace-nowrap text-[28px] lg:text-[45px] font-bold leading-10 lg:leading-[60px] tracking-[1px] lg:tracking-[2.25px] text-brand-navy"
        >
          <span data-section-title-text>
            <span className="lg:hidden">
              설치 이후 관리까지
              <br />
              함께합니다.
            </span>
            <span className="hidden lg:inline">
              냉동설비부터
              <br />
              패브릭덕트까지,
              <br />
              설치부터 관리까지
              <br />
              <span className="whitespace-nowrap text-brand-blue">한 번에</span>
            </span>
          </span>
        </h2>
        <p className="mt-[24px] lg:mt-[27px] text-[16px] lg:text-[25px] font-semibold leading-[24px] lg:leading-[40px] text-brand-text/60">
          산정엔지니어링은
          <br />
          냉동/공조설비부터 패브릭덕트 설치,
          <br />
          유지보수까지 모두 가능합니다.
        </p>
        <Image
          src="/logo-default.svg"
          alt="산정엔지니어링"
          width={2897}
          height={818}
          sizes="412px"
          className="hidden lg:block mt-[24px] lg:mt-[61px] h-auto w-[220px] lg:w-[412px] object-cover"
        />
      </div>
      <div className={cardStyles.wrapper}>
        <nav aria-label="작업 단계" className="mb-3 lg:hidden">
          <div className="flex">
            {steps.map((step, index) => (
              <div key={step.number} className="relative min-w-0 flex-1">
                {index < steps.length - 1 && (
                  <span
                    aria-hidden="true"
                    className="absolute left-1/2 right-[-50%] top-[21px] h-px bg-brand-blue/25"
                  />
                )}
                <button
                  type="button"
                  aria-current={mobileStep === index ? "step" : undefined}
                  aria-controls={listId}
                  onClick={() => moveTo(index)}
                  className="relative flex min-h-20 w-full cursor-pointer flex-col items-center gap-2 rounded-md px-1 text-center focus-visible:outline-2 focus-visible:outline-brand-blue"
                >
                  <span
                    className={`flex size-11 items-center justify-center rounded-full border-2 text-lg font-bold tabular-nums ${mobileStep === index ? "border-brand-button bg-brand-button text-white" : "border-brand-blue/25 bg-[#E3F6FC] text-brand-navy"}`}
                  >
                    {index + 1}
                  </span>
                  <span
                    className={`text-[13px] font-bold leading-5 break-keep ${mobileStep === index ? "text-brand-blue" : "text-brand-navy"}`}
                  >
                    {step.mobileTitle}
                  </span>
                </button>
              </div>
            ))}
          </div>
        </nav>
        <ol
          id={listId}
          aria-label="단계별 작업 사진"
          onScroll={(event) => {
            const list = event.currentTarget;
            const first = list.children[0] as HTMLElement | undefined;
            if (!first) return;
            let nearest = 0;
            let distance = Infinity;
            Array.from(list.children).forEach((child, index) => {
              const delta = Math.abs(
                (child as HTMLElement).offsetLeft - first.offsetLeft - list.scrollLeft,
              );
              if (delta < distance) {
                nearest = index;
                distance = delta;
              }
            });
            setMobileStep(nearest);
          }}
          ref={stepsRef}
          className={`${cardStyles.track} lg:mt-[51px] lg:flex lg:flex-col lg:gap-[39px]`}
        >
          {steps.map((step, index) => (
            <li
              key={step.number}
              data-active={activeStep === index}
              className={`${styles.serviceStep} ${cardStyles.card} lg:grid h-auto lg:h-[194px] grid-cols-1 lg:grid-cols-[56px_374px_263px] items-center gap-y-4 lg:gap-y-0 gap-x-[20px]`}
            >
              <div aria-hidden="true" className="hidden lg:block relative h-full">
                <div className="absolute inset-y-0 left-1/2 w-[2px] -translate-x-1/2 bg-brand-blue" />
                <span
                  className={`${styles.stepNumber} absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex size-[56px] items-center justify-center rounded-full border border-brand-blue bg-white text-[21px] lg:text-[30px] font-medium leading-[24px] lg:leading-[36px] text-brand-blue`}
                >
                  {step.number}
                </span>
                {index < steps.length - 1 && (
                  <div
                    className={`${styles.stepConnector} absolute left-1/2 top-[calc(100%+19.5px)] -translate-x-1/2 -translate-y-1/2 flex flex-col text-brand-blue`}
                  >
                    {[0, 1, 2].map((arrow) => (
                      <ChevronDown
                        key={arrow}
                        size={32}
                        strokeWidth={2}
                        className={`${styles.stepArrow} ${arrow > 0 ? "-mt-6" : ""}`}
                        style={{ animationDelay: `${arrow * 0.2}s` }}
                      />
                    ))}
                  </div>
                )}
              </div>
              <div
                className={`${cardStyles.image} relative lg:ml-[1px] lg:h-[194px] w-full lg:w-[374px] overflow-hidden`}
              >
                <div
                  className={
                    index === 0
                      ? "absolute inset-0 lg:inset-auto lg:top-[-48.36%] lg:h-[257.04%] w-full"
                      : "absolute inset-0"
                  }
                >
                  <Image
                    src={step.image}
                    alt={`${step.title} 작업 현장`}
                    fill
                    sizes="(min-width: 1024px) 374px, (min-width: 640px) 45vw, 90vw"
                    quality={85}
                    className={index === 0 ? "object-cover lg:object-fill" : "object-cover"}
                  />
                </div>
              </div>
              <div
                className={`${cardStyles.content} lg:flex lg:flex-col lg:gap-[10px] font-semibold`}
              >
                <span className={cardStyles.badge}>
                  <span className="lg:hidden">STEP </span>
                  <span className="lg:hidden text-lg tabular-nums">{Number(step.number)}</span>
                  <span className="hidden lg:inline">{step.number}</span>
                </span>
                <h3 className="text-xl font-bold text-brand-navy lg:font-semibold lg:whitespace-nowrap lg:text-[35px] lg:leading-[40px] lg:text-brand-text">
                  {step.title}
                </h3>
                <p className="mt-2 text-base leading-7 text-brand-text/70 lg:mt-0 lg:whitespace-pre lg:text-[20px] lg:leading-[40px] lg:text-brand-text/60">
                  {step.description}
                </p>
              </div>
            </li>
          ))}
        </ol>
        <div
          className="mt-3 flex items-center justify-center gap-3 lg:hidden"
          aria-label="현재 단계"
        >
          {steps.map((step, index) => (
            <span
              key={step.number}
              aria-hidden="true"
              className={`h-2 rounded-full ${mobileStep === index ? "w-5 bg-brand-blue" : "w-2 bg-brand-navy/20"}`}
            />
          ))}
          <span className="sr-only" aria-live="polite">
            전체 {steps.length}단계 중 {mobileStep + 1}단계
          </span>
        </div>
      </div>
    </section>
  );
}
