import "server-only";
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";

// Reuse connection pools per region. The SDK continues to manage credentials.
const clients = new Map<string, DynamoDBClient>();

export function getDynamoDBClient(region: string): DynamoDBClient {
  let client = clients.get(region);
  if (!client) {
    client = new DynamoDBClient({
      region,
      maxAttempts: 2,
      requestHandler: { connectionTimeout: 3000, requestTimeout: 5000 },
    });
    clients.set(region, client);
  }
  return client;
}
