import ServiceHero from "@/src/components/shared/ServiceHero";
import { projectListHref } from "@/src/lib/project-list-navigation";

export default function Hero() {
  return (
    <ServiceHero
      layout="stack"
      desktopHeight={600}
      title="항온항습기 솔루션"
      image="/images/precision-ac/hero-current.jpg"
      imageAlt="산업용 항온항습기 압축기 설비"
      breadcrumbs={[
        { label: "홈", href: "/" },
        { label: "냉동공조", href: "/solutions" },
        { label: "항온항습기" },
      ]}
      subtitle={<>공간에 필요한 온도와 습도, 설치부터 유지관리까지</>}
      description={
        <>
          항온항습기 설치, 교체&nbsp;&nbsp; | &nbsp;&nbsp;수리, 부품 교체&nbsp;&nbsp; |
          &nbsp;&nbsp;정기점검
        </>
      }
      projectsHref={projectListHref(1, "항온항습기")}
    />
  );
}
