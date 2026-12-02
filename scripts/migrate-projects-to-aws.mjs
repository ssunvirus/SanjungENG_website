// Dry run by default. Existing AWS documents win; only their local photo paths change.
import { readFile, writeFile, mkdir, readdir, rename } from "node:fs/promises";
import { resolve, relative, sep } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import {
  DynamoDBClient,
  paginateScan,
  GetItemCommand,
  PutItemCommand,
} from "@aws-sdk/client-dynamodb";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { projects } from "../src/components/projects/data.ts";
import {
  initialLegacyPhotos,
  completeLegacyProject,
  legacyPhotoDimensions,
  legacyProjectPhotos,
} from "../src/lib/legacy-project-photos.ts";
import { parseProject } from "../src/lib/project-record.ts";
import { imageExtension } from "../src/lib/project-images.ts";

const apply = process.argv.includes("--apply");
const region = process.env.PROJECTS_AWS_REGION;
const table = process.env.PROJECTS_TABLE_NAME;
const bucket = process.env.PROJECTS_IMAGES_BUCKET;
if (!region || !table || !bucket)
  throw new Error("Missing PROJECTS_AWS_REGION, PROJECTS_TABLE_NAME or PROJECTS_IMAGES_BUCKET");
const options = {
  region,
  maxAttempts: 2,
  requestHandler: { connectionTimeout: 3000, requestTimeout: 15000 },
};
const db = new DynamoDBClient(options);
const s3 = new S3Client(options);
const publicRoot = resolve("public");
const directory = resolve(".local/project-migration");
await mkdir(directory, { recursive: true });
const previousJournalName = (await readdir(directory))
  .filter((name) => name.endsWith("-journal.json"))
  .sort()
  .at(-1);
const previousJournal =
  previousJournalName && process.argv.includes("--resume-latest")
    ? JSON.parse(await readFile(resolve(directory, previousJournalName), "utf8"))
    : undefined;
if (
  previousJournal &&
  (previousJournal.region !== region ||
    previousJournal.table !== table ||
    previousJournal.bucket !== bucket)
)
  throw new Error("Resume target mismatch");
const stamp = new Date().toISOString().replaceAll(":", "-");
try {
  const items = [];
  for await (const page of paginateScan(
    { client: db },
    {
      TableName: table,
      ConsistentRead: true,
      FilterExpression: "entityType = :type",
      ExpressionAttributeValues: { ":type": { S: "project" } },
    },
  ))
    items.push(...(page.Items || []));
  // Preserve raw DynamoDB values before any cloud writes, including deletion markers.
  await writeFile(
    resolve(directory, `${stamp}-backup.json`),
    JSON.stringify({ region, table, bucket, items }, null, 2),
  );
  const existing = new Map(items.map((item) => [item.id.S, item]));
  const candidates = projects.map((base) => {
    const item = existing.get(base.id);
    if (item)
      return {
        original: item,
        record: completeLegacyProject(JSON.parse(item.document.S), base.image),
      };
    return {
      record: parseProject({
        id: base.id,
        title: base.title,
        category: base.tag,
        location: base.location || "",
        description: base.workDescription || base.description,
        summary: base.description.slice(0, 50),
        blogUrl: base.blogUrl,
        status: "공개",
        version: 0,
        photos: initialLegacyPhotos(base.id, base.image, base.title),
        photosVersion: 1,
      }),
    };
  });
  for (const [id, item] of existing)
    if (!projects.some((base) => base.id === id))
      candidates.push({ original: item, record: JSON.parse(item.document.S) });
  const files = new Map();
  const ancillary = new Map();
  const plans = [];
  for (const candidate of candidates) {
    const { record, original } = candidate;
    if (record.deleted) continue;
    const sources = new Set(
      [...record.photos.map((photo) => photo.src), record.coverPhoto].filter((src) =>
        src?.startsWith("/images/"),
      ),
    );
    if (original && !sources.size) continue;
    for (const src of sources) {
      if (files.has(src)) continue;
      const path = resolve(publicRoot, `.${src}`);
      const rel = relative(publicRoot, path);
      if (rel.startsWith(`..${sep}`) || rel === ".." || resolve(path) === publicRoot)
        throw new Error("Unsafe local image path");
      const bytes = await readFile(path);
      const type = /\.png$/i.test(src)
        ? "image/png"
        : /\.webp$/i.test(src)
          ? "image/webp"
          : "image/jpeg";
      const ext = imageExtension(type, bytes);
      if (!ext) throw new Error(`Unsupported or oversized image: ${src}`);
      const hash = createHash("sha256").update(bytes).digest("hex");
      const prior = previousJournal?.uploaded.find(
        (entry) => entry.src === src && entry.sha256 === hash,
      );
      files.set(src, {
        key: prior?.key ?? `${randomUUID()}.${ext}`,
        bytes,
        type,
        hash,
      });
    }
    plans.push(candidate);
  }
  // Archive every locally defined case and supporting asset, including images no
  // longer referenced by an AWS-edited gallery. Never restore those into live cases.
  const sourceSnapshot = { projects, galleries: legacyProjectPhotos };
  const sourcePath = resolve(directory, `${stamp}-local-source.json`);
  await writeFile(sourcePath, JSON.stringify(sourceSnapshot, null, 2));
  const localPaths = new Set();
  const collect = (value) => {
    if (typeof value === "string" && /^\/(images|videos)\//.test(value)) localPaths.add(value);
    else if (Array.isArray(value)) value.forEach(collect);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect(sourceSnapshot);
  for (const src of localPaths) {
    if (files.has(src)) continue;
    const path = resolve(publicRoot, `.${src}`);
    const rel = relative(publicRoot, path);
    if (rel.startsWith(`..${sep}`) || rel === "..") throw new Error("Unsafe archive path");
    const bytes = await readFile(path);
    const hash = createHash("sha256").update(bytes).digest("hex");
    if (previousJournal?.uploaded.some((entry) => entry.src === src && entry.sha256 === hash))
      continue;
    const key = `projects/migration-${stamp}${src}`;
    ancillary.set(src, { bytes, key, hash });
  }
  console.log(
    JSON.stringify(
      {
        apply,
        region,
        table,
        bucket,
        localCases: projects.length,
        awsCases: items.length,
        preservedDeleted: candidates.filter((x) => x.record.deleted).length,
        newCases: plans.filter((x) => !x.original).length,
        photoPathUpdates: plans.filter((x) => x.original).length,
        localImages: files.size,
        supportingAssets: ancillary.size,
        bytes: [...files.values()].reduce((n, file) => n + file.bytes.length, 0),
      },
      null,
      2,
    ),
  );
  if (!apply) process.exitCode = 0;
  else {
    const journal = {
      region,
      table,
      bucket,
      uploaded: [...(previousJournal?.uploaded ?? [])],
      archived: [...(previousJournal?.archived ?? [])],
      saved: [],
    };
    const journalPath = resolve(directory, `${stamp}-journal.json`);
    let persistQueue = Promise.resolve();
    const persist = () => {
      persistQueue = persistQueue.then(async () => {
        await writeFile(`${journalPath}.tmp`, JSON.stringify(journal, null, 2));
        await rename(`${journalPath}.tmp`, journalPath);
      });
      return persistQueue;
    };
    for (const [src, file] of ancillary) {
      if (journal.archived.some((entry) => entry.src === src && entry.sha256 === file.hash))
        continue;
      await s3.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: file.key,
          Body: file.bytes,
          ServerSideEncryption: "AES256",
          IfNoneMatch: "*",
        }),
      );
      const result = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: file.key }));
      const bytes = await result.Body.transformToByteArray();
      if (createHash("sha256").update(bytes).digest("hex") !== file.hash)
        throw new Error(`Archive checksum mismatch: ${src}`);
      journal.archived.push({ src, key: file.key, sha256: file.hash });
      await persist();
    }
    const snapshotKey = `projects/migration-${stamp}/local-source.json`;
    await s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: snapshotKey,
        Body: await readFile(sourcePath),
        ContentType: "application/json",
        ServerSideEncryption: "AES256",
        IfNoneMatch: "*",
      }),
    );
    journal.sourceSnapshot = snapshotKey;
    await persist();
    for (const { record, original } of plans) {
      // Recheck before uploads; conditional write below also protects concurrent changes.
      const current = await db.send(
        new GetItemCommand({
          TableName: table,
          Key: { id: { S: record.id } },
          ConsistentRead: true,
        }),
      );
      if (
        (original && current.Item?.document?.S !== original.document.S) ||
        (!original && current.Item)
      )
        throw new Error(`Concurrent change: ${record.id}`);
      const remap = async (src) => {
        const file = files.get(src);
        if (!file) return src;
        if (!journal.uploaded.some((entry) => entry.key === file.key)) {
          await s3.send(
            new PutObjectCommand({
              Bucket: bucket,
              Key: `projects/${file.key}`,
              Body: file.bytes,
              ContentType: file.type,
              ServerSideEncryption: "AES256",
              IfNoneMatch: "*",
            }),
          );
          const result = await s3.send(
            new GetObjectCommand({ Bucket: bucket, Key: `projects/${file.key}` }),
          );
          const uploaded = await result.Body.transformToByteArray();
          if (createHash("sha256").update(uploaded).digest("hex") !== file.hash)
            throw new Error("Uploaded image checksum mismatch");
          journal.uploaded.push({ src, key: file.key, sha256: file.hash });
          await persist();
        }
        return `/api/admin/project-images/${file.key}`;
      };
      const inFlight = new Map();
      const once = (src) => {
        if (!inFlight.has(src)) inFlight.set(src, remap(src));
        return inFlight.get(src);
      };
      const photos = [];
      for (let offset = 0; offset < record.photos.length; offset += 4) {
        photos.push(
          ...(await Promise.all(
            record.photos.slice(offset, offset + 4).map(async (photo) => ({
              ...legacyPhotoDimensions(
                photo,
                record.id,
                projects.find((base) => base.id === record.id)?.image,
              ),
              src: await once(photo.src),
            })),
          )),
        );
      }
      const saved = {
        ...record,
        version: record.version + 1,
        photos,
        photosVersion: 1,
      };
      if (record.coverPhoto) saved.coverPhoto = await remap(record.coverPhoto);
      parseProject(saved);
      const item = {
        ...original,
        id: { S: saved.id },
        entityType: { S: "project" },
        version: { N: String(saved.version) },
        deleted: { BOOL: false },
        document: { S: JSON.stringify(saved) },
        updatedAt: { S: new Date().toISOString() },
      };
      await db.send(
        new PutItemCommand({
          TableName: table,
          Item: item,
          ConditionExpression: original
            ? "#document = :before AND #version = :version"
            : "attribute_not_exists(id)",
          ...(original
            ? {
                ExpressionAttributeNames: { "#document": "document", "#version": "version" },
                ExpressionAttributeValues: {
                  ":before": original.document,
                  ":version": original.version,
                },
              }
            : {}),
        }),
      );
      const verified = await db.send(
        new GetItemCommand({
          TableName: table,
          Key: { id: { S: saved.id } },
          ConsistentRead: true,
        }),
      );
      if (verified.Item?.document?.S !== item.document.S)
        throw new Error(`Verification failed: ${saved.id}`);
      journal.saved.push({ id: saved.id, version: saved.version, photos: saved.photos.length });
      await persist();
      console.log(`Verified ${saved.id}: ${saved.photos.length} photos`);
    }
    console.log(
      `Complete: ${journal.saved.length} cases, ${journal.uploaded.length} images verified`,
    );
  }
} finally {
  db.destroy();
  s3.destroy();
}
