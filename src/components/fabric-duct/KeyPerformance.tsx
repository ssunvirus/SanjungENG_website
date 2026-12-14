import Image from "next/image";
import styles from "./KeyPerformance.module.css";
import SectionHeading from "./SectionHeading";

const indicators = [
  {
    title: "초기 구축 비용",
    icon: "kpi-cost-supplied.png",
    iconClass: styles.costImage,
    value: ["30~40%", "절감"],
    description: ["가공 & 조립 간소화", "부자재 & 공사비 절감"],
  },
  {
    title: "현장 시공 기간",
    icon: "kpi-time-speed-v2.png",
    iconClass: styles.timeImage,
    value: ["최대 80%", "단축"],
    description: ["공장 선가공 후 지퍼 & 레일 체결로", "공사 기간 획기적 단축"],
  },
  {
    title: "위생 관리 및 항균 성능",
    icon: "kpi-hygiene-supplied.png",
    iconClass: styles.hygieneImage,
    value: ["항균율", "99% 이상"],
    description: ["항균 처리 원단으로 세균 증식 억제", "50회 이상 반복 세척이 가능한 소재 적용"],
  },
  {
    title: "균일한 실내 온도",
    icon: "kpi-temperature-supplied.png",
    iconClass: styles.temperatureImage,
    value: ["편차", "0.3°C 미만"],
    description: ["미세 타공을 통한 균일한 공기 분배로", "상/하부 온도 불균형 완화"],
  },
] as const;

export default function KeyPerformance() {
  return (
    <div className={styles.surface}>
      <section aria-labelledby="fabric-performance-heading" className={styles.section}>
        <div className={styles.inner}>
          <SectionHeading
            id="fabric-performance-heading"
            eyebrow="KEY PERFORMANCE"
            title={
              <>
                <span className={styles.phrase}>패브릭덕트를</span>{" "}
                <span className="inline-block text-[28px] lg:text-[58.235px] tracking-[1px] lg:tracking-[2.9118px] text-brand-blue">
                  선택해야 하는 이유
                </span>
              </>
            }
          />
          <div className={styles.cards}>
            {indicators.map((indicator) => (
              <article key={indicator.title} className={styles.card}>
                <div className={styles.icon} aria-hidden="true">
                  <Image
                    src={`/images/fabric-duct/${indicator.icon}`}
                    alt=""
                    width={256}
                    height={256}
                    sizes="(min-width: 1024px) 156px, 84px"
                    className={`${styles.iconImage} ${indicator.iconClass}`}
                  />
                </div>
                <h3>
                  {indicator.title === "위생 관리 및 항균 성능" ? (
                    <>
                      <span className={styles.phrase}>위생 관리 및</span>{" "}
                      <span className={styles.phrase}>항균 성능</span>
                    </>
                  ) : (
                    indicator.title
                  )}
                </h3>
                <p className={styles.value}>
                  {indicator.value.map((part, partIndex) => (
                    <span key={part}>
                      {partIndex > 0 && " "}
                      <span className={styles.phrase}>{part}</span>
                    </span>
                  ))}
                </p>
                <p className={styles.description}>
                  {indicator.description.map((line) => (
                    <span key={line}>{line}</span>
                  ))}
                </p>
              </article>
            ))}
          </div>
          <p className={styles.source}>
            ※ MultiXair Klimagiel 공식 기술 자료 및 시뮬레이션 기준으로, 실제 성능은 제품 사양과
            현장 조건에 따라 달라질 수 있습니다.
          </p>
        </div>
      </section>
    </div>
  );
}
