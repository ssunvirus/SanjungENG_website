// Shared service identities and destinations. Presentation copy and images stay in each view.
export const services = {
  chiller: { title: "냉동기", href: "/solutions" },
  coldStorage: { title: "저온저장고", href: "/solutions/cold-storage" },
  coolingTower: { title: "냉각탑", href: "/solutions/cooling-tower" },
  precisionAc: { title: "항온항습기", href: "/solutions/precision-ac" },
  fabricDuct: { title: "패브릭덕트", href: "/fabric-duct" },
  fabricResources: { title: "인증서 & 카탈로그", href: "/fabric-duct/resources" },
} as const;

// These destinations represent different sections; preserve each view's intended target.
function chillerSection<const Id extends string>(id: Id) {
  return { id, href: `${services.chiller.href}#${id}` } as const;
}

export const chillerSections = {
  maintenance: chillerSection("chiller-maintenance"),
  cleaning: chillerSection("chiller-cleaning"),
  services: chillerSection("chiller-services-heading"),
} as const;
