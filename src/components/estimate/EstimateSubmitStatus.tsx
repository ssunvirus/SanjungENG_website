type Props = {
  variant: "compact" | "mobile" | "detailed";
  status: "idle" | "sending" | "success" | "error";
  notice: string;
};

export default function EstimateSubmitStatus({ variant, status, notice }: Props) {
  if (variant === "detailed")
    return notice ? (
      <p
        aria-live={status === "error" ? "assertive" : "polite"}
        role={status === "error" ? "alert" : "status"}
        className={`mt-4 w-full lg:w-[708px] text-sm lg:text-[18px] ${status === "error" ? "text-red-600" : "text-[#007FA5]"}`}
      >
        {notice}
      </p>
    ) : null;
  if (variant === "mobile")
    return (
      <p role="status" className="mt-3 text-sm leading-5 text-[#006EB8]">
        {notice}
      </p>
    );
  return (
    <p
      aria-live="polite"
      className={`min-h-[32px] text-center text-[12px] leading-[16px] ${status === "error" ? "text-red-600" : "text-[#007FA5]"}`}
    >
      {notice}
    </p>
  );
}
