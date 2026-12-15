import { pad2 } from "./dom.js";

const DAY_MS = 86_400_000;

// Local midnight; ?date=YYYY-MM-DD overrides for testing
export function getToday(search = location.search) {
  const override = new URLSearchParams(search).get("date");
  if (/^\d{4}-\d{2}-\d{2}$/.test(override ?? "")) {
    const [y, m, d] = override.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

// 0 = pre-December, 1–24 = today's door, 25 = complete
export function currentDay(year, today) {
  const y = today.getFullYear();
  if (y < year || (y === year && today.getMonth() < 11)) return 0;
  if (y > year) return 25;
  return Math.min(today.getDate(), 25);
}

export const daysBetween = (from, to) => Math.round((to - from) / DAY_MS);

// "YYYY-MM-DD" → local midnight
export function parseDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function msUntilMidnight(now = new Date()) {
  const midnight = new Date(now);
  midnight.setHours(24, 0, 0, 0);
  return midnight - now;
}

export function hms(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return [s / 3600, (s % 3600) / 60, s % 60].map(n => pad2(Math.floor(n))).join(":");
}
