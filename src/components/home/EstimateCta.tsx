"use client";

import EstimateField, { estimateFieldClasses } from "@/src/components/estimate/EstimateField";
import EstimateCategorySelect from "@/src/components/estimate/EstimateCategorySelect";
import EstimateHoneypot from "@/src/components/estimate/EstimateHoneypot";
import EstimatePrivacyConsent from "@/src/components/estimate/EstimatePrivacyConsent";
import EstimateSubmitStatus from "@/src/components/estimate/EstimateSubmitStatus";

import { Mail, PhoneCall } from "lucide-react";
import { type FormEvent, type ReactNode, useState } from "react";
import { useEstimateForm } from "@/src/hooks/use-estimate-form";
import { estimateLimits } from "@/src/lib/estimate-rules";

const fieldClass = estimateFieldClasses.compact;

export type EstimateIntroProps = {
  title?: ReactNode;
  description?: ReactNode;
  note?: string;
};

export default function EstimateCta({ title, description, note }: EstimateIntroProps = {}) {
  const [category, setCategory] = useState("");
  const { status, notice, send } = useEstimateForm();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (await send(fields)) {
      form.reset();
      setCategory("");
    }
  }

  return (
    <section
      id="contact"
      data-laptop-layout="estimate"
      aria-labelledby="estimate-heading"
      className="mx-auto min-h-[696px] w-full max-w-[1440px] bg-[#EFF7FB] px-[105px] py-[75px]"
    >
      <div className="flex min-h-[546px] w-[1230px] items-center justify-center gap-[60px]">
        <div className="flex w-[525px] shrink-0 flex-col items-start gap-[21px] text-brand-navy">
          <div
            data-desktop-section-eyebrow
            className="flex h-6 items-center gap-[20px] text-[20px] font-medium tracking-[6px] text-brand-blue/60"
          >
            <span>SOLUTION</span>
            <span aria-hidden="true" className="h-[2px] w-[46px] bg-current" />
          </div>
          <h2 id="estimate-heading" className="break-keep text-[44px] font-bold leading-[57px]">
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
          <p className="break-keep text-[16px] leading-[26px] text-[#4F6173]">
            {description ?? (
              <>
                냉동공조 설비부터 패브릭덕트, 유지보수까지
                <br />
                현장 조건과 필요한 작업을 남겨주시면 담당자가 확인 후 연락드립니다.
              </>
            )}
          </p>
          {note && <p className="break-keep text-[14px] leading-6 text-brand-navy/65">{note}</p>}
          <span aria-hidden="true" className="h-[3px] w-[60px] rounded-sm bg-brand-blue" />
          <p className="text-[14px] font-medium leading-[21px]">
            30년 현장 경험 / 설계부터 시공까지 / 설치 이후 유지관리
          </p>
          <div className="flex flex-col gap-[15px] rounded-[15px] bg-brand-navy px-[23px] py-[15px] text-white shadow-[0_4px_10px_rgba(0,0,0,0.25)]">
            <p className="text-[12px] font-medium leading-[17px] text-[#ADC9DB]">
              바로 상담이 필요하신가요?
            </p>
            <div className="flex flex-col gap-[6px]">
              <PhoneCall size={36} strokeWidth={1.8} aria-hidden="true" />
              <a href="tel:01053401728" className="text-[23px] font-bold leading-[35px]">
                대표번호 : 010 - 5340 - 1728
              </a>
              <a href="tel:028911728" className="text-[23px] font-bold leading-[35px]">
                회사번호 : 02 - 891 - 1728
              </a>
            </div>
            <div className="flex items-center gap-3 text-[#D1E3ED]">
              <Mail size={30} strokeWidth={1.8} aria-hidden="true" />
              <p className="text-[19px] font-medium">sanjungeng@naver.com</p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-h-[570px] w-[570px] shrink-0 flex-col gap-[15px] rounded-[15px] bg-white px-[39px] py-[34px] shadow-[0_14px_34px_rgba(16,45,74,0.12)]"
        >
          <EstimateHoneypot />
          <div>
            <h3 className="text-[26px] font-bold leading-[34px] text-brand-navy">간편 견적 문의</h3>
            <p className="mt-1 text-[14px] leading-[20px] text-[#637382]">
              필수 정보만 남겨주시면 담당자가 확인 후 연락드립니다.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <EstimateField
              variant="compact"
              name="company"
              label="업체명"
              hint="회사명을 입력해주세요"
              required={false}
            />
            <EstimateField
              variant="compact"
              name="manager"
              label="담당자명"
              hint="성함을 입력해주세요"
              required
            />
          </div>
          <EstimateCategorySelect variant="compact" value={category} onChange={setCategory} />
          <div className="grid grid-cols-2 gap-3">
            <EstimateField
              variant="compact"
              name="phone"
              type="tel"
              label="연락처"
              hint="010-0000-0000"
              required
            />
            <EstimateField
              variant="compact"
              name="email"
              type="email"
              label="이메일"
              placeholder="이메일  example@company.com"
              className={fieldClass}
            />
          </div>
          <EstimateField
            variant="compact"
            as="textarea"
            required
            maxLength={estimateLimits.message}
            name="message"
            label="현장 및 문의 내용"
            placeholder="현장 및 문의 내용&#10;현장 위치, 설비 종류, 요청 작업을 간단히 입력해주세요."
            className={`${fieldClass} h-[87px] resize-none py-[8px]`}
          />
          <EstimatePrivacyConsent variant="compact" />
          <button
            type="submit"
            disabled={status === "sending"}
            className="h-[51px] shrink-0 rounded-[8px] bg-brand-button text-[17px] font-bold text-white transition-colors hover:bg-brand-button-hover disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-navy"
          >
            {status === "sending" ? "전송 중…" : "무료 견적 요청하기　→"}
          </button>
          <EstimateSubmitStatus variant="compact" status={status} notice={notice} />
        </form>
      </div>
    </section>
  );
}
