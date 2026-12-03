import sharedImages from "@/config/site-project-images.json";
import { readSiteProjectImage } from "@/src/lib/project-images-s3";

const allowed = new Set(sharedImages);

export async function GET(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!allowed.has(key)) return new Response(null, { status: 404, headers });
  try {
    const { bytes, type } = await readSiteProjectImage(key);
    return new Response(Buffer.from(bytes), {
      headers: {
        ...headers,
        "Content-Type": type,
        "Cache-Control": "public, max-age=86400, immutable",
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
