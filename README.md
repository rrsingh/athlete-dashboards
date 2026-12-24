# Athlete dashboards

Two dashboards your AI fills with your own training data: **Today** (readiness, race plan, workouts, cycling power, health) and **Year in review**.

**There is no athlete data in this repository.** It holds the design and the code. The numbers come from your own [athletedata](https://athletedata.health) connection when your AI builds the page, and they stay in the `data/` and `dist/` folders, which git ignores.

## Build yours

1. Connect athletedata to your AI. Connecting and building is free with the athletedata free trial. The steps are on the page for your dashboard:
   - Today: https://www.athletedata.health/mcp/dashboard-2027
   - Year in review: https://www.athletedata.health/mcp/dashboard-2026
2. Copy the prompt from that page and paste it into your AI.
3. Answer its questions. You get one HTML file you can open in any browser.

## For the AI

Follow [AGENTS.md](AGENTS.md). File formats are in [SCHEMA.md](SCHEMA.md).

```
node build.mjs today    # dist/today.html
node build.mjs year     # dist/year-in-review.html
```

To see the pages with made-up data first, run `node sample/make.mjs power` (or `no-power`, or `run`), then:

```
node build.mjs today dist/sample-power
node build.mjs year dist/sample-power
```

`node --test test/*.test.mjs` runs the checks.

Node 18 or newer. No install step, no network, no tracking.

## Privacy

Your built page contains your training and health data. Keep it on your computer, or think before you publish it: anyone with the link can read it. Exact GPS positions are never written into the page. The first and last 500 m of a route are cut off.

## Credits

Background photos from Unsplash: Daniel Lerman, Ilia Bronskiy, Jordan Self, Elvis Gomez. App logos belong to their owners and only show which apps an athlete connected. `year-in-review/app.bundle.js` is built from `year-in-review/src` and contains React (MIT). After a change in `src`, build it again with esbuild, with react and react-dom 19.2.3 installed:

```
esbuild year-in-review/src/app.jsx --bundle --minify --jsx=automatic --define:process.env.NODE_ENV='"production"' --outfile=year-in-review/app.bundle.js
```
