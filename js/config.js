export const YEARS_URL = "data/years.json";
export const dataUrl = year => `data/calendar_${year}.json`;
export const DOORS = 24;
// archive tagline sign-offs; one picked per load
export const REVIEW_QUIPS = [
  "Hope you patched.",
  "Did you rotate your keys?",
  "Lessons learned: pending.",
  "Root cause: December.",
  "Post-incident review overdue.",
  "Turned it off and on again.",
  "Backups tested? Asking for a friend.",
  "Same CVEs, new year.",
  "MFA: still a good idea.",
  "Logs retained for festive purposes.",
  "No further action. Allegedly.",
  "Closed as won't fix.",
];

export const UPDATED_DAYS = 2; // "updated" badge lifetime: today + yesterday

// category key → glyph + label
export const CATEGORIES = {
  "data-breach":  { icon: "database-off",     label: "Data breach" },
  "vulnerability":{ icon: "bug",              label: "Vulnerability" },
  "outage":       { icon: "plug-connected-x", label: "Outage" },
  "ransomware":   { icon: "skull",            label: "Ransomware" },
  "phishing":     { icon: "fish-hook",        label: "Phishing" },
  "supply-chain": { icon: "link-off",         label: "Supply chain" },
  "other":        { icon: "alert-triangle",   label: "Incident" },
};

export const category = key => CATEGORIES[key] ?? CATEGORIES.other;

export const STATUSES = {
  confirmed: "Confirmed",
  reported: "Reported",
  investigating: "Investigating",
  claimed: "Unverified claim",
};

export const statusKey = key => (key in STATUSES ? key : "reported");

export const REF_TYPES = new Set(["primary", "press", "article"]);

// locked / quiet door glyphs, picked by day
export const FESTIVE_ICONS = [
  "christmas-tree", "gift", "star", "bell",
  "snowflake", "candle", "confetti", "sparkles",
];

export const festiveIcon = day => FESTIVE_ICONS[(day * 5) % FESTIVE_ICONS.length];
