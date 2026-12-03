// URL compatibility and homepage selection contain no case content or photos.
const projectSlugs: Record<string, string> = { "nonghyup-cold-storage": "wonsam-nonghyup" };

export function projectPath(id: string) {
  return `/projects/${projectSlugs[id] ?? id}`;
}

export function projectIdFromSlug(slug: string) {
  return Object.entries(projectSlugs).find(([, value]) => value === slug)?.[0] ?? slug;
}

export const desktopFeaturedProjectIds = [
  "pharmaceutical-cold-storage-fabric-duct",
  "hwaseong-absorption-chiller-removal",
  "hwaseong-absorption-chiller-cleaning",
  "seoanseong-cooling-tower-inspection",
  "nonghyup-cold-storage",
  "gurye-pool",
  "semiconductor-chiller",
  "seoanseong-maintenance",
];

export const mobileFeaturedProjectIds = [
  ...desktopFeaturedProjectIds.slice(0, -1),
  "church-cooling-tower",
];
