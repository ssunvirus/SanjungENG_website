import Image from "next/image";
import SectionEyebrow from "@/src/components/shared/SectionEyebrow";

const applications = [
  ["01", "전산실 / 서버실", "장비 운전 환경에 맞춘 온/습도 관리", "space-server-current.png"],
  ["02", "연구실 / 검사실", "시험/측정 조건에 맞춘 실내 환경 관리", "space-lab-current.png"],
  [
    "03",
    "생산 / 품질관리 공간",
    "공정에서 요구하는 온/습도 조건 유지",
    "space-production-current.png",
  ],
] as const;

export default function Applications() {
  return (
    <section className="mx-auto h-auto  w-full lg:max-w-[1440px] px-[20px] lg:px-10 py-[24px] lg:py-[60px]">
      <SectionEyebrow>APPLICATIONS</SectionEyebrow>
      <h2
        data-section-title
        className="mt-[10px] lg:mt-[9px] text-[28px] lg:text-[51px] font-bold tracking-[1px] lg:tracking-[2.5px] text-brand-navy"
      >
        <span data-section-title-text>항온항습기가 필요한 공간</span>
      </h2>
      <p className="mt-[10px] lg:mt-[22px] text-[14px] lg:text-[17px] font-semibold">
        전산실부터 연구실, 생산시설까지, 요구 조건에 맞는 온/습도 관리를 지원합니다.
      </p>
      <div className="mt-[24px] lg:mt-[37px] grid grid-cols-1 lg:grid-cols-3 gap-[16px] lg:gap-[21px]">
        {applications.map(([number, title, description, image]) => (
          <article
            key={number}
            className="h-auto lg:h-[240px] w-full min-w-0 rounded-[11px] border border-transparent bg-white px-[20px] lg:px-[26px] py-[24px] lg:py-[21px] transition-[transform,box-shadow,border-color] duration-200 ease-out motion-safe:hover:-translate-y-1 hover:border-brand-blue/60 hover:shadow-[0_8px_24px_rgba(16,46,73,0.10)] motion-reduce:transition-none"
          >
            <div className="flex items-start justify-between">
              <div className="relative size-[100px]">
                <Image
                  src={`/images/precision-ac/${image}`}
                  alt=""
                  fill
                  sizes="100px"
                  className="object-cover"
                />
              </div>
              <span className="text-[14px] lg:text-[19px] font-bold text-brand-blue">{number}</span>
            </div>
            <h3 className="mt-[10px] lg:mt-[11px] text-[21px] lg:text-[26px] font-bold text-brand-navy">
              {title}
            </h3>
            <p className="mt-[10px] text-[14px] lg:text-[18px] text-[#526075]">{description}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
