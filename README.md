# jingle-shells

Cyber incident advent calendar. One door per day, 1–24 December; each door opens an advisory-style modal with the incident summary and sources.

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

## Layout

```
index.html          markup shell, <dialog> modal
css/styles.css      tokens, frame, lights, doors, modal
data/calendar.json  incidents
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

Append to `incidents` in `data/calendar.json`. Several incidents can share a date; the first is the door cover.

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
