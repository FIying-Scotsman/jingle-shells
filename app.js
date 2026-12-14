
const grid = document.getElementById("calendarGrid");
const backdrop = document.getElementById("modalBackdrop");
const closeButton = document.getElementById("modalClose");

const calendarYear = 2026;
let calendarData = [];
let previousFocus = null;

const today = new Date();

const categories = {
  "data-breach": { icon: "🗃️", label: "Data breach" },
  "ransomware": { icon: "💀", label: "Ransomware" },
  "vulnerability": { icon: "🐛", label: "Vulnerability" },
  "supply-chain": { icon: "🔗", label: "Supply chain" },
  "outage": { icon: "💥", label: "Service outage" },
  "phishing": { icon: "🎣", label: "Phishing" },
  "other": { icon: "🎁", label: "Cyber incident" }
};

const localToday = () => new Date(
  today.getFullYear(),
  today.getMonth(),
  today.getDate()
);

function incidentsFor(day) {
  return calendarData.filter(item => item.day === day);
}

function dateIsToday(day) {
  return today.getFullYear() === calendarYear &&
    today.getMonth() === 11 &&
    today.getDate() === day;
}

function renderCalendar() {
  grid.innerHTML = "";

  const now = localToday();

  for (let day = 1; day <= 24; day++) {
    const date = new Date(calendarYear, 11, day);
    const locked = date > now;
    const isToday = dateIsToday(day);
    const incidents = incidentsFor(day);

    const door = document.createElement("button");
    door.type = "button";
    door.className = "door";

    if (locked) {
      door.classList.add("locked");
      door.disabled = true;
    } else if (isToday) {
      door.classList.add("today");
    } else {
      door.classList.add("opened");
    }

    const number = document.createElement("span");
    number.className = "door-number";
    number.textContent = String(day).padStart(2, "0");

    const decoration = document.createElement("span");
    decoration.className = "door-holly";
    decoration.textContent = "❧";

    const preview = document.createElement("div");
    preview.className = "door-logos";

    if (!locked) {
      incidents.slice(0, 2).forEach(incident => {
        const logo = document.createElement("img");
        logo.src = incident.logo || "";
        logo.alt = incident.company || "";
        logo.title = incident.company || "";
        logo.loading = "lazy";

        if (!incident.logo) {
          logo.remove();
        } else {
          logo.onerror = () => logo.remove();
          preview.appendChild(logo);
        }
      });
    }

    const icon = document.createElement("span");
    icon.className = "door-icon";

    const first = incidents[0];
    icon.textContent = locked
      ? "❄"
      : first
        ? (categories[first.category]?.icon || "🎁")
        : "🎁";

    const label = document.createElement("span");
    label.className = "door-label";

    if (locked) {
      label.textContent = "COMING SOON";
    } else if (incidents.length > 1) {
      label.textContent = `${incidents.length} INCIDENTS`;
    } else if (incidents.length === 1) {
      label.textContent = incidents[0].company;
    } else {
      label.textContent = "NO NEWS";
    }

    if (incidents.length > 2 && !locked) {
      const count = document.createElement("span");
      count.className = "door-count";
      count.textContent = `+${incidents.length - 2}`;
      preview.appendChild(count);
    }

    door.append(
      number,
      decoration,
      preview,
      icon,
      label
    );

    if (!locked) {
      door.setAttribute(
        "aria-label",
        `Open day ${day}, ${incidents.length} incidents`
      );

      door.addEventListener("click", () => {
        openIncident(day, door);
      });
    } else {
      door.setAttribute("aria-label", `Day ${day}, locked`);
    }

    grid.appendChild(door);
  }

  updateCountdown();
}

function updateCountdown() {
  const now = localToday();
  const number = document.getElementById("daysRemaining");
  const label = document.getElementById("todayLabel");

  if (now.getFullYear() < calendarYear ||
      (now.getFullYear() === calendarYear && now.getMonth() < 11)) {
    number.textContent = "24";
    label.textContent = "Coming December 2026";
  } else if (now.getFullYear() > calendarYear ||
             now.getMonth() > 11) {
    number.textContent = "24";
    label.textContent = "Calendar complete!";
  } else {
    number.textContent = Math.max(0, 25 - now.getDate());
    label.textContent = now.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric"
    });
  }
}

function createIncidentCard(incident) {
  const card = document.createElement("article");
  card.className = "incident-card";

  const heading = document.createElement("div");
  heading.className = "incident-card-heading";

  const logoArea = document.createElement("div");
  logoArea.className = "incident-logo";

  if (incident.logo) {
    const img = document.createElement("img");
    img.src = incident.logo;
    img.alt = incident.company;
    img.onerror = () => {
      img.replaceWith(document.createTextNode("🎄"));
    };
    logoArea.appendChild(img);
  } else {
    logoArea.textContent = "🎄";
  }

  const meta = document.createElement("div");
  meta.className = "incident-meta";

  const company = document.createElement("strong");
  company.textContent = incident.company;

  const category = document.createElement("span");
  const categoryData = categories[incident.category] || categories.other;

  category.className = `category-tag ${incident.category || "other"}`;
  category.textContent = `${categoryData.icon} ${categoryData.label}`;

  meta.append(company, category);
  heading.append(logoArea, meta);

  const title = document.createElement("h3");
  title.textContent = incident.title;

  const teaser = document.createElement("p");
  teaser.className = "incident-teaser";
  teaser.textContent = incident.teaser || "";

  const details = document.createElement("p");
  details.className = "incident-details";
  details.textContent = incident.details || "";

  const status = document.createElement("span");
  status.className = `status-tag ${incident.status || "reported"}`;
  status.textContent = {
    confirmed: "Confirmed",
    reported: "Reported",
    investigating: "Under investigation",
    claimed: "Unverified claim"
  }[incident.status] || "Reported";

  const impact = document.createElement("div");
  impact.className = "incident-impact";

  const impactHeading = document.createElement("strong");
  impactHeading.textContent = "THE DAMAGE";

  const impactText = document.createElement("p");
  impactText.textContent = incident.impact || "Impact not yet established.";

  impact.append(impactHeading, impactText);

  card.append(
    heading,
    status,
    title,
    teaser,
    details,
    impact
  );

  if (incident.lessons?.length) {
    const lessonsHeading = document.createElement("h4");
    lessonsHeading.textContent = "LESSONS FOR SANTA";

    const list = document.createElement("ul");

    incident.lessons.forEach(item => {
      const li = document.createElement("li");
      li.textContent = item;
      list.appendChild(li);
    });

    card.append(lessonsHeading, list);
  }

  const references = document.createElement("div");
  references.className = "references";

  const referencesHeading = document.createElement("h4");
  referencesHeading.textContent = "THE RECEIPTS";

  references.appendChild(referencesHeading);

  (incident.references || []).forEach(ref => {
    try {
      const url = new URL(ref.url);

      if (!["http:", "https:"].includes(url.protocol)) return;

      const link = document.createElement("a");
      link.href = url.href;
      link.textContent = `↗ ${ref.title}`;
      link.target = "_blank";
      link.rel = "noopener noreferrer";

      references.appendChild(link);
    } catch {
      // Ignore invalid reference URLs.
    }
  });

  card.appendChild(references);

  return card;
}

function openIncident(day, trigger) {
  previousFocus = trigger;

  const incidents = incidentsFor(day);
  const container = document.getElementById("modalIncidents");

  document.getElementById("modalDay").textContent =
    `DAY ${String(day).padStart(2, "0")} · DECEMBER ${calendarYear}`;

  document.getElementById("modalTitle").textContent =
    incidents.length
      ? `${incidents.length} festive disaster${incidents.length > 1 ? "s" : ""}`
      : "A rare quiet day...";

  document.getElementById("modalTeaser").textContent =
    incidents.length
      ? "Unwrap today's cybersecurity headlines."
      : "No incidents in the calendar for this date. Santa's servers survived.";

  container.replaceChildren();

  incidents.forEach(incident => {
    container.appendChild(createIncidentCard(incident));
  });

  backdrop.classList.add("active");
  backdrop.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  closeButton.focus();
}

function closeModal() {
  backdrop.classList.remove("active");
  backdrop.setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";

  previousFocus?.focus();
}

closeButton.addEventListener("click", closeModal);

backdrop.addEventListener("click", event => {
  if (event.target === backdrop) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && backdrop.classList.contains("active")) {
    closeModal();
  }
});

async function initialise() {
  try {
    const response = await fetch("calendar.json");

    if (!response.ok) {
      throw new Error("Calendar file unavailable");
    }

    const data = await response.json();

    if (data.year !== calendarYear || !Array.isArray(data.days)) {
      throw new Error("Invalid calendar data");
    }

    calendarData = data.days;
    renderCalendar();

  } catch (error) {
    console.error(error);
    grid.textContent = "Unable to load the calendar. Check calendar.json.";
  }
}

initialise();
