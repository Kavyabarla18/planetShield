import { Pool } from "pg";
import { refresh } from "./weather.mjs";

export type Query = { lat?: string; lon?: string; q?: string; i?: string };
type Found = { name: string; admin1?: string; admin2?: string; latitude: number; longitude: number };
type Target = { latitude: number; longitude: number; label: string; notice?: string; options?: string[]; query?: string };

const HOME: Target = { latitude: 17.0005, longitude: 81.804, label: "Rajamahendravaram, Andhra Pradesh" };
const GEO = process.env.GEOCODE_URL ?? "https://geocoding-api.open-meteo.com/v1/search";
const label = (p: Found) => [...new Set([p.name, p.admin2, p.admin1].filter(Boolean))].join(", ");
let pool: Pool | undefined;

async function resolve({ lat, lon, q, i }: Query): Promise<Target> {
  const term = q?.trim().slice(0, 80);
  if (term) {
    try {
      const res = await fetch(`${GEO}?name=${encodeURIComponent(term)}&count=5&countryCode=IN`, { cache: "no-store", signal: AbortSignal.timeout(10000) });
      if (!res.ok) throw new Error();
      const found: Found[] = (await res.json()).results ?? [];
      const p = found[Number(i) || 0] ?? found[0];
      if (!p) return { ...HOME, notice: `No place found for “${term}”. Showing the default location.` };
      return { latitude: p.latitude, longitude: p.longitude, label: label(p), options: found.map(label), query: term };
    } catch {
      return { ...HOME, notice: "Place search is unavailable. Showing the default location." };
    }
  }
  if (lat && lon) {
    const y = Number(lat), x = Number(lon);
    if (y >= 6 && y <= 38 && x >= 68 && x <= 98) return { latitude: y, longitude: x, label: `Your location (${y.toFixed(2)}, ${x.toFixed(2)})` };
    return { ...HOME, notice: "Only locations in India are supported. Showing the default location." };
  }
  return HOME;
}

export async function getDashboard(query: Query) {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
  const db = (pool ??= new Pool({ connectionString: process.env.DATABASE_URL, max: 3 }));
  const target = await resolve(query);
  // Coordinates are rounded to about 1 km and are not linked to any user.
  const lat = Number(target.latitude.toFixed(2)), lon = Number(target.longitude.toFixed(2));
  const key = target.label === HOME.label ? HOME.label : `${lat},${lon}`;
  const id: number = (await db.query(`insert into locations (name, geom) values ($1, st_setsrid(st_makepoint($2,$3),4326)::geography)
    on conflict (name) do update set name=excluded.name returning id`, [key, lon, lat])).rows[0].id;

  const run = (await db.query("select ok, ran_at from fetch_runs where location_id=$1 order by id desc limit 1", [id])).rows[0];
  if (!run || Date.now() - run.ran_at.getTime() > (run.ok ? 60 : 5) * 60_000) {
    const client = await db.connect();
    try { await refresh(client, { id, lat, lon }); } finally { client.release(); }
  }

  const [now, days, warnings, last, good] = await Promise.all([
    db.query("select * from observations where location_id=$1 order by observed_at desc limit 1", [id]),
    db.query(`select *, to_char(forecast_date, 'Dy DD Mon') as day from forecasts where location_id=$1
      and forecast_date >= (now() at time zone 'Asia/Kolkata')::date order by forecast_date`, [id]),
    db.query("select * from official_warnings where location_id=$1 and expires_at > now() order by issued_at desc", [id]),
    db.query("select * from fetch_runs where location_id=$1 order by id desc limit 1", [id]),
    db.query("select url from fetch_runs where location_id=$1 and ok order by id desc limit 1", [id]),
  ]);
  const current = now.rows[0];
  return {
    ...target, current, days: days.rows, warnings: warnings.rows,
    failed: last.rows[0]?.ok === false ? last.rows[0] : null,
    sourceUrl: good.rows[0]?.url as string | undefined,
    stale: current ? Date.now() - current.fetched_at.getTime() > 3 * 3600_000 : false,
  };
}
