import ServiceHero from "@/src/components/shared/ServiceHero";
import { projectListHref } from "@/src/lib/project-list-navigation";

export default function ResourcesHero() {
  return (
    <ServiceHero
      layout="fabric"
      desktopHeight={600}
      title="인증서, 카탈로그"
      image="/api/site-images/759345e2-2289-4c7b-b97a-10cbe58b6dc6.jpg"
      imageAlt="생산시설에 설치된 패브릭덕트"
      imageClassName="object-cover lg:object-fill"
      imageWrapperClassName="absolute inset-x-0 top-0 h-full lg:top-[-158.04px] lg:h-[1080px]"
      breadcrumbs={[
        { label: "홈", href: "/" },
        { label: "패브릭덕트", href: "/fabric-duct" },
        { label: "인증서, 카탈로그", current: true },
      ]}
      subtitle={
        <>
          소재와 성능을 확인할 수 있는
          <br />
          제조사 인증서 및 시험성적서를 소개합니다.
        </>
      }
      description={<>인증서&nbsp; | &nbsp; 시험성적서&nbsp; | &nbsp; 제품 카탈로그</>}
      projectsHref={projectListHref(1, "패브릭덕트")}
    />
  );
}
