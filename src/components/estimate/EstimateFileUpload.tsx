import { Paperclip } from "lucide-react";
import type { DragEventHandler } from "react";
import { attachmentAccept } from "@/src/lib/estimate-rules";

type Props = {
  variant?: "detailed" | "compact";
  files: File[];
  dragging: boolean;
  disabled: boolean;
  onFilesSelected: (files: File[]) => void;
  onRemove: (index: number) => void;
  onDragEnter: DragEventHandler<HTMLDivElement>;
  onDragOver: DragEventHandler<HTMLDivElement>;
  onDragLeave: DragEventHandler<HTMLDivElement>;
  onDrop: DragEventHandler<HTMLDivElement>;
};

export default function EstimateFileUpload({
  variant = "detailed",
  files,
  dragging,
  disabled,
  onFilesSelected,
  onRemove,
  onDragEnter,
  onDragOver,
  onDragLeave,
  onDrop,
}: Props) {
  const compact = variant === "compact";
  const inputId = compact ? "quick-inquiry-files" : "inquiry-files";
  const helpId = `${inputId}-help`;
  return (
    <div className={compact ? "min-w-0" : "mt-[24px] lg:mt-[44px]"}>
      <label
        htmlFor={inputId}
        className={
          compact
            ? "text-sm font-semibold leading-5"
            : "text-[14px] lg:text-[20px] font-semibold leading-[24px]"
        }
      >
        첨부파일
      </label>
      <div
        onDragEnter={onDragEnter}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
        onDrop={onDrop}
        className={`flex flex-wrap py-3 items-center border-dashed transition-colors ${compact ? "mt-2 min-h-20 gap-3 rounded-lg border px-3" : "mt-[12px] lg:mt-[10px] min-h-[100px] gap-[12px] lg:gap-[20px] border-2 px-[16px] lg:px-[19px]"} ${dragging ? "border-brand-blue bg-[#EFF7FB]" : "border-brand-navy/20"}`}
      >
        <Paperclip
          size={compact ? 20 : 30}
          className="shrink-0 text-brand-navy/20"
          aria-hidden="true"
        />
        <label
          className={`relative shrink-0 cursor-pointer border border-brand-navy/10 bg-brand-text/10 font-semibold text-brand-navy/80 focus-within:outline-2 focus-within:outline-brand-blue ${compact ? "rounded-md px-3 py-3 text-sm" : "px-[16px] py-[16px] lg:py-[11px] text-[14px] lg:text-[20px]"}`}
        >
          파일 선택
          <input
            id={inputId}
            name="attachments"
            type="file"
            accept={attachmentAccept}
            multiple
            disabled={disabled}
            aria-describedby={helpId}
            onChange={(event) => {
              onFilesSelected(Array.from(event.target.files ?? []));
              event.target.value = "";
            }}
            className="absolute inset-0 w-full cursor-pointer opacity-0"
          />
        </label>
        <span
          className={`min-w-0 text-brand-navy/60 ${compact ? "flex-1 basis-32 text-xs font-normal leading-5" : "text-sm lg:text-[18px]"}`}
          aria-live="polite"
        >
          {dragging
            ? "여기에 놓으면 첨부됩니다."
            : "사진과 도면을 여기로 끌어다 놓거나 파일을 선택해주세요."}
        </span>
        {files.length > 0 && (
          <ul className="w-full space-y-2" aria-label="선택한 첨부파일">
            {files.map((file, index) => (
              <li key={`${file.name}-${index}`} className="flex items-center gap-3 text-sm">
                <span className="min-w-0 flex-1 break-all">{file.name}</span>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={`${file.name} 첨부 삭제`}
                  className="shrink-0 px-2 py-1 text-brand-blue underline disabled:opacity-50"
                  onClick={() => onRemove(index)}
                >
                  삭제
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p
        id={helpId}
        className={`mt-2 font-normal text-brand-navy/60 ${compact ? "text-xs leading-5" : "text-[14px]"}`}
      >
        JPG, PNG, WEBP, PDF, ZIP / 최대 5개 / 전체 20MB
      </p>
      <p
        className={`mt-1 font-normal text-brand-navy/60 ${compact ? "text-xs leading-5" : "text-[14px]"}`}
      >
        사진이 많으면 ZIP 파일로 압축해 첨부해주세요.
      </p>
    </div>
  );
}
