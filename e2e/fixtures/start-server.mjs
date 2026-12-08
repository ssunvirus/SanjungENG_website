import { spawn } from "node:child_process";
import { once } from "node:events";
import { createFixtureServer, fixtureEnvironment } from "./aws-server.mjs";

if (process.env.E2E_FIXTURES !== "1") throw new Error("E2E_FIXTURES=1 is required");
const url = new URL(process.env.E2E_BASE_URL || "http://127.0.0.1:3030");
if (
  url.protocol !== "http:" ||
  url.hostname !== "127.0.0.1" ||
  !url.port ||
  url.pathname !== "/" ||
  url.search ||
  url.hash
)
  throw new Error("Fixture app must use an explicit IPv4 loopback HTTP port");

const { server, violations } = await createFixtureServer();
server.listen(0, "127.0.0.1");
await once(server, "listening");
const endpoint = `http://127.0.0.1:${server.address().port}`;
const child = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "--hostname", url.hostname, "--port", url.port],
  { env: fixtureEnvironment(endpoint), stdio: "inherit" },
);
console.log(`E2E fixture AWS endpoint: ${endpoint}`);

let stopping = false;
function stop(signal = "SIGTERM") {
  if (stopping) return;
  stopping = true;
  child.kill(signal);
  server.close();
  server.closeAllConnections();
}
process.on("SIGINT", () => stop("SIGINT"));
process.on("SIGTERM", () => stop());
child.on("error", (error) => {
  console.error(error);
  stop();
  process.exitCode = 1;
});
child.on("exit", (code, signal) => {
  server.close();
  server.closeAllConnections();
  if (violations.length) console.error("Unexpected fixture AWS calls:", violations);
  process.exitCode = stopping || signal ? 0 : code || (violations.length ? 1 : 0);
});
