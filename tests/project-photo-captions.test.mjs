import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { publicPhotoPath } from "../src/lib/public-project-data.ts";
import { normalizeFabricDuctText } from "../src/lib/fabric-duct-label.ts";

const require = createRequire(import.meta.url);
const root = path.resolve(import.meta.dirname, "..");
const cache = new Map();
function component(relative) {
  const file = path.resolve(root, relative);
  if (cache.has(file)) return cache.get(file);
  const source = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const sandbox = {
    exports: {},
    require(name) {
      if (name === "next/image" || name.endsWith("/shared/ProjectImage"))
        return { default: ({ src, alt }) => React.createElement("img", { src, alt }) };
      if (name === "next/link")
        return { default: ({ children, ...props }) => React.createElement("a", props, children) };
      if (name.endsWith("/shared/WaveSurface"))
        return { default: ({ children }) => React.createElement(React.Fragment, null, children) };
      if (name.endsWith("/public-project-data")) return { publicPhotoPath };
      if (name.endsWith("/fabric-duct-label")) return { normalizeFabricDuctText };
      if (["./ProjectPhotoGallery", "./ProjectOverview", "./ProjectVideo"].includes(name))
        return component(path.relative(root, path.resolve(path.dirname(file), `${name}.tsx`)));
      if (name.startsWith("./") || name.startsWith("@/")) return { default: () => null };
      return require(name);
    },
  };
  runInNewContext(source, sandbox);
  cache.set(file, sandbox.exports);
  return sandbox.exports;
}
const SavedProjectDetail = component(
  "src/components/projects/detail/SavedProjectDetail.tsx",
).default;
const Gallery = component("src/components/projects/detail/ProjectPhotoGallery.tsx").default;

test("admin-saved work description appears once between the title and information cards", () => {
  const description = "관리자에서 입력한 작업 상세 설명";
  const html = renderToStaticMarkup(
    React.createElement(SavedProjectDetail, {
      project: {
        id: "saved-description",
        title: "시공사례 제목",
        category: "냉동기",
        location: "안성시",
        description,
        photos: [],
        version: 1,
        status: "공개",
      },
    }),
  );
  assert.ok(html.indexOf(description) > html.indexOf("</h1>"));
  assert.ok(html.indexOf(description) < html.indexOf("<dl"));
  assert.equal(html.split(description).length - 1, 1);
});

test("old cached project headings and categories use the current public label", () => {
  const Overview = component("src/components/projects/detail/ProjectOverview.tsx").default;
  const old = "\uC12C\uC720\uB355\uD2B8";
  const html = renderToStaticMarkup(
    React.createElement(Overview, {
      title: `공장 ${old} 세탁`,
      category: old,
      description: `${old} 세척`,
      work: `${old} 탈착`,
    }),
  );
  assert.ok(!html.includes(old));
  assert.ok(html.includes("공장 패브릭덕트 세탁"));
});

test("old saved photo captions and alternative text use the current public label", () => {
  const old = "\uC12C\uC720\uB355\uD2B8";
  const html = renderToStaticMarkup(
    React.createElement(Gallery, {
      photos: [
        {
          src: "/images/example.jpg",
          alt: `${old} 전경`,
          caption: `${old} 세척`,
          width: 800,
          height: 600,
        },
      ],
    }),
  );
  assert.ok(!html.includes(old));
  assert.ok(html.includes("패브릭덕트 전경"));
  assert.ok(html.includes("패브릭덕트 세척"));
});
const record = {
  id: "aws-case",
  title: "AWS case",
  category: "chiller",
  location: "",
  description: "",
  status: "public",
  version: 1,
  photos: [
    {
      src: "/api/admin/project-images/a83d4348-41b8-4a22-a6f0-3bec6e1fea81.png",
      alt: "Photo one",
      width: 800,
      height: 1200,
      displayWidth: 760,
    },
    { src: "/api/admin/project-images/b83d4348-41b8-4a22-a6f0-3bec6e1fea81.jpg", alt: "Photo two" },
  ],
};

test("saved gallery renders AWS dimensions and captions without a local gallery", () => {
  const html = renderToStaticMarkup(React.createElement(SavedProjectDetail, { project: record }));
  assert.equal((html.match(/<figcaption/g) || []).length, record.photos.length);
  assert.ok(html.includes("Photo one"));
  assert.ok(html.includes("max-width:760px"));
});

test("edited admin descriptions appear below the photos instead of only in alt text", () => {
  const updated = {
    ...record,
    photos: record.photos.map((photo, index) =>
      index === 1 ? { ...photo, alt: "관리자에서 수정한 사진 설명" } : photo,
    ),
  };
  const html = renderToStaticMarkup(
    React.createElement(SavedProjectDetail, {
      project: updated,
    }),
  );
  assert.match(html, /<figcaption[^>]*>관리자에서 수정한 사진 설명<\/figcaption>/);
});

test("explicit empty captions stay hidden and custom captions take precedence", () => {
  const html = renderToStaticMarkup(
    React.createElement(Gallery, {
      photos: [
        { src: "/images/one.jpg", alt: "대체 텍스트", caption: "" },
        { src: "/images/two.jpg", alt: "사진 대체 설명", caption: "직접 지정한 설명" },
      ],
    }),
  );
  assert.equal((html.match(/<figcaption/g) || []).length, 1);
  assert.match(html, /<figcaption[^>]*>직접 지정한 설명<\/figcaption>/);
});

test("AWS caption is authoritative and explicitly empty captions remain hidden", () => {
  const project = {
    ...record,
    photos: [{ ...record.photos[0], alt: "Accessible text", caption: "AWS caption" }],
  };
  const html = renderToStaticMarkup(React.createElement(SavedProjectDetail, { project }));
  assert.match(html, /<figcaption[^>]*>AWS caption<\/figcaption>/);
  const cleared = renderToStaticMarkup(
    React.createElement(SavedProjectDetail, {
      project: { ...project, photos: [{ ...project.photos[0], caption: "" }] },
    }),
  );
  assert.equal(cleared.includes("<figcaption"), false);
});
