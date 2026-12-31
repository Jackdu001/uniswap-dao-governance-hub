# Progress

Every step is done, and the app is running. New proposals and numbers are added by the twice-a-day check, not here.

| Step | State |
|---|---|
| Front page of this repository | Done |
| Test that a scheduled check can read Snapshot, Cactus and the forum by itself | Done |
| The look, with sample content | Done |
| Home: open votes, treasury, burned UNI, delegates | Done |
| Proposals: original text, explainer, votes, what people think | Done |
| Forum: every section, with background and explainers | Done |
| Learn Uniswap and every "How it works" | Done |
| Twice-a-day check and alerts | Done, runs at 10:17 AM and 8:17 PM New York time |
| New look: dark, crisp, with a firmer font | Done |
| Full test on the new look | Done |

## What the full test covered

- **Layout:** `app/dev/audit.html` opened every screen of the new look at five widths, from a small iPhone to a
  computer, pressed 1,870 things and opened 5,172 terms. It found nothing cut off, overlapping or sticking out.
- **Reading:** the same page measured the contrast of every text, and none fell below 5.1 to 1. All 151 diagrams were
  also looked at one by one.
- **Alerts:** a replay of 21 real votes and 80 special cases all came out right, and nothing was sent twice. Two real
  scheduled runs followed: one sent the right alert, and one with nothing new stayed silent.
- **Explainers:** a fresh reader answered 20 questions from the explainers alone. What was unclear was rewritten.
- **Facts:** numbers, original texts, addresses and links were compared with Snapshot, Cactus, the forum and Uniswap's
  own documents.

## How the app is put together

- `app/src/` holds the page: `app.js` (the screens), `lib.js` (text, tap-to-open terms, diagrams), `kit.js`
  (the interactive pieces), `terms.js`, `how.js`, `learn.js` and `forum.js` (the writing), `style.css`.
- `app/content/` holds the explainers for proposals and forum posts.
- `app/font/` holds the font, cut down from Inter by `build.py`, with its open licence. `app/art/` holds the banner's
  glass shapes, drawn by `glass.py`.
- `app/build.mjs` joins the page into one file, `app/index.html`. Run `node app/build.mjs`.
- `app/check/` is the twice-a-day check: `alerts.mjs` decides which alerts to send, `check.mjs` updates the numbers,
  `words.mjs` checks new explainers. `special.mjs` and `replay.mjs` are its tests.
- `app/dev/` opens the page with made-up numbers. `audit.html` there presses everything at five widths and lists
  whatever is cut off, overlaps or sticks out. `figures.html` shows every diagram, and `phone.html` and `shot.html` make
  the pictures.
- Live numbers and the original forum posts are kept in the app's own database, not here.
