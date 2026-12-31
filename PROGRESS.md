# Progress

What is done, and what comes next. Updated with every step.

| Step | State |
|---|---|
| Front page of this repository | Done |
| Test that a scheduled check can read Snapshot, Cactus and the forum by itself | Done, it reads all three |
| The look, with sample content | Done |
| Home: open votes, treasury, burned UNI, delegates | Done, waiting for the full test |
| Proposals: original text, explainer, votes, what people think | Done, waiting for the full test |
| Forum: every section, with background and explainers | Done, waiting for the full test |
| Learn Uniswap and every "How it works" | Done, waiting for the full test |
| Twice-a-day check and alerts | Rules pass a replay of 21 real votes and 80 special cases. The first real run sent one correct alert. A run that has to stay silent comes next |
| Full test of the finished app | Under way. A fresh reader answered every question from the explainers alone and listed 40 spots to improve, now rewritten |

## How the app is put together

- `app/src/` holds the page: `app.js` (the screens), `lib.js` (text, tap-to-open terms, diagrams), `kit.js`
  (the interactive pieces), `terms.js`, `how.js`, `learn.js` and `forum.js` (the writing), `style.css`.
- `app/content/` holds the explainers for proposals and forum posts.
- `app/build.mjs` joins the page into one file, `app/index.html`. Run `node app/build.mjs`.
- `app/check/` is the twice-a-day check: `alerts.mjs` decides which alerts to send, `check.mjs` updates the numbers,
  `words.mjs` checks new explainers. `special.mjs` and `replay.mjs` are its tests.
- `app/dev/` opens the page with made-up numbers. `audit.html` there presses everything at four widths and lists
  whatever is cut off, overlaps or sticks out.
- Live numbers and the original forum posts are kept in the app's own database, not here.
