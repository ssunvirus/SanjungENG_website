"use client";

import EstimateField, { estimateFieldClasses } from "@/src/components/estimate/EstimateField";
import EstimateCategorySelect from "@/src/components/estimate/EstimateCategorySelect";
import EstimateHoneypot from "@/src/components/estimate/EstimateHoneypot";
import EstimatePrivacyConsent from "@/src/components/estimate/EstimatePrivacyConsent";
import EstimateSubmitStatus from "@/src/components/estimate/EstimateSubmitStatus";
import EstimateFileUpload from "@/src/components/estimate/EstimateFileUpload";

import Image from "next/image";
import { ArrowRight } from "lucide-react";
import { type DragEvent, type FormEvent, useRef, useState } from "react";
import { useEstimateForm } from "@/src/hooks/use-estimate-form";
import {
  type estimateCategories,
  estimateLimits,
  readEstimateFields,
  validateAttachments,
  validateEstimateFields,
} from "@/src/lib/estimate-rules";

const inputClass = estimateFieldClasses.detailed;

export default function InquiryForm() {
  const [category, setCategory] = useState<(typeof estimateCategories)[number]>("냉동공조");
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [draggingFiles, setDraggingFiles] = useState(false);
  const dragDepth = useRef(0);
  const { status, notice, send, showError, clearNotice } = useEstimateForm();

  function addFiles(incoming: File[]) {
    if (status === "sending" || !incoming.length) return;
    const combined = [...selectedFiles];
    for (const file of incoming) {
      if (
        !combined.some(
          (existing) =>
            existing.name === file.name &&
            existing.size === file.size &&
            existing.type === file.type &&
            existing.lastModified === file.lastModified,
        )
      )
        combined.push(file);
    }
    const error = validateAttachments(combined);
    if (error) {
      showError(error);
      return;
    }
    setSelectedFiles(combined);
    clearNotice();
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDraggingFiles(false);
    addFiles(Array.from(event.dataTransfer.files));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    // Dropped files live in state; both selection methods use the same payload.
    fields.delete("attachments");
    for (const file of selectedFiles) fields.append("attachments", file);
    for (const key of ["company", "manager", "phone", "email", "location", "message"]) {
      const value = fields.get(key);
      if (typeof value === "string") fields.set(key, value.trim());
    }
    const files = fields
      .getAll("attachments")
      .filter((file): file is File => file instanceof File && file.size > 0);
    const input = readEstimateFields({
      ...Object.fromEntries(fields),
      privacy: fields.get("privacy") === "on",
    });
    const validationError = validateEstimateFields(input) || validateAttachments(files);
    if (validationError) {
      showError(validationError);
      return;
    }
    if (await send(fields, true)) {
      form.reset();
      setCategory("냉동공조");
      setSelectedFiles([]);
      setDraggingFiles(false);
      dragDepth.current = 0;
    }
  }

  return (
    <form
      id="inquiry-form"
      onSubmit={handleSubmit}
      aria-labelledby="inquiry-form-heading"
      aria-busy={status === "sending"}
      className="scroll-mt-24 mt-[24px] lg:mt-[88px] lg:min-h-[1189px] bg-white px-5 lg:px-[58px] pb-[24px] pt-[18px] lg:rounded-2xl lg:pb-10 lg:pt-10 lg:ring-1 lg:ring-inset lg:ring-brand-navy/5 lg:shadow-[0_16px_48px_-12px_rgba(16,45,74,0.16),0_4px_12px_rgba(16,45,74,0.04)]"
    >
      <EstimateHoneypot />
      <div className="relative ml-0 lg:-ml-[14px] w-full lg:w-[735px]">
        <h2
          data-section-title
          id="inquiry-form-heading"
          className="text-[28px] lg:text-[40px] font-bold leading-[36px] lg:leading-[48px]"
        >
          <span data-section-title-text>문의 내용 작성</span>
        </h2>
        <p className="relative mt-2 lg:mt-0 lg:absolute lg:right-0 lg:top-[38px] text-right text-[14px] lg:text-[20px] leading-[24px] text-brand-navy/80">
          <span className="mr-2 text-red-600">*</span>필수 입력
        </p>
        <Image
          src="/images/contact/form-line.svg"
          width={735}
          height={2}
          alt=""
          aria-hidden="true"
          className="mt-[12px] lg:mt-[19px]"
        />
      </div>
      <EstimateCategorySelect
        variant="detailed"
        value={category}
        onChange={setCategory}
        disabled={status === "sending"}
      />
      <fieldset
        disabled={status === "sending"}
        className="mt-[24px] lg:mt-[38px] w-full lg:w-[708px]"
      >
        <legend className="sr-only">담당자 및 현장 정보</legend>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 lg:gap-x-[68px] lg:gap-y-[35px]">
          <EstimateField
            variant="detailed"
            name="company"
            label="회사명"
            placeholder="회사명을 입력해 주세요"
          />
          <EstimateField
            variant="detailed"
            name="manager"
            label="담당자명"
            placeholder="성함을 입력해 주세요"
            required
          />
          <EstimateField
            variant="detailed"
            name="phone"
            label="연락처"
            placeholder="연락 가능한 번호"
            required
            type="tel"
            maxLength={estimateLimits.phone}
          />
          <EstimateField
            variant="detailed"
            name="email"
            label="이메일"
            placeholder="이메일 주소"
            type="email"
            maxLength={estimateLimits.email}
          />
        </div>
        <div className="mt-[24px] lg:mt-[29px]">
          <EstimateField
            variant="detailed"
            name="location"
            label="현장 위치"
            placeholder="시/군/구 또는 현장 주소"
            maxLength={estimateLimits.location}
          />
        </div>
        <EstimateField
          variant="detailed"
          as="textarea"
          label="문의 내용"
          required
          name="message"
          maxLength={estimateLimits.message}
          placeholder="설비 종류, 필요한 작업, 현장 상황을 알려주세요."
          className={`${inputClass} h-[232px] resize-y py-[19px] leading-[30px]`}
        />
        <EstimateFileUpload
          files={selectedFiles}
          dragging={draggingFiles}
          disabled={status === "sending"}
          onFilesSelected={addFiles}
          onRemove={(index) => {
            setSelectedFiles(selectedFiles.filter((_, selectedIndex) => selectedIndex !== index));
            clearNotice();
          }}
          onDragEnter={(event) => {
            if (status === "sending" || !event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            dragDepth.current += 1;
            setDraggingFiles(true);
          }}
          onDragOver={(event) => {
            if (!event.dataTransfer.types.includes("Files")) return;
            event.preventDefault();
            event.dataTransfer.dropEffect = status === "sending" ? "none" : "copy";
          }}
          onDragLeave={(event) => {
            event.preventDefault();
            dragDepth.current = Math.max(0, dragDepth.current - 1);
            if (!dragDepth.current) setDraggingFiles(false);
          }}
          onDrop={handleDrop}
        />
        <EstimatePrivacyConsent variant="detailed" />
        <button
          type="submit"
          disabled={status === "sending"}
          className="relative mt-[12px] lg:mt-[23px] flex h-[58px] w-full items-center justify-center rounded-[5px] bg-brand-navy text-[16px] lg:text-[25px] font-semibold text-white transition-colors hover:bg-[#164366] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand-blue disabled:cursor-wait disabled:opacity-60"
        >
          {status === "sending" ? "전송 중…" : "견적문의 보내기"}
          <ArrowRight size={30} className="absolute right-[28px]" aria-hidden="true" />
        </button>
      </fieldset>
      <EstimateSubmitStatus variant="detailed" status={status} notice={notice} />
    </form>
  );
}
