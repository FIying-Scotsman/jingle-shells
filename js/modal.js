import { el, icon, pad2 } from "./dom.js";
import { STATUSES, REF_TYPES, category, statusKey } from "./config.js";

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
    ["Reported", incident.date],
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

// <dialog> wrapper: tabs per incident, #day-NN deep link
export function createModal(dialog, year, isUpdate = () => false) {
  const part = name => dialog.querySelector(`[data-part="${name}"]`);
  const bar = part("id");
  const tabs = part("tabs");
  const body = part("body");
  let day = 0;
  let incidents = [];

  function select(index, focus = false) {
    bar.textContent = `✦ JS-${year}-12${pad2(day)}-${index + 1} · TLP:CLEAR · DAY ${pad2(day)}`;
    [...tabs.children].forEach((tab, i) => {
      tab.setAttribute("aria-selected", String(i === index));
      tab.tabIndex = i === index ? 0 : -1;
      if (focus && i === index) tab.focus();
    });
    body.replaceChildren(...incidentView(incidents[index]));
    body.scrollTop = 0;
  }

  tabs.addEventListener("keydown", e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const current = [...tabs.children].findIndex(t => t.getAttribute("aria-selected") === "true");
    select((current + step + incidents.length) % incidents.length, true);
  });

  // Backdrop click: target is the <dialog> itself
  dialog.addEventListener("click", e => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener("close", () => history.replaceState(null, "", location.pathname + location.search));

  return {
    open(d, list) {
      day = d;
      incidents = list;
      tabs.replaceChildren(...(list.length > 1
        ? list.map((inc, i) => el("button", {
            type: "button", role: "tab", class: "tab", onclick: () => select(i),
          }, icon(category(inc.category).icon), inc.company,
            isUpdate(inc) && el("span", { class: "tab__new", text: "new" })))
        : []));
      select(0);
      if (!dialog.open) dialog.showModal();
      history.replaceState(null, "", `#day-${pad2(d)}`);
    },
  };
}
