"use client";

import EstimateField, { estimateFieldClasses } from "@/src/components/estimate/EstimateField";
import EstimateCategorySelect from "@/src/components/estimate/EstimateCategorySelect";
import EstimateHoneypot from "@/src/components/estimate/EstimateHoneypot";
import EstimatePrivacyConsent from "@/src/components/estimate/EstimatePrivacyConsent";
import EstimateSubmitStatus from "@/src/components/estimate/EstimateSubmitStatus";

import { ArrowRight } from "lucide-react";
import type { FormEvent } from "react";
import { useEstimateForm } from "@/src/hooks/use-estimate-form";
import { estimateLimits } from "@/src/lib/estimate-rules";

export default function MobileInquiry() {
  const { status, notice, send } = useEstimateForm();
  const sending = status === "sending";
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    if (await send(fields)) {
      form.reset();
    }
  }
  const field = estimateFieldClasses.mobile;
  return (
    <form onSubmit={submit} className="mt-8 rounded-[20px] bg-white p-6">
      <EstimateHoneypot />
      <h3 className="text-[22px] font-bold">간편 견적 문의</h3>
      <p className="mt-2 text-sm leading-6 text-[#637382]">
        빠른 상담을 위해 아래 내용을 입력해 주세요.
      </p>
      <div className="mt-6 space-y-5 text-sm font-semibold">
        <EstimateField
          variant="mobile"
          label="회사명"
          name="company"
          autoComplete="organization"
          maxLength={estimateLimits.company}
          placeholder="회사명을 입력해주세요"
          className={field}
        />
        <EstimateField
          variant="mobile"
          label="이름"
          required
          name="manager"
          autoComplete="name"
          maxLength={estimateLimits.manager}
          placeholder="이름을 입력해주세요"
          className={field}
        />
        <EstimateField
          variant="mobile"
          label="연락처"
          required
          name="phone"
          type="tel"
          autoComplete="tel"
          placeholder="연락처를 입력해주세요"
          className={field}
        />
        <EstimateCategorySelect variant="mobile" />
        <EstimateField
          variant="mobile"
          as="textarea"
          label="문의 사항"
          required
          name="message"
          maxLength={estimateLimits.message}
          rows={3}
          placeholder="예) 냉동기 설치, 패브릭덕트, 유지보수 등"
          className={`${field} py-3`}
        />
        <EstimatePrivacyConsent variant="mobile" />
      </div>
      <button
        disabled={sending}
        className="mt-6 flex min-h-14 w-full items-center justify-center gap-3 rounded-lg bg-brand-blue text-base font-bold text-brand-navy disabled:opacity-60"
      >
        {sending ? "전송 중…" : "무료 견적 요청하기"}
        <ArrowRight size={20} aria-hidden="true" />
      </button>
      <EstimateSubmitStatus variant="mobile" status={status} notice={notice} />
    </form>
  );
}
