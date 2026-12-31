// Replays real past proposals through the alert rules, as if the checks had been running at the time.
// Run: node replay.mjs snapshot.json cactus.json (both hold public vote records, kept outside this repository)
import fs from "node:fs"; import { decide } from "./alerts.mjs";
const [S, C] = process.argv.slice(2, 4).map((f) => JSON.parse(fs.readFileSync(f, "utf8")));
const t = (x) => new Date(typeof x === "number" ? x * 1000 : x).getTime(), H = 36e5, ok = (c, m) => { if (!c) { console.log("FAIL", m); process.exitCode = 1; } };
export const snapAt = (now) => S.filter((x) => x.created * 1000 <= now).sort((a, b) => b.created - a.created).slice(0, 10).map((x) => ({ ...x, choices: ["For", "Against", "Abstain"], state: now < x.start * 1000 ? "pending" : now < x.end * 1000 ? "active" : "closed" }));
export const cactAt = (now) => C.filter((x) => t(x.published) <= now).sort((a, b) => b.n - a.n).slice(0, 10).map((x) => ({ n: x.n, title: x.title, status: now < t(x.voting_start) ? "Pending" : now < t(x.voting_end) ? "Active" : now < t(x.queued) ? "Succeeded" : now < t(x.executed) ? "Queued" : "Executed", start: x.voting_start, end: x.voting_end, for: x.for, against: x.against, ...(now >= t(x.executed) && { executed: x.executed, tx: x.tx }) }));
export function checks(from, to) { const out = []; for (let d = t(from); d <= t(to); d += 24 * H) for (const [h, m] of [[10, 17], [20, 17]]) { const day = new Date(d).toISOString().slice(0, 10), off = new Date(day + "T12:00:00Z").toLocaleString("en-US", { timeZone: "America/New_York", timeZoneName: "short" }).includes("EDT") ? 4 : 5; out.push(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8), h + off, m)); } return out; }
const launch = "2026-05-01T00:00:00Z"; let state = { launched: launch }, n = 0; const seen = {}, log = [], shown = process.argv.includes("show");
for (const now of checks(launch, "2026-12-30T00:00:00Z")) {
  const read = { now: new Date(now).toISOString(), snapshot: { ok: true, items: snapAt(now) }, cactus: { ok: true, items: cactAt(now) }, forum: { ok: true } };
  const r = decide(state, read), again = decide(r.state, read);
  ok(!again.post && !again.events.length, "second run in the same check sent " + again.events); ok(!r.problems.length, r.problems.join());
  for (const e of r.events) { const [key, kind] = e.split(" "); (seen[key] ??= []).push(kind); ok(!log.some((x) => x.e === e), "sent twice: " + e); log.push({ now, e }); n++;
    if (kind === "closing" || kind.includes("+closing")) { const it = r.state.items[key], l = (t(it.end) - now) / H; ok(l >= 24 && l <= 38.5, `closing alert ${key} with ${l.toFixed(1)} h left`); } }
  if (r.post && shown) console.log(new Date(now).toLocaleString("en-US", { timeZone: "America/New_York" }) + "\n" + r.post + "\n" + "-".repeat(60));
  state = r.state;
}
for (const [k, v] of Object.entries(seen)) { const want = k.startsWith("s:") ? ["open", "closing", "result"] : ["posted", "open", "closing", "result", "executed"], got = v.map((x) => x.split("+")[0]); ok(want.every((w) => got.includes(w) || (w === "result" && v.some((x) => x.includes("+result")))), `${k.slice(0, 12)} got ${v}`); }
ok(Object.keys(seen).length === S.length + C.length, `saw ${Object.keys(seen).length} of ${S.length + C.length}`);
console.log(process.exitCode ? "REPLAY FAILED" : `REPLAY PASSED: ${Object.keys(seen).length} votes, ${n} alerts, none twice, and nothing on the second run of each check`);
