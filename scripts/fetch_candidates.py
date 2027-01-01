#!/usr/bin/env python3
"""Append recent incident news to data/calendar_<year>.json as draft entries for review.

Sources: RSS/Atom feeds, Google News search RSS, CISA KEV, HIBP (scripts/sources.json).
Stdlib only. Drafts ("draft": true) are hidden by the site until reviewed.
"""
import argparse
import html
import json
import re
import sys
import urllib.request
from datetime import date, datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit
from xml.etree import ElementTree as ET
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
YEARS = DATA / "years.json"  # site's list of calendars
SEEN = DATA / "seen_urls.txt"  # every link the bot has suggested; reviewed or dropped, never again
SOURCES = ROOT / "scripts" / "sources.json"
TZ = ZoneInfo("Europe/London")
USER_AGENT = "jingle-shells-candidates/1.0"
LAST_DAY = 25  # 24 doors + the wrap-up; later reports are filed here
JANUARY_UNTIL = 8  # manual runs still add late reports to December's calendar up to this day
MAX_CANDIDATES = 40  # most-covered first; the rest are dropped
ATOM = "{http://www.w3.org/2005/Atom}"
TODO = "TODO"

INCLUDE = re.compile(
    r"breach|ransomware|cyber[- ]?attack|cyber incident|security incident|hack(?:ed|ers?)\b"
    r"|zero[- ]day|actively exploited|data leak|stolen data|extortion|CVE-\d{4}-\d+", re.I)
EXCLUDE = re.compile(
    r"webinar|podcast|how to|best \w+ for|sponsored|\bdeals?\b|week in review|roundup|digest"
    r"|\bwrites\b|opinion|what it means|explain|^(how|why|what)\b", re.I)
BOILERPLATE = re.compile(r"\s*The post .+ appeared first on .+$", re.I)

# first match wins; keys mirror js/config.js
CATEGORY_RULES = [
    ("ransomware", r"ransomware|extortion"),
    ("vulnerability", r"CVE-\d|zero[- ]day|vulnerab|exploit|patch"),
    ("phishing", r"phish"),
    ("supply-chain", r"supply[- ]chain|third[- ]party|vendor|provider"),
    ("outage", r"outage|offline|disrupt"),
    ("data-breach", r"breach|leak|exposed|stolen|accessed"),
]

CVE_RE = re.compile(r"CVE-\d{4}-\d{4,}", re.I)
TAG_RE = re.compile(r"<[^>]+>")
WORD_RE = re.compile(r"[a-z0-9]{3,}")
STOPWORDS = set("""
    the and for with from after over into says said new latest hit hits suspected confirms confirmed
    reports report cyber attack attacks cyberattack breach breaches data hack hacked hackers
    ransomware incident security customer customers users people million affects affected exposed
    stolen leak servers flaw flaws exploited exploit zero day vulnerability patch warns warned
    """.split())
FOLLOW_UP_DAYS = 7  # skip stories naming a company already in the calendar this recently
MAX_REFS = 5  # per candidate; direct outlet links preferred over Google News redirects
SUMMARY_REFS = 3
# capitalised words too common to identify a story on their own
GENERIC_NAMES = set("""
    british britain government police international national european europe global world
    russia russian china chinese iran north korea microsoft google apple amazon state states
    federal minister leader new major cve breaking exploited
    """.split())


# ---------- helpers ----------

def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(req, timeout=20) as res:
        return res.read()


def clean(text, limit=None):
    text = " ".join(html.unescape(TAG_RE.sub(" ", text or "")).split())
    text = BOILERPLATE.sub("", text)
    return text[: limit - 1] + "…" if limit and len(text) > limit else text


def parse_date(raw):
    if not raw:
        return None
    try:
        dt = parsedate_to_datetime(raw)
    except (TypeError, ValueError):
        try:
            dt = datetime.fromisoformat(raw.strip().replace("Z", "+00:00"))
        except ValueError:
            return None
    return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)


def norm_url(url):
    p = urlsplit(url.strip())
    return urlunsplit((p.scheme.lower(), p.netloc.lower(), p.path.rstrip("/"), "", ""))


def words(title):
    return set(WORD_RE.findall(title.lower())) - STOPWORDS


def guess_category(title, details=""):
    for text in (title, details):  # title wins over body text
        key = next((k for k, rx in CATEGORY_RULES if re.search(rx, text, re.I)), None)
        if key:
            return key
    return "other"


def calendar_year(today):
    """Year of the calendar a run adds to, or None when there is nothing to do."""
    if today.month == 12:
        return today.year
    if today.month == 1 and today.day <= JANUARY_UNTIL:
        return today.year - 1
    return None


def in_calendar(day, year):
    return day.year == year and day.month == 12 and 1 <= day.day <= LAST_DAY


def draft(day, title, details, ref_title, url, ref_type="press", **extra):
    entry = {
        "draft": True,
        "date": day.isoformat(),
        "company": TODO,
        "headline": TODO,
        "title": title,
        "category": guess_category(title, details),
        "status": "reported",
        "teaser": TODO,
        "details": details or TODO,
        "impact": TODO,
        "mitigations": [],
        "references": [{"title": ref_title, "url": url, "type": ref_type}],
    }
    cve = CVE_RE.search(f"{title} {details}")
    if cve:
        entry["cve"] = cve.group(0).upper()
    entry.update(extra)
    return entry


# ---------- sources ----------

def from_feed(name, url, since):
    root = ET.fromstring(fetch(url))
    items = []
    for it in root.iter("item"):  # RSS 2.0
        items.append((it.findtext("title"), it.findtext("link"), it.findtext("description"),
                      it.findtext("pubDate"), it.findtext("source") or name))
    for it in root.iter(f"{ATOM}entry"):
        link = it.find(f"{ATOM}link")
        items.append((it.findtext(f"{ATOM}title"), link.get("href") if link is not None else None,
                      it.findtext(f"{ATOM}summary"),
                      it.findtext(f"{ATOM}published") or it.findtext(f"{ATOM}updated"), name))

    out = []
    for title, link, summary, published, outlet in items:
        when = parse_date(published)
        title = clean(title) or clean(summary, 140)  # Mastodon posts have no title
        if not (title and link and when) or when < since:
            continue
        if name == "Google News":  # "Headline - Outlet"
            title = re.sub(rf"\s+-\s+{re.escape(outlet)}$", "", title)
        if not INCLUDE.search(title) or EXCLUDE.search(title):
            continue
        day = when.astimezone(TZ).date()
        out.append(draft(day, title, clean(summary, 400),
                         f"{outlet} – {day:%-d %B %Y}", link.strip()))
    return out


CLAIM_RE = re.compile(r"(.+?) has just published a new victim\s*:\s*(.+)$")
SOCIAL = ("ransomware.live", "Mastodon")  # ref title prefixes: corroborate only, never a candidate alone


# leak-site claims: kept only to corroborate a news candidate (see dedupe)
def from_ransomware_live(url, since):
    out = []
    for it in ET.fromstring(fetch(url)).iter("item"):
        when = parse_date(it.findtext("pubDate"))
        m = CLAIM_RE.search(clean(it.findtext("title")))
        if not (m and when) or when < since:
            continue
        gang, victim = m.group(1).split()[-1], m.group(2).strip()
        day = when.astimezone(TZ).date()
        out.append(draft(day, f"{victim} claimed by {gang} ransomware", clean(it.findtext("description"), 400),
                         f"ransomware.live – claimed by {gang}, {day:%-d %B %Y}", it.findtext("link").strip(),
                         ref_type="article", category="ransomware", status="claimed", company=victim))
    return out


def from_kev(url, since):
    out = []
    for v in json.loads(fetch(url)).get("vulnerabilities", []):
        day = date.fromisoformat(v["dateAdded"])
        if day < since.astimezone(TZ).date():
            continue
        cve = v["cveID"]
        out.append(draft(
            day,
            f"{v['vendorProject']} {v['product']}: {v['vulnerabilityName']}",
            clean(v.get("shortDescription"), 400),
            f"NVD – {cve}", f"https://nvd.nist.gov/vuln/detail/{cve}", "primary",
            company=f"{v['vendorProject']} {v['product']}",
            category="vulnerability", status="confirmed", cve=cve))
    return out


def from_hibp(url, since):
    out = []
    for b in json.loads(fetch(url)):
        added = parse_date(b.get("AddedDate"))
        if not added or added < since:
            continue
        day = added.astimezone(TZ).date()
        details = clean(f"{b['PwnCount']:,} accounts added to Have I Been Pwned. "
                        f"Data: {', '.join(b.get('DataClasses', []))}. {b.get('Description', '')}", 400)
        out.append(draft(
            day, f"{b['Title']} breach added to Have I Been Pwned", details,
            "Have I Been Pwned", f"https://haveibeenpwned.com/PwnedWebsites#{b['Name']}", "article",
            company=b["Title"], category="data-breach"))
    return out


# ---------- pipeline ----------

# dropped from company names so headlines still match ("Akira ransomware gang" → "akira")
COMPANY_FILLER = set("""
ransomware gang group inc ltd plc llp the us uk eu federal agencies administration
government sector energy cyber unit sanctions wordpress
""".split())


def recent_companies(calendar, today):
    """Lower-case company names from the last FOLLOW_UP_DAYS (by date or late addition)."""
    names = set()
    for i in calendar:
        latest = max(i["date"], i.get("added", i["date"]))
        if i.get("draft") or (today - date.fromisoformat(latest)).days > FOLLOW_UP_DAYS:
            continue
        # "RadNet / DeepHealth", "Ryanair (APEXX)", "B&Q, Wickes and Travis Perkins" → each part
        for part in re.split(r"[/(),]| and ", i["company"]):
            name = part.strip().lower()
            core = " ".join(w for w in name.split() if w not in COMPANY_FILLER)
            names |= {n for n in (name, core) if len(n) >= 4 or (n and len(n) == len(name) >= 3)}
    return names


def names(title):
    return {w.lower() for w in re.findall(r"\b[A-Z][A-Za-z0-9]{2,}", title)} - STOPWORDS - GENERIC_NAMES


def days_apart(a, b):
    return abs((date.fromisoformat(a["date"]) - date.fromisoformat(b["date"])).days)


def is_social(c):
    return all(r["title"].startswith(SOCIAL) for r in c["references"])


def is_kev(c):
    return c["references"][0]["title"].startswith("NVD")


def same_story(a, b):
    if is_kev(a) or is_kev(b):  # KEV titles share boilerplate; only the CVE says they match
        return bool(a.get("cve")) and a.get("cve") == b.get("cve")
    shared = words(a["title"]) & words(b["title"])
    shared_names = names(a["title"]) & names(b["title"])
    if is_social(a) or is_social(b):  # posts are noisy: need a shared name and wording
        return len(shared) >= 2 and bool(shared_names)
    return len(shared) >= 2 or bool(shared_names)


def load_seen():
    return set(SEEN.read_text().split()) if SEEN.exists() else set()


def save_seen(seen):
    SEEN.write_text("\n".join(sorted(seen)) + "\n")


def dedupe(candidates, calendar, today, seen=frozenset()):
    known_urls = {norm_url(r["url"]) for i in calendar for r in i.get("references", [])}
    known_cves = {i["cve"] for i in calendar if i.get("cve")}
    companies = recent_companies(calendar, today)

    fresh = []
    for c in candidates:
        url = norm_url(c["references"][0]["url"])
        title = c["title"].lower().replace("’", "'")  # curly apostrophes vs company names
        if (url in known_urls or c.get("cve") in known_cves
                or any(re.search(rf"\b{re.escape(n)}\b", title) for n in companies)):
            continue
        known_urls.add(url)
        fresh.append(c)

    # same story from several outlets → one candidate, extra references
    kept = []
    for c in fresh:
        twin = next((k for k in kept if days_apart(k, c) <= 1 and same_story(k, c)
                     and (c["status"] != "claimed" or c["company"].lower() in k["title"].lower())), None)
        if twin:
            twin["references"].append(c["references"][0])
            twin["date"] = min(twin["date"], c["date"])  # first report wins
        else:
            kept.append(c)

    # drop claims and posts nothing in the news backs up, and stories with no new links
    kept = [c for c in kept if not is_social(c)
            and not all(norm_url(r["url"]) in seen for r in c["references"])]
    kept.sort(key=lambda c: len(c["references"]), reverse=True)  # most-covered first
    for c in kept:
        c["references"] = sorted(c["references"], key=lambda r: "news.google.com" in r["url"])[:MAX_REFS]
    return kept[:MAX_CANDIDATES]


def summary_md(candidates):
    lines = [
        f"{len(candidates)} incident candidates added to `data/calendar_{candidates[0]['date'][:4]}.json` as drafts.",
        "",
        'For each `"draft": true` entry: delete it, or check the facts against the source, '
        'fill the `TODO` fields and remove `"draft": true`.',
        "Validation fails while a published entry still contains `TODO`.",
        "",
    ]
    for day in sorted({c["date"] for c in candidates}):
        lines.append(f"### {day}")
        for c in (c for c in candidates if c["date"] == day):
            refs = " · ".join(f"[{r['title']}]({r['url']})" for r in c["references"][:SUMMARY_REFS])
            lines.append(f"- [ ] **{c['title']}** ({c['category']}): {refs}")
        lines.append("")
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--since-hours", type=int, default=26, help="look-back window (default 26)")
    ap.add_argument("--summary", type=Path, help="write PR body markdown here")
    ap.add_argument("--dry-run", action="store_true", help="print candidates, don't write")
    args = ap.parse_args()

    today = datetime.now(TZ).date()
    year = calendar_year(today)
    if year is None:  # the schedule stops on 24 December; manual runs carry on until early January
        print(f"{today} is outside 1 December to {JANUARY_UNTIL} January; nothing to do.")
        return 0
    calendar = DATA / f"calendar_{year}.json"
    cal = json.loads(calendar.read_text()) if calendar.exists() else {"year": year, "incidents": []}

    src = json.loads(SOURCES.read_text())
    since = datetime.now(timezone.utc) - timedelta(hours=args.since_hours)
    jobs = [(f["name"], lambda f=f: from_feed(f["name"], f["url"], since)) for f in src["feeds"]]
    jobs += [("CISA KEV", lambda: from_kev(src["kev"], since)),
             ("HIBP", lambda: from_hibp(src["hibp"], since)),
             ("ransomware.live", lambda: from_ransomware_live(src["ransomware_live"], since))]  # last: news stays the base when merged

    found = []
    for name, job in jobs:
        try:
            items = job()
            print(f"{name}: {len(items)}")
            found += items
        except Exception as err:  # one bad source shouldn't sink the run
            print(f"{name}: skipped ({err})", file=sys.stderr)

    for c in found:  # late reports land on the wrap-up; the reviewer decides if they belong
        last = f"{cal['year']}-12-{LAST_DAY}"
        if c["date"] > last:
            c["reported"], c["date"] = c["date"], last  # the site shows the real report date
    found = [c for c in found if in_calendar(date.fromisoformat(c["date"]), cal["year"])]
    seen = load_seen()
    candidates = dedupe(found, cal["incidents"], today, seen)
    print(f"{len(candidates)} new candidates")

    if args.dry_run:
        print(json.dumps(candidates, indent=2, ensure_ascii=False))
        return 0
    if not candidates:
        return 0

    for c in candidates:
        c["added"] = today.isoformat()  # drives the "updated" badge
        seen.update(norm_url(r["url"]) for r in c["references"])
    save_seen(seen)
    cal["incidents"] = sorted(cal["incidents"] + candidates, key=lambda i: i["date"])
    calendar.write_text(json.dumps(cal, indent=2, ensure_ascii=False) + "\n")
    years = json.loads(YEARS.read_text())
    if cal["year"] not in years["years"]:  # first run of a new year
        years["years"] = sorted(years["years"] + [cal["year"]])
        YEARS.write_text(json.dumps(years, indent=2) + "\n")
    if args.summary:
        args.summary.write_text(summary_md(candidates))
    return 0


if __name__ == "__main__":
    sys.exit(main())
