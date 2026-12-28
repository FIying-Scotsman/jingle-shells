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

// ---------- day 25: month in review ----------
export const WRAP_DAY = 25;
export const REST_DAY = 26; // box below day 25: anything reported from the 26th on
export const WRAP = {
  // modal quip; one picked per open
  quips: [
    "Risk register: full. Stocking: also full.",
    "Vulnerabilities: critical. Eggnog: also critical.",
    "Phishing emails: delivered. Presents: also delivered.",
    "Logs: full. Fridge: also full.",
    "Passwords: reused. Wrapping paper: also reused.",
    "Backups: untested. Christmas lights: also untested.",
    "Firewall: on fire. Yule log: also on fire.",
    "Credentials: leaked. Roof: also leaking.",
    "Budget: frozen. Pond: also frozen.",
    "Out of office: on. Fairy lights: also on.",
    "Ransom note: received. Thank-you notes: also received.",
    "Patch Tuesday: missed. Boxing Day sales: not missed.",
    "Uptime: questionable. Relatives' politics: also questionable.",
  ],
  // {n} incidents, {doors} doors with incidents, {top} top category, {topN} its count,
  // {late} incidents reported after the 25th (not in the other numbers)
  desk: "This month the CISO aged roughly a year. {n} incidents across {doors} doors, with {top} out in front on {topN}. The board asked for a one-slide summary; this is it. Next year's budget pitch writes itself.",
  sendoff: "Happy holidays, and a merry Christmas to those celebrating. Thanks for opening the doors with us. Check back next December: here's hoping it's a quieter one. Until then, the basics below still beat any New Year's resolution.",
  guidance: [
    { title: "NCSC (UK): Top tips for staying secure online", url: "https://www.ncsc.gov.uk/collection/top-tips-for-staying-secure-online", type: "primary" },
    { title: "NCSC (UK): Small organisations guide to cyber security", url: "https://www.ncsc.gov.uk/collection/small-organisations-guide-to-cyber-security", type: "primary" },
    { title: "NCSC (UK): Cyber Essentials", url: "https://www.ncsc.gov.uk/cyberessentials/overview", type: "primary" },
    { title: "CISA (US): Cybersecurity best practices", url: "https://www.cisa.gov/topics/cybersecurity-best-practices", type: "primary" },
    { title: "NCSC NZ (formerly CERT NZ): Own Your Online", url: "https://www.ownyouronline.govt.nz/", type: "primary" },
  ],
};
