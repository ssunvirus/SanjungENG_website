import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import { mergeAdminProjects } from "../src/lib/project-record.ts";
import { completeLegacyProject } from "../src/lib/legacy-project-photos.ts";
import { normalizeFabricDuctText } from "../src/lib/fabric-duct-label.ts";
import {
  mergePublicProjects,
  publicPhotoPath,
  hasPublishedPhoto,
} from "../src/lib/public-project-data.ts";

const key = "a83d4348-41b8-4a22-a6f0-3bec6e1fea81.png";
const existing = [
  {
    id: "existing",
    href: "/projects/legacy-address",
    title: "Original",
    category: "냉동공조",
    tag: "냉동기",
    description: "Original description",
    image: "/images/original.jpg",
    imageTop: "-10%",
  },
];
const saved = {
  id: "new-case",
  title: "New case",
  category: "패브릭덕트",
  location: "Seoul",
  description: "New description",
  photos: [{ src: `/api/admin/project-images/${key}`, alt: "Photo" }],
  version: 1,
  status: "공개",
};

test("public list merges saved records without duplicating or changing legacy addresses", () => {
  const result = mergePublicProjects(existing, [
    saved,
    { ...saved, id: "existing", title: "Updated" },
  ]);
  assert.equal(result.length, 2);
  assert.equal(result[0].href, "/projects/new-case");
  assert.equal(result[0].category, "패브릭덕트");
  assert.equal(result[0].image, `/api/project-images/${key}`);
  assert.equal(result[1].title, "Updated");
  assert.equal(result[1].href, "/projects/legacy-address");
  assert.equal(existing[0].title, "Original");
  assert.deepEqual(mergePublicProjects(existing, []), existing);
});
test("public photos expose only paths referenced by saved records", () => {
  assert.equal(hasPublishedPhoto([saved], key), true);
  assert.equal(hasPublishedPhoto([], key), false);
  assert.equal(hasPublishedPhoto([saved], "other.png"), false);
  assert.equal(publicPhotoPath("/images/original.jpg"), "/images/original.jpg");
  assert.equal(mergePublicProjects([], [{ ...saved, photos: [] }])[0].image, "");
});

test("public cards use the selected cover independently of gallery order", () => {
  const photos = [{ src: "/images/first.jpg", alt: "First" }, ...saved.photos];
  const record = { ...saved, photos, coverPhoto: saved.photos[0].src };
  assert.equal(mergePublicProjects([], [record])[0].image, `/api/project-images/${key}`);
  assert.equal(
    mergePublicProjects([], [{ ...record, coverPhoto: undefined }])[0].image,
    photos[0].src,
  );
  assert.deepEqual(record.photos, photos);
});

test("saved featured cards use live title, summary and cover instead of the old home image", () => {
  const base = { ...existing[0], homeImage: "/images/home-old.jpg" };
  const [card] = mergePublicProjects(
    [base],
    [{ ...saved, id: base.id, title: "Edited title", summary: "Short introduction" }],
  );
  assert.equal(card.title, "Edited title");
  assert.equal(card.description, "Short introduction");
  assert.equal(card.homeImage ?? card.image, `/api/project-images/${key}`);
  assert.equal(card.href, base.href);
  assert.equal(mergePublicProjects([base], [])[0].homeImage, base.homeImage);
  const [empty] = mergePublicProjects([base], [{ ...saved, id: base.id, photos: [] }]);
  assert.equal(empty.homeImage ?? empty.image, "");
});

test("deleted cases stay excluded from both lists and public photo access after reload", () => {
  const removed = { ...saved, deleted: true };
  const legacyRemoved = { ...removed, id: "existing" };
  assert.deepEqual(mergePublicProjects(existing, [removed, legacyRemoved]), []);
  assert.deepEqual(mergeAdminProjects(existing, [removed, legacyRemoved]), []);
  assert.equal(hasPublishedPhoto([removed], key), false);
  assert.equal(hasPublishedPhoto([removed, { ...saved, id: "other" }], key), true);
});

test("DB failures never resurrect legacy cases, and deleted detail routes return not-found", async () => {
  let fail = true;
  let removed = true;
  const source = ts.transpileModule(
    readFileSync(new URL("../src/lib/public-projects.ts", import.meta.url), "utf8"),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  const sandbox = {
    exports: {},
    process: { env: { PROJECTS_TABLE_NAME: "test", PROJECTS_AWS_REGION: "ap-southeast-2" } },
    console: { error() {} },
    Error,
    require(name) {
      if (name === "server-only" || name === "next") return {};
      if (name === "next/cache") return { unstable_cache: (fn) => fn };
      if (name === "next/server") return { connection: async () => {} };
      if (name === "next/navigation")
        return {
          notFound() {
            throw new Error("NEXT_NOT_FOUND");
          },
        };
      if (name.endsWith("projects/data")) return { projects: existing };
      if (name === "./public-project-data") return { mergePublicProjects };
      if (name === "./legacy-project-photos") return { completeLegacyProject };
      if (name === "./fabric-duct-label") return { normalizeFabricDuctText };
      if (name === "./projects-db")
        return {
          listProjects: async () => {
            if (fail) throw new Error("Unavailable");
            return [
              {
                ...saved,
                deleted: removed,
                title: "\uC12C\uC720\uB355\uD2B8 설치",
                description: "\uC12C\uC720\uB355\uD2B8 시공",
              },
            ];
          },
        };
      throw new Error(name);
    },
  };
  runInNewContext(source, sandbox);
  assert.deepEqual(Array.from(await sandbox.exports.publicProjectCards()), []);
  await assert.rejects(sandbox.exports.publicProject("new-case"));
  await assert.rejects(sandbox.exports.publicProjectRecords());
  fail = false;
  await assert.rejects(sandbox.exports.publicProject("new-case"), /NEXT_NOT_FOUND/);
  removed = false;
  const metadata = await sandbox.exports.publicProjectMetadata("new-case", {});
  assert.equal(metadata.title, "패브릭덕트 설치 | 산정엔지니어링");
  assert.equal(metadata.description, "패브릭덕트 시공");
});

function imageRoute(records, fail = false) {
  const calls = [];
  const source = ts.transpileModule(
    readFileSync(new URL("../app/api/project-images/[key]/route.ts", import.meta.url), "utf8"),
    {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    },
  ).outputText;
  const sandbox = {
    exports: {},
    Response,
    Buffer,
    require(name) {
      if (name.endsWith("public-project-data")) return { hasPublishedPhoto };
      if (name.endsWith("project-images"))
        return { projectImageKeyPattern: /^[0-9a-f-]{36}\.png$/ };
      if (name.endsWith("public-projects"))
        return {
          publicProjectRecords: async () => {
            if (fail) throw new Error();
            return records;
          },
        };
      if (name.endsWith("project-images-s3"))
        return {
          readProjectImage: async () => {
            calls.push("s3");
            return { bytes: new Uint8Array([1]), type: "image/png" };
          },
        };
      throw new Error(name);
    },
  };
  runInNewContext(source, sandbox);
  return { GET: sandbox.exports.GET, calls };
}
test("anonymous public photo route serves saved photos but rejects orphan and malformed keys before S3", async () => {
  const missing = imageRoute([]);
  assert.equal((await missing.GET(null, { params: Promise.resolve({ key }) })).status, 404);
  assert.equal(
    (await missing.GET(null, { params: Promise.resolve({ key }) })).headers.get("cache-control"),
    "no-store",
  );
  assert.equal(
    (await missing.GET(null, { params: Promise.resolve({ key: "../secret" }) })).status,
    404,
  );
  assert.deepEqual(missing.calls, []);
  const published = imageRoute([saved]);
  const response = await published.GET(null, { params: Promise.resolve({ key }) });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.equal(response.headers.get("cache-control"), "private, max-age=60, must-revalidate");
  assert.deepEqual(published.calls, ["s3"]);
  const unavailable = imageRoute([], true);
  assert.equal((await unavailable.GET(null, { params: Promise.resolve({ key }) })).status, 503);
  assert.equal(
    (await unavailable.GET(null, { params: Promise.resolve({ key }) })).headers.get(
      "cache-control",
    ),
    "no-store",
  );
  assert.deepEqual(unavailable.calls, []);
});

test("a removed public photo is rejected on the next server request instead of serving cached bytes", async () => {
  const records = [saved];
  const route = imageRoute(records);
  assert.equal((await route.GET(null, { params: Promise.resolve({ key }) })).status, 200);
  records.splice(0);
  const removed = await route.GET(null, { params: Promise.resolve({ key }) });
  assert.equal(removed.status, 404);
  assert.equal(removed.headers.get("cache-control"), "no-store");
  assert.deepEqual(route.calls, ["s3"]);
});
