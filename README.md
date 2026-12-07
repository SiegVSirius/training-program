# JEREMY | TRAINING PROGRAM

A 19-day home and outdoor training program (7–25 December 2026) as a single-page web app, in Spanish.

- **Focus:** 40% aerobic conditioning, 20% chest/shoulders/back, 20% legs, 20% core.
- **Phases:** development (days 1–5), progression (6–10), refinement (11–15), consolidation and evaluation (16–19).
- **Daily sessions:** goal, estimated duration, difficulty 1–10, warm-up, exercises with sets, reps and rest, and an interactive checklist.
- **Guided player:** stopwatch, countdowns, automatic rest intervals, previous/next navigation, and a "stop for pain or fatigue" button with no penalty.
- **Animated demonstrations:** every exercise has an animated figure, a key-position view and a step-by-step sequence. No equipment needed.
- **Tracking:** dashboard, countdown to 25 December, calendar, history, difficulty and performance charts, muscle-group distribution, day 1 vs day 19 tests, RPE and recovery log.
- **Data:** saved in the browser (`localStorage`); CSV export.

## Run it

The app is a single file: `docs/index.html`. Open it in a browser, or serve the folder:

```powershell
python -m http.server 5178 --directory docs
```

Then go to http://localhost:5178.

## Deploy

- **Cloudflare Workers:** `wrangler.jsonc` serves `docs/` as static assets. With the repo connected in Cloudflare (Workers Builds), every push to `main` deploys. Manual deploy: `npx wrangler deploy`.
- **GitHub Pages:** published from the `docs/` folder of `main`.

## Tech

React 18 (UMD build) with [htm](https://github.com/developit/htm) for JSX-like templates, loaded from jsDelivr. No build step, no dependencies to install. When opened as a Claude Artifact, the app also syncs data to the user's Claude account and saves CSV files through the artifact runtime.
