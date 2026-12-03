import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const aliases = JSON.parse(
  readFileSync(new URL("../config/image-aliases.json", import.meta.url), "utf8"),
);

test("legacy image URLs resolve to AWS or retained shared design assets without rewrite chains", () => {
  for (const [source, destination] of Object.entries(aliases)) {
    assert.ok(!source.includes("..") && !destination.includes(".."));
    assert.ok(!aliases[destination], `No rewrite chains: ${source}`);
    if (destination.startsWith("/api/"))
      assert.match(destination, /^\/api\/(?:project|site)-images\/[0-9a-f-]{36}\.(jpg|png|webp)$/);
    else assert.ok(existsSync(new URL(`../public${destination}`, import.meta.url)), destination);
  }
});

test("Next rewrites retain old DB image URLs without redirects", async () => {
  const sandbox = {
    exports: {},
    require(name) {
      if (name === "./config/image-aliases.json") return { default: aliases };
      throw new Error(name);
    },
  };
  runInNewContext(
    ts.transpileModule(readFileSync(new URL("../next.config.ts", import.meta.url), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    }).outputText,
    sandbox,
  );
  const rewrites = await sandbox.exports.default.rewrites();
  for (const [source, destination] of Object.entries(aliases))
    assert.ok(rewrites.some((rule) => rule.source === source && rule.destination === destination));
  const redirects = await sandbox.exports.default.redirects();
  assert.equal(redirects.length, 10);
  for (const retired of ["/customer/notice.asp", "/member/useinfo.asp"])
    assert.ok(!redirects.some((rule) => rule.source === retired), `${retired} must return 404`);
});
