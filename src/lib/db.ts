import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";

const globalForDb = globalThis as unknown as {
  db?: ReturnType<typeof drizzle>;
};

const databaseUrl = process.env.DATABASE_URL ?? "data/app.db";
const databasePath = path.isAbsolute(databaseUrl)
  ? databaseUrl
  : path.join(process.cwd(), databaseUrl);

if (!fs.existsSync(path.dirname(databasePath))) {
  fs.mkdirSync(path.dirname(databasePath), { recursive: true });
}

const sqlite = new Database(databasePath);

export const db = globalForDb.db ?? drizzle(sqlite);
globalForDb.db = db;
