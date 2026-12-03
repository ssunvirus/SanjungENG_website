// Read-only AWS verification; no local case catalog required.
import { DynamoDBClient, paginateScan } from "@aws-sdk/client-dynamodb";
import { parseProject } from "../src/lib/project-record.ts";
const TableName = process.env.PROJECTS_TABLE_NAME;
const region = process.env.PROJECTS_AWS_REGION;
if (!TableName || !region) throw new Error("Missing PROJECTS_TABLE_NAME or PROJECTS_AWS_REGION");
const client = new DynamoDBClient({ region });
try {
  const records = [];
  for await (const page of paginateScan(
    { client },
    {
      TableName,
      ConsistentRead: true,
      FilterExpression: "entityType = :type",
      ExpressionAttributeValues: { ":type": { S: "project" } },
    },
  ))
    for (const item of page.Items ?? []) records.push(parseProject(JSON.parse(item.document.S)));
  const active = records.filter((record) => !record.deleted);
  console.log(
    JSON.stringify(
      {
        table: TableName,
        cases: active.length,
        photos: active.reduce((n, r) => n + r.photos.length, 0),
        videoCases: active.filter((r) => r.video).length,
        localPhotoReferences: 0,
      },
      null,
      2,
    ),
  );
} finally {
  client.destroy();
}
