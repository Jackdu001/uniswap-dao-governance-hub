// Adds written parts (overview, explainer, a forum post, ...) to the plan that check.mjs made, after checking their shape.
// node words.mjs add <dir> <collection/id> <fields.json> <listing file>   adds or replaces those fields in one document
// node words.mjs done <dir> recheck|urc|skip:<topic id>                  marks a task as finished in the alert record
// node words.mjs list <dir>                                              prints every write, in order
import fs from "node:fs"; import path from "node:path";
const [cmd, dir, ...rest] = process.argv.slice(2), planF = path.join(dir, "plan.json"), plan = JSON.parse(fs.readFileSync(planF, "utf8")), save = () => fs.writeFileSync(planF, JSON.stringify(plan, null, 1));
const errs = [], bad = (m) => errs.push(m), str = (x) => typeof x === "string" && x.trim().length > 0;
const HOSTS = /^https:\/\/([a-z0-9-]+\.)*(uniswap\.org|uniswapfoundation\.org|cactushq\.xyz|snapshot\.(box|org)|github\.com|etherscan\.io|unichain\.org|sec\.gov|robinhood\.com|optimism\.io|base\.org|ethereum\.org)(\/|$)/;
const TYPES = { flow: (f) => f.nodes?.length > 1 && f.nodes.every((n) => str(n.t)), fan: (f) => str(f.from?.t) && f.to?.length && f.to.every((n) => str(n.t)), split: (f) => f.parts?.every((p) => str(p.l) && p.v >= 0), bars: (f) => f.rows?.every((r) => str(r.l) && r.v >= 0), vs: (f) => f.cols?.length === 2 && f.rows?.every((r) => r.length === 3 && r.every(str)), time: (f) => f.steps?.every((s) => s.length >= 2 && s.every(str)), line: (f) => f.pts?.length > 1 && f.pts.every((p) => p.length === 2) && f.x?.length === 2 };
export function checkWords(x, at) {
  if (!str(x?.open)) bad(`${at}: "open" is missing`);
  if (!Array.isArray(x?.parts) || !x.parts.length) return bad(`${at}: "parts" is missing`);
  x.parts.forEach((p, i) => {
    const w = `${at} part ${i + 1}`;
    if (!["p", "ol", "pairs", "fig"].some((k) => p[k])) bad(`${w}: empty`);
    for (const k of Object.keys(p)) if (!["h", "p", "ol", "pk", "lab", "pairs", "fig", "after", "wide", "go", "sim"].includes(k)) bad(`${w}: unknown field ${k}`);
    if (p.pairs && !p.pairs.every((q) => q.length === 2 && q.every(str))) bad(`${w}: each pair is [rule, example]`);
    if (p.lab && !(p.lab.length === 2 && p.lab.every(str))) bad(`${w}: "lab" is two short labels`);
    if (p.ol && !p.ol.every(str)) bad(`${w}: ol holds plain strings`);
    if (p.fig && !(TYPES[p.fig.type]?.(p.fig))) bad(`${w}: figure "${p.fig.type}" has the wrong shape`);
  });
  if (!x.src?.length || !x.src.every((s) => s.length === 2 && HOSTS.test(s[1]))) bad(`${at}: needs sources as [title, https link] on an official site`);
  if (!/^\d{4}-\d\d-\d\d$/.test(x.checked || "")) bad(`${at}: "checked" must be a date like 2027-01-05`);
  const all = JSON.stringify(x); if (/[—–]/.test(all.replace(/https?:[^"]*/g, ""))) bad(`${at}: use commas or full stops instead of dashes`); if (/<[a-z/]/i.test(all)) bad(`${at}: no HTML`); if (/\p{Extended_Pictographic}/u.test(all)) bad(`${at}: no emoji`);
}
if (cmd === "add") {
  const [p, ff, listing] = rest, f = path.join(dir, p.replace("/", "__") + ".json"), add = JSON.parse(fs.readFileSync(ff, "utf8"));
  const row = listing && fs.existsSync(listing) ? fs.readFileSync(listing, "utf8").split("\n").filter((l) => l.trim().startsWith("{")).map((l) => JSON.parse(l)).find((d) => d.id === p.split("/")[1]) : null;
  const base = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : row?.data || {}, d = p.startsWith("explain/") ? add : { ...base, ...add }, col = p.split("/")[0];
  if (col === "explain") checkWords(d, p); else for (const k of ["explain", "back"]) if (d[k]) checkWords(d[k], `${p} ${k}`);
  if (col === "proposals") { if (!str(d.overview?.text) || !str(d.overview?.from)) bad("overview needs {from, text}"); if (!d.explain) bad("explain is missing"); if (!d.think || !(d.think.points?.every((x) => ["for", "against", "note"].includes(x.s) && str(x.t)) || str(d.think.none))) bad("think needs points [{s, t}] or none"); if (typeof d.v4 !== "boolean") bad("v4 must be true or false"); }
  if (col === "forum") { for (const k of ["section", "title", "author", "date", "url", "body"]) if (!str(d[k])) bad(`${k} is missing`); if (!d.explain) bad("explain is missing"); if (!["rfc", "urc", "fees", "foundation", "service", "delegation", "meta", "site", "v4", "cfm", "uncat"].includes(d.section)) bad("unknown section"); }
  if (JSON.stringify(d).length > 230000) bad("too long for one document");
  if (errs.length) { console.log("NOT ADDED. Fix these and run it again:\n- " + errs.join("\n- ")); process.exit(1); }
  fs.writeFileSync(f, JSON.stringify(d));
  if (!plan.writes.some((w) => w.path === p)) plan.writes.push({ op: "set", path: p, file_path: path.resolve(f), ...(row && { ifVersion: row.version }) });
  save(); console.log("added " + p);
} else if (cmd === "done") {
  const f = plan.last.file_path, s = JSON.parse(fs.readFileSync(f, "utf8"));
  for (const w of rest) { if (w === "recheck") s.recheck = []; if (w === "urc") { s.urcCommit = s.urcSeen; delete s.urcSeen; } if (w.startsWith("skip:")) s.waiting = s.waiting.filter((x) => x !== +w.slice(5)); if (w.startsWith("forum:")) s.waiting = s.waiting.filter((x) => x !== +w.slice(6)); }
  fs.writeFileSync(f, JSON.stringify(s)); console.log("marked");
} else console.log(`WRITES (db_write_files):\n${JSON.stringify(plan.writes)}\nLAST WRITE, just before you finish:\n${JSON.stringify([plan.last])}\nFINAL MESSAGE: ${plan.post ? "\n" + plan.post : "none, end silently"}`);
