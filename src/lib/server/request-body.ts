import "server-only";

export class RequestBodyError extends Error {
  constructor(public readonly status: 400 | 413) {
    super("InvalidRequestBody");
    this.name = "RequestBodyError";
  }
}

export async function readRequestBytes(
  request: Request,
  maxBytes: number,
): Promise<Buffer<ArrayBuffer>> {
  const reader = request.body?.getReader();
  if (!reader) throw new RequestBodyError(400);
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > maxBytes) {
        // Even if cancelling the stream fails, preserve the size-limit response.
        try {
          await reader.cancel();
        } catch {
          /* The request is already rejected. */
        }
        throw new RequestBodyError(413);
      }
      chunks.push(value);
    }
    return Buffer.concat(chunks);
  } finally {
    reader.releaseLock();
  }
}
