import { DOORS } from "./config.js";

// → { year, byDay: Map<day, incident[]> }
export async function loadCalendar(url) {
  // revalidate via ETag: Pages caches for 10 min, new doors must show at once
  const res = await fetch(url, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${url}: HTTP ${res.status}`);

  const { year, incidents } = await res.json();
  if (!Number.isInteger(year) || !Array.isArray(incidents)) {
    throw new Error(`${url}: expected { year, incidents[] }`);
  }

  const byDay = new Map();
  for (const incident of incidents) {
    if (incident.draft) continue; // unreviewed bot candidate
    const [y, m, d] = String(incident.date).split("-").map(Number);
    if (y !== year || m !== 12 || !(d >= 1 && d <= DOORS)) {
      console.warn("Skipping out-of-range incident", incident);
      continue;
    }
    if (!byDay.has(d)) byDay.set(d, []);
    byDay.get(d).push(incident);
  }

  return { year, byDay };
}
