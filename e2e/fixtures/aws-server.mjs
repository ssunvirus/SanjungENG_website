import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

// Synthetic records cover every category and the public links used by the site.
const cases = [
  ["pharmaceutical-cold-storage-fabric-duct", "패브릭덕트"],
  ["hwaseong-absorption-chiller-removal", "냉동기"],
  ["hwaseong-absorption-chiller-cleaning", "냉동기"],
  ["seoanseong-cooling-tower-inspection", "냉각탑"],
  ["nonghyup-cold-storage", "저온저장고"],
  ["gurye-pool", "패브릭덕트"],
  ["semiconductor-chiller", "냉동기"],
  ["seoanseong-maintenance", "냉동기"],
  ["church-cooling-tower", "냉각탑"],
  ["orion-production", "패브릭덕트"],
  ["siheung-commercial-absorption-chiller-repair", "냉동기"],
  ["e2e-precision-ac", "항온항습기"],
];

export const fixtureProjects = cases.map(([id, category], index) => ({
  id,
  title: `${category} 테스트 현장 ${index + 1}`,
  category,
  location: "테스트 현장",
  description: "자동 검사 전용 가상 시공사례입니다.",
  summary: "설치 및 점검",
  status: "공개",
  version: 1,
  photos: [
    {
      src: `/api/admin/project-images/00000000-0000-4000-8000-${String(index + 1).padStart(12, "0")}.jpg`,
      alt: `${category} 테스트 사진`,
      caption: `${category} 설치 및 점검 사진`,
      width: 320,
      height: 240,
    },
  ],
}));

const items = fixtureProjects.map((project) => ({
  id: { S: project.id },
  entityType: { S: "project" },
  version: { N: String(project.version) },
  document: { S: JSON.stringify(project) },
}));
const order = {
  id: { S: "project-order" },
  entityType: { S: "project-order" },
  version: { N: "1" },
  document: { S: JSON.stringify({ ids: cases.map(([id]) => id), version: 1 }) },
};

export function fixtureEnvironment(endpoint, inherited = process.env) {
  const url = new URL(endpoint);
  if (url.protocol !== "http:" || url.hostname !== "127.0.0.1")
    throw new Error("Fixture AWS endpoint must be IPv4 loopback HTTP");
  const env = Object.fromEntries(
    Object.entries(inherited).filter(([key]) => !key.startsWith("AWS_")),
  );
  return {
    ...env,
    AWS_ACCESS_KEY_ID: "e2e-only",
    AWS_SECRET_ACCESS_KEY: "e2e-only",
    AWS_SESSION_TOKEN: "",
    AWS_PROFILE: "",
    AWS_DEFAULT_PROFILE: "",
    AWS_EC2_METADATA_DISABLED: "true",
    AWS_IGNORE_CONFIGURED_ENDPOINT_URLS: "false",
    AWS_ENDPOINT_URL: endpoint,
    AWS_ENDPOINT_URL_DYNAMODB: endpoint,
    AWS_ENDPOINT_URL_S3: endpoint,
    PROJECTS_AWS_REGION: "us-east-1",
    PROJECTS_TABLE_NAME: "e2e-projects",
    PROJECTS_IMAGES_BUCKET: "e2e-images",
    PROJECTS_READ_ONLY: "true",
    ESTIMATE_TO_EMAIL: "",
    NAVER_SMTP_USER: "",
    NAVER_SMTP_PASSWORD: "",
  };
}

export async function createFixtureServer() {
  const original = await readFile(
    new URL("../../public/images/business/maintenance-card.jpg", import.meta.url),
  );
  const image = sharp(original).resize(320, 240, { fit: "cover" });
  const images = {
    jpg: await image.clone().jpeg().toBuffer(),
    png: await image.clone().png().toBuffer(),
    webp: await image.clone().webp().toBuffer(),
  };
  const sharedKeys = JSON.parse(
    await readFile(new URL("../../config/site-project-images.json", import.meta.url), "utf8"),
  );
  const photoKeys = new Set(
    fixtureProjects.map((project) => project.photos[0].src.split("/").at(-1)),
  );
  const allowedKeys = new Set([
    ...[...photoKeys].map((key) => `/e2e-images/projects/${key}`),
    ...sharedKeys.map((key) => `/e2e-images/projects/shared-site/${key}`),
  ]);
  const violations = [];
  const server = createServer(async (request, response) => {
    const path = new URL(request.url, "http://127.0.0.1").pathname;
    const target = request.headers["x-amz-target"];
    const json = (status, body) => {
      response.writeHead(status, { "Content-Type": "application/x-amz-json-1.0" });
      response.end(JSON.stringify(body));
    };
    if (request.method === "GET" && path === "/health") return json(200, { ready: true });
    if (
      request.method === "POST" &&
      ["DynamoDB_20120810.Scan", "DynamoDB_20120810.GetItem"].includes(target)
    ) {
      try {
        let body = "";
        for await (const chunk of request) body += chunk;
        const input = JSON.parse(body);
        if (input.TableName !== "e2e-projects") throw new Error("Unexpected fixture table");
        if (target.endsWith(".Scan")) return json(200, { Items: items, Count: items.length });
        const item =
          input.Key?.id?.S === "project-order"
            ? order
            : items.find((item) => item.id.S === input.Key?.id?.S);
        return json(200, item ? { Item: item } : {});
      } catch {
        violations.push("Invalid DynamoDB read");
        return json(400, { __type: "ValidationException", message: "Invalid fixture read" });
      }
    }
    if (["GET", "HEAD"].includes(request.method) && allowedKeys.has(path)) {
      const extension = path.split(".").at(-1);
      const bytes = images[extension];
      response.writeHead(200, {
        "Content-Type": extension === "jpg" ? "image/jpeg" : `image/${extension}`,
        "Content-Length": bytes.length,
      });
      return response.end(request.method === "HEAD" ? undefined : bytes);
    }
    // No variant manifests: the real route exercises its original-image fallback.
    if (["GET", "HEAD"].includes(request.method) && path.startsWith("/e2e-images/")) {
      response.writeHead(404, { "Content-Type": "application/xml" });
      return response.end("<Error><Code>NoSuchKey</Code></Error>");
    }
    violations.push(`${request.method} ${target || path}`);
    if (!target) {
      response.writeHead(403, { "Content-Type": "application/xml" });
      return response.end(
        "<Error><Code>AccessDenied</Code><Message>Only fixture reads are allowed</Message></Error>",
      );
    }
    return json(403, {
      __type: "AccessDeniedException",
      message: "Only fixture reads are allowed",
    });
  });
  return { server, violations };
}
