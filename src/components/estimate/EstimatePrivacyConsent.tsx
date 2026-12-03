import Link from "next/link";

type Variant = "compact" | "mobile" | "detailed";
const styles = {
  compact: {
    outer: "text-[12px] leading-[18px] text-[#637382]",
    row: "mt-1 flex items-center gap-2",
    label: "flex cursor-pointer items-center gap-2",
    input: "size-[15px] accent-brand-blue",
    link: "shrink-0 text-[#007FA5] underline",
  },
  mobile: {
    outer: "text-xs font-normal leading-5 text-[#637382]",
    row: "flex flex-wrap items-start gap-x-2 gap-y-1",
    label: "flex items-start gap-2",
    input: "mt-1 size-4 shrink-0 accent-brand-blue",
    link: "text-[#007FA5] underline",
  },
  detailed: {
    outer: "mt-[12px] lg:mt-[17px] text-brand-navy",
    row: "mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] font-medium leading-[24px] lg:text-[18px]",
    label: "flex cursor-pointer items-center gap-2",
    input: "size-[18px] shrink-0 accent-brand-blue",
    link: "text-[#007FA5] underline underline-offset-2",
  },
};

export default function EstimatePrivacyConsent({ variant }: { variant: Variant }) {
  const style = styles[variant];
  const PolicyLink = variant === "detailed" ? "a" : Link;
  return (
    <div className={style.outer}>
      <div className={style.row}>
        <label className={style.label}>
          <input required name="privacy" type="checkbox" className={style.input} />
          개인정보 수집 및 이용에 동의합니다.
        </label>
        <PolicyLink
          href="/privacy"
          target="_blank"
          rel="noopener noreferrer"
          className={style.link}
        >
          처리방침 보기
        </PolicyLink>
      </div>
    </div>
  );
}
