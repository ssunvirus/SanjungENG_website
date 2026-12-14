"use client";

import EstimateInquiry from "@/src/components/estimate/EstimateInquiry";
import styles from "./EstimateCta.module.css";
import { Mail, PhoneCall } from "lucide-react";
import type { ReactNode } from "react";

export type EstimateIntroProps = {
  title?: ReactNode;
  description?: ReactNode;
  note?: string;
};

export default function EstimateCta({ title, description, note }: EstimateIntroProps = {}) {
  return (
    <section
      id="contact"
      data-laptop-layout="estimate"
      aria-labelledby="estimate-heading"
      className={styles.section}
    >
      <div className={styles.layout}>
        <div className={styles.intro}>
          <div data-section-eyebrow data-desktop-section-eyebrow className={styles.eyebrow}>
            <span>SOLUTION</span>
            <span aria-hidden="true" className={styles.eyebrowLine} />
          </div>
          <h2 id="estimate-heading" data-section-title className={styles.title}>
            <span data-section-title-text>
              {title ?? (
                <>
                  현장에 필요한 답을,
                  <br />
                  <span className="text-brand-blue">빠르고 정확하게</span> 제안합니다.
                </>
              )}
            </span>
          </h2>
          <p className={styles.description}>
            {description ?? (
              <>
                <span className="hidden lg:inline">
                  냉동공조 설비부터 패브릭덕트, 유지보수까지
                  <br />
                  현장 조건과 필요한 작업을 남겨주시면 담당자가 확인 후 연락드립니다.
                </span>
                <span className="lg:hidden">
                  현장 조건과 필요한 작업을 알려주시면 최적의 솔루션을 제안합니다.
                </span>
              </>
            )}
          </p>
          {note && (
            <p className="mt-2 break-keep text-sm leading-6 text-brand-navy/65 lg:mt-0">{note}</p>
          )}
          <span
            aria-hidden="true"
            className="hidden h-[3px] w-[60px] rounded-sm bg-brand-blue lg:block"
          />
          <p className="hidden text-[14px] font-medium leading-[21px] lg:block">
            30년 현장 경험 / 설계부터 시공까지 / 설치 이후 유지관리
          </p>
          <div className={styles.contact}>
            <p className={styles.prompt}>바로 상담이 필요하신가요?</p>
            <div className={styles.phone}>
              <PhoneCall
                size={36}
                strokeWidth={1.8}
                aria-hidden="true"
                className={styles.phoneIcon}
              />
              <div className={styles.numbers}>
                <h3 className="mb-1 font-bold lg:hidden">전화로 간편 문의</h3>
                <a href="tel:01053401728">대표번호 : 010 - 5340 - 1728</a>
                <a href="tel:028911728">회사번호 : 02 - 891 - 1728</a>
              </div>
            </div>
            <a href="mailto:sanjungeng@naver.com" className={styles.mail}>
              <Mail size={30} strokeWidth={1.8} aria-hidden="true" />
              <span>sanjungeng@naver.com</span>
            </a>
          </div>
        </div>

        <EstimateInquiry />
      </div>
    </section>
  );
}
