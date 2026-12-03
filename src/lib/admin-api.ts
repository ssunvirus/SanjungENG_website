import "server-only";
import { readRequestBytes, RequestBodyError } from "./server/request-body";
export { readRequestBytes, RequestBodyError } from "./server/request-body";
import { adminAuthConfig, getAdminSession } from "./admin-auth";

export function adminReply(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

// Pass a request only for mutations. Reads still require an authenticated session.
export async function checkAdminRequest(request?: Request, message = "다시 로그인해주세요.") {
  if (request && request.headers.get("origin") !== adminAuthConfig().origin)
    return adminReply({ error: "허용되지 않은 요청입니다." }, 403);
  if (!(await getAdminSession())) return adminReply({ error: message }, 401);
  if (request && process.env.PROJECTS_READ_ONLY === "true")
    return adminReply({ error: "로컬 조회 전용 모드입니다. 운영 데이터 변경은 차단됩니다." }, 403);
  return null;
}

type JsonResult<T> = { value: T; response?: never } | { response: Response; value?: never };

export async function readAdminJson<T>(
  request: Request,
  parse: (value: unknown) => T,
  options: { invalid: string; maxBytes?: number; tooLarge?: string },
): Promise<JsonResult<T>> {
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json")
    return { response: adminReply({ error: "JSON 형식이 필요합니다." }, 415) };
  try {
    const bytes = await readRequestBytes(request, options.maxBytes ?? 65536);
    return { value: parse(JSON.parse(bytes.toString("utf8"))) };
  } catch (error) {
    const oversized = error instanceof RequestBodyError && error.status === 413;
    return {
      response: adminReply(
        { error: oversized ? (options.tooLarge ?? "요청이 너무 큽니다.") : options.invalid },
        oversized ? 413 : 400,
      ),
    };
  }
}
