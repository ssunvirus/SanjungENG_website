import { glassInquiryButton, glassProjectsButton } from "@/src/lib/button-styles";
import Image from "@/src/components/shared/ProjectImage";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { ArrowRight, ArrowRightCircle, ChevronRight } from "lucide-react";

type Breadcrumb = { label: string; href?: string; current?: boolean };
type Layout = "chiller" | "stack" | "storage" | "fabric";

type ServiceHeroProps = {
  title: string;
  subtitle: ReactNode;
  description: ReactNode;
  breadcrumbs: Breadcrumb[];
  image: string;
  imageAlt: string;
  imageClassName?: string;
  imageWrapperClassName?: string;
  projectsHref: string;
  contactHref?: string;
  layout?: Layout;
  desktopHeight?: 600 | 627;
};

const absoluteContent = "relative lg:absolute lg:right-auto lg:left-[245px] lg:top-[108px]";
const gradient =
  "absolute inset-0 bg-gradient-to-r from-[#042750] lg:from-brand-navy via-brand-navy/70 lg:via-[40%] to-transparent";
const action =
  "flex min-h-11 h-auto w-[180px] max-w-full py-2 lg:py-0 lg:h-[65px] lg:w-[210px] items-center justify-center gap-2 rounded-[9px] lg:gap-[14px] text-lg lg:text-[30px] font-semibold";

// Layout options retain the original spacing and crop rules at every breakpoint.
export default function ServiceHero({
  title,
  subtitle,
  description,
  breadcrumbs,
  image,
  imageAlt,
  imageClassName = "object-cover",
  imageWrapperClassName,
  projectsHref,
  contactHref = "/contact",
  layout = "stack",
  desktopHeight = 600,
}: ServiceHeroProps) {
  const fabric = layout === "fabric";
  const chiller = layout === "chiller";
  const spaced = chiller || layout === "storage";
  const height = desktopHeight === 627 ? "lg:h-[627px]" : "lg:h-[600px]";
  const section = fabric
    ? `relative mx-auto min-h-[320px] lg:min-h-0 ${height} w-full overflow-hidden text-white`
    : `relative ${chiller ? "" : "mx-auto"} min-h-[320px] px-7 py-[45px] lg:min-h-0 lg:px-0 lg:py-0 w-full overflow-hidden text-white ${height}`;
  const overlay = chiller
    ? "pointer-events-none absolute inset-0 bg-gradient-to-r from-[#042750] via-brand-navy/70 to-transparent lg:bg-[linear-gradient(90deg,#102D4A_0%,rgba(16,45,74,0.7)_40%,rgba(16,45,74,0)_100%)]"
    : layout === "storage"
      ? "absolute inset-y-0 left-0 w-full lg:w-[58.28125%] bg-gradient-to-r from-[#042750] via-brand-navy/70 to-transparent"
      : gradient;
  const background = (
    <Image
      src={image}
      unoptimized={image.startsWith("/api/site-images/")}
      alt={imageAlt}
      fill
      priority
      sizes="100vw"
      quality={85}
      className={imageClassName}
    />
  );
  const radius = spaced ? "lg:rounded-[23px]" : "lg:rounded-[22.5px]";
  const circleSize = spaced ? 32 : 38;
  const arrow = (
    <>
      <ArrowRight size={18} aria-hidden="true" className="lg:hidden" />
      <ArrowRightCircle size={circleSize} aria-hidden="true" className="hidden lg:block" />
    </>
  );

  return (
    <section className={section}>
      {imageWrapperClassName ? (
        <div className={imageWrapperClassName}>{background}</div>
      ) : (
        background
      )}
      <div aria-hidden={chiller || fabric ? "true" : undefined} className={overlay} />
      <div
        className={
          fabric
            ? "relative mx-auto w-full max-w-[1920px] px-7 py-[45px] lg:pb-0 lg:px-[245px] lg:pt-[108px]"
            : `relative mx-auto w-full max-w-[1920px] ${chiller ? "lg:h-full" : "h-full"}`
        }
      >
        <div
          className={
            fabric
              ? "relative flex flex-col items-start gap-5 lg:gap-[34px]"
              : `${absoluteContent}${layout === "stack" ? " flex flex-col items-start gap-5 lg:gap-[34px]" : ""}`
          }
        >
          <nav
            aria-label="현재 위치"
            className={
              chiller
                ? "hidden lg:flex h-[12px] items-center text-[9px] font-bold text-brand-blue lg:h-auto lg:text-[22.5px]"
                : "hidden lg:flex items-center text-[22.5px] font-bold text-brand-blue"
            }
          >
            {breadcrumbs.map((crumb, index) => (
              <Fragment key={`${index}-${crumb.label}`}>
                {index > 0 && (
                  <ChevronRight
                    size={38}
                    aria-hidden="true"
                    className={chiller ? "size-[12px] lg:size-[38px]" : undefined}
                  />
                )}
                {crumb.href ? (
                  <Link href={crumb.href}>{crumb.label}</Link>
                ) : (
                  <span aria-current={crumb.current ? "page" : undefined}>{crumb.label}</span>
                )}
              </Fragment>
            ))}
          </nav>
          <h1
            className={`text-[30px] lg:text-[45px] font-extrabold${spaced ? " mt-0 lg:mt-[34px]" : ""}${chiller ? " leading-normal" : fabric ? " leading-[1.2]" : ""}`}
          >
            {title}
          </h1>
          <p
            className={`text-[15px] font-medium ${fabric ? "lg:text-[33.75px] leading-[1.2]" : "lg:text-[34px]"}${spaced ? " mt-5 lg:mt-[34px]" : ""}${chiller ? " leading-normal lg:leading-normal" : ""}`}
          >
            {subtitle}
          </p>
          <p
            className={`text-[11px] leading-5 lg:text-[22.5px]${spaced ? " mt-5 lg:mt-[24px]" : ""}${chiller ? " lg:leading-normal" : fabric ? " lg:leading-[1.2]" : ""}`}
          >
            {description}
          </p>
          <div
            className={`flex flex-col gap-3 lg:flex-row lg:gap-[26px]${spaced ? " mt-5 lg:mt-[34px]" : ""}`}
          >
            <Link
              href={projectsHref}
              className={`${action} ${radius} ${glassProjectsButton} transition-colors`}
            >
              {chiller ? (
                <>
                  <span className="lg:hidden">시공사례</span>
                  <span className="hidden lg:inline">시공사례</span>
                </>
              ) : (
                <>시공사례 </>
              )}
              {arrow}
            </Link>
            <Link
              href={contactHref}
              className={`${action} ${radius} ${glassInquiryButton} transition-colors`}
            >
              견적문의 {arrow}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
