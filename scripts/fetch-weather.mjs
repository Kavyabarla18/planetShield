import pg from "pg";
try { process.loadEnvFile(".env.local"); } catch {}
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
const { refresh } = await import("../lib/weather.mjs");
const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
await db.connect();
const { rows } = await db.query("select id, name, st_y(geom::geometry) lat, st_x(geom::geometry) lon from locations");
for (const place of rows) {
  const error = await refresh(db, place);
  console.log(error ? `FAILED: ${place.name}: ${error}` : `OK: ${place.name}`);
  if (error) process.exitCode = 1;
}
await db.end();
