import { loadServerModule } from "./helpers/load-server-module.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import ts from "typescript";
import { parseProject } from "../src/lib/project-record.ts";
import { parseProjectOrder } from "../src/lib/project-order.ts";

const source = ts.transpileModule(
  readFileSync(new URL("../src/lib/projects-db.ts", import.meta.url), "utf8"),
  { compilerOptions: { module: ts.ModuleKind.CommonJS } },
).outputText;

function setup(env, result, fail = false) {
  const calls = [];
  const clientOptions = [];
  const usedClients = [];
  let destroyed = false;
  const sandbox = {
    exports: {},
    process: { env },
    console: { error() {} },
    require(name) {
      if (name === "./server/dynamodb") return dynamodb;
      if (name === "./project-record") return { parseProject };
      if (name === "./project-order") return { parseProjectOrder };
      if (name === "server-only") return {};
      if (name === "@aws-sdk/client-dynamodb")
        return {
          DynamoDBClient: class {
            constructor(options) {
              clientOptions.push(options);
            }
            async send(command) {
              usedClients.push(this);
              calls.push(command.input);
              if (fail) throw new Error("Denied");
              return Array.isArray(result) ? result[calls.length - 1] : result;
            }
            destroy() {
              destroyed = true;
            }
          },
          GetItemCommand: class {
            constructor(input) {
              this.input = input;
            }
          },
          ScanCommand: class {
            constructor(input) {
              this.input = input;
            }
          },
          PutItemCommand: class {
            constructor(input) {
              this.input = input;
            }
          },
          DeleteItemCommand: class {
            constructor(input) {
              this.input = input;
            }
          },
        };
      throw new Error(name);
    },
  };
  const dynamodb = loadServerModule("dynamodb", {
    "@aws-sdk/client-dynamodb": sandbox.require("@aws-sdk/client-dynamodb"),
  });
  runInNewContext(source, sandbox);
  return {
    ...sandbox.exports,
    calls,
    clientOptions,
    usedClients,
    fail: (value) => {
      fail = value;
    },
    destroyed: () => destroyed,
  };
}

test("missing configuration makes no database request", async () => {
  const db = setup({}, {});
  await assert.rejects(db.listProjects(), /DatabaseUnconfigured/);
  assert.equal(db.calls.length, 0);
});

test("order metadata defaults to zero and persists separately with optimistic concurrency", async () => {
  const empty = setup(config, {});
  assert.equal((await empty.getProjectOrder()).version, 0);
  assert.equal(empty.calls[0].Key.id.S, "project-order");
  const db = setup(config, {});
  assert.equal((await db.saveProjectOrder({ ids: ["a", "b"], version: 0 })).version, 1);
  assert.equal(db.calls[0].Item.entityType.S, "project-order");
  assert.equal(db.calls[0].ConditionExpression, "attribute_not_exists(id)");
  await db.saveProjectOrder({ ids: ["b", "a"], version: 1 });
  assert.equal(db.calls[1].ExpressionAttributeValues[":version"].N, "1");
  assert.deepEqual(JSON.parse(db.calls[1].Item.document.S).ids, ["b", "a"]);
});

const project = {
  id: "test-project",
  title: "Test",
  category: "기타",
  location: "",
  description: "",
  status: "공개",
  photos: [],
  version: 0,
};
const config = { PROJECTS_TABLE_NAME: "test", PROJECTS_AWS_REGION: "ap-southeast-2" };

test("create requires absent id and update requires matching version", async () => {
  const db = setup(config, {});
  assert.equal((await db.saveProject(project)).version, 1);
  assert.equal(db.calls[0].ConditionExpression, "attribute_not_exists(id)");
  await db.saveProject({ ...project, version: 2 });
  assert.equal(db.calls[1].ExpressionAttributeValues[":version"].N, "2");
  assert.equal(JSON.parse(db.calls[1].Item.document.S).version, 3);
  assert.equal(db.destroyed(), false);
});

test("invalid input never reaches DynamoDB", async () => {
  const db = setup(config, {});
  await assert.rejects(db.saveProject({ ...project, title: "" }));
  await assert.rejects(
    db.saveProject({ ...project, photos: [{ src: "blob:temporary", alt: "" }] }),
  );
  assert.equal(db.calls.length, 0);
});

test("deletion uses PutItem with concurrency and anti-resurrection conditions", async () => {
  const db = setup(config, {});
  const removed = await db.saveProject({ ...project, version: 3, deleted: true });
  assert.equal(removed.deleted, true);
  assert.equal(removed.version, 4);
  assert.equal(db.calls[0].Item.deleted.BOOL, true);
  assert.equal(JSON.parse(db.calls[0].Item.document.S).deleted, true);
  assert.equal(db.calls[0].ExpressionAttributeValues[":version"].N, "3");
  assert.equal(db.calls[0].ExpressionAttributeValues[":false"].BOOL, false);
  assert.ok(db.calls[0].ConditionExpression.includes("attribute_not_exists(deleted)"));
});

test("final cleanup physically deletes any DB case with version and deletion conditions", async () => {
  const db = setup(config, {});
  const removed = { ...project, deleted: true, version: 4 };
  await db.finalizeProjectDeletion(removed);
  assert.equal(db.calls[0].Key.id.S, project.id);
  assert.equal(db.calls[0].ExpressionAttributeValues[":version"].N, "4");
  assert.equal(db.calls[0].ExpressionAttributeValues[":deleted"].BOOL, true);
  assert.equal(db.calls[0].Item, undefined);
});

test("list filters diagnostic records and reads all pages", async () => {
  const db = setup(config, [
    { LastEvaluatedKey: { id: { S: "page-1" } }, Items: [] },
    {
      Items: [
        {
          id: { S: project.id },
          version: { N: "1" },
          document: { S: JSON.stringify({ ...project, version: 1 }) },
        },
      ],
    },
  ]);
  assert.equal((await db.listProjects())[0].id, project.id);
  assert.equal(db.calls[0].ExpressionAttributeValues[":type"].S, "project");
  assert.equal(db.calls[0].ConsistentRead, true);
  assert.equal(db.calls.length, 2);
  assert.equal(db.calls[1].ExclusiveStartKey.id.S, "page-1");
});

test("empty table returns an empty list without closing the shared client", async () => {
  const db = setup(
    { PROJECTS_TABLE_NAME: "test-table", PROJECTS_AWS_REGION: "ap-southeast-2" },
    {},
  );
  assert.equal((await db.listProjects()).length, 0);
  assert.equal(db.calls[0].TableName, "test-table");
  assert.equal(db.destroyed(), false);
});

test("AWS list failures propagate without destroying the client used by later requests", async () => {
  const db = setup(
    { PROJECTS_TABLE_NAME: "test", PROJECTS_AWS_REGION: "ap-southeast-2" },
    {},
    true,
  );
  await assert.rejects(db.listProjects(), /Denied/);
  assert.equal(db.destroyed(), false);
  db.fail(false);
  assert.equal((await db.listProjects()).length, 0);
  assert.equal(db.clientOptions.length, 1);
});

test("concurrent DB operations reuse one client and read each request's current table", async () => {
  const env = { ...config };
  const db = setup(env, {});
  await Promise.all([db.listProjects(), db.getProjectOrder(), db.getProjectRecord("missing")]);
  await db.saveProject(project);
  env.PROJECTS_TABLE_NAME = "other-table";
  await db.listProjects();
  assert.equal(db.calls.at(-1).TableName, "other-table");
  assert.equal(db.clientOptions.length, 1);
  assert.equal(new Set(db.usedClients).size, 1);
  assert.equal(db.clientOptions[0].maxAttempts, 2);
  assert.equal(db.clientOptions[0].requestHandler.requestTimeout, 5000);
  env.PROJECTS_AWS_REGION = "ap-northeast-2";
  await db.listProjects();
  assert.equal(db.clientOptions.length, 2);
  env.PROJECTS_AWS_REGION = config.PROJECTS_AWS_REGION;
  await db.listProjects();
  assert.equal(db.clientOptions.length, 2);
  assert.equal(db.destroyed(), false);
});
