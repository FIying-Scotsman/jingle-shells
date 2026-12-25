import { el, icon } from "./dom.js";
import { DOORS, WRAP_DAY, CATEGORIES, STATUSES, category, statusKey, festiveIcon } from "./config.js";

const note = text => el("span", { class: "door__note", text });
const num = day => el("span", { class: "door__num", text: day });

// Closed present: future day
const lockedDoor = (day, daysLeft) =>
  el("div", { class: "door door--locked", "aria-label": `Day ${day}, locked` },
    num(day), icon(festiveIcon(day), "door__glyph"), note(`T-${daysLeft}d`));

// Past day, nothing logged
const quietDoor = day =>
  el("div", { class: "door door--quiet", "aria-label": `Day ${day}, no incidents` },
    num(day), icon(festiveIcon(day), "door__glyph"), note("All quiet"));

// Today, nothing logged yet
const pendingDoor = day =>
  el("div", { class: "door door--pending", "aria-label": `Day ${day}, no incidents yet` },
    num(day), icon("radar-2", "door__glyph"), note("Awaiting intel_"));

// Opened ticket; first incident is the cover
function ticketDoor(day, incidents, isUpdate, onOpen) {
  const [cover] = incidents;
  const updated = incidents.some(isUpdate);
  return el("button", {
      type: "button",
      class: "door door--ticket",
      title: cover.headline,
      "aria-label": `Day ${day}${updated ? " (updated)" : ""}: ${incidents.map(i => i.company).join(", ")}`,
      onclick: () => onOpen(day),
    },
    el("span", { class: "ticket__top" },
      num(day),
      incidents.length > 1 && el("span", { class: "ticket__count", text: `×${incidents.length}` }),
      icon(category(cover.category).icon, "door__glyph")),
    el("span", { class: "ticket__status" },
      STATUSES[statusKey(cover.status)],
      updated && el("span", { class: "ticket__updated", text: "updated" })),
    el("span", { class: "ticket__headline", text: cover.headline ?? cover.title }),
    el("span", { class: "ticket__company", text: cover.company }));
}

// Day 25: full-width wrap-up; opens once every door has
function wrapDoor(summary, cal, onOpen) {
  const open = cal.current >= WRAP_DAY;
  const kids = [
    num(WRAP_DAY),
    icon("christmas-tree", "door__glyph"),
    el("span", { class: "wrap__title", text: "Happy holidays" }),
    el("span", { class: "wrap__line", text: open
      ? [`${summary.total} incidents`, `${summary.doors}/${DOORS} doors`, `top: ${summary.top?.label ?? "n/a"}`,
        summary.late.length && `${summary.late.length} late deliveries`].filter(Boolean).join(" · ")
      : `Month in review unlocks T-${cal.daysUntil(WRAP_DAY)}d` }),
  ];
  return open
    ? el("button", { type: "button", class: "door door--ticket door--wrap", "aria-label": `Day ${WRAP_DAY}: month in review`,
        onclick: () => onOpen(WRAP_DAY) }, ...kids)
    : el("div", { class: "door door--wrap door--locked", "aria-label": `Day ${WRAP_DAY}, locked` }, ...kids);
}

// cal: { byDay, current, daysUntil(day), isUpdate(incident), summary }
export function renderGrid(grid, cal, onOpen) {
  const doors = Array.from({ length: DOORS }, (_, i) => {
    const day = i + 1;
    const incidents = cal.byDay.get(day) ?? [];
    let door;

    if (day > cal.current) door = lockedDoor(day, cal.daysUntil(day));
    else if (incidents.length) door = ticketDoor(day, incidents, cal.isUpdate, onOpen);
    else door = day === cal.current ? pendingDoor(day) : quietDoor(day);

    if (day === cal.current) door.classList.add("door--today");
    return el("li", {}, door);
  });

  doors.push(el("li", { class: "grid__wrap" }, wrapDoor(cal.summary, cal, onOpen)));
  grid.replaceChildren(...doors);
}

export function renderLegend(list) {
  list.replaceChildren(...Object.entries(CATEGORIES)
    .filter(([key]) => key !== "other")
    .map(([, { icon: glyph, label }]) => el("li", {}, icon(glyph), label)));
}
