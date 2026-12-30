# Podium: a personal competition finder

A private web app for one school student in India. It picks competitions that fit, plans them backwards from the deadline and keeps the results.

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell and styles |
| `app.js` | All the logic. Plain script, no build step |
| `competitions.json` | One competition per line |

It is published as a private Claude artifact. It isn't part of the StudyRaven Next.js app and doesn't touch it.

## Which idea came from where

These are ideas only. All the code, text and design here is original. The rival apps were studied through store pages and search results, not by using them, so see `../competition-finder-teardown/01-market-map.md` for what was really seen.

| Part | Idea seen in |
|---|---|
| Questions first, then results | ExtracurricularHub |
| Searchable list with filters | Unstop |
| Class fit and a place for certificates and results | WiWit |
| Student profile | EC Database |
| Fee shown on the listing | MyMUN |

Added here: the deadline track, explained match scores, weekly workload check, plans worked backwards from the deadline, true cost including later rounds, "finish by the night of" warnings, a message for the adult you need, the practice judge, and lines sized for university forms.

## Rules for the data

1. A blank is better than a guess. Use `null` and explain it in `feeNote` or `clash`.
2. `src` is `official` only when the facts came from the organiser's own pages.
3. If sources disagree, set `status` to `unclear` and say how in `clash`.
4. Times carry the organiser's own time zone. The app converts them to Indian time.
5. `hours` is always an estimate.
6. Update `checked` whenever a record is checked again.

On 30 December 2026 every listing was read through a search engine, because most organiser sites could not be opened from the build environment. The app says so on each listing and has a button to confirm it on the official page.

`status`: `open`, `soon`, `watch` (next round not announced), `unclear`, `ruled` (checked and not suitable). Past dates are worked out by the app.

## Run it locally

```bash
python3 -m http.server 8123 --directory competition-finder
```

Without Claude's services the app saves to the browser only, and the Claude buttons are hidden.
