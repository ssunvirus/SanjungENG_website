import assert from "node:assert/strict";
import { readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { DynamoDBClient, paginateScan } from "@aws-sdk/client-dynamodb";
import { projects } from "../src/components/projects/data.ts";
import { completeLegacyProject } from "../src/lib/legacy-project-photos.ts";
import { parseProject } from "../src/lib/project-record.ts";

const directory = resolve(".local/project-migration");
const names = await readdir(directory);
const backup = JSON.parse(
  await readFile(
    resolve(directory, names.filter((name) => name.endsWith("-backup.json")).sort()[0]),
    "utf8",
  ),
);
const journals = await Promise.all(
  names
    .filter((name) => name.endsWith("-journal.json"))
    .map(async (name) => JSON.parse(await readFile(resolve(directory, name), "utf8"))),
);
const uploaded = new Map(journals.flatMap((j) => j.uploaded).map((entry) => [entry.src, entry]));
const client = new DynamoDBClient({ region: backup.region });
try {
  const items = [];
  for await (const page of paginateScan(
    { client },
    {
      TableName: backup.table,
      ConsistentRead: true,
      FilterExpression: "entityType = :type",
      ExpressionAttributeValues: { ":type": { S: "project" } },
    },
  ))
    items.push(...(page.Items ?? []));
  const current = new Map(items.map((item) => [item.id.S, JSON.parse(item.document.S)]));
  for (const base of projects) assert.ok(current.has(base.id), `Missing local case: ${base.id}`);
  for (const item of backup.items) {
    const before = JSON.parse(item.document.S);
    const after = current.get(before.id);
    assert.ok(after, `Missing AWS case: ${before.id}`);
    for (const [key, value] of Object.entries(before)) {
      if (!["photos", "coverPhoto", "version", "photosVersion"].includes(key))
        assert.deepEqual(after[key], value, `${before.id}.${key}`);
    }
    if (before.deleted) {
      assert.deepEqual(after, before);
      continue;
    }
    const visibleBefore = completeLegacyProject(
      before,
      projects.find((base) => base.id === before.id)?.image,
    );
    assert.equal(after.photos.length, visibleBefore.photos.length, before.id);
    visibleBefore.photos.forEach((photo, index) => {
      const migrated = uploaded.get(photo.src);
      const expected = migrated ? `/api/admin/project-images/${migrated.key}` : photo.src;
      assert.equal(after.photos[index].src, expected, `${before.id}: photo order`);
      assert.equal(after.photos[index].alt, photo.alt, `${before.id}: AWS caption`);
    });
    if (before.coverPhoto) {
      const migrated = uploaded.get(before.coverPhoto);
      assert.equal(
        after.coverPhoto,
        migrated ? `/api/admin/project-images/${migrated.key}` : before.coverPhoto,
      );
    }
  }
  let photoReferences = 0;
  for (const record of current.values()) {
    parseProject(record);
    if (record.deleted) continue;
    for (const photo of record.photos) {
      assert.ok(!photo.src.startsWith("/images/"), `${record.id}: local photo remains`);
      photoReferences++;
    }
  }
  const summary = {
    verifiedAt: new Date().toISOString(),
    originalAwsCases: backup.items.length,
    migratedLocalCases: projects.length,
    totalAwsCases: current.size,
    addedCases: current.size - backup.items.length,
    uploadedImages: uploaded.size,
    photoReferences,
    awsInformationPreserved: true,
    localPhotoReferences: 0,
    note: "S3 bytes were checksum-verified by the migration. Supporting assets and full local source metadata are archived separately; the existing video playback URL is unchanged.",
  };
  await writeFile(resolve(directory, "verification.json"), JSON.stringify(summary, null, 2));
  console.log(JSON.stringify(summary, null, 2));
} finally {
  client.destroy();
}
