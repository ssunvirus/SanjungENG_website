import PageSectionNavigation from "@/src/components/shared/PageSectionNavigation";
import { chillerSections } from "@/src/config/services";

const items = [
  ["chiller-service", "주요 서비스"],
  ["chiller-process", "냉동기 설치/교체"],
  ["chiller-removal", "냉동기 철거"],
  [chillerSections.cleaning.id, "냉동기 세관"],
  [chillerSections.maintenance.id, "유지보수"],
  ["chiller-products", "주요 냉동기"],
  ["chiller-cases", "시공사례"],
  ["chiller-questions", "자주 묻는 질문"],
  ["chiller-inquiry", "견적문의"],
] as const;

export default function ChillerSectionNavigation() {
  return <PageSectionNavigation items={items} label="냉동기 페이지 구간 이동" compact />;
}
