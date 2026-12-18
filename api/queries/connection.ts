import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { env } from "../lib/env";
import * as schema from "@db/schema";
import * as relations from "@db/relations";

const fullSchema = { ...schema, ...relations };

let instance: ReturnType<typeof drizzle<typeof fullSchema>> | undefined;
let client: ReturnType<typeof postgres> | undefined;

export function getDb() {
  if (!instance) {
    client = postgres(env.databaseUrl, { max: 10 });
    instance = drizzle(client, { schema: fullSchema });
  }
  return instance;
}

export async function closeDb(): Promise<void> {
  await client?.end();
  client = undefined;
  instance = undefined;
}
