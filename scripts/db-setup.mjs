import { readFileSync } from "node:fs";
import pg from "pg";
try { process.loadEnvFile(".env.local"); } catch {}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
try {
  await db.query(readFileSync(new URL("../db/schema.sql", import.meta.url), "utf8"));
  console.log("OK: database is ready.");
} finally {
  await db.end();
}
