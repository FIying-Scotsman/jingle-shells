# jingle-shells

Cyber incident advent calendar. One door per day, 1–24 December; each door opens an advisory-style modal with the incident summary and sources.

**Live:** <https://fiying-scotsman.github.io/jingle-shells/>

## Run locally

ES modules + `fetch` need HTTP (not `file://`):

```bash
python3 -m http.server 8000
```

Then open <http://localhost:8000>.

Test a different date with `?date=YYYY-MM-DD`, e.g. `/?date=2026-12-24`. Deep link a door with `#day-09`.

## Publish (GitHub Pages)

Static site, relative paths, no build step.

1. Push `main`.
2. Repo **Settings → Pages → Build and deployment**: Source *Deploy from a branch*, branch `main`, folder `/ (root)`.
3. Live at `https://<user>.github.io/jingle-shells/` after ~1 min.

`.nojekyll` skips Jekyll processing.

## Daily candidates

`.github/workflows/candidates.yml` runs at 18:07 UTC (UK time) on 1–24 December only; GitHub may start scheduled runs late, and a late run skips if that day's PR is already open. Every link it suggests is recorded in `data/seen_urls.txt`, so a story comes back only when it has a link the bot hasn't suggested before (new coverage) (manual runs work until 8 January, filing anything reported after the 25th under day 25 of December's calendar, with the real date in `reported`; the site shows those in the "Rest of the month" box. For January reports, keep only incidents that happened in December. The rest of the year the script does nothing). Manual runs (**Actions → Incident candidates → Run workflow**) take a *look-back hours* value: 26 by default; raise it (e.g. 50) after a missed day. It:

1. Pulls the last 26 h from the sources in `scripts/sources.json`: security news RSS, a Google News search feed (covers outlets without RSS), CISA KEV and Have I Been Pwned.
2. Filters by keyword, drops anything already referenced in the calendar or naming a company added in the last 7 days, and merges the same story across outlets.
3. Appends up to 40 entries to `data/calendar_<year>.json` with `"draft": true` (hidden on the site) and opens a PR `Incident candidates YYYY-MM-DD`.

To review a PR: delete unwanted drafts; for keepers, verify against the source, fill every `TODO` (company, headline, teaser, impact), fix the category/status guess, add mitigations, then remove `"draft": true`. Merge to publish.

`.github/workflows/validate.yml` runs `scripts/validate_calendar.py` on every push to `main` and every PR (required check, so no path filter); it fails if a published entry still contains `TODO`.

One-time setup: **Settings → Actions → General → Workflow permissions** → *Read and write* + *Allow GitHub Actions to create and approve pull requests*.

Note: PRs opened by the bot don't trigger other workflows; validation runs once you push an edit to the PR branch.

Local:

```bash
python3 scripts/fetch_candidates.py --dry-run --since-hours 72
```

```bash
python3 scripts/validate_calendar.py
```

## Security

In repo:
- Actions pinned to commit SHAs; `.github/dependabot.yml` opens weekly bump PRs.
- `validate.yml` is read-only (`contents: read`, no persisted credentials) and uses `pull_request`, never `pull_request_target`.
- Site renders data via `textContent` and only links `http(s)` URLs.

GitHub settings (manual):
- **Rules → Rulesets** on `main`: require PR (0 approvals), require `validate` check, block force push/deletion, owner on bypass list.
- **Actions → General**: require approval for workflows from all external contributors; allow only GitHub-created actions plus `peter-evans/create-pull-request@*`.
- **Code security**: secret scanning + push protection on. Keep 2FA on.

## Layout

```
index.html          markup shell, <dialog> modal
css/styles.css      tokens, frame, lights, doors, modal
data/calendar_<year>.json  incidents per year (draft: true = hidden, pending review);
                           optional "review" = that year's day 25 commentary; its numbers cover
                           1-25 December, {late} counts anything reported afterwards
data/years.json           years with a calendar; drives the year-in-review picker
scripts/
  fetch_candidates.py  daily feed → draft entries
  validate_calendar.py schema + TODO check
  sources.json         feed list
.github/             workflows (candidates, validate), dependabot
js/
  main.js           bootstrap, stats, countdown, deep links
  config.js         categories, statuses, glyphs
  data.js           load + group incidents by day
  clock.js          date helpers, ?date override
  calendar.js       door rendering
  modal.js          incident modal + tabs
  lights.js         fairy-light strands
  dom.js            el() / icon() helpers
```

Icons: [Tabler Icons](https://tabler.io/icons) webfont (MIT), loaded from jsDelivr.

## Adding an incident

Append to `incidents` in `data/calendar_<year>.json`. Several incidents can share a date; the first is the door cover.

```json
{
  "date": "2026-12-15",
  "company": "Example Corp",
  "headline": "Short door text",
  "title": "Full modal title",
  "category": "data-breach",
  "status": "confirmed",
  "cve": "CVE-2026-00000",
  "logo": "assets/logos/example.svg",
  "teaser": "One-line festive quip.",
  "details": "What happened.",
  "impact": "Who/what was affected.",
  "mitigations": ["Patch the thing."],
  "references": [
    { "title": "Vendor advisory", "url": "https://…", "type": "primary" }
  ]
}
```

| Field | Values |
|---|---|
| `category` | `data-breach`, `vulnerability`, `outage`, `ransomware`, `phishing`, `supply-chain`, `other` |
| `status` | `confirmed`, `reported`, `investigating`, `claimed` |
| `references[].type` | `primary`, `press`, `article` |

`cve` and `logo` are optional. A missing or broken logo falls back to the category glyph. Keep `headline` short (it's clamped to three lines on the door).
