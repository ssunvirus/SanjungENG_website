import "server-only";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import { listProjects, getProjectOrder } from "./projects-db";
import { publicCards } from "./public-project-data";

export const PUBLIC_PROJECTS_TAG = "public-projects";
// This project does not enable Cache Components; use the supported Data Cache API.
const cachedRecords = unstable_cache(
  async (table: string, region: string) => {
    if (!table || !region) throw new Error("DatabaseUnconfigured");
    return listProjects();
  },
  ["public-projects-aws-only-v1"],
  { revalidate: 60, tags: [PUBLIC_PROJECTS_TAG] },
);

export async function publicProjectRecords() {
  if (!process.env.PROJECTS_TABLE_NAME || !process.env.PROJECTS_AWS_REGION) return [];
  return cachedRecords(process.env.PROJECTS_TABLE_NAME, process.env.PROJECTS_AWS_REGION);
}

export async function publicProjectCards() {
  try {
    const [records, order] = await Promise.all([
      publicProjectRecords(),
      process.env.PROJECTS_TABLE_NAME && process.env.PROJECTS_AWS_REGION
        ? cachedOrder(process.env.PROJECTS_TABLE_NAME, process.env.PROJECTS_AWS_REGION)
        : Promise.resolve({ ids: [] }),
    ]);
    return publicCards(records, order.ids);
  } catch (error) {
    console.error(
      "Public projects unavailable",
      error instanceof Error ? error.name : "UnknownError",
    );
    // AWS is the only data source; never substitute local content after an outage.
    return [];
  }
}

const cachedOrder = unstable_cache(
  async (table: string, region: string) => {
    if (!table || !region) throw new Error("DatabaseUnconfigured");
    return getProjectOrder();
  },
  ["public-project-order-v1"],
  { revalidate: 60, tags: [PUBLIC_PROJECTS_TAG] },
);

export async function publicProject(id: string) {
  const record = (await publicProjectRecords()).find((item) => item.id === id) || null;
  if (record?.deleted) notFound();
  return record;
}
