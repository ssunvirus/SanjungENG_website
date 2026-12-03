import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";
import ts from "typescript";

test("shared site photos require a registered key and remain independent of deleted cases", async () => {
  const key = "a83d4348-41b8-4a22-a6f0-3bec6e1fea81.png";
  const calls = [];
  const source = ts.transpileModule(
    readFileSync(new URL("../app/api/site-images/[key]/route.ts", import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  const sandbox = {
    exports: {},
    Set,
    Response,
    Buffer,
    require(name) {
      if (name.endsWith("site-project-images.json")) return { default: [key] };
      if (name.endsWith("project-images-s3"))
        return {
          readSiteProjectImage: async (value) => {
            calls.push(value);
            return { bytes: new Uint8Array([1, 2, 3]), type: "image/png" };
          },
        };
      throw new Error(name);
    },
  };
  runInNewContext(source, sandbox);
  const get = (value) =>
    sandbox.exports.GET(new Request("http://localhost/api/site-images/" + value), {
      params: Promise.resolve({ key: value }),
    });
  assert.equal((await get("unregistered.jpg")).status, 404);
  assert.equal(calls.length, 0);
  const response = await get(key);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/png");
  assert.equal(response.headers.get("cache-control"), "public, max-age=86400, immutable");
  assert.deepEqual(calls, [key]);
});
