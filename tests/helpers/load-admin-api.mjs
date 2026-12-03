import { loadServerModule } from "./load-server-module.mjs";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const source = ts.transpileModule(
  readFileSync(new URL("../../src/lib/admin-api.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
).outputText;

// Use the actual shared helper while mocking only the external login boundary.
export function loadAdminApi(auth, env = {}) {
  const sandbox = {
    exports: {},
    process: { env },
    Response,
    Buffer,
    Error,
    require(name) {
      if (name.endsWith("server/request-body")) return body;
      if (name === "server-only") return {};
      if (name === "./admin-auth") return auth;
      throw new Error(name);
    },
  };
  const body = loadServerModule("request-body");
  runInNewContext(source, sandbox);
  return sandbox.exports;
}
