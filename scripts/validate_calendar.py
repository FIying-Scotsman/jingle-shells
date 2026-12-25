#!/usr/bin/env python3
"""Validate data/calendar_<year>.json and data/years.json. Exit 1 on errors. Drafts may contain TODO; published entries may not."""
import json
import re
import sys
from datetime import date
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
YEARS = DATA / "years.json"

# keep in sync with js/config.js
CATEGORIES = {"data-breach", "vulnerability", "outage", "ransomware", "phishing", "supply-chain", "other"}
STATUSES = {"confirmed", "reported", "investigating", "claimed"}
REF_TYPES = {"primary", "press", "article"}
REQUIRED = ("date", "company", "headline", "title", "category", "status", "details")
LAST_DAY = 25  # 24 doors + the wrap-up
HEADLINE_MAX = 40
CVE_RE = re.compile(r"^CVE-\d{4}-\d{4,}$")


def check(incident, year):
    errors, warnings = [], []
    for key in REQUIRED:
        if not isinstance(incident.get(key), str) or not incident[key].strip():
            errors.append(f"missing {key}")

    try:
        d = date.fromisoformat(incident.get("date", ""))
        if not (d.year == year and d.month == 12 and 1 <= d.day <= LAST_DAY):
            errors.append(f"date {d} outside 1–{LAST_DAY} Dec {year}")
    except ValueError:
        errors.append(f"bad date {incident.get('date')!r}")

    if incident.get("category") not in CATEGORIES:
        errors.append(f"unknown category {incident.get('category')!r}")
    if incident.get("status") not in STATUSES:
        errors.append(f"unknown status {incident.get('status')!r}")
    added = str(incident.get("added", incident["date"]))
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", added) or added < str(incident["date"]):
        errors.append(f"bad added {added!r}: YYYY-MM-DD, on or after date")
    if "cve" in incident and not CVE_RE.match(str(incident["cve"])):
        errors.append(f"bad cve {incident['cve']!r}")

    refs = incident.get("references") or []
    if not refs:
        errors.append("no references")
    for ref in refs:
        if not str(ref.get("url", "")).startswith(("https://", "http://")):
            errors.append(f"bad reference url {ref.get('url')!r}")
        if ref.get("type") not in REF_TYPES:
            errors.append(f"unknown reference type {ref.get('type')!r}")

    if not incident.get("draft"):
        if "TODO" in json.dumps(incident):
            errors.append("published entry still contains TODO")
        if len(incident.get("headline", "")) > HEADLINE_MAX:
            warnings.append(f"headline over {HEADLINE_MAX} chars; may clip on the door")
    return errors, warnings


def check_file(path):
    cal = json.loads(path.read_text())
    if not isinstance(cal.get("year"), int) or not isinstance(cal.get("incidents"), list):
        print(f"{path.name}: expected {{ year, incidents[] }}")
        return False
    if path.name != f"calendar_{cal['year']}.json":
        print(f"{path.name}: year {cal['year']} doesn't match file name")
        return False

    failed = False
    drafts = 0
    for n, incident in enumerate(cal["incidents"]):
        label = f"{cal['year']} #{n} {incident.get('date', '?')} {incident.get('company', '?')}"
        errors, warnings = check(incident, cal["year"])
        drafts += bool(incident.get("draft"))
        for msg in errors:
            print(f"ERROR {label}: {msg}")
        for msg in warnings:
            print(f"WARN  {label}: {msg}")
        failed |= bool(errors)

    print(f"{path.name}: {len(cal['incidents'])} incidents, {drafts} drafts: {'FAIL' if failed else 'OK'}")
    return not failed


def main():
    files = sorted(DATA.glob("calendar_*.json"))
    ok = all([check_file(f) for f in files])  # list: report every file
    listed = json.loads(YEARS.read_text()).get("years", [])
    on_disk = [int(f.stem.split("_")[1]) for f in files]
    if sorted(listed) != on_disk:
        print(f"years.json lists {listed}, files exist for {on_disk}")
        ok = False
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
