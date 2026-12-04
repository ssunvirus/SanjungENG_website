import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import ts from "typescript";
import sharp from "sharp";
import { createImageVariants, imageHash } from "../src/lib/create-image-variants.ts";
import * as policy from "../src/lib/image-variant-policy.ts";

const key = "a83d4348-41b8-4a22-a6f0-3bec6e1fea81.png";
test("variants preserve original bytes, aspect ratio and alpha without upscaling", async () => {
  const original = await sharp({
    create: {
      width: 800,
      height: 400,
      channels: 4,
      background: { r: 0, g: 100, b: 200, alpha: 0.5 },
    },
  })
    .png()
    .toBuffer();
  const before = imageHash(original);
  const { manifest, files } = await createImageVariants(original, "project", key);
  assert.equal(imageHash(original), before);
  assert.deepEqual(
    manifest.variants.map((item) => item.width),
    [640, 800],
  );
  assert.ok(policy.validImageVariantManifest(manifest, "project", key));
  assert.equal(policy.validImageVariantManifest(manifest, "site", key), false);
  for (const file of files) {
    const item = manifest.variants.find((value) => value.key === file.key);
    const metadata = await sharp(file.bytes).metadata();
    assert.equal(metadata.width, item.width);
    assert.equal(metadata.height, item.width / 2);
    assert.equal(metadata.hasAlpha, true);
    assert.equal(metadata.format, "webp");
    assert.equal(item.hash, imageHash(file.bytes));
  }
});

test("an EXIF-rotated photo keeps its displayed orientation", async () => {
  const original = await sharp({
    create: { width: 40, height: 20, channels: 3, background: "red" },
  })
    .jpeg()
    .withMetadata({ orientation: 6 })
    .toBuffer();
  const { manifest } = await createImageVariants(original, "project", key);
  assert.equal(manifest.variants[0].width, 20);
  assert.equal(manifest.variants[0].height, 40);
});

const require = createRequire(import.meta.url);
test("responsive image markup bypasses Amplify optimization while keeping static images optimized", () => {
  const path = `/api/site-images/${key}`;
  const sandbox = {
    exports: {},
    require(name) {
      if (name.endsWith("site-image-variants.json"))
        return {
          default: {
            [path]: [
              { width: 640, src: "/images/site-generated/sample640.webp" },
              { width: 1600, src: "/images/site-generated/sample1600.webp" },
            ],
          },
        };
      if (name.endsWith("image-variant-policy")) return policy;
      return require(name);
    },
  };
  runInNewContext(
    ts.transpileModule(
      readFileSync(new URL("../src/components/shared/ProjectImage.tsx", import.meta.url), "utf8"),
      {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          jsx: ts.JsxEmit.ReactJSX,
        },
      },
    ).outputText,
    sandbox,
  );
  const render = (src) =>
    renderToStaticMarkup(
      React.createElement(sandbox.exports.default, {
        src,
        alt: "Photo",
        width: 640,
        height: 400,
        sizes: "100vw",
        className: "object-cover",
        unoptimized: src.startsWith("/api/"),
      }),
    );
  const project = render(`/api/project-images/${key}`);
  assert.match(project, /srcSet=/);
  assert.match(project, /\?w=640/);
  assert.doesNotMatch(project, /\/_next\/image/);
  const site = render(path);
  assert.match(site, /site-generated\/sample/);
  assert.doesNotMatch(site, /\/_next\/image/);
  const pending = render("/api/site-images/pending.jpg");
  assert.match(pending, /src="\/api\/site-images\/pending.jpg"/);
  assert.doesNotMatch(pending, /srcSet=/);
  assert.match(render("/images/static.jpg"), /\/_next\/image/);
  assert.match(project, /class="object-cover"/);
});
