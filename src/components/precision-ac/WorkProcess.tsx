import WorkProcessCards from "@/src/components/shared/WorkProcessCards";
import SectionEyebrow from "@/src/components/shared/SectionEyebrow";

const process = [
  ["01", "운전 상태 확인", "설정 온/습도 실제 측정값, 알람 확인", "process-inspection-card.jpg"],
  ["02", "주요 부품 점검", "필터, 압축기 등 장비 상태 확인", "process-parts-current.jpg"],
  ["03", "세척 및 부품 정비", "고장 및 오염 부품 교체", "process-repair-card.jpg"],
  ["04", "시운전 및 최종 확인", "설치 및 수리 완료 후 인계", "process-test-card.jpg"],
] as const;

export default function WorkProcess() {
  return (
    <section className="mx-auto w-full bg-[#E3F6FC] px-5 py-9 lg:max-w-[1600px] lg:px-10 lg:py-[64px]">
      <SectionEyebrow>WORK PROCESS</SectionEyebrow>
      <h2
        data-section-title
        className="mt-[10px] text-[28px] lg:text-[50px] font-bold tracking-[1px] lg:tracking-[2.5px] text-brand-navy"
      >
        <span data-section-title-text>항온항습기, 이렇게 점검하고 정비합니다.</span>
      </h2>
      <p className="mt-[10px] lg:mt-[25px] text-[14px] lg:text-[19px] font-semibold">
        온/습도 제어 상태부터 주요 부품까지 점검하고, 필요시 정비 후 정상 작동을 확인합니다.
      </p>
      <WorkProcessCards
        mobileCarousel
        steps={process.map(([number, title, description, image]) => ({
          number,
          title,
          description,
          image: `/images/precision-ac/${image}`,
          alt: title,
        }))}
      />
    </section>
  );
}
