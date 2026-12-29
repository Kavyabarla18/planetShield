const API = process.env.OPEN_METEO_URL ?? "https://api.open-meteo.com/v1/forecast";
// Missing stays null (never 0). Impossible values reject the whole response.
function check(v, min, max) {
  if (v === null || v === undefined) return null;
  if (typeof v !== "number" || v < min || v > max) throw new Error(`Source sent an impossible value: ${v}`);
  return v;
}
export async function refresh(db, place) {
  const url = `${API}?latitude=${place.lat}&longitude=${place.lon}&timezone=Asia%2FKolkata&forecast_days=7` +
    "&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m" +
    "&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max";
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(20000), cache: "no-store" });
    if (!res.ok) throw new Error(`Source answered HTTP ${res.status}`);
    const { current: c, daily: d } = await res.json();
    if (!c?.time || !d?.time?.length) throw new Error("Source response is incomplete");
    await db.query("begin");
    await db.query(`insert into observations values ($1,$2,$3,$4,$5,$6,'Open-Meteo',now())
      on conflict (location_id, observed_at, source) do update set temperature_c=excluded.temperature_c,
      humidity_pct=excluded.humidity_pct, rain_mm=excluded.rain_mm, wind_kmh=excluded.wind_kmh, fetched_at=now()`,
      [place.id, `${c.time}+05:30`, check(c.temperature_2m, -60, 60), check(c.relative_humidity_2m, 0, 100),
        check(c.precipitation, 0, 500), check(c.wind_speed_10m, 0, 400)]);
    for (const [i, day] of d.time.entries()) {
      await db.query(`insert into forecasts values ($1,$2,$3,$4,$5,$6,'Open-Meteo',now())
        on conflict (location_id, forecast_date, source) do update set temp_max_c=excluded.temp_max_c,
        temp_min_c=excluded.temp_min_c, rain_mm=excluded.rain_mm, rain_chance_pct=excluded.rain_chance_pct, fetched_at=now()`,
        [place.id, day, check(d.temperature_2m_max?.[i], -60, 60), check(d.temperature_2m_min?.[i], -60, 60),
          check(d.precipitation_sum?.[i], 0, 2000), check(d.precipitation_probability_max?.[i], 0, 100)]);
    }
    await db.query("insert into fetch_runs (location_id, ok, url) values ($1, true, $2)", [place.id, url]);
    await db.query("commit");
    return null;
  } catch (error) {
    await db.query("rollback");
    await db.query("insert into fetch_runs (location_id, ok, url, error) values ($1, false, $2, $3)", [place.id, url, error.message]);
    return error.message;
  }
}
