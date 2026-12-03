import Image from "next/image";
import { ChevronDown } from "lucide-react";
import { estimateCategories } from "@/src/lib/estimate-rules";
import { estimateFieldClasses } from "./EstimateField";

type Category = (typeof estimateCategories)[number];
type Props =
  | { variant: "mobile" }
  | { variant: "compact"; value: string; onChange: (value: string) => void }
  | {
      variant: "detailed";
      value: Category;
      onChange: (value: Category) => void;
      disabled: boolean;
    };

export default function EstimateCategorySelect(props: Props) {
  if (props.variant === "detailed")
    return (
      <fieldset className="mt-[24px] lg:mt-[26px]" disabled={props.disabled}>
        <legend className="text-[14px] lg:text-[20px] font-semibold leading-[24px]">
          문의 분야 <span className="text-red-600">*</span>
        </legend>
        <div className="mt-[12px] lg:mt-[16px] flex gap-[20px] lg:gap-[66px]">
          {estimateCategories.map((value) => (
            <label
              key={value}
              className="relative flex cursor-pointer items-center gap-[12px] lg:gap-[8px] text-[16px] lg:text-[25px] font-semibold leading-[24px] lg:leading-[30px]"
            >
              <input
                type="radio"
                name="category"
                value={value}
                checked={props.value === value}
                onChange={() => props.onChange(value)}
                required
                className="peer sr-only"
              />
              <Image
                src={`/images/contact/${props.value === value ? "radio-selected" : "radio-empty"}.svg`}
                width={24.7}
                height={24.7}
                alt=""
                aria-hidden="true"
                className="peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-brand-blue"
              />
              {value}
            </label>
          ))}
        </div>
      </fieldset>
    );
  const select = (
    <select
      required
      name="category"
      aria-label={props.variant === "compact" ? "문의 분야" : undefined}
      value={props.variant === "compact" ? props.value : undefined}
      onChange={
        props.variant === "compact" ? (event) => props.onChange(event.target.value) : undefined
      }
      defaultValue={props.variant === "mobile" ? "" : undefined}
      className={
        props.variant === "compact"
          ? `${estimateFieldClasses.compact} w-full appearance-none pr-[38px]`
          : estimateFieldClasses.mobile
      }
    >
      <option value="" disabled>
        문의 분야를 선택해주세요
      </option>
      {estimateCategories.map((value) => (
        <option key={value}>{value}</option>
      ))}
    </select>
  );
  if (props.variant === "mobile")
    return (
      <label className="block">
        문의 분야 <span className="text-red-600">*</span>
        {select}
      </label>
    );
  return (
    <div className="relative w-full">
      {select}
      {!props.value && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-px left-px right-[35px] flex min-w-0 items-center overflow-hidden rounded-l-[7px] bg-[#F7FBFD] pl-[13px] text-[14px] text-brand-navy"
        >
          <span className="shrink-0">
            문의 분야 <span className="ml-1 text-red-600">*</span>
          </span>
          <span className="ml-3 min-w-0 truncate">냉동공조 / 패브릭덕트</span>
        </span>
      )}
      <ChevronDown
        aria-hidden="true"
        size={16}
        strokeWidth={2.5}
        className="pointer-events-none absolute top-1/2 right-[14px] -translate-y-1/2 text-brand-navy"
      />
    </div>
  );
}
