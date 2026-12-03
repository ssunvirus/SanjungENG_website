import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Execute the actual server utility, replacing only the server-only marker and SDK boundary.
export function loadServerModule(name, dependencies = {}) {
  const source = ts.transpileModule(
    readFileSync(new URL(`../../src/lib/server/${name}.ts`, import.meta.url), "utf8"),
    { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } },
  ).outputText;
  const sandbox = {
    exports: {},
    Buffer,
    Error,
    require(id) {
      if (id === "server-only") return {};
      if (id in dependencies) return dependencies[id];
      throw new Error(id);
    },
  };
  runInNewContext(source, sandbox);
  return sandbox.exports;
}
