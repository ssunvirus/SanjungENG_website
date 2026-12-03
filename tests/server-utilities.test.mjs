import assert from "node:assert/strict";
import test from "node:test";
import { loadServerModule } from "./helpers/load-server-module.mjs";

test("DynamoDB pools reuse a region and keep different regions separate", () => {
  const options = [];
  const { getDynamoDBClient } = loadServerModule("dynamodb", {
    "@aws-sdk/client-dynamodb": {
      DynamoDBClient: class {
        constructor(config) {
          options.push(config);
        }
      },
    },
  });
  const first = getDynamoDBClient("ap-southeast-2");
  assert.equal(getDynamoDBClient("ap-southeast-2"), first);
  assert.notEqual(getDynamoDBClient("ap-northeast-2"), first);
  assert.equal(options.length, 2);
  assert.equal(options[0].maxAttempts, 2);
  assert.equal(options[0].requestHandler.connectionTimeout, 3000);
  assert.equal(options[0].requestHandler.requestTimeout, 5000);
  assert.equal("credentials" in options[0], false);
});
