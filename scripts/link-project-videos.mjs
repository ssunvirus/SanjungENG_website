import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { DynamoDBClient, GetItemCommand, PutItemCommand } from "@aws-sdk/client-dynamodb";
import { S3Client, HeadObjectCommand } from "@aws-sdk/client-s3";
import { projects } from "../src/components/projects/data.ts";
import { parseProjectVideo } from "../src/lib/project-media.ts";

const directory = resolve(".local/project-migration");
const names = (await readdir(directory)).filter((name) => name.endsWith("-journal.json")).sort();
const journals = await Promise.all(
  names.map(async (name) => JSON.parse(await readFile(resolve(directory, name), "utf8"))),
);
const target = journals.at(-1);
if (!target) throw new Error("Migration journal required");
if (
  journals.some(
    (j) => j.table !== target.table || j.bucket !== target.bucket || j.region !== target.region,
  )
)
  throw new Error("Migration target mismatch");
const archived = journals.flatMap((j) => j.archived);
const db = new DynamoDBClient({ region: target.region });
const s3 = new S3Client({ region: target.region });
try {
  for (const base of projects.filter((project) => project.video)) {
    const videoAsset = archived.find((entry) => entry.src === base.video.src);
    const posterAsset = archived.find((entry) => entry.src === base.video.poster);
    if (!videoAsset || (base.video.poster && !posterAsset))
      throw new Error("Archived video or poster missing");
    const video = parseProjectVideo({
      key: videoAsset.key,
      posterKey: posterAsset?.key,
      caption: base.video.caption,
    });
    await s3.send(new HeadObjectCommand({ Bucket: target.bucket, Key: video.key }));
    if (video.posterKey)
      await s3.send(new HeadObjectCommand({ Bucket: target.bucket, Key: video.posterKey }));
    const result = await db.send(
      new GetItemCommand({
        TableName: target.table,
        Key: { id: { S: base.id } },
        ConsistentRead: true,
      }),
    );
    const before = result.Item;
    if (!before) throw new Error("Project missing");
    const record = JSON.parse(before.document.S);
    if (record.deleted || record.video) {
      console.log(`Preserved existing video or deletion: ${base.id}`);
      continue;
    }
    await writeFile(
      resolve(directory, `${base.id}-before-video.json`),
      JSON.stringify(before, null, 2),
    );
    const saved = { ...record, video, version: record.version + 1 };
    const document = JSON.stringify(saved);
    await db.send(
      new PutItemCommand({
        TableName: target.table,
        Item: {
          ...before,
          document: { S: document },
          version: { N: String(saved.version) },
          updatedAt: { S: new Date().toISOString() },
        },
        ConditionExpression: "#document = :before",
        ExpressionAttributeNames: { "#document": "document" },
        ExpressionAttributeValues: { ":before": before.document },
      }),
    );
    const verified = await db.send(
      new GetItemCommand({
        TableName: target.table,
        Key: { id: { S: base.id } },
        ConsistentRead: true,
      }),
    );
    if (verified.Item?.document?.S !== document) throw new Error("Video link verification failed");
    console.log(`Verified AWS video metadata: ${base.id}`);
  }
} finally {
  db.destroy();
  s3.destroy();
}
