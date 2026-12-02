import { publicProjectRecords } from "@/src/lib/public-projects";
import { projectMediaUrl } from "@/src/lib/project-images-s3";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!/^[a-z0-9][a-z0-9-]{0,99}$/.test(id)) return new Response(null, { status: 404, headers });
  try {
    const project = (await publicProjectRecords()).find(
      (record) => record.id === id && !record.deleted,
    );
    const key =
      new URL(request.url).searchParams.get("poster") === "1"
        ? project?.video?.posterKey
        : project?.video?.key;
    if (!key) return new Response(null, { status: 404, headers });
    return new Response(null, {
      status: 302,
      headers: { ...headers, Location: await projectMediaUrl(key) },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
