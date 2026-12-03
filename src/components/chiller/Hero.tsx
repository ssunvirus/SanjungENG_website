import ServiceHero from "@/src/components/shared/ServiceHero";
import { projectListHref } from "@/src/lib/project-list-navigation";

export default function Hero() {
  return (
    <ServiceHero
      layout="chiller"
      desktopHeight={600}
      title="냉동기 솔루션"
      image="/images/chiller/hero-indoor-chillers.jpg"
      imageAlt="실내 기계실에 설치된 냉동기와 배관 설비"
      breadcrumbs={[
        { label: "홈", href: "/" },
        { label: "냉동공조", href: "/solutions" },
        { label: "냉동기", href: "/solutions" },
      ]}
      subtitle={<>현장 진단부터 설치, 유지보수까지</>}
      description={
        <>설치 / 교체&nbsp;&nbsp; | &nbsp;&nbsp;수리 / 오버홀&nbsp;&nbsp; | &nbsp;&nbsp;정기점검</>
      }
      projectsHref={projectListHref(1, "냉동기")}
    />
  );
}
