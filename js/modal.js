import { el, icon, pad2 } from "./dom.js";
import { STATUSES, REF_TYPES, WRAP, WRAP_DAY, REST_DAY, DOORS, category, statusKey } from "./config.js";

// http(s) only
function safeUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

// Logo, falls back to category glyph on 404
function mark(incident) {
  const glyph = icon(category(incident.category).icon);
  if (!incident.logo) return el("div", { class: "incident__mark" }, glyph);
  const img = el("img", {
    src: incident.logo,
    alt: `${incident.company} logo`,
    onerror: () => img.replaceWith(glyph),
  });
  return el("div", { class: "incident__mark" }, img);
}

const section = (title, ...content) =>
  el("section", { class: "section" }, el("h3", { text: title }), ...content);

const reference = ref =>
  el("li", {},
    el("span", { class: "ref-type", text: `[${REF_TYPES.has(ref.type) ? ref.type : "article"}]` }),
    el("a", { href: ref.href, target: "_blank", rel: "noopener noreferrer" }, `${ref.title} ↗`));

function incidentView(incident) {
  const status = statusKey(incident.status);
  const refs = (incident.references ?? [])
    .map(ref => ({ ...ref, href: safeUrl(ref.url) }))
    .filter(ref => ref.href);
  const meta = [
    ["Category", category(incident.category).label],
    ["Reported", incident.reported ?? incident.date],
    ["CVE", incident.cve ?? "n/a"],
  ];

  return [
    el("header", { class: "incident__head" },
      mark(incident),
      el("div", { class: "incident__heading" },
        el("h2", { id: "modal-title", class: "incident__title", text: incident.title }),
        el("p", { class: "incident__company", text: incident.company })),
      el("span", { class: `stamp stamp--${status}`, text: STATUSES[status] })),
    incident.teaser && el("p", { class: "incident__quip", text: incident.teaser }),
    el("dl", { class: "meta" },
      meta.map(([k, v]) => el("div", {}, el("dt", { text: k }), el("dd", { text: v })))),
    incident.details && section("Summary", el("p", { text: incident.details })),
    incident.impact && section("Impact", el("p", { text: incident.impact })),
    incident.mitigations?.length && section("Mitigations",
      el("ul", {}, incident.mitigations.map(m => el("li", { text: m })))),
    refs.length && section("References", el("ul", { class: "refs" }, refs.map(reference))),
  ].filter(Boolean);
}

const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? "");
const pick = list => list[Math.floor(Math.random() * list.length)];

// summary: { year, total, doors, busiest, top, rows: [{ label, icon, count, confirmed }], late, rest, review }
// review (from the calendar file): { desk: [paragraph], list: [{ title, text }] }
function summaryView(s) {
  const refs = WRAP.guidance.map(ref => ({ ...ref, href: safeUrl(ref.url) })).filter(ref => ref.href);
  const busiest = s.busiest ? `Day ${pad2(s.busiest.day)} (${s.busiest.count})` : "n/a";
  return [
    el("header", { class: "incident__head" },
      el("div", { class: "incident__mark" }, icon("christmas-tree")),
      el("div", { class: "incident__heading" },
        el("h2", { id: "modal-title", class: "incident__title", text: "Happy holidays" }),
        el("p", { class: "incident__company", text: `December ${s.year}: month in review` })),
      el("span", { class: "stamp stamp--confirmed", text: "Closed" })),
    el("p", { class: "incident__quip", text: pick(WRAP.quips) }),
    el("dl", { class: "meta" },
      [["Incidents", s.total], ["Doors hit", `${s.doors}/${DOORS}`], ["Busiest", busiest]]
        .map(([k, v]) => el("div", {}, el("dt", { text: k }), el("dd", { text: String(v) })))),
    section("From the CISO's desk", ...(s.review?.desk ?? [WRAP.desk]).map(text => el("p", { text: fill(text, {
      n: s.total, doors: s.doors, top: s.top?.label.toLowerCase() ?? "nothing", topN: s.top?.count ?? 0, late: s.rest.length }) }))),
    s.review?.list?.length && section("Naughty and nice list", el("dl", { class: "awards" },
      s.review.list.map(a => el("div", {}, el("dt", { text: a.title }), el("dd", { text: a.text }))))),
    section("Breakdown",
      el("table", { class: "tally" },
        el("thead", {}, el("tr", {}, ["Category", "Incidents", "Confirmed"].map(h => el("th", { scope: "col", text: h })))),
        el("tbody", {}, s.rows.map(r => el("tr", {},
          el("th", { scope: "row" }, icon(r.icon), r.label),
          el("td", { text: String(r.count) }),
          el("td", { text: String(r.confirmed) })))),
        el("tfoot", {}, el("tr", {},
          el("th", { scope: "row", text: "Total" }),
          el("td", { text: String(s.total) }),
          el("td", { text: String(s.rows.reduce((n, r) => n + r.confirmed, 0)) }))))),
    section("Season's greetings", el("p", { text: WRAP.sendoff })),
    section("Cyber hygiene, from the experts", el("ul", { class: "refs" }, refs.map(reference))),
  ].filter(Boolean);
}

// <dialog> wrapper: tabs per incident, #day-NN deep link
export function createModal(dialog, year, isUpdate = () => false) {
  const part = name => dialog.querySelector(`[data-part="${name}"]`);
  const bar = part("id");
  const tabs = part("tabs");
  const body = part("body");
  let day = 0;
  let incidents = [];
  let summaryData = null; // day 25: first tab is the wrap-up, incidents follow

  function select(index, focus = false) {
    const inc = incidents[index - (summaryData ? 1 : 0)]; // undefined = the wrap-up tab
    bar.textContent = inc
      ? `✦ JS-${year}-12${pad2(day)}-${incidents.indexOf(inc) + 1} · TLP:CLEAR · ${day === REST_DAY ? "AFTER CHRISTMAS" : `DAY ${pad2(day)}`}`
      : `✦ JS-${year}-12${WRAP_DAY} · TLP:CLEAR · MONTH IN REVIEW`;
    [...tabs.children].forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      if (focus && i === index) tab.focus();
    });
    tabs.children[index]?.scrollIntoView({ block: "nearest", inline: "nearest" });
    body.replaceChildren(...(inc ? incidentView(inc) : summaryView(summaryData)));
    body.scrollTop = 0;
  }

  tabs.addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const current = [...tabs.children].findIndex(t => t.getAttribute("aria-selected") === "true");
    select((current + step + tabs.children.length) % tabs.children.length, true);
  });

  // vertical wheel → horizontal scroll (scrollbar is hidden)
  tabs.addEventListener("wheel", e => {
    if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || tabs.scrollWidth <= tabs.clientWidth) return;
    e.preventDefault();
    tabs.scrollLeft += e.deltaY;
  }, { passive: false });

  // Backdrop click: target is the <dialog> itself
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => history.replaceState(null, "", location.pathname + location.search));

  const tab = (index, ...content) =>
    el("button", { type: "button", role: "tab", class: "tab", onclick: () => select(index) }, ...content);

  function show(d, list, wrap = null) {
    day = d;
    incidents = list;
    summaryData = wrap;
    const offset = wrap ? 1 : 0;
    const items = list.map((inc, i) => tab(i + offset, icon(category(inc.category).icon), inc.company,
      isUpdate(inc) && el("span", { class: "tab__new", text: "new" })));
    if (wrap) items.unshift(tab(0, icon("christmas-tree"), "Month in review"));
    tabs.replaceChildren(...(items.length > 1 ? items : []));
    select(0);
    if (!dialog.open) dialog.showModal();
    history.replaceState(null, "", `#day-${pad2(d)}`);
  }

  return {
    open: (d, list) => show(d, list),
    summary: s => show(WRAP_DAY, s.late, s),
  };
}
