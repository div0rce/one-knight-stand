import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";
import {
  isRemoteLibsqlUrl,
  requireAuthTokenIfRemote,
  requireDatabaseUrl,
} from "./db-url";

// PROD INVARIANT:
// - All production reads/writes go through Turso (libsql)
// - DATABASE_AUTH_TOKEN is mandatory
// - No runtime fallback to file SQLite is permitted
const url = requireDatabaseUrl();
requireAuthTokenIfRemote(url);
const isRemote = isRemoteLibsqlUrl(url);

const client = createClient(
  isRemote
    ? { url, authToken: process.env.DATABASE_AUTH_TOKEN }
    : { url },
);

export const db = drizzle(client, { schema });
