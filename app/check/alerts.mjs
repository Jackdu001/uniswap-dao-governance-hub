// Decides which alerts to send. Pure rules, no network: the twice-a-day check reads the sites and hands the readings in.
// Run: node alerts.mjs state.json readings.json out.json
const HOUR = 36e5, CLOSING = 38.5 * HOUR; // checks are up to 14 hours apart, so this always leaves at least a full day
const SITES = { snapshot: "Snapshot", cactus: "Cactus", forum: "The forum" };
const ms = (t) => (t ? new Date(typeof t === "number" && t < 1e12 ? t * 1000 : t).getTime() : NaN);
const when = (t) => new Date(ms(t)).toLocaleString("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).replace(/,([^,]*)$/, " at$1") + " ET";
const val = (v) => { const m = /^\s*([\d,.]+)\s*([KMB]?)/i.exec(String(v ?? "")); return m ? +m[1].replace(/,/g, "") * { "": 1, K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] : 0; };
const num = (n) => { n = val(n); const f = (v, d) => String(+v.toFixed(d)); return n >= 1e6 ? f(n / 1e6, 2) + " million" : n >= 1e3 ? f(n / 1e3, 1) + "K" : f(n, 2); };
const left = (h) => { const m = Math.max(1, Math.round(h / 6e4)), d = Math.floor(m / 1440), r = Math.floor((m % 1440) / 60), p = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`; return d ? p(d, "day") + (r ? " " + p(r, "hour") : "") : r ? p(r, "hour") : p(m, "minute"); };
const clean = (s) => String(s || "").replace(/^\s*(\[[^\]]*\]\s*)+(-\s*)?/, "").replace(/[*_`\[\]]/g, "").trim().replace(/[.]$/, "");

function phase(site, x, now) {
  if (site === "snapshot") {
    if (x.gone) return "cancelled";
    if (now < ms(x.start)) return "pending";
    if (now < ms(x.end) && x.state !== "closed") return "active";
    return won(site, x) ? "passed" : "failed";
  }
  const s = String(x.status || "").toLowerCase();
  if (/execut/.test(s) && !/pending|await|ready/.test(s)) return "executed";
  if (/cancel/.test(s)) return "cancelled";
  if (/expire/.test(s)) return "expired";
  if (/defeat|fail|reject/.test(s)) return "failed";
  if (/queue|succe|pass|await|ready/.test(s)) return "passed";
  if (/active|voting|open/.test(s)) return "active";
  if (/pending|review|delay|upcoming/.test(s)) return "pending";
  return null;
}
// Accepts Snapshot's own fields as they come (scores next to choices) as well as plain numbers.
function tidy(site, x) {
  const y = { ...x }, at = (re) => (x.scores || [])[(x.choices || ["For", "Against", "Abstain"]).findIndex((c) => re.test(c))];
  if (x.scores) { y.for = at(/^\s*(for|yes|yae|yay|approve|in favou?r)\b/i) ?? Math.max(...x.scores); y.against = at(/^\s*(against|no|nay|reject)\b/i) ?? 0; y.abstain = at(/abstain/i) ?? 0; }
  y.for = y.for == null ? null : val(y.for); y.against = val(y.against); y.need = val(x.need || x.quorum);
  if (site === "snapshot" && !y.url) y.url = `https://snapshot.box/#/s:uniswapgovernance.eth/proposal/${x.id}`;
  if (site === "cactus" && !y.url) y.url = `https://cactushq.xyz/gov/uniswap/proposal/${x.n}`;
  return y;
}
const need = (site, x) => +x.need || (site === "snapshot" ? 1e7 : 4e7);
const won = (site, x) => +x.for > +x.against && +x.for >= need(site, x);

export function decide(state, read) {
  const now = ms(read.now), out = structuredClone(state), events = [], problems = [];
  out.items ??= {}; out.fails ??= {}; out.told ??= {};
  for (const site of ["snapshot", "cactus"]) {
    const r = read[site];
    if (!r?.ok) continue;
    const p = site === "snapshot" ? "s:" : "c:";
    const list = r.items.map((x) => tidy(site, x));
    // A Snapshot vote we were following was taken down by its author if the list skips it: older ones are there, and it isn't.
    if (site === "snapshot") for (const [k, v] of Object.entries(out.items)) if (k.startsWith("s:") && !v.done && !list.some((x) => "s:" + x.id === k)) { if (list.some((x) => ms(x.created) < ms(v.created))) list.push({ ...v, id: k.slice(2), gone: true }); else { problems.push(`${k}: not in the list that was read, which didn't reach back far enough`); r.ok = false; } }
    for (const x of list) {
      const key = p + (x.id ?? x.n), seen = out.items[key], ph = phase(site, x, now);
      if (seen?.done) continue;
      if (site === "snapshot" && !x.gone && !x.scores && x.for == null && (seen || ms(x.end) > ms(state.launched))) { problems.push(`${key}: only the list was read, open its details too`); r.ok = false; continue; }
      if (!ph || (["pending", "active"].includes(ph) && !(ms(x.end) > 0 && ms(x.start) > 0))) { problems.push(`${key}: could not tell where it stands (${x.status ?? x.state ?? "no status"})`); r.ok = false; continue; }
      const over = ["passed", "failed", "cancelled", "executed", "expired"].includes(ph);
      const it = seen ? structuredClone(seen) : { title: clean(x.title), sent: [], url: x.url };
      it.title = clean(x.title) || it.title; it.url = x.url || it.url; it.start = x.start || it.start; it.end = x.end || it.end; if (x.created) it.created = x.created;
      const has = (k) => it.sent.includes(k), add = (...k) => { for (const q of k) if (!has(q)) it.sent.push(q); };
      const ev = (kind, extra) => events.push({ kind, site, key, x: { ...x, title: it.title, url: it.url }, ...extra });
      // Anything already finished before launch is loaded quietly.
      if (!seen && over && ms(x.executed || x.end) < ms(state.launched)) { it.done = true; add("old"); out.items[key] = it; continue; }
      if (ph === "pending" && !has("posted")) { ev("posted"); add("posted"); }
      if (ph === "active") {
        const l = ms(x.end) - now, soon = l <= CLOSING && l > 0;
        if (!has("open")) { ev("open", { fresh: !has("posted"), soon }); add("posted", "open"); if (soon) add("closing"); }
        else if (soon && !has("closing")) { ev("closing"); add("closing"); }
      }
      if (over) {
        const first = !has("result");
        if (ph === "executed" || (ph === "expired" && !first) || (ph === "cancelled" && !first)) {
          if (!has("executed")) { ev(ph === "executed" ? "executed" : "stopped", { withResult: first, ph }); add("posted", "open", "closing", "result", "executed"); }
        } else if (first) { ev("result", { ph }); add("posted", "open", "closing", "result"); }
        it.done = site === "snapshot" || ph !== "passed";
      }
      out.items[key] = it;
    }
  }
  const down = [];
  for (const site of Object.keys(SITES)) {
    if (read[site]?.ok) { out.fails[site] = 0; out.told[site] = false; }
    else { out.fails[site] = (out.fails[site] || 0) + 1; if (out.fails[site] >= 3 && !out.told[site]) { down.push(site); out.told[site] = true; } }
  }
  out.last = read.now;
  return { state: out, post: write(events, down, now), events: events.map((e) => `${e.key} ${e.kind}${e.fresh ? "+posted" : ""}${e.soon ? "+closing" : ""}${e.withResult ? "+result" : ""}`), problems };
}

// ---------- Wording ----------
// The sentences have to work with every link taken out, because the chat that passes an alert on may drop links.
// So links stand alone on the last line, and the words say where to find the same link in the app.
const place = { snapshot: "Snapshot", cactus: "Cactus" };
const link = (t, u) => (/^https:\/\//.test(u || "") ? `[${t}](${u})` : t);
const votes = (e) => `${num(e.x.for)} for, ${num(e.x.against)} against`;
const bar = (e) => { const n = need(e.site, e.x), ok = +e.x.for >= n; return `${num(n)} UNI in favor, ${ok ? "which it reached" : "which it didn't reach"}`; };
const next = (e) => e.site === "snapshot"
  ? e.ph === "passed" ? "Snapshot is only a test vote, so nothing changes yet. The binding vote on Cactus comes next." : e.ph === "cancelled" ? "Nothing changes." : "It stops here, unless the author changes it and tries again."
  : e.ph === "passed" ? "It waits two days before it can be carried out. I'll tell you when that happens." : "Nothing changes.";
const how = (e) => {
  if (e.x.offchain) return e.x.record ? "Off-chain. Look it up yourself: the best official record is linked on its card in the app." : "Off-chain. There's no official record of it yet.";
  const at = e.x.executed ? ` on ${when(e.x.executed)}` : "";
  return `On-chain${at}. ${e.x.tx ? "Look it up yourself: the transaction on Etherscan is linked on its card in the app." : "The transaction link isn't on the official page yet."}`;
};
const proof = (e) => (e.kind !== "executed" ? "" : e.x.offchain ? (e.x.record ? link("Official record", e.x.record) : "") : e.x.tx ? link("Transaction on Etherscan", "https://etherscan.io/tx/" + e.x.tx) : "");
const votable = (e) => e.kind === "open" || e.kind === "closing";
const headline = (e) => ({
  posted: `A new Uniswap proposal is up: ${e.x.title}.`,
  open: e.soon ? `You can vote now on ${e.x.title}, and it closes soon.` : `You can vote now on ${e.x.title}.`,
  closing: `Voting closes soon on ${e.x.title}.`,
  result: `${e.x.title} ${{ passed: "passed", failed: "failed", cancelled: "was cancelled", expired: "passed but expired" }[e.ph]}${e.site === "snapshot" && e.ph !== "cancelled" ? " its test vote" : ""}.`,
  executed: e.withResult ? `${e.x.title} passed and has been carried out.` : `${e.x.title} has been carried out.`,
  stopped: `${e.x.title} won't be carried out.`,
}[e.kind]);
function lines(e, now) {
  const x = e.x, l = [];
  if (e.kind === "posted") l.push(["Voting opens", `${when(x.start)} on ${place[e.site]}`], ["Voting closes", when(x.end)]);
  if (e.kind === "open") l.push(["Where", e.site === "snapshot" ? "Snapshot, the test vote" : "Cactus, the binding vote"], ["Closes", `${when(x.end)}, in ${left(ms(x.end) - now)}`], ["Needs", `${num(need(e.site, x))} UNI in favor, and more for than against`]);
  if (e.kind === "closing") l.push(["Closes", `${when(x.end)} on ${place[e.site]}, in ${left(ms(x.end) - now)}`], ["So far", `${votes(e)}. It needs ${num(need(e.site, x))} in favor`]);
  if (e.kind === "result" || e.withResult) if (e.ph !== "cancelled") l.push(["Votes", votes(e)], ["Needed", bar(e)]);
  if (e.kind === "result") l.push(["Next", next(e)]);
  if (e.kind === "executed") l.push(["How", how(e)]);
  if (e.kind === "stopped") l.push(["Why", e.ph === "expired" ? "Nobody carried it out in time, so it expired." : "It was cancelled while it was waiting."]);
  return l;
}
function short(e, now, tail = true) { // one line, when a check has several pieces of news
  const x = e.x;
  return { posted: `voting opens ${when(x.start)} on ${place[e.site]}`, open: `voting is open on ${place[e.site]} until ${when(x.end)}`, closing: `voting closes ${when(x.end)} on ${place[e.site]}, in ${left(ms(x.end) - now)}. So far ${votes(e)}, and it needs ${num(need(e.site, x))} in favor`,
    result: `${{ passed: "passed", failed: "failed", cancelled: "cancelled", expired: "passed but expired" }[e.ph]}${e.site === "snapshot" && e.ph !== "cancelled" ? " its test vote" : ""}${e.ph === "cancelled" ? "" : `, ${votes(e)}, with ${num(need(e.site, x))} in favor needed`}${tail ? `. ${next(e)}` : ""}`,
    executed: `${e.withResult ? `passed, ${votes(e)}, with ${num(need(e.site, x))} in favor needed, and has been ` : ""}carried out. ${how(e)}`, stopped: `won't be carried out. ${lines(e, now)[0][1]}` }[e.kind];
}
function write(events, down, now) {
  const blocks = [];
  if (events.length === 1) {
    const e = events[0];
    blocks.push(headline(e) + (e.x.gist ? `\n\n${e.x.gist}` : ""), lines(e, now).map(([a, b]) => `- **${a}:** ${b}`).join("\n"));
    blocks.push(votable(e) ? `To vote, open its card in the app and tap the link to ${place[e.site]}.` : e.kind === "posted" ? "The link to vote is already on its card in the app." : proof(e) ? "" : `Its card in the app links to the official page on ${place[e.site]}.`);
    blocks.push([proof(e), link(votable(e) ? `Vote on ${place[e.site]}` : `Official page on ${place[e.site]}`, e.x.url)].filter((t) => /^\[/.test(t)).join(" · "));
  } else if (events.length) {
    const vote = events.filter(votable).length;
    const n = new Set(events.map((e) => e.x.title)).size;
    blocks.push(n === 1 ? `Two things happened with ${events[0].x.title}.` : `${n} Uniswap proposals have news${vote === n ? ", and you can vote on all of them now" : vote ? `, and you can vote on ${vote} of them now` : ""}.`);
    // When every result leads to the same next step, say that step once, at the end.
    const same = events.every((e) => e.kind === "result" && next(e) === next(events[0]));
    blocks.push(events.map((e, i) => { const t = short(e, now, !same); return `${i + 1}. **${n === 1 && events[0].site !== events[1].site ? place[e.site] : e.x.title}:** ${t}${/[.]$/.test(t) ? "" : "."}`; }).join("\n"));
    if (same) blocks.push(next(events[0]).replace(/^It /, "Each one "));
    blocks.push(vote ? "To vote, open the proposal's card in the app and tap the vote link." : "Each proposal's card in the app has its official links.");
    blocks.push(events.map((e, i) => [link(`${i + 1}. ${votable(e) ? "Vote" : "Official"} page`, e.x.url), proof(e)].filter((t) => /^\[/.test(t)).join(" · ")).join("\n"));
  }
  for (const s of down) blocks.push(s === "forum" ? "The forum hasn't opened for my last 3 checks, so new posts aren't loading. Votes aren't affected." : `${SITES[s]} hasn't opened for my last 3 checks, so you could miss a vote there. Until it's back, look at ${SITES[s]} yourself. The app's Proposals screen links to it.`);
  return blocks.filter(Boolean).join("\n\n");
}

if (process.argv[1]?.endsWith("alerts.mjs") && process.argv.length > 4) {
  const fs = await import("node:fs"), j = (f) => JSON.parse(fs.readFileSync(f, "utf8"));
  const r = decide(j(process.argv[2]), j(process.argv[3]));
  fs.writeFileSync(process.argv[4], JSON.stringify(r, null, 1));
  console.log(r.post ? "POST THIS:\n" + r.post : "NOTHING NEW");
  if (r.problems.length) console.log("PROBLEMS:\n" + r.problems.join("\n"));
}
