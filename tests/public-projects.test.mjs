import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import { adminProjects } from "../src/lib/project-record.ts";
import { publicCards, hasPublishedPhoto } from "../src/lib/public-project-data.ts";
import { IMAGE_VARIANT_WIDTHS } from "../src/lib/image-variant-policy.ts";
const key = "a83d4348-41b8-4a22-a6f0-3bec6e1fea81.png";
const saved = {
  id: "new-case",
  title: "New case",
  category: "chiller",
  location: "Seoul",
  description: "Work",
  photos: [{ src: `/api/admin/project-images/${key}`, alt: "Photo" }],
  version: 1,
  status: "public",
};

test("public and admin lists use only AWS records and preserve historical URLs", () => {
  assert.deepEqual(publicCards([]), []);
  assert.deepEqual(adminProjects([]), []);
  assert.equal(publicCards([saved])[0].image, `/api/project-images/${key}`);
  assert.equal(
    publicCards([{ ...saved, id: "nonghyup-cold-storage" }])[0].href,
    "/projects/wonsam-nonghyup",
  );
  const deleted = { ...saved, deleted: true };
  assert.deepEqual(publicCards([deleted]), []);
  assert.deepEqual(adminProjects([deleted]), []);
});

test("AWS cover is independent from gallery order and public access ends when unlinked", () => {
  const photos = [
    { src: "/api/admin/project-images/b83d4348-41b8-4a22-a6f0-3bec6e1fea81.jpg", alt: "First" },
    ...saved.photos,
  ];
  assert.equal(
    publicCards([{ ...saved, photos, coverPhoto: saved.photos[0].src }])[0].image,
    `/api/project-images/${key}`,
  );
  assert.equal(hasPublishedPhoto([saved], key), true);
  assert.equal(hasPublishedPhoto([{ ...saved, deleted: true }], key), false);
  assert.equal(hasPublishedPhoto([], key), false);
});

test("DB failure returns no fallback cards and a deleted detail returns not found", async () => {
  let fail = true,
    deleted = true;
  const source = ts.transpileModule(
    readFileSync(new URL("../src/lib/public-projects.ts", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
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
            throw new Error("NOT_FOUND");
          },
        };
      if (name === "./public-project-data") return { publicCards };
      if (name === "./fabric-duct-label") return { normalizeFabricDuctText: (x) => x };
      if (name === "./projects-db")
        return {
          listProjects: async () => {
            if (fail) throw new Error("Unavailable");
            return [{ ...saved, deleted }];
          },
          getProjectOrder: async () => ({ ids: [] }),
        };
      throw new Error(name);
    },
  };
  runInNewContext(source, sandbox);
  assert.deepEqual(Array.from(await sandbox.exports.publicProjectCards()), []);
  await assert.rejects(sandbox.exports.publicProjectRecords());
  fail = false;
  await assert.rejects(sandbox.exports.publicProject(saved.id), /NOT_FOUND/);
  deleted = false;
  assert.equal((await sandbox.exports.publicProject(saved.id)).title, saved.title);
});

function imageRoute(records, fail = false, imageBytes = new Uint8Array([1]), variant = null) {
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
    URL,
    require(name) {
      if (name.endsWith("image-variant-policy")) return { IMAGE_VARIANT_WIDTHS };
      if (name.endsWith("image-variants-s3"))
        return {
          projectImageVariantUrl: async () => {
            calls.push("variant");
            return variant;
          },
        };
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
            return { bytes: imageBytes, type: "image/png" };
          },
          projectImageUrl: async (key) => {
            calls.push("signed-url");
            return `https://images.example.com/projects/${key}?expires=60`;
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

test("responsive photos authorize before variant lookup and reject arbitrary transform sizes", async () => {
  const signed = "https://images.example.com/variant.webp?expires=60";
  const route = imageRoute([saved], false, new Uint8Array([1]), signed);
  const request = (width) => new Request(`http://localhost/api/project-images/${key}?w=${width}`);
  const result = await route.GET(request(960), { params: Promise.resolve({ key }) });
  assert.equal(result.status, 302);
  assert.equal(result.headers.get("location"), signed);
  assert.equal(result.headers.get("cache-control"), "no-store");
  assert.deepEqual(route.calls, ["variant"]);
  assert.equal((await route.GET(request(12345), { params: Promise.resolve({ key }) })).status, 400);
  assert.deepEqual(route.calls, ["variant"]);
  const removed = imageRoute([]);
  assert.equal((await removed.GET(request(960), { params: Promise.resolve({ key }) })).status, 404);
  assert.deepEqual(removed.calls, []);
  const old = imageRoute([saved]);
  assert.equal((await old.GET(request(960), { params: Promise.resolve({ key }) })).status, 200);
  assert.deepEqual(old.calls, ["variant", "s3"]);
});

test("large published photos redirect without a binary payload; removed photos cannot get a signed URL", async () => {
  const records = [saved];
  const route = imageRoute(records, false, new Uint8Array(4 * 1024 * 1024 + 1));
  const response = await route.GET(null, { params: Promise.resolve({ key }) });
  assert.equal(response.status, 302);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(
    response.headers.get("location"),
    `https://images.example.com/projects/${key}?expires=60`,
  );
  assert.equal((await response.arrayBuffer()).byteLength, 0);
  assert.deepEqual(route.calls, ["s3", "signed-url"]);
  records.splice(0);
  const removed = await route.GET(null, { params: Promise.resolve({ key }) });
  assert.equal(removed.status, 404);
  assert.deepEqual(route.calls, ["s3", "signed-url"]);
});
