import ServiceHero from "@/src/components/shared/ServiceHero";
import { projectListHref } from "@/src/lib/project-list-navigation";

export default function Hero() {
  return (
    <ServiceHero
      layout="fabric"
      desktopHeight={600}
      title="패브릭덕트 솔루션"
      image="/images/fabric-duct/hero.jpg"
      imageAlt="실내 천장에 설치된 패브릭덕트"
      imageWrapperClassName="absolute inset-x-0 top-0 h-full lg:h-[1080px]"
      breadcrumbs={[
        { label: "홈", href: "/" },
        { label: "패브릭덕트", href: "/fabric-duct" },
        { label: "패브릭덕트", current: true },
      ]}
      subtitle={<>공간에 맞춘 설계로, 온도 편차를 줄입니다.</>}
      description={<>CFD 설계&nbsp; | &nbsp; 패브릭덕트 공급&nbsp; | &nbsp; 설치/시공</>}
      projectsHref={projectListHref(1, "패브릭덕트")}
    />
  );
}
