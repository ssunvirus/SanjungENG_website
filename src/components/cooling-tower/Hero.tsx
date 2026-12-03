import ServiceHero from "@/src/components/shared/ServiceHero";
import { projectListHref } from "@/src/lib/project-list-navigation";

export default function Hero() {
  return (
    <ServiceHero
      layout="stack"
      desktopHeight={627}
      title="냉각탑 솔루션"
      image="/images/cooling-tower/hero-maintenance-workers.webp"
      imageAlt="냉각탑 하부에서 설비를 점검하는 작업자"
      imageClassName="object-cover object-[center_65%]"
      breadcrumbs={[
        { label: "홈", href: "/" },
        { label: "냉동공조", href: "/solutions" },
        { label: "냉각탑", href: "/solutions/cooling-tower" },
      ]}
      subtitle={<>현장 환경에 맞춘 냉각탑 설치부터 유지관리까지</>}
      description={
        <>
          냉각탑 설치, 교체&nbsp;&nbsp; | &nbsp;&nbsp;충진물 및 부품 교체&nbsp;&nbsp; |
          &nbsp;&nbsp;세척, 정비
        </>
      }
      projectsHref={projectListHref(1, "냉각탑")}
    />
  );
}
