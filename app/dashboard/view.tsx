import type { getDashboard } from "@/lib/dashboard";
import Locate from "./locate";
import "./dashboard.css";

const when = (d: Date) => d.toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) + " IST";
const show = (v: number | null, unit: string) => (v === null ? "No data" : `${v} ${unit}`);

export default function View({ data }: { data: Awaited<ReturnType<typeof getDashboard>> }) {
  const { current: c, days, warnings, failed, options, query } = data;
  const peak = Math.max(10, ...days.map((d) => d.rain_mm ?? 0));
  const status = !c ? "No data" : failed ? "Update failed" : data.stale ? "Old data" : "Up to date";
  return (
    <div className="dash">
      <div className="head">
        <div>
          <p className="crumb">Dashboard / Weather</p>
          <h1>{data.label}</h1>
        </div>
        <span className={status === "Up to date" ? "badge ok" : "badge"}>{status}</span>
      </div>
      <div className="tools">
        <form action="/dashboard">
          <input name="q" required maxLength={80} placeholder="Search town or district in India" aria-label="Search place" defaultValue={query} />
          <button>Search</button>
        </form>
        <Locate />
      </div>
      {options && options.length > 1 && <p className="more">Other matches: {options.map((o, i) => (
        <a key={i} href={`/dashboard?q=${encodeURIComponent(query!)}&i=${i}`}>{o}</a>))}</p>}
      {data.notice && <p role="alert" className="note">{data.notice}</p>}
      {failed && <p role="alert" className="note">Last update failed ({when(failed.ran_at)}): {failed.error}</p>}
      {data.stale && <p role="alert" className="note">This data is more than 3 hours old.</p>}

      <dl className="kpis">
        {([["Temperature", c?.temperature_c, "°C"], ["Humidity", c?.humidity_pct, "%"], ["Rain, last 15 min", c?.rain_mm, "mm"], ["Wind", c?.wind_kmh, "km/h"]] as const)
          .map(([name, value, unit]) => <div key={name} className="card"><dt>{name}</dt><dd>{show(value ?? null, unit)}</dd></div>)}
      </dl>

      <div className="cols">
        <div>
          <section className="card">
            <h2>Forecast rainfall (mm)</h2>
            <div className="bars">{days.map((d) => (
              <div key={d.day}><span>{d.rain_mm ?? "–"}</span><i style={{ height: `${((d.rain_mm ?? 0) / peak) * 6}rem` }} /><small>{d.day.slice(0, 6)}</small></div>
            ))}</div>
          </section>
          <section className="card scroll">
            <h2>Daily forecast</h2>
            {days.length ? <table>
              <thead><tr><th>Day</th><th>High</th><th>Low</th><th>Rain</th><th>Chance</th></tr></thead>
              <tbody>{days.map((d) => <tr key={d.day}><th>{d.day}</th><td>{show(d.temp_max_c, "°C")}</td><td>{show(d.temp_min_c, "°C")}</td><td>{show(d.rain_mm, "mm")}</td><td>{show(d.rain_chance_pct, "%")}</td></tr>)}</tbody>
            </table> : <p>No forecast data.</p>}
          </section>
        </div>
        <aside>
          <section className="card">
            <h2>Official warnings</h2>
            {warnings.length ? warnings.map((w) => <p key={w.id}><strong>{w.headline}</strong> ({w.source})</p>)
              : <p>Not connected yet. This does <strong>not</strong> mean it is safe. Check <a href="https://mausam.imd.gov.in">IMD</a>.</p>}
          </section>
          <section className="card"><h2>Environmental risk overview</h2><p>Not yet available.</p></section>
          <section className="card">
            <h2>Data source</h2>
            <p><a href="https://open-meteo.com/">Open-Meteo.com</a> (CC BY 4.0). Model estimates, not station readings.</p>
            {c && <p>Valid {when(c.observed_at)}<br />Fetched {when(c.fetched_at)}</p>}
            {data.sourceUrl && <a href={data.sourceUrl}>Compare with the source</a>}
          </section>
        </aside>
      </div>
    </div>
  );
}
