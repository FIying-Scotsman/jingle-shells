import { YEARS_URL, dataUrl, DOORS, WRAP_DAY, REST_DAY, UPDATED_DAYS, REVIEW_QUIPS, CATEGORIES, category, statusKey } from "./config.js";
import { el, pad2 } from "./dom.js";
import { loadCalendar } from "./data.js";
import { renderGrid, renderLegend } from "./calendar.js";
import { createModal } from "./modal.js";
import { stringLights } from "./lights.js";
import { getToday, currentDay, daysBetween, parseDate, msUntilMidnight, hms } from "./clock.js";

const $ = sel => document.querySelector(sel);
const grid = $("#grid");

document.querySelectorAll(".lights").forEach(stringLights);
renderLegend($("#legend"));

function renderStats(byDay, current) {
  const logged = [...byDay].reduce((n, [day, list]) => n + (day <= current || current >= WRAP_DAY ? list.length : 0), 0);
  $("#stat-incidents").textContent = pad2(logged);
  $("#stat-doors").textContent = `${pad2(Math.min(current, DOORS))}/${DOORS}`;
}

// day 25 numbers: totals, busiest door, tally by category (most first)
// they cover 1-25 December; `rest` holds anything reported afterwards
function summarise(year, byDay, review) {
  const days = [...byDay].filter(([day]) => day <= WRAP_DAY);
  const all = days.flatMap(([, list]) => list);
  const rows = Object.keys(CATEGORIES).map(key => {
    const list = all.filter(i => category(i.category) === category(key));
    return { ...category(key), label: key === "other" ? "Other" : category(key).label, count: list.length,
      confirmed: list.filter(i => statusKey(i.status) === "confirmed").length };
  }).filter(r => r.count).sort((a, b) => b.count - a.count);
  const [busiest] = days.map(([day, list]) => ({ day, count: list.length }))
    .sort((a, b) => b.count - a.count || a.day - b.day);
  const late = byDay.get(WRAP_DAY) ?? []; // reported on day 25: shown inside the wrap-up
  const rest = byDay.get(REST_DAY) ?? [];
  const doors = [...byDay.keys()].filter(day => day <= DOORS).length;
  return { year, total: all.length, doors, busiest, top: rows[0], rows, late, rest, review };
}

// ?year=YYYY if listed, else the latest
async function pickYear() {
  const res = await fetch(YEARS_URL, { cache: "no-cache" });
  if (!res.ok) throw new Error(`${YEARS_URL}: HTTP ${res.status}`);
  const years = (await res.json()).years.sort((a, b) => b - a);
  const asked = Number(new URLSearchParams(location.search).get("year"));
  return { years, year: years.includes(asked) ? asked : years[0] };
}

// links keep other params (e.g. ?date) and drop the door hash
function renderYears(nav, years, year) {
  if (years.length < 2) return;
  const href = y => {
    const params = new URLSearchParams(location.search);
    y === years[0] ? params.delete("year") : params.set("year", y);
    return `?${params}`.replace(/\?$/, "") || location.pathname;
  };
  nav.replaceChildren(el("span", { class: "years__label", text: "year in review:" }),
    ...years.map(y => y === year
      ? el("span", { class: "years__link", "aria-current": "page", text: `[${y}]` })
      : el("a", { class: "years__link", href: href(y), text: y })));
  nav.hidden = false;
}

// HH:MM:SS to next door; reload at midnight to unlock it
function startCountdown(node, current, archived) {
  if (archived) return void (node.textContent = "ARCHIVED");
  if (current === 0) return void (node.textContent = "DEC 01");
  if (current >= DOORS) return void (node.textContent = "ALL OPEN");
  const tick = () => { node.textContent = hms(msUntilMidnight()); };
  tick();
  setInterval(tick, 1000);
  setTimeout(() => location.reload(), msUntilMidnight() + 1000);
}

let years, wanted; // wanted: read in catch
try {
  ({ years, year: wanted } = await pickYear());
  const { year, byDay, review } = await loadCalendar(dataUrl(wanted));
  const archived = year < years[0];
  renderYears($("#years"), years, year);
  const today = getToday();
  const current = currentDay(year, today);
  // added after its door opened, and recently
  const isUpdate = inc => !!inc.added && inc.added > inc.date
    && daysBetween(parseDate(inc.added), today) < UPDATED_DAYS;
  const modal = createModal($("#incident"), year, isUpdate);

  const summary = summarise(year, byDay, review);
  const open = day => {
    if (day === WRAP_DAY) { if (current >= WRAP_DAY) modal.summary(summary); }
    else if (day === REST_DAY) { if (current >= WRAP_DAY && summary.rest.length) modal.open(day, summary.rest); }
    else if (day <= current && byDay.has(day)) modal.open(day, byDay.get(day));
  };

  document.querySelectorAll("[data-year]").forEach(n => { n.textContent = year; });
  renderGrid(grid, {
    byDay,
    current,
    daysUntil: day => daysBetween(today, new Date(year, 11, day)),
    isUpdate,
    summary,
  }, open);
  renderStats(byDay, current);
  startCountdown($("#stat-next"), current, archived);
  if (archived) {
    const total = [...byDay.values()].reduce((n, list) => n + list.length, 0);
    const quip = REVIEW_QUIPS[Math.floor(Math.random() * REVIEW_QUIPS.length)];
    $(".tagline").textContent = `${year} in review: ${total} incidents. ${quip}`;
  }

  // #day-NN deep link
  const openFromHash = () => {
    const match = location.hash.match(/^#day-(\d{1,2})$/);
    if (match) open(Number(match[1]));
  };
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
} catch (err) {
  console.error(err);
  grid.replaceChildren(el("li", { class: "grid__status", text: `ERR: failed to load ${dataUrl(wanted ?? "?")}` }));
}
