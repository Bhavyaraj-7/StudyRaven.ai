# Podium: a personal competition finder

A private app for one school student in India. It picks competitions that fit, plans them backwards from the deadline and keeps the results. It runs in the browser and can be installed as a desktop app from Claude.

## Files

| File | What it is |
|---|---|
| `index.html` | Page shell and styles |
| `app.js` | All the logic. Plain script, no build step |
| `competitions.json` | One competition per line. `panel` holds the quotes behind each checked fact |
| `live.json` | The Live feed: contests from Brabble.ai, sorted by three AI models |
| `engine/engine.mjs` | The search engine. Runs in the cloud session, never in the page |
| `engine/test.mjs` | Tests for the engine |

It is published as a private Claude artifact. It isn't part of the StudyRaven Next.js app and doesn't touch it.

## The search engine

1. **Search.** Tavily searches the web many times, by subject and by region.
2. **Read.** Three AI models from three companies (Claude, GPT and Gemini, through Mesh API) each read the same sources alone. Every fact they give must come with a quote.
3. **Agree.** Code checks that the quote really is in the source. A fact is kept only when at least two models agree.
4. **Review.** The engine only writes a report. Someone reads each quote before anything changes in `competitions.json`, because three models can agree and still be wrong. On the first run they agreed on a date that was for judges, and on rules for the US version of a contest.

```bash
node engine/engine.mjs find --queries 12 --verify 8 --credits 30
node engine/engine.mjs find --ask "robotics for schools" --credits 60
node engine/engine.mjs find --q "first search|second search" --skip "Name to leave out"
node engine/engine.mjs find --names "Contest name@official-site.org"
node engine/engine.mjs check --days 30 --credits 60
node engine/engine.mjs feed --verify 3 --live live.json
node --test engine/test.mjs
```

`--ask` has a model turn a topic into 12 searches. Run at most two copies at once: Mesh allows 100 requests a minute, and the engine waits when it is told to slow down.

The keys are read from `TAVILY_API_KEY` and `MESH_API_KEY`, or added by the cloud environment's proxy. They are never in this folder or in the page. Behind a proxy, put `NODE_USE_ENV_PROXY=1` in front.

**Public source:** the [Brabble.ai](https://brabble.ai) RSS feed for school students, which is free to use with credit and a link back. The app shows both. Codeforces and Unstop pages aren't read automatically: Codeforces' `robots.txt` says no, and Unstop's terms weren't found.

## Design

The look and the layout were asked for by the owner, after Collegize: ruled paper with a margin line, hand-lettered headings, white cards, flat orange buttons, torn-paper bands and a page that turns over. The logo, the medal character, the podium, the words, the numbers and all the code are original. None of Collegize's artwork, text, reviews or figures is used. The lettering is Shantell Sans and the text is Inter, both open fonts from Google Fonts.

**The dashboard** (`dashHTML`) has four parts:

| Part | Code | What it does |
|---|---|---|
| Your timeline | `timeHTML` | The one step to do first, the next few, and what closes soon |
| Your profile | `cardHTML` | Answers, results, strongest subjects, and an interest with no result yet |
| Your competitions, checked | `mineHTML`, `check` | Tests each one against its rules, dates, workload and clashes. Past results lead to what is open now in the same subject |
| New for you | `newHTML`, `pool`, `match` | Open ones that fit, best first, by subject. Past results add to the score |

Other pages open as one white sheet, with Coach at its left on wide screens.

**As a desktop app.** The page declares the `desktop` capability, so Claude can install it with its own window and icon. `native()` sets the window, menu, badge and reminders. The Install button shows only where Claude offers it. Opened from a browser's own app window (`--app=`), the install card stays hidden. While the saved answers load, a new window shows a short splash, not the opening page.

**How the motion works.** Every entrance is CSS, and every delay counts from the moment the page was opened (`--t`). So when the page is drawn again, for example after a tick, nothing plays twice. Things further down arrive when you reach them (`arm()`), the opening page's scenes follow the scroll (`scenes()`), and `curtain()` turns the page at the big steps. All of it switches off when the device asks for less motion.

## Which idea came from where

These are ideas only. All the code, text and design here is original. The rival apps were studied through store pages and search results, not by using them, so see `../competition-finder-teardown/01-market-map.md` for what was really seen.

| Part | Idea seen in |
|---|---|
| Questions first, then results | ExtracurricularHub |
| Searchable list with filters | Unstop |
| Class fit and a place for certificates and results | WiWit |
| Student profile | EC Database |
| Fee shown on the listing | MyMUN |

Added here: the podium of three picks, the race to the deadline, Coach, live web search with a second look, quotes behind each fact, explained match scores, weekly workload check, plans worked backwards from the deadline, true cost including later rounds, "finish by the night of" warnings, a message for the adult you need, the practice judge, and lines sized for university forms.

## Rules for the data

1. A blank is better than a guess. Use `null` and explain it in `feeNote` or `clash`.
2. `src` is `official` only when the facts came from the organiser's own pages.
3. If sources disagree, set `status` to `unclear` and say how in `clash`.
4. Times carry the organiser's own time zone. The app converts them to Indian time.
5. `hours` is always an estimate.
6. Update `checked` whenever a record is checked again.
7. Never put personal details in a search. The app sends only the topic, the interests and "a high school student in India".

On 30 December 2026 every listing was read through a search engine, because most organiser sites could not be opened from the build environment. The app says so on each listing and has a button to confirm it on the official page.

`status`: `open`, `soon`, `watch` (next round not announced), `unclear`, `ruled` (checked and not suitable). Past dates are worked out by the app.

## Run it locally

```bash
python3 -m http.server 8123 --directory competition-finder
```

Without Claude's services the app saves to the browser only, and the Claude buttons are hidden.
