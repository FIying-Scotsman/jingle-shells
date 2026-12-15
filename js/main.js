import { DATA_URL, DOORS, UPDATED_DAYS } from "./config.js";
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
  const logged = [...byDay].reduce((n, [day, list]) => n + (day <= current ? list.length : 0), 0);
  $("#stat-incidents").textContent = pad2(logged);
  $("#stat-doors").textContent = `${pad2(Math.min(current, DOORS))}/${DOORS}`;
}

// HH:MM:SS to next door; reload at midnight to unlock it
function startCountdown(node, current) {
  if (current === 0) return void (node.textContent = "DEC 01");
  if (current >= DOORS) return void (node.textContent = "ALL OPEN");
  const tick = () => { node.textContent = hms(msUntilMidnight()); };
  tick();
  setInterval(tick, 1000);
  setTimeout(() => location.reload(), msUntilMidnight() + 1000);
}

try {
  const { year, byDay } = await loadCalendar(DATA_URL);
  const today = getToday();
  const current = currentDay(year, today);
  // added after its door opened, and recently
  const isUpdate = inc => !!inc.added && inc.added > inc.date
    && daysBetween(parseDate(inc.added), today) < UPDATED_DAYS;
  const modal = createModal($("#incident"), year, isUpdate);

  const open = day => {
    if (day <= current && byDay.has(day)) modal.open(day, byDay.get(day));
  };

  document.querySelectorAll("[data-year]").forEach(n => { n.textContent = year; });
  renderGrid(grid, {
    byDay,
    current,
    daysUntil: day => daysBetween(today, new Date(year, 11, day)),
    isUpdate,
  }, open);
  renderStats(byDay, current);
  startCountdown($("#stat-next"), current);

  // #day-NN deep link
  const openFromHash = () => {
    const match = location.hash.match(/^#day-(\d{1,2})$/);
    if (match) open(Number(match[1]));
  };
  window.addEventListener("hashchange", openFromHash);
  openFromHash();
} catch (err) {
  console.error(err);
  grid.replaceChildren(el("li", { class: "grid__status", text: `ERR: failed to load ${DATA_URL}` }));
}
