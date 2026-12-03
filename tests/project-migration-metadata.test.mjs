import assert from "node:assert/strict";
import test from "node:test";
import { parseProject } from "../src/lib/project-record.ts";
import { parseProjectVideo } from "../src/lib/project-media.ts";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const record = {
  id: "migrated-case",
  title: "Migrated case",
  category: "냉동기",
  location: "",
  description: "",
  status: "공개",
  version: 1,
  photos: [
    {
      src: "/api/admin/project-images/a83d4348-41b8-4a22-a6f0-3bec6e1fea81.png",
      alt: "Accessible description",
      caption: "",
      width: 1000,
      height: 1500,
      displayWidth: 760,
    },
  ],
};

test("S3 photo captions, portrait dimensions and display width survive a DB save and reload", () => {
  const saved = parseProject(JSON.parse(JSON.stringify(record)));
  assert.deepEqual(saved.photos, record.photos);
});

test("AWS card fit survives save and reload without a local card definition", () => {
  const saved = parseProject({ ...record, cardImageFit: "cover" });
  assert.equal(parseProject(JSON.parse(JSON.stringify(saved))).cardImageFit, "cover");
  assert.throws(() => parseProject({ ...record, cardImageFit: "invalid" }), /InvalidProject/);
});

test("stored gallery dimensions must be a bounded positive pair", () => {
  for (const metadata of [
    { width: 1000 },
    { width: -1, height: 1000 },
    { width: 1000, height: 0 },
    { displayWidth: Infinity },
    { caption: 123 },
  ]) {
    assert.throws(
      () =>
        parseProject({
          ...record,
          photos: [{ src: record.photos[0].src, alt: "Photo", ...metadata }],
        }),
      /InvalidProject/,
    );
  }
});

const video = {
  key: "projects/migration-2026-12-02T08-00-00.000Z/videos/projects/sample/site-tour.mp4",
  posterKey: "projects/migration-2026-12-02T08-00-00.000Z/images/projects/sample/video-poster.jpg",
  caption: "Site video",
};

test("migrated video survives admin save and rejects keys outside archived project media", () => {
  assert.deepEqual(parseProject({ ...record, video }).video, video);
  for (const key of [
    "private/inquiry.mp4",
    "projects/migration-x/../secret.mp4",
    "/videos/local.mp4",
    video.posterKey,
  ]) {
    assert.throws(() => parseProjectVideo({ ...video, key }), /InvalidProject/);
  }
});

test("public video redirects only published references and never exposes deleted media", async () => {
  const source = ts.transpileModule(
    readFileSync(new URL("../app/api/project-videos/[id]/route.ts", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  let deleted = false;
  let unavailable = false;
  const keys = [];
  const sandbox = {
    exports: {},
    Response,
    URL,
    require(name) {
      if (name.endsWith("public-projects"))
        return {
          publicProjectRecords: async () => {
            if (unavailable) throw new Error();
            return [{ ...record, deleted, video }];
          },
        };
      if (name.endsWith("project-images-s3"))
        return {
          projectMediaUrl: async (key) => {
            keys.push(key);
            return "https://signed.example/media";
          },
        };
      throw new Error(name);
    },
  };
  runInNewContext(source, sandbox);
  const get = (id = record.id, query = "") =>
    sandbox.exports.GET(new Request(`https://example.com/api/project-videos/${id}${query}`), {
      params: Promise.resolve({ id }),
    });
  assert.equal((await get()).status, 302);
  assert.equal((await get(record.id, "?poster=1")).status, 302);
  assert.deepEqual(keys, [video.key, video.posterKey]);
  deleted = true;
  assert.equal((await get()).status, 404);
  assert.equal((await get("unknown")).status, 404);
  assert.equal(keys.length, 2);
  unavailable = true;
  assert.equal((await get()).status, 503);
});
