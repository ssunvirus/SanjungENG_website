import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import {
  DynamoDBClient,
  ScanCommand,
  GetItemCommand,
  PutItemCommand,
} from "@aws-sdk/client-dynamodb";
import { S3Client, GetObjectCommand, PutObjectCommand } from "@aws-sdk/client-s3";
import {
  createFixtureServer,
  fixtureEnvironment,
  fixtureProjects,
} from "../e2e/fixtures/aws-server.mjs";
import { parseProject } from "../src/lib/project-record.ts";

test("fixture environment replaces live AWS credentials, endpoints and SMTP settings", () => {
  const env = fixtureEnvironment("http://127.0.0.1:1234", {
    PATH: "keep-path",
    AWS_ACCESS_KEY_ID: "live-key",
    AWS_PROFILE: "live-profile",
    AWS_ENDPOINT_URL_S3: "https://s3.amazonaws.com",
    AWS_ENDPOINT_URL_SSM: "https://ssm.amazonaws.com",
    NAVER_SMTP_PASSWORD: "live-password",
  });
  assert.equal(env.PATH, "keep-path");
  assert.equal(env.AWS_ACCESS_KEY_ID, "e2e-only");
  assert.equal(env.AWS_PROFILE, "");
  assert.equal(env.AWS_ENDPOINT_URL_S3, "http://127.0.0.1:1234");
  assert.equal(env.AWS_ENDPOINT_URL_SSM, undefined);
  assert.equal(env.AWS_ENDPOINT_URL, "http://127.0.0.1:1234");
  assert.equal(env.NAVER_SMTP_PASSWORD, "");
  assert.equal(env.PROJECTS_READ_ONLY, "true");
  assert.throws(() => fixtureEnvironment("https://example.com"), /loopback/);
});

test("real SDK clients read valid fixture records and images while writes fail closed", async () => {
  const { server, violations } = await createFixtureServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const config = {
    region: "us-east-1",
    endpoint: `http://127.0.0.1:${server.address().port}`,
    credentials: { accessKeyId: "e2e-only", secretAccessKey: "e2e-only" },
    maxAttempts: 1,
  };
  const db = new DynamoDBClient(config);
  const s3 = new S3Client(config);
  try {
    const scan = await db.send(new ScanCommand({ TableName: "e2e-projects" }));
    const records = scan.Items.map((item) => parseProject(JSON.parse(item.document.S)));
    assert.equal(records.length, fixtureProjects.length);
    assert.equal(new Set(records.map((record) => record.category)).size, 5);
    const order = await db.send(
      new GetItemCommand({ TableName: "e2e-projects", Key: { id: { S: "project-order" } } }),
    );
    assert.equal(JSON.parse(order.Item.document.S).ids.length, records.length);
    const image = await s3.send(
      new GetObjectCommand({
        Bucket: "e2e-images",
        Key: records[0].photos[0].src.replace("/api/admin/project-images/", "projects/"),
      }),
    );
    const bytes = await image.Body.transformToByteArray();
    assert.equal(bytes[0], 0xff);
    assert.equal(bytes[1], 0xd8);
    await assert.rejects(
      s3.send(new GetObjectCommand({ Bucket: "e2e-images", Key: "missing/manifest.json" })),
      { name: "NoSuchKey" },
    );
    assert.deepEqual(violations, []);
    await assert.rejects(
      db.send(new PutItemCommand({ TableName: "e2e-projects", Item: { id: { S: "never-save" } } })),
      /Only fixture reads/,
    );
    await assert.rejects(
      s3.send(new PutObjectCommand({ Bucket: "e2e-images", Key: "never-upload", Body: "blocked" })),
      /Only fixture reads/,
    );
    assert.equal(violations.length, 2);
  } finally {
    db.destroy();
    s3.destroy();
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
});
