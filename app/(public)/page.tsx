import WaveSurface from "@/src/components/shared/WaveSurface";
import type { Metadata } from "next";
import Hero from "@/src/components/home/Hero";
import { BusinessOverview, BusinessAreas } from "@/src/components/home/Business";
import Projects from "@/src/components/home/Projects";
import Customers from "@/src/components/home/Customers";
import EstimateCta from "@/src/components/home/EstimateCta";
import {
  MobileBusinessOverview,
  MobileBusinessAreas,
} from "@/src/components/home/mobile/MobileBusiness";
import MobileProjects from "@/src/components/home/mobile/MobileProjects";
import MobileEstimate from "@/src/components/home/mobile/MobileEstimate";
import { siteDescription, siteName } from "@/src/lib/site-metadata";
import { connection } from "next/server";
import { publicProjectCards } from "@/src/lib/public-projects";
import { desktopFeaturedProjectIds, mobileFeaturedProjectIds } from "@/src/lib/project-routing";

export const metadata: Metadata = {
  alternates: { canonical: "/" },
  title: "냉동공조 및 패브릭덕트 설계 및 시공 | 산정엔지니어링",
  description: siteDescription,
};

export default async function Home() {
  await connection();
  const cards = await publicProjectCards();
  const desktopCases = cards.filter((project) => desktopFeaturedProjectIds.includes(project.id));
  const mobileCases = cards.filter((project) => mobileFeaturedProjectIds.includes(project.id));
  const organization = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: siteName,
    url: "https://www.sanjungeng.co.kr",
    sameAs: ["https://blog.naver.com/sanjungeng"],
  };

  return (
    <main id="page-top" className="min-w-0 flex-1">
      <h1 className="sr-only">냉동공조 및 패브릭덕트 설계 및 시공 | 산정엔지니어링</h1>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(organization).replace(/</g, "\\u003c"),
        }}
      />
      <div className="w-full min-w-0 bg-gradient-to-b from-[#EFF7FB] to-[#F3FBFE] text-brand-navy lg:bg-none lg:text-inherit">
        <Hero />
        <div className="lg:hidden">
          <MobileBusinessOverview />
        </div>
        <div className="hidden lg:block">
          <BusinessOverview />
        </div>
        <div className="relative mt-6 lg:-mt-[2px]">
          <WaveSurface blendTop="mobile">
            <div className="lg:hidden">
              <MobileBusinessAreas />
              <MobileProjects cases={mobileCases} />
            </div>
            <div className="hidden lg:block [&>section:first-child]:bg-transparent">
              <BusinessAreas />
              <Projects projects={desktopCases} />
            </div>
            <Customers />
            <div className="lg:hidden">
              <MobileEstimate />
            </div>
            <div className="hidden lg:block">
              <EstimateCta />
            </div>
          </WaveSurface>
        </div>
      </div>
    </main>
  );
}
