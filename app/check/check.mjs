// The twice-a-day check, after the pages have been read. Works out the alert and every change to the page's data.
// Run: node check.mjs --state f --proposals f --home f --meta f --forum f --read readings.json --out dir
// The five database files are listings, one JSON object per line: {id, data, version}.
import fs from "node:fs"; import path from "node:path"; import { decide } from "./alerts.mjs";
const a = Object.fromEntries(process.argv.slice(2).join(" ").split("--").filter(Boolean).map((x) => x.trim().split(/\s+/)));
const rows = (f) => fs.readFileSync(f, "utf8").split("\n").filter((l) => l.trim().startsWith("{")).map((l) => JSON.parse(l)).filter((d) => d.id && d.data);
const by = (l) => Object.fromEntries(l.map((d) => [d.id, d]));
const state = by(rows(a.state)), props = rows(a.proposals), home = by(rows(a.home)), meta = by(rows(a.meta)), forum = by(rows(a.forum));
const R = JSON.parse(fs.readFileSync(a.read, "utf8")), out = path.resolve(a.out); fs.mkdirSync(out, { recursive: true });
const ops = [], todo = [], warn = [];
const put = (op, p, data, ver) => { const f = path.join(out, p.replace("/", "__") + ".json"); fs.writeFileSync(f, JSON.stringify(data)); ops.push({ op, path: p, file_path: f, ...(ver && { ifVersion: ver }) }); };
const val = (v) => { const m = /^\s*\$?([\d,.]+)\s*([KMB]?)/i.exec(String(v ?? "")); return m ? +m[1].replace(/,/g, "") * { "": 1, K: 1e3, M: 1e6, B: 1e9 }[m[2].toUpperCase()] : 0; };
const iso = (t) => (t ? new Date(typeof t === "number" ? t * 1000 : t).toISOString() : undefined);
const short = (s) => String(s || "").replace("...", "…");
const title = (s) => String(s || "").trim();
const topic = (u) => { const m = /\/t\/(?:[^/]*\/)?(\d+)/.exec(String(u || "")); return m ? +m[1] : null; };
const now = R.now;

// 1. The alert
const r = decide(state.alerts.data, R);
warn.push(...r.problems);

// 2. Proposals: numbers, dates and stage. The words (overview, explainer, what people think) are written by whoever runs the check.
const cell = (x, re, def) => { const i = (x.choices || ["For", "Against", "Abstain"]).findIndex((c) => re.test(c)); return i < 0 ? def : x.scores?.[i] ?? 0; };
const norm = (s) => title(s).toLowerCase().replace(/\[[^\]]*\]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
const docs = props.map((d) => ({ id: d.id, v: d.version, old: d.data, d: structuredClone(d.data) }));
const find = (f) => docs.find((x) => f(x.d));
const fresh = (id) => { const x = { id, v: 0, old: null, d: {} }; docs.push(x); return x; };
if (R.snapshot?.ok) for (const s of R.snapshot.items) {
  const st = Date.parse(iso(s.start)), en = Date.parse(iso(s.end)), t = topic(s.discussion);
  let x = find((d) => d.snap?.id === s.id) || (t && find((d) => d.thread?.id === t && !d.snap));
  if (!s.scores) continue; // only in the list, its details were not read
  if (!x) { if (en < Date.parse(state.alerts.data.launched)) continue; x = fresh("s-" + (t || s.id.slice(2, 12))); x.d = { key: x.id, title: title(s.title), stage: "Posted", by: { name: s.author.slice(0, 6) + "…" + s.author.slice(-4), addr: s.author }, v4: false }; }
  const f = cell(s, /^\s*(for|yes|yae|yay|approve|in favou?r)\b/i, Math.max(...(s.scores?.length ? s.scores : [0]))), g = cell(s, /^\s*(against|no|nay|reject)\b/i, 0), need = s.quorum || 1e7;
  const over = s.state === "closed" || Date.parse(now) >= en, ok = f >= need && f > g;
  x.d.snap = { id: s.id, url: `https://snapshot.box/#/s:uniswapgovernance.eth/proposal/${s.id}`, start: iso(s.start), end: iso(s.end), for: f, against: g, abstain: cell(s, /abstain/i, 0), voters: s.votes, need, ...(over ? { passed: ok, result: ok ? "Passed" : f < need ? "Failed, too few votes" : "Failed" } : { result: Date.parse(now) < st ? "Not open yet" : "Voting is open" }) };
  x.d.thread ??= t ? { id: t, url: `https://gov.uniswap.org/t/${t}` } : null;
  if (!x.d.cactus) Object.assign(x.d, { stage: over ? (ok ? "Passed" : "Failed") : Date.parse(now) < st ? "Posted" : "Open", kind: "Off-chain. Snapshot alone can't carry anything out", where: "Snapshot only", sites: ["Snapshot"], sort: iso(s.start), done: iso(s.end), ...(over && { record: ok ? "It passed the test vote. The binding vote on Cactus comes next." : "It didn't pass, so there's nothing to carry out." }) });
}
if (R.cactus?.ok) for (const c of R.cactus.items) {
  if (!c.start || !c.end) continue; // only the proposals whose own page was read
  const x = find((d) => d.n === +c.n) || (c.topic && find((d) => d.thread?.id === +c.topic && !d.cactus)) || find((d) => !d.cactus && d.stage !== "Failed" && norm(d.title) === norm(c.title)) || fresh("p" + c.n);
  const s = String(c.status).toLowerCase(), dead = /cancel/.test(s) ? "Cancelled" : /expire/.test(s) ? "Failed" : /defeat|fail|reject/.test(s) ? "Failed" : null;
  const stage = dead || (/execut/.test(s) ? "Executed" : /queue/.test(s) ? "Queued" : /succe|pass/.test(s) ? "Passed" : /active|open/.test(s) ? "Open" : "Posted");
  const before = x.d.cactus || {};
  x.d.cactus = { ...before, url: `https://cactushq.xyz/gov/uniswap/proposal/${c.n}`, published: iso(c.published) || before.published, start: iso(c.start), end: iso(c.end), queued: iso(c.queued) ?? before.queued ?? null, executed: iso(c.executed) ?? before.executed ?? null, ...(c.cancelled && { cancelled: iso(c.cancelled) }), for: val(c.for), against: val(c.against), abstain: val(c.abstain), voters: +c.voters || before.voters || 0, need: val(c.need) || 4e7, tx: c.tx || before.tx || null,
    result: stage === "Cancelled" ? "Cancelled" : /expire/.test(s) ? "Passed, then expired" : dead ? (val(c.for) < 4e7 ? "Failed, too few votes" : "Failed") : stage === "Open" ? "Voting is open" : stage === "Posted" ? "Not open yet" : "Passed" };
  Object.assign(x.d, { key: String(c.n), n: +c.n, title: title(c.title), stage, where: x.d.snap ? "Snapshot, then Cactus" : "Cactus only", sites: x.d.snap ? ["Snapshot", "Cactus"] : ["Cactus"], kind: c.offchain ? "Off-chain. There's no contract call in it" : "On-chain, by the timelock contract", sort: x.d.cactus.published || iso(c.start), done: x.d.cactus.executed || x.d.cactus.cancelled || iso(c.end) });
  if (c.by?.addr) x.d.by = { name: short(c.by.name), addr: c.by.addr };
  if (c.topic) x.d.thread = { id: +c.topic, url: `https://gov.uniswap.org/t/${c.topic}` };
  delete x.d.record; if (c.offchain && c.record) x.d.record = `Best official record: ${c.record}`; if (dead) x.d.record = "It wasn't carried out.";
}
for (const e of r.events) if (/ result/.test(e) && e.startsWith("s:")) { const x = find((d) => d.snap?.id === e.split(" ")[0].slice(2)); if (x && !R.snapshot.items.some((s) => s.id === x.d.snap.id)) Object.assign(x.d, { stage: "Cancelled", done: now, record: "Its author took it down." }); }
for (const x of docs) {
  if (JSON.stringify(x.old) !== JSON.stringify(x.d)) put("set", "proposals/" + x.id, x.d, x.v);
  const open = ["Posted", "Open"].includes(x.d.stage), d = x.d;
  if (!d.overview) todo.push({ doc: "proposals/" + x.id, write: ["overview", "explain", "think", "v4"], title: d.title, read: d.cactus?.url || d.snap?.url, thread: d.thread?.url });
  else if (!d.explain) todo.push({ doc: "proposals/" + x.id, write: ["explain", "think"], title: d.title, read: d.cactus?.url || d.snap?.url, thread: d.thread?.url });
  else if (d.cactus && x.old && !x.old.cactus) todo.push({ doc: "proposals/" + x.id, write: ["overview from the on-chain text", "explain, only if the on-chain version changed something", "think"], title: d.title, read: d.cactus.url, thread: d.thread?.url });
  else if (open && d.thread && (Date.parse(now) - Date.parse(d.think?.checked || 0)) / 36e5 > 40) todo.push({ doc: "proposals/" + x.id, write: ["think"], title: d.title, thread: d.thread.url });
}

// 3. Home and the live numbers inside explainers
const facts = structuredClone(meta.facts.data), H = R.home || {};
const same = (p, d, old) => JSON.stringify({ ...d, read: 0 }) === JSON.stringify({ ...old, read: 0 });
if (val(H.treasury?.total) > 1e6 && H.treasury.assets?.length) {
  const t = H.treasury, uni = t.assets.find((x) => x[1] === "UNI"), $ = (s) => "$" + String(s).replace("$", "");
  put("set", "home/treasury", { ...home.treasury.data, total: "$" + Math.round(val(t.total)).toLocaleString("en-US"), assets: t.assets.map((x) => [x[0], x[1], x[2], $(x[3])]), ...(t.small && { small: `${t.small} more tokens are worth almost nothing. Many were sent by strangers.` }), read: now }, home.treasury.version);
  const px = +t.uniPrice || (uni ? val(uni[3]) / val(uni[2]) : 0);
  if (px > 0.2) { facts.uniUsd = px.toFixed(2); const burn = val(facts.burnEth) * +facts.uniUsd; facts.burnUsd = Math.round(burn).toLocaleString("en-US"); facts.burnUsdUp = (Math.round((burn + 300) / 10) * 10).toLocaleString("en-US"); }
} else if (R.cactus?.ok) warn.push("treasury numbers were not read");
if (val(H.burn?.total) >= val(home.burn.data.total)) {
  const b = H.burn, d = structuredClone(home.burn.data), day = now.slice(0, 10), v = +(val(b.total) / 1e6).toFixed(1);
  if (d.points.at(-1).d === day) d.points.at(-1).v = v; else if ((Date.parse(day) - Date.parse(d.points.at(-1).d)) / 864e5 >= 6 || d.points.length < 6) d.points.push({ d: day, v }); else d.points[d.points.length - 1] = { d: day, v };
  facts.burnAll = Math.round(100 + val(b.total) / 1e6) + " million"; facts.circ = `about ${Math.round(900 - val(b.total) / 1e6)} million`; // 1 billion were created, and 100 million were burned at once in 2025
  put("set", "home/burn", { ...d, total: Math.round(val(b.total)).toLocaleString("en-US"), ...(b.rate && { rate: (val(b.rate) / 1e6).toFixed(1).replace(/\.0$/, "") + " million" }), ...(b.pct && { pct: b.pct }), ...(b.chains?.length && { chains: b.chains.map(([n, x]) => ({ n, v: val(x) })).sort((p, q) => q.v - p.v) }), read: now }, home.burn.version);
} else if (R.cactus?.ok) warn.push("burn total was not read, or went down");
if (H.delegates?.top?.length >= 5) {
  const g = H.delegates, M = (s) => (val(s) / 1e6).toFixed(2).replace(/\.?0+$/, "") + " million"; facts.delegated = String(Math.round(val(g.delegated) / 1e6)); if (g.quorum) facts.quorum = M(g.quorum); if (g.threshold) facts.threshold = M(g.threshold);
  put("set", "home/delegates", { ...home.delegates.data, note: `${M(g.delegated)} UNI is delegated in all. ${facts.quorum} votes in favor are needed to pass a proposal.`, top: g.top.map(([n, ad, p, pct, h]) => ({ name: short(n), url: `https://cactushq.xyz/gov/uniswap/delegate/${ad}`, power: p, v: val(p), pct, from: h ? `from ${h} holder${+h === 1 ? "" : "s"}` : "" })), read: now }, home.delegates.version);
} else if (R.cactus?.ok) warn.push("delegates were not read");
if (JSON.stringify(facts) !== JSON.stringify(meta.facts.data)) put("set", "meta/facts", facts, meta.facts.version);

// 4. Forum: which topics are new since last time
const high = r.state.topic || 0; let top = high;
if (R.forum?.ok) for (const t of R.forum.topics || []) if (+t.id > high) { top = Math.max(top, +t.id); r.state.waiting = [...new Set([...(r.state.waiting || []), +t.id])]; }
r.state.topic = top;
r.state.waiting = (r.state.waiting || []).filter((id) => !forum["t" + id] && !(R.forum?.skip || []).includes(id));
for (const id of r.state.waiting) todo.push({ doc: "forum/t" + id, write: ["section", "title", "author", "date", "url", "body", "back", "explain"], title: (R.forum?.topics || []).find((t) => +t.id === id)?.title, read: `https://gov.uniswap.org/raw/${id}/1` });
if (R.urcCommit && R.urcCommit !== r.state.urcCommit) { todo.push({ doc: "forum/urc-N", write: ["every URC whose status or text changed, and any new one"], read: "https://github.com/Uniswap/URCs/tree/main/URCs" }); r.state.urcSeen = R.urcCommit; }

// 5. When something was carried out, the explainers it touches need another look
if (r.events.some((e) => / executed/.test(e)) || r.state.recheck?.length) {
  r.state.recheck = [...new Set([...(r.state.recheck || []), ...r.events.filter((e) => / executed/.test(e)).map((e) => e.split(" ")[0].slice(2))])];
  for (const n of r.state.recheck) todo.push({ doc: "explain/<key> or meta/checks", write: [`recheck every explainer that proposal #${n} changes`], read: `https://cactushq.xyz/gov/uniswap/proposal/${n}` });
}

// 6. When each site was last read
const src = structuredClone(meta.status.data.sources);
for (const k of Object.keys(src)) { const ok = !!R[k]?.ok; src[k] = { ...src[k], ok, last_ok: ok ? now : src[k].last_ok, fails: r.state.fails[k] }; }
put("set", "meta/status", { checked: now, sources: src }, meta.status.version);
put("set", "state/alerts", r.state, state.alerts.version);

const last = ops.pop(); // the alert record goes last, on its own
fs.writeFileSync(path.join(out, "plan.json"), JSON.stringify({ post: r.post, events: r.events, writes: ops, last, todo, warn }, null, 1));
console.log(`EVENTS: ${r.events.join(", ") || "none"}\nWRITES (db_write_files):\n${JSON.stringify(ops)}\nLAST WRITE, just before you finish:\n${JSON.stringify([last])}\nTO WRITE: ${todo.length ? "\n" + todo.map((t) => JSON.stringify(t)).join("\n") : "nothing"}\n${warn.length ? "WARNINGS: " + warn.join("; ") + "\n" : ""}FINAL MESSAGE: ${r.post ? "\n" + r.post : "none, end silently"}`);
