import type { ComponentPropsWithoutRef } from "react";
import { estimateLimits } from "@/src/lib/estimate-rules";

export const estimateFieldClasses = {
  compact:
    "h-[50px] rounded-[8px] border border-[#D1DFE8] bg-[#F7FBFD] px-[14px] text-[14px] text-brand-navy outline-none transition-colors placeholder:text-[#6E7D8C] focus:border-brand-blue",
  mobile:
    "mt-2 min-h-12 w-full rounded-lg border border-[#D1DFE8] bg-[#F7FBFD] px-3 text-base font-normal outline-none focus:border-brand-blue",
  detailed:
    "text-base lg:text-[20px] mt-[10px] block h-[50px] w-full border-2 border-brand-navy/20 bg-white px-3 lg:px-[19px] font-semibold placeholder:text-brand-navy/20 focus:border-brand-blue focus:outline-none",
};

type Common = { variant: keyof typeof estimateFieldClasses; label: string; hint?: string };
type Props = Common &
  (
    | ({ as?: "input" } & ComponentPropsWithoutRef<"input">)
    | ({ as: "textarea" } & ComponentPropsWithoutRef<"textarea">)
  );

export default function EstimateField(props: Props) {
  const { variant, label, hint, className, ...rest } = props;
  const detailed = variant === "detailed";
  const floating = variant === "compact" && hint !== undefined;
  let control;
  if (rest.as === "textarea") {
    const { as: _as, ...attributes } = rest;
    void _as;
    control = (
      <textarea
        {...attributes}
        aria-label={variant === "compact" ? label : undefined}
        className={className ?? estimateFieldClasses[variant]}
      />
    );
  } else {
    const { as: _as, type = "text", ...attributes } = rest;
    void _as;
    const autoComplete =
      attributes.autoComplete ??
      (detailed
        ? attributes.name === "company"
          ? "organization"
          : attributes.name === "manager"
            ? "name"
            : type === "tel"
              ? "tel"
              : type === "email"
                ? "email"
                : "off"
        : undefined);
    control = (
      <input
        {...attributes}
        type={rest.type ?? (variant === "mobile" ? undefined : type)}
        maxLength={attributes.maxLength ?? (detailed ? estimateLimits.company : undefined)}
        autoComplete={autoComplete}
        aria-label={variant === "compact" ? label : undefined}
        placeholder={floating ? " " : attributes.placeholder}
        className={className ?? `${estimateFieldClasses[variant]}${floating ? " peer w-full" : ""}`}
      />
    );
  }
  if (variant === "compact")
    return floating ? (
      <label className="relative min-w-0">
        {control}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden items-center gap-1 px-[14px] text-[14px] text-[#6E7D8C] peer-placeholder-shown:flex"
        >
          <span>
            {label} {rest.required && <span className="text-red-600">*</span>}
          </span>
          <span>{hint}</span>
        </span>
      </label>
    ) : (
      control
    );
  return (
    <label
      className={
        detailed
          ? `${props.as === "textarea" ? "mt-[24px] lg:mt-[44px] " : ""}block text-[14px] lg:text-[20px] font-semibold leading-[24px]`
          : "block"
      }
    >
      {label}
      {rest.required &&
        (detailed ? (
          <span className="ml-1 text-red-600">*</span>
        ) : (
          <>
            {" "}
            <span className="text-red-600">*</span>
          </>
        ))}
      {control}
    </label>
  );
}
