import { WRAP_DAY, REST_DAY } from "./config.js";

// → { year, byDay: Map<day, incident[]>, review? } (review: day 25 commentary)
// incidents reported after the 25th are keyed under REST_DAY, newest first
export async function loadCalendar(url) {
  // revalidate via ETag: Pages caches for 10 min, new doors must show at once
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);

  const { year, incidents, review } = await res.json();
  if (!Number.isInteger(year) || !Array.isArray(incidents)) {
    throw new Error(`${url}: expected { year, incidents[] }`);
  }

  const byDay = new Map();
  for (const incident of incidents) {
    if (incident.draft) continue; // unreviewed bot candidate
    const [y, m, d] = String(incident.date).split("-").map(Number);
    if (y !== year || m !== 12 || !(d >= 1 && d <= WRAP_DAY)) {
      console.warn("Skipping out-of-range incident", incident);
      continue;
    }
    const day = (incident.reported ?? "") > `${year}-12-${WRAP_DAY}` ? REST_DAY : d;
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(incident);
  }
  byDay.get(REST_DAY)?.sort((a, b) => b.reported.localeCompare(a.reported));

  return { year, byDay, review };
}
