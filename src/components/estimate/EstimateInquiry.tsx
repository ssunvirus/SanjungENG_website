"use client";

import { useRef, useState, useSyncExternalStore, type DragEvent, type FormEvent } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useEstimateForm } from "@/src/hooks/use-estimate-form";
import { estimateCategories, estimateLimits, validateAttachments } from "@/src/lib/estimate-rules";
import EstimateHoneypot from "./EstimateHoneypot";
import EstimatePrivacyConsent from "./EstimatePrivacyConsent";
import EstimateFileUpload from "./EstimateFileUpload";
import styles from "./EstimateInquiry.module.css";

const fields = [
  {
    name: "company",
    label: "회사명",
    desktopLabel: "업체명",
    placeholder: "회사명을 입력해주세요",
    hint: "회사명을 입력해주세요",
    autoComplete: "organization",
    required: false,
  },
  {
    name: "manager",
    label: "이름",
    desktopLabel: "담당자명",
    placeholder: "이름을 입력해주세요",
    hint: "성함을 입력해주세요",
    autoComplete: "name",
    required: true,
  },
  {
    name: "phone",
    label: "연락처",
    desktopLabel: "연락처",
    placeholder: "연락처를 입력해주세요",
    hint: "010-0000-0000",
    autoComplete: "tel",
    required: true,
  },
] as const;

function subscribeDesktop(onChange: () => void) {
  const query = window.matchMedia("(min-width: 64rem)");
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}
const isDesktop = () => window.matchMedia("(min-width: 64rem)").matches;
const serverDesktop = () => true;

export default function EstimateInquiry() {
  // The optional desktop-only field must not block mobile native validation.
  const desktop = useSyncExternalStore(subscribeDesktop, isDesktop, serverDesktop);
  const [category, setCategory] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [dragging, setDragging] = useState(false);
  const dragDepth = useRef(0);
  const { status, notice, send, showError, clearNotice } = useEstimateForm();
  function addFiles(incoming: File[]) {
    if (status === "sending" || !incoming.length) return;
    const combined = [...files];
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
    if (error) return showError(error);
    setFiles(combined);
    clearNotice();
  }
  function dropFiles(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    addFiles(Array.from(event.dataTransfer.files));
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    fields.delete("attachments");
    for (const file of files) fields.append("attachments", file);
    if (await send(fields, files.length > 0)) {
      form.reset();
      setCategory("");
      setFiles([]);
      setDragging(false);
      dragDepth.current = 0;
    }
  }
  return (
    <form onSubmit={submit} aria-busy={status === "sending"} className={styles.form}>
      <EstimateHoneypot />
      <div className={styles.heading}>
        <h3>간편 견적 문의</h3>
        <p>
          <span className={styles.mobile}>빠른 상담을 위해 아래 내용을 입력해 주세요.</span>
          <span className={styles.desktop}>
            필수 정보만 남겨주시면 담당자가 확인 후 연락드립니다.
          </span>
        </p>
      </div>
      <div className={styles.fields}>
        {fields.map((field) => (
          <label key={field.name} className={`${styles.field} ${styles[field.name]}`}>
            <span className={styles.mobile}>
              {field.label}
              {field.required && (
                <>
                  {" "}
                  <span className="text-red-600">*</span>
                </>
              )}
            </span>
            <input
              name={field.name}
              type={field.name === "phone" ? "tel" : "text"}
              required={field.required}
              autoComplete={field.autoComplete}
              maxLength={estimateLimits[field.name]}
              placeholder={field.placeholder}
            />
            <span aria-hidden="true" className={styles.floating}>
              <span>
                {field.desktopLabel} {field.required && <span className="text-red-600">*</span>}
              </span>
              <span>{field.hint}</span>
            </span>
            <span className="sr-only max-lg:hidden">{field.desktopLabel}</span>
          </label>
        ))}
        <label className={`${styles.field} ${styles.category}`}>
          <span className={styles.mobile}>
            문의 분야 <span className="text-red-600">*</span>
          </span>
          <span className="sr-only max-lg:hidden">문의 분야</span>
          <select
            name="category"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option value="" disabled>
              문의 분야를 선택해주세요
            </option>
            {estimateCategories.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
          {!category && (
            <span aria-hidden="true" className={styles.categoryHint}>
              문의 분야 <span className="text-red-600">*</span>
              <span>냉동공조 / 패브릭덕트</span>
            </span>
          )}
          <ChevronDown aria-hidden="true" size={16} strokeWidth={2.5} className={styles.chevron} />
        </label>
        <label className={`${styles.field} ${styles.email}`}>
          <span className="sr-only">이메일</span>
          <input
            name="email"
            type="email"
            disabled={!desktop}
            autoComplete="email"
            maxLength={estimateLimits.email}
            placeholder="이메일  example@company.com"
          />
        </label>
        <label className={`${styles.field} ${styles.message}`}>
          <span className={styles.mobile}>
            문의 사항 <span className="text-red-600">*</span>
          </span>
          <span className="sr-only max-lg:hidden">현장 및 문의 내용</span>
          <textarea
            name="message"
            required
            maxLength={estimateLimits.message}
            rows={3}
            placeholder="예) 냉동기 설치, 패브릭덕트, 유지보수 등"
          />
          <span aria-hidden="true" className={styles.messageHint}>
            현장 및 문의 내용
            <br />
            현장 위치, 설비 종류, 요청 작업을 간단히 입력해주세요.
          </span>
        </label>
        <div className={styles.attachments}>
          <EstimateFileUpload
            variant="compact"
            files={files}
            dragging={dragging}
            disabled={status === "sending"}
            onFilesSelected={addFiles}
            onRemove={(index) => {
              if (status === "sending") return;
              setFiles(files.filter((_, selectedIndex) => selectedIndex !== index));
              clearNotice();
            }}
            onDragEnter={(event) => {
              if (status === "sending" || !event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              dragDepth.current += 1;
              setDragging(true);
            }}
            onDragOver={(event) => {
              if (!event.dataTransfer.types.includes("Files")) return;
              event.preventDefault();
              event.dataTransfer.dropEffect = status === "sending" ? "none" : "copy";
            }}
            onDragLeave={(event) => {
              event.preventDefault();
              dragDepth.current = Math.max(0, dragDepth.current - 1);
              if (!dragDepth.current) setDragging(false);
            }}
            onDrop={dropFiles}
          />
        </div>
        <div className={styles.privacy}>
          <EstimatePrivacyConsent variant="mobile" />
        </div>
      </div>
      <button type="submit" disabled={status === "sending"} className={styles.submit}>
        {status === "sending" ? "전송 중…" : "무료 견적 요청하기"}
        <ArrowRight size={20} aria-hidden="true" className={styles.mobile} />
        {status !== "sending" && (
          <span aria-hidden="true" className={styles.desktop}>
            　→
          </span>
        )}
      </button>
      <p
        role={status === "error" ? "alert" : "status"}
        className={styles.status}
        data-error={status === "error"}
      >
        {notice}
      </p>
    </form>
  );
}
