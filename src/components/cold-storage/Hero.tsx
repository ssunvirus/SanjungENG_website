import ServiceHero from "@/src/components/shared/ServiceHero";
import { projectListHref } from "@/src/lib/project-list-navigation";

export default function Hero() {
  return (
    <ServiceHero
      layout="storage"
      desktopHeight={627}
      title="저온저장고 솔루션"
      image="/api/site-images/32c01b10-d98e-413b-ba78-1ebec1a8bb84.jpg"
      imageAlt="저온저장고 내부 냉동설비"
      breadcrumbs={[
        { label: "홈", href: "/" },
        { label: "냉동공조", href: "/solutions" },
        { label: "저온저장고", href: "/solutions/cold-storage" },
      ]}
      subtitle={<>저장고 환경에 맞춘 설치, 안정적인 온도 관리</>}
      description={
        <>
          CDU 및 유니트쿨러 설치&nbsp;&nbsp; | &nbsp;&nbsp;냉매 배관 시공&nbsp;&nbsp; |
          &nbsp;&nbsp;제어설비
        </>
      }
      projectsHref={projectListHref(1, "저온저장고")}
    />
  );
}
