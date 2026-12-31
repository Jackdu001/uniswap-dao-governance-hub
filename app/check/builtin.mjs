// Writes every built-in explainer into one file, keyed the way the page looks them up, so the check can read and replace them.
// Run: node builtin.mjs out.json
import fs from "node:fs";
const S = new URL("../src/", import.meta.url), r = (f) => fs.readFileSync(new URL(f, S), "utf8");
const { HOW, LEARN, VERSIONS, TRIP, FORUM } = new Function(`${r("terms.js")}\n${r("how.js")}\n${r("learn.js")}\n${r("forum.js")}\nreturn { HOW, LEARN, VERSIONS, TRIP, FORUM };`)();
const o = {};
for (const [k, x] of Object.entries(HOW)) o["how-" + k] = x;
for (const l of LEARN) { if (l.x) o["learn-" + l.id] = l.x; if (l.more) o[`learn-${l.id}-more`] = l.more; }
for (const [v, x] of Object.entries(VERSIONS)) o["learn-versions-" + v] = x;
TRIP.forEach((s, i) => { o["learn-unichain-" + (i + 1)] = { open: s.open, parts: s.parts, src: s.src }; });
for (const f of FORUM) if (f.about) o["forum-" + f.id] = f.about;
fs.writeFileSync(process.argv[2], JSON.stringify(o)); console.log(Object.keys(o).join(" "), Math.round(JSON.stringify(o).length / 1024) + " KB");
