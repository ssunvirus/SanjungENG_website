import { projectImageKeyPattern } from "@/src/lib/project-images";
import { projectImageUrl, readProjectImage } from "@/src/lib/project-images-s3";
import { publicProjectRecords } from "@/src/lib/public-projects";
import { hasPublishedPhoto } from "@/src/lib/public-project-data";
import { projectImageVariantUrl } from "@/src/lib/image-variants-s3";
import { IMAGE_VARIANT_WIDTHS } from "@/src/lib/image-variant-policy";

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  const headers = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };
  if (!projectImageKeyPattern.test(key)) return new Response(null, { status: 404, headers });
  try {
    if (!hasPublishedPhoto(await publicProjectRecords(), key))
      return new Response(null, { status: 404, headers });
    const rawWidth = new URL(request?.url ?? "http://localhost").searchParams.get("w");
    if (rawWidth !== null) {
      const width = IMAGE_VARIANT_WIDTHS.find((value) => String(value) === rawWidth);
      if (!width) return new Response(null, { status: 400, headers });
      try {
        const location = await projectImageVariantUrl(key, width);
        if (location)
          return new Response(null, { status: 302, headers: { ...headers, Location: location } });
      } catch (error) {
        console.error(
          "Image variant unavailable; serving original",
          error instanceof Error ? error.name : "UnknownError",
        );
      }
    }
    const { bytes, type } = await readProjectImage(key);
    // Leave room for base64 expansion within the hosting response payload limit.
    // The original remains private; only a published photo gets a short-lived URL.
    if (bytes.byteLength > 4 * 1024 * 1024) {
      return new Response(null, {
        status: 302,
        headers: { ...headers, Location: await projectImageUrl(key) },
      });
    }
    return new Response(Buffer.from(bytes), {
      headers: {
        ...headers,
        // Cache only successful public images in the browser, never in a shared CDN.
        // Keep this short so removed photos are rechecked promptly.
        "Cache-Control": "private, max-age=60, must-revalidate",
        "Content-Type": type,
      },
    });
  } catch {
    return new Response(null, { status: 503, headers });
  }
}
