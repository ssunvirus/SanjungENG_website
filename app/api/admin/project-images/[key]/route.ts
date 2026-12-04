import { getAdminSession } from "@/src/lib/admin-auth";
import { projectImageKeyPattern } from "@/src/lib/project-images";
import { projectImageUrl, readProjectImage } from "@/src/lib/project-images-s3";
import { projectImageVariantUrl } from "@/src/lib/image-variants-s3";
import { IMAGE_VARIANT_WIDTHS } from "@/src/lib/image-variant-policy";

export async function GET(request: Request, context: { params: Promise<{ key: string }> }) {
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!(await getAdminSession())) return new Response(null, { status: 401, headers });
  const { key } = await context.params;
  if (!projectImageKeyPattern.test(key)) return new Response(null, { status: 404, headers });
  try {
    const rawWidth = new URL(request.url).searchParams.get("w");
    if (rawWidth !== null) {
      const width = IMAGE_VARIANT_WIDTHS.find((value) => String(value) === rawWidth);
      if (!width) return new Response(null, { status: 400, headers });
      try {
        const location = await projectImageVariantUrl(key, width, "private, no-store");
        if (location)
          return new Response(null, { status: 302, headers: { ...headers, Location: location } });
      } catch (error) {
        console.error(
          "Admin image variant unavailable",
          error instanceof Error ? error.name : "UnknownError",
        );
      }
    }
    const { bytes, type } = await readProjectImage(key);
    if (bytes.byteLength > 4 * 1024 * 1024)
      return new Response(null, {
        status: 302,
        headers: { ...headers, Location: await projectImageUrl(key, "private, no-store") },
      });
    return new Response(Buffer.from(bytes), { headers: { ...headers, "Content-Type": type } });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
