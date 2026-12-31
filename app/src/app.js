// The four screens. Everything shown is read from the page's own database, which the twice-a-day check keeps up to date.
const S = { home: null, proposals: null, forum: {}, status: null, state: "loading" };
let CHECKS = {};
let db = null;
const store = { get(k) { try { return JSON.parse(localStorage.getItem("udh." + k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem("udh." + k, JSON.stringify(v)); } catch { /* storage may be off */ } } };
const I = {
  down: '<svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path d="M2 4.5 7 9.5l5-5"/></svg>',
};
const chev = `<span class="chev">${I.down}</span>`;

// ---------- Loading ----------
async function load() {
  const cached = store.get("home");
  if (cached) { S.home = cached; S.proposals = store.get("proposals"); S.status = store.get("status"); CHECKS = store.get("checks") || {}; FACTS = store.get("facts") || {}; REDO = store.get("redo") || {}; S.state = "saved"; render(); }
  let timer = setTimeout(() => { if (S.state === "loading") { S.state = "late"; render(); } }, 10000);
  try {
    db = await claude.use("db");
    if (!db) throw new Error("no database");
    const rows = async (c) => (await db.collection(c).get()).docs.map((d) => ({ id: d.id, ...d.data() }));
    const [home, props, meta, redo] = await Promise.all([rows("home"), rows("proposals"), rows("meta"), rows("explain").catch(() => [])]);
    REDO = Object.fromEntries(redo.map((x) => [x.id, x]));
    const by = (l, id) => l.find((x) => x.id === id) || null;
    S.home = Object.fromEntries(home.map((h) => [h.id, h]));
    S.proposals = props.sort((a, b) => String(b.sort).localeCompare(String(a.sort)));
    S.status = by(meta, "status"); CHECKS = by(meta, "checks") || {}; FACTS = by(meta, "facts") || {};
    S.state = "ok";
    store.set("home", S.home); store.set("proposals", S.proposals); store.set("status", S.status); store.set("checks", CHECKS); store.set("facts", FACTS); store.set("redo", REDO);
  } catch (e) {
    S.state = S.home ? "saved" : "none";
  }
  clearTimeout(timer);
  if (!$("[data-card][aria-expanded=true],.fold.open,.t.on")) render(); else { pendingRender = true; $("#fresh").outerHTML = freshLine(); }
}
let pendingRender = false;
async function loadForum(sec) {
  if (S.forum[sec] && S.forum[sec].fresh) return;
  const old = store.get("forum." + sec);
  if (old && !S.forum[sec]) S.forum[sec] = { posts: old };
  try {
    if (!db) db = await claude.use("db");
    const r = await db.collection("forum").where("section", "==", sec).get();
    const posts = r.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.date + b.id).localeCompare(a.date + a.id)).slice(0, ["rfc", "urc"].includes(sec) ? 8 : 3);
    S.forum[sec] = { posts, fresh: true };
    store.set("forum." + sec, posts);
  } catch {
    S.forum[sec] ??= { posts: null };
    S.forum[sec].fresh = false;
  }
  if (route().view === "forum" && route().sub === sec) paintPosts(sec);
}

// ---------- Routes: #home, #proposals, #proposal-105, #forum-rfc, #learn-pools ----------
function route() {
  const h = location.hash.slice(1);
  if (h.startsWith("proposal-")) return { view: "proposals", open: h.slice(9) };
  const [v, ...rest] = h.split("-");
  if (["home", "proposals", "forum", "learn"].includes(v)) return { view: v, sub: rest.join("-") };
  return { view: "home", sub: "" };
}
const HERO = {
  home: ["Uniswap DAO", "Follow every vote, see where the money goes, and understand what you're voting on."],
  proposals: ["Proposals", "Each vote from first post to final result, with a plain explainer inside."],
  forum: ["Forum", "Where ideas start, months before anyone votes on them."],
  learn: ["Learn Uniswap", "From your first liquidity pool to hooks and Unichain, one step at a time."],
};
let lastView = "", lastHash = null;
function render() {
  pendingRender = false; openTerm = null;
  const r = route();
  const [h, p] = HERO[r.view];
  $("#hero-t").textContent = h; $("#hero-p").textContent = p;
  $("#hero-c").hidden = r.view !== "home";
  document.title = r.view === "home" ? "Uniswap DAO" : `${h} · Uniswap DAO`;
  $$(".jump a").forEach((a) => (a.dataset.v === r.view ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#view").innerHTML = { home: vHome, proposals: vProposals, forum: vForum, learn: vLearn }[r.view](r);
  $("#fresh").outerHTML = freshLine();
  after($("#view"));
  if (r.view === "forum") { paintPosts(r.sub || "rfc"); loadForum(r.sub || "rfc"); }
  if (r.open) { const b = $(`[data-card="p-${CSS.escape(r.open)}"]`); if (b) { if (b.getAttribute("aria-expanded") !== "true") toggleCard(b); b.scrollIntoView({ block: "start" }); } }
  else if (lastHash !== null && lastHash !== location.hash) {
    const pills = $("#view .pills");
    if (lastView === r.view && pills) scrollTo({ top: pills.getBoundingClientRect().top + scrollY - 90, behavior: "instant" });
    else if (lastView !== r.view) scrollTo({ top: 0, behavior: "instant" });
  }
  lastView = r.view; lastHash = location.hash;
  $$("#view > .pills [aria-current=true]").forEach((x) => centerPill(x));
}
function centerPill(x) { const p = x.parentElement; p.scrollLeft = x.offsetLeft - p.offsetLeft - (p.clientWidth - x.offsetWidth) / 2; }
function after(root) {
  $$(".mk", root).forEach(markTerms);
  $$("[data-sim]", root).forEach((e) => { if (!e.dataset.on) { e.dataset.on = 1; SIMS[e.dataset.sim]?.(e); } });
}
function freshLine() {
  const st = S.status;
  let t = "", warn = false;
  if (S.state === "loading") t = "Loading the saved data…";
  else if (S.state === "late") { t = "Still loading. The Learn screen works in the meantime."; warn = true; }
  else if (S.state === "none") { t = "The saved data can't be reached right now. The Learn screen and every How it works still open. Try again in a moment."; warn = true; }
  else {
    const down = st && st.sources ? Object.values(st.sources).filter((s) => !s.ok) : [];
    t = `${S.state === "saved" ? "Showing the copy saved on this device. " : ""}${st ? `Last checked ${when(st.checked)}.` : ""}`;
    if (down.length) { warn = true; t += ` ${down.map((s) => `${s.name} couldn't be reached, so its numbers are from ${when(s.last_ok)}`).join(". ")}.`; }
  }
  return `<p id="fresh" class="fresh ${warn ? "warn" : ""}" role="status">${esc(t)}</p>`;
}

// ---------- Shared pieces ----------
const how = (key, label = "How it works", cls = "out") => `<button class="btn ${cls}" data-how="${key}" aria-expanded="false" aria-controls="how-${key}">${label}</button>`;
const howBox = (key) => `<div class="fold" id="how-${key}"><div></div></div>`;
function toggleHow(b) {
  const box = document.getElementById("how-" + b.dataset.how), inner = box.firstElementChild;
  const on = !box.classList.contains("open");
  if (on && !inner.innerHTML) { inner.innerHTML = `<div class="how mk">${explainer(HOW[b.dataset.how], "how-" + b.dataset.how)}<div class="nav2"><span></span><button class="btn lt" data-shut="${b.dataset.how}">Close</button></div></div>`; after(inner); }
  box.classList.toggle("open", on);
  b.setAttribute("aria-expanded", on); b.classList.toggle("on", on);
}

// ---------- Home ----------
const isOpen = (p) => { const v = votes(p); return v.some((x) => Date.now() >= +new Date(x.start) && Date.now() < +new Date(x.end)) && !["Cancelled"].includes(p.stage); };
const votes = (p) => [p.snap && { site: "Snapshot", ...p.snap }, p.cactus && { site: "Cactus", ...p.cactus }].filter((x) => x && x.start && x.end);
const openVote = (p) => votes(p).find((x) => Date.now() >= +new Date(x.start) && Date.now() < +new Date(x.end));
const nextVote = (p) => votes(p).find((x) => Date.now() < +new Date(x.start));
function vHome() {
  const h = S.home;
  const P = S.proposals || [];
  const live = P.filter(isOpen), soon = P.filter((p) => !isOpen(p) && nextVote(p));
  const last = P[0];
  const liveCard = `<div class="card dark"><div class="row"><h2>Live now</h2>${how("voting", "How voting works", "lt")}</div>
    ${live.length ? live.map((p) => { const v = openVote(p); return `<div style="margin-top:22px"><p class="big" data-left="${esc(v.end)}">${left(v.end)}</p><p class="mut">left to vote on ${esc(v.site)}</p><p style="font-size:20px;margin:12px 0 16px">${esc(p.title)}</p><a class="btn lt" href="#proposal-${esc(p.key)}">Open this vote</a></div>`; }).join("")
      : `<p style="font-size:24px;font-weight:300;line-height:1.35;margin-top:18px">${S.proposals ? "No vote is open right now." : "Checking for open votes…"}</p>${soon.length ? soon.map((p) => `<p style="margin-top:12px">Next: <a href="#proposal-${esc(p.key)}" style="color:#fff">${esc(p.title)}</a> opens in <span data-left="${esc(nextVote(p).start)}">${left(nextVote(p).start)}</span>.</p>`).join("") : last ? `<p class="mut" style="margin-top:10px">The latest was <a href="#proposal-${esc(last.key)}" style="color:#fff">${esc(last.title)}</a>, ${esc(last.stage.toLowerCase())} ${esc(day(last.done || last.sort))}.</p>` : ""}`}
    ${howBox("voting")}</div>`;
  if (!h || !h.treasury) return `<section class="sec wrap mk">${liveCard}<div class="card"><p class="load">${S.state === "none" ? "The treasury, burn and delegate numbers need the saved data." : "Loading the numbers…"}</p></div></section>`;
  const t = h.treasury, b = h.burn, d = h.delegates;
  const mx = Math.max(...d.top.map((x) => x.v));
  return `<section class="sec wrap mk">${liveCard}</section>
  <section class="sec wrap mk"><div class="head rise"><p class="eye">The numbers</p><h2>What the DAO owns, burns and answers to</h2></div>
  <div class="card rise"><div class="row"><h3>Treasury</h3>${how("treasury")}</div>
    <p class="big" style="margin-top:16px">${esc(t.total)}</p><p class="mut">${esc(t.note)}</p>
    <div style="margin-top:20px">${t.assets.slice(0, 1).map(asset).join("")}</div>
    <div class="fold" id="more-assets"><div>${t.assets.slice(1).map(asset).join("")}<p class="sm mut" style="padding-top:12px">${esc(t.small)}</p></div></div>
    <button class="btn out" data-more="more-assets" data-a="Show the other ${t.assets.length - 1} assets" data-b="Show less" aria-expanded="false">Show the other ${t.assets.length - 1} assets</button>
    <p class="sm mut" style="margin-top:14px">Read ${esc(when(t.read))} from ${link(t.url, "Cactus")}.</p>
    ${howBox("treasury")}</div>
  <div class="card rise"><div class="row"><h3>UNI burned</h3><div class="links">${how("burn", "How the burn works")}${how("fees", "Where the fees come from")}</div></div>
    <div class="grid2" style="margin-top:16px;align-items:center"><div><p class="big">${esc(b.total)}</p><p class="mut">UNI burned from fees since ${esc(day(b.since))}, ${esc(b.extra)}</p>
      <p style="font-size:24px;font-weight:300;margin-top:16px">${esc(b.rate)} UNI a year</p><p class="mut">at the current pace, which is ${esc(b.pct)} of the supply</p></div>
      ${figure({ type: "line", title: "UNI burned so far, in millions", aria: `UNI burned rose from 0 to ${b.total}`, pts: b.points.map((p) => [+new Date(p.d), p.v]), marks: [[+new Date(b.points.at(-1).d), b.points.at(-1).v, `${b.points.at(-1).v}M`, 0, -12, "end"]], x: [day(b.points[0].d), day(b.points.at(-1).d)] })}</div>
    <div class="fold" id="more-burn"><div><div style="padding-top:18px">${FIG.bars({ rows: b.chains.map((c) => ({ l: c.n, v: c.v, t: c.v.toLocaleString("en-US") + " UNI", c: 1 })) })}</div></div></div>
    <button class="btn out" style="margin-top:18px" data-more="more-burn" data-a="Show it chain by chain" data-b="Show less" aria-expanded="false">Show it chain by chain</button>
    <p class="sm mut" style="margin-top:14px">Read ${esc(when(b.read))} from ${link(b.url, esc(b.site))}.</p>
    ${howBox("burn")}${howBox("fees")}</div>
  <div class="card rise"><div class="row"><h3>Biggest delegates</h3>${how("delegation")}</div>
    <p class="mut" style="margin-top:8px">${esc(d.note)}</p>
    <div style="margin-top:12px">${d.top.slice(0, 5).map((x) => dele(x, mx)).join("")}</div>
    <div class="fold" id="more-del"><div>${d.top.slice(5).map((x) => dele(x, mx)).join("")}</div></div>
    ${d.top.length > 5 ? `<button class="btn out" data-more="more-del" data-a="Show ${d.top.length - 5} more" data-b="Show less" aria-expanded="false">Show ${d.top.length - 5} more</button>` : ""}
    <p class="sm mut" style="margin-top:14px">Read ${esc(when(d.read))} from ${link(d.url, "Cactus")}.</p>
    ${howBox("delegation")}</div></section>`;
}
const asset = (a) => `<div class="asset"><b>${esc(a[0])}</b><span>${esc(a[3])}</span><span class="mut sm">${esc(a[1])}</span><span class="mut sm">${esc(a[2])} held</span></div>`;
const dele = (x, mx) => `<div class="asset"><b class="nt">${link(x.url, esc(x.name))}</b><span>${esc(x.power)} votes</span><div class="bar"><i style="width:${(x.v / mx) * 100}%"></i></div><span class="mut sm">${esc(x.pct)} of delegated UNI</span><span class="mut sm">${esc(x.from)}</span></div>`;

// ---------- Proposals ----------
const STAGE = { Executed: "ok", Passed: "ok", Queued: "amb", Open: "live", Posted: "amb", Failed: "bad", Cancelled: "bad" };
const stageOf = (p) => (isOpen(p) ? "Open" : p.stage === "Open" ? "Counting" : p.stage);
let pFilter = "All";
function vProposals() {
  const P = S.proposals;
  const top = `<div class="head rise"><p class="eye">Every vote</p><h2>${P ? `The latest ${P.length}, newest first` : "The latest proposals"}</h2><p>One card per proposal, even when it was voted on in two places. Tap one to open it.</p></div>`;
  if (!P) return `<section class="sec wrap">${top}<p class="load">${S.state === "none" ? "The proposals need the saved data, which can't be reached right now." : "Loading proposals…"}</p></section>`;
  const f = { All: () => true, Open: isOpen, Executed: (p) => p.stage === "Executed", "Did not pass": (p) => ["Failed", "Cancelled"].includes(p.stage) };
  const list = P.filter(f[pFilter]);
  return `<section class="sec"><div class="wrap">${top}</div><div class="pills" role="tablist" aria-label="Filter proposals">${Object.keys(f).map((k) => `<button class="pill" role="tab" data-filter="${k}" aria-selected="${k === pFilter}">${k}</button>`).join("")}</div>
  <div class="wrap mk" style="padding-top:22px">${list.map(pCard).join("") || `<div class="card"><p class="load">${pFilter === "Open" ? "No vote is open right now." : "None in the latest set."}</p></div>`}
  <div class="card rise" style="margin-top:34px"><div class="row"><h3>From passed to carried out</h3>${how("timelock", "How the timelock works")}</div><p class="mut" style="margin-top:8px">A proposal that passes waits two days before anything changes.</p>${howBox("timelock")}</div><p class="mut" style="text-align:center;margin-top:28px">Older votes are on ${link("https://cactushq.xyz/gov/uniswap/proposals", "Cactus")} and ${link("https://snapshot.box/#/s:uniswapgovernance.eth", "Snapshot")}.</p></div></section>`;
}
function pCard(p) {
  const st = stageOf(p), v = openVote(p);
  const c = p.cactus || p.snap;
  return `<article class="card pc rise" id="card-${esc(p.key)}"><button data-card="p-${esc(p.key)}" aria-expanded="false"><h3>${p.n ? `<span class="mut">#${esc(p.n)}</span> ` : ""}${esc(p.title)}</h3>${chev}<span class="meta"><span class="chip ${STAGE[st] || ""}">${esc(st)}</span>${v ? `<span><span data-left="${esc(v.end)}">${left(v.end)}</span> left</span>` : `<span>${esc(day(p.done || p.sort))}</span>`}<span>${num(c.for)} for</span></span></button><div class="fold"><div></div></div></article>`;
}
const PT = { overview: "Overview", explain: "Explainer", votes: "Timeline and votes", think: "What people think" };
function pBody(p) {
  const st = stageOf(p);
  return `<div class="in">${track(p)}<div class="facts"><div><small>Where</small>${esc(p.where)}</div><div><small>How it's carried out</small>${esc(p.kind)}</div><div class="nt"><small>Proposed by</small>${link(`https://etherscan.io/address/${p.by.addr}`, esc(p.by.name))}</div></div>
  <div class="pills" role="tablist" aria-label="Parts of this proposal">${Object.entries(PT).map(([k, t], i) => `<button class="pill" role="tab" data-ptab="${k}" data-key="${esc(p.key)}" aria-selected="${!i}">${t}</button>`).join("")}</div>
  <div class="pane mk" data-pane="p">${pPane(p, "overview")}</div>${voteBox(p)}</div>`;
}
function voteBox(p) {
  const v = openVote(p) || votes(p).at(-1) || p.cactus || p.snap;
  const open = !!openVote(p), soon = !open && Date.now() < +new Date(v.start);
  return `<div class="box"><p><b>${open ? `Vote on ${esc(v.site)}` : soon ? `Voting opens ${esc(when(v.start))}` : "Official page"}</b><br><span class="mut">${open || soon ? `${soon ? "This is the page where you'll vote. " : ""}Tapping the link may open Safari, where your wallet isn't connected. Copy it and paste it into your wallet's own browser instead.` : "Voting has ended. The page still shows every vote."}</span></p><div class="links"><a class="btn" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer">Open ${esc(v.site)}</a><button class="btn out" data-copy="${esc(v.url)}">Copy the link</button></div></div>`;
}
function track(p) {
  const s = p.stage, failed = ["Failed", "Cancelled"].includes(s);
  const c = p.cactus, sn = p.snap;
  const steps = [["Forum", !!p.thread], ["Snapshot", sn ? (sn.passed === false ? "n" : sn.passed || +new Date(sn.start) < Date.now()) : false], ["On-chain vote", c ? (failed ? "n" : +new Date(c.start) < Date.now()) : false], ["Timelock", !!(c && c.queued)], ["Executed", !!(c && c.executed)]];
  return `<div class="track nt" role="img" aria-label="Progress: ${steps.filter((x) => x[1] && x[1] !== "n").map((x) => x[0]).join(", ") || "not started"}${failed ? ". Stopped: " + s : ""}">${steps.map(([t, y]) => `<div class="${y === "n" ? "n" : y ? "y" : ""}">${t}</div>`).join("")}</div>`;
}
function pPane(p, tab) {
  if (tab === "overview" && !p.overview) return `<p class="mut">The text is being copied over. Until then, read it on the official page below.</p>`;
  if (tab === "overview") return `<p class="mut sm" style="margin-bottom:10px">Word for word, from the ${esc(p.overview.from)}.</p><div class="orig">${md(p.overview.text)}</div>${p.thread ? `<p class="sm" style="margin-top:14px">${link(p.thread.url, "Read the full proposal and discussion on the forum")}</p>` : ""}`;
  if (tab === "explain") return `${explainer(p.explain, "p-" + p.key) || '<p class="mut">The explainer is being written. It will be here after the next check.</p>'}${p.v4 ? `<div class="box"><p>This one changes Uniswap v4, which is built around hooks.</p><a class="btn out" href="#learn-hooks">See how hooks work</a></div>` : ""}`;
  if (tab === "think") return !p.think || !p.think.points?.length ? `<p class="mut">${esc(p.think?.none || "The forum thread has no real discussion yet.")}</p>${p.thread ? `<p style="margin-top:12px">${link(p.thread.url, "Open the thread")}</p>` : ""}` : `<p class="mut" style="margin-bottom:14px">${esc(p.think.lead || "The main ideas from the forum thread, in our words.")}</p><div class="think">${p.think.points.map((x) => `<div class="${x.s === "for" ? "f" : x.s === "against" ? "a" : ""}"><small>${{ for: "In favor", against: "Against or doubtful", note: "Worth knowing" }[x.s]}</small>${own(x.t)}</div>`).join("")}</div><p class="sm" style="margin-top:14px">${link(p.thread.url, "Read the whole thread")}<span class="mut">, last read ${esc(day(p.think.checked))}.</span></p>`;
  const tl = [];
  if (p.snap) { tl.push([p.snap.start, "Snapshot vote opened"]); tl.push([p.snap.end, `Snapshot vote ${+new Date(p.snap.end) > Date.now() ? "closes" : "closed"}`, p.snap.result]); }
  if (p.cactus) { const c = p.cactus; if (c.published) tl.push([c.published, "Put on-chain"]); tl.push([c.start, "On-chain voting opened"]); tl.push([c.end, `On-chain voting ${+new Date(c.end) > Date.now() ? "closes" : "closed"}`, c.result]); if (c.cancelled) tl.push([c.cancelled, "Cancelled"]); if (c.queued) tl.push([c.queued, "Queued in the timelock", "The two-day wait starts"]); if (c.executed) tl.push([c.executed, "Executed"]); }
  tl.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
  const box = (v, need) => figure({ type: "bars", title: `${v.site}: ${v.result}`, rows: [{ l: "For", v: +v.for, t: num(v.for), c: 3 }, { l: "Against", v: +v.against, t: num(v.against), c: 1 }, { l: "Abstain", v: +v.abstain, t: num(v.abstain), c: 5 }], mark: { v: v.need, l: `Needs ${num(v.need)} UNI voting for. ${v.for >= v.need ? "Reached." : "Not reached."}` }, cap: `${(+v.voters).toLocaleString("en-US")} addresses voted.` });
  return `<div class="grid2" style="align-items:start"><div>${p.cactus ? box({ site: "On-chain vote", ...p.cactus }) : ""}${p.snap ? `<div style="${p.cactus ? "margin-top:16px" : ""}">${box({ site: "Snapshot", ...p.snap })}</div>` : ""}</div><div>${FIG.time({ steps: tl.map((x) => [when(x[0]), x[1], x[2]]) })}
  <div class="links" style="margin-top:20px">${p.cactus?.tx ? `<a class="btn out" href="https://etherscan.io/tx/${esc(p.cactus.tx)}" target="_blank" rel="noopener noreferrer">See the execution on Etherscan</a>` : p.stage === "Executed" || p.stage === "Passed" ? `<span class="mut">${mdInline(p.record || "No official execution record was found.")}</span>` : ""}${p.cactus && p.snap ? `<a class="btn out" href="${esc(p.snap.url)}" target="_blank" rel="noopener noreferrer">Open the Snapshot vote</a>` : ""}</div></div></div>`;
}
function toggleCard(b) {
  const f = b.nextElementSibling, inner = f.firstElementChild, on = b.getAttribute("aria-expanded") !== "true";
  if (on && !inner.innerHTML) {
    const id = b.dataset.card;
    if (id[0] === "p") { const p = S.proposals.find((x) => x.key === id.slice(2)); inner.innerHTML = pBody(p); }
    else { const [, sec, pid] = id.split("|"); inner.innerHTML = fBody(S.forum[sec].posts.find((x) => x.id === pid)); }
    after(inner);
  }
  b.setAttribute("aria-expanded", on); f.classList.toggle("open", on);
  if (!on && pendingRender) setTimeout(() => { if (!$("[data-card][aria-expanded=true],.fold.open")) { const y = scrollY; render(); scrollTo({ top: y, behavior: "instant" }); } }, 420);
}

// ---------- Forum ----------
function vForum(r) {
  const cur = FORUM.find((f) => f.id === r.sub) || FORUM[0];
  return `<div class="pills" style="padding-top:52px" role="navigation" aria-label="Forum sections">${FORUM.map((f) => `<a class="pill" href="#forum-${f.id}" aria-current="${f === cur}">${esc(f.name)}</a>`).join("")}</div>
  <section class="wrap" style="padding-top:34px"><div class="head"><p class="eye">Forum section</p><h2>${esc(cur.full || cur.name)}</h2><p class="mk">${own(cur.lead)}</p></div>
  ${cur.about ? `<div class="card mk rise">${explainer(cur.about, "forum-" + cur.id)}</div>` : ""}
  ${cur.none ? "" : `<div class="head" style="margin:44px auto 20px"><h2 style="font-size:32px">${esc(cur.latest || "Latest posts")}</h2></div><div id="posts" class="mk"></div>`}
  ${cur.go ? `<p style="text-align:center;margin-top:24px"><a class="btn" href="${cur.go[0]}">${esc(cur.go[1])}</a></p>` : ""}
  <p style="text-align:center;padding:24px 0 72px"><a href="${esc(cur.url)}" target="_blank" rel="noopener noreferrer">Open this section on the forum</a></p></section>`;
}
function paintPosts(sec) {
  const el = $("#posts");
  if (!el || $("[data-card][aria-expanded=true]", el)) return;
  const f = S.forum[sec];
  if (!f || (!f.posts && f.fresh === undefined)) { el.innerHTML = '<p class="load">Loading posts…</p>'; return; }
  if (!f.posts) { el.innerHTML = '<div class="card"><p class="load">The saved posts can\'t be reached right now.</p></div>'; return; }
  el.innerHTML = f.posts.map((p) => `<article class="card pc"><button data-card="f|${sec}|${esc(p.id)}" aria-expanded="false"><h3>${esc(p.title)}</h3>${chev}<span class="meta">${p.status ? `<span class="chip ${p.status === "Final" ? "ok" : "amb"}">${esc(p.status)}</span>` : ""}<span>${esc(p.author)}</span><span>${esc(day(p.date))}</span></span></button><div class="fold"><div></div></div></article>`).join("");
}
const FT = { post: "Original post", back: "Background", explain: "Explainer" };
function fBody(p) {
  const tabs = Object.entries(FT).filter(([k]) => k !== "back" || p.back);
  return `<div class="in"><div class="pills" role="tablist" aria-label="Parts of this post">${tabs.map(([k, t], i) => `<button class="pill" role="tab" data-ftab="${k}" data-sec="${esc(p.section)}" data-key="${esc(p.id)}" aria-selected="${!i}">${t}</button>`).join("")}</div><div class="pane mk" data-pane="f">${fPane(p, "post")}</div></div>`;
}
function fPane(p, tab) {
  if (tab === "back") return explainer(p.back, "b-" + p.id);
  if (tab === "explain") return explainer(p.explain, "f-" + p.id);
  const fp = firstPara(p.body);
  return `<div class="orig" data-full="0">${fp.h}</div>${p.left ? `<p class="sm mut" style="margin-top:10px">${esc(p.left)}</p>` : ""}<div class="links" style="margin-top:16px"><button class="btn" data-fullpost="${esc(p.id)}" data-sec="${esc(p.section)}" aria-expanded="false">Show the full post</button><a class="btn out" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${p.section === "urc" ? "Open the official copy" : "Open on the forum"}</a></div>`;
}

// ---------- Learn ----------
let vNow = "v1", cmp = ["v2", "v4"], stop = 0;
function vLearn(r) {
  const i = Math.max(0, LEARN.findIndex((x) => x.id === r.sub)), c = LEARN[i], n = LEARN[i + 1];
  let body = "";
  if (c.id === "versions") body = `<div class="card mk"><div class="pills" role="tablist" aria-label="Uniswap versions">${["v1", "v2", "v3", "v4"].map((v) => `<button class="pill" role="tab" data-ver="${v}" aria-selected="${v === vNow}">Version ${v[1]}</button>`).join("")}</div><div class="pane mk" data-pane="v">${explainer(VERSIONS[vNow], "learn-versions-" + vNow)}</div></div><div class="card mk rise" id="compare">${cmpView()}</div>`;
  else if (c.id === "unichain") body = `<div class="card mk">${explainer({ ...c.x, quiet: true }, "learn-unichain")}<div id="trip" style="margin-top:28px">${tripView()}</div></div>${c.more ? `<div class="card mk rise">${explainer(c.more, "learn-unichain-more")}</div>` : ""}`;
  else body = `<div class="card mk">${explainer(c.x, "learn-" + c.id)}</div>`;
  return `<div class="pills" style="padding-top:52px" role="navigation" aria-label="Learn topics">${LEARN.map((x) => `<a class="pill" href="#learn-${x.id}" aria-current="${x === c}">${esc(x.name)}</a>`).join("")}</div>
  <section class="wrap" style="padding-top:34px;padding-bottom:72px"><div class="head"><p class="eye">Step ${i + 1} of ${LEARN.length}</p><h2>${esc(c.title)}</h2><p class="mk">${own(c.lead)}</p></div>${body}
  <div class="nav2" style="margin-top:28px">${i ? `<a class="btn out" href="#learn-${LEARN[i - 1].id}">Back</a>` : "<span></span>"}${n ? `<a class="btn" href="#learn-${n.id}">Next: ${esc(n.name)}</a>` : `<a class="btn" href="#proposals">Now read a proposal</a>`}</div></section>`;
}
function compare(a, b) {
  const V = ["v1", "v2", "v3", "v4"], [x, y] = [a, b].map((v) => V.indexOf(v)).sort((p, q) => p - q);
  const o = { from: V[x], to: V[y], added: [], removed: [], changed: [], same: [], gone: [] };
  for (const f of FEATURES) {
    const p = f.v[x], q = f.v[y];
    const between = V.slice(x + 1, y).map((v, k) => [v, f.v[x + 1 + k]]);
    if (!p && !q) { const had = between.filter(([, t]) => t); if (had.length) o.gone.push(`**${f.n}:** only in ${had.map(([v]) => v).join(" and ")}. ${had[0][1]}`); continue; }
    const mid = between.filter(([, t], k, l) => t && t !== p && t !== q && (!k || l[k - 1][1] !== t));
    const since = V.slice(x + 1, y).find((v, k) => f.v.slice(x + 1 + k, y + 1).every((t) => t === q));
    const tail = since ? ` (since ${since})` : "";
    if (!p) o.added.push(`**${f.n}:** ${q}${tail}`);
    else if (!q) o.removed.push(`**${f.n}:** ${p}`);
    else if (p !== q) o.changed.push({ n: f.n, p, q, mid, tail });
    else { const d = between.filter(([, t]) => t !== p); o.same.push(`**${f.n}:** ${p}${d.length ? ` Not so in ${d.map(([v]) => v).join(" and ")}: ${d[0][1].charAt(0).toLowerCase()}${d[0][1].slice(1)}` : ""}`); }
  }
  return o;
}
function cmpView() {
  const o = compare(...cmp), same = cmp[0] === cmp[1];
  const opt = (sel) => ["v1", "v2", "v3", "v4"].map((v) => `<option value="${v}" ${v === sel ? "selected" : ""}>Version ${v[1]}</option>`).join("");
  const blk = (cls, h, l) => (l.length ? `<div class="${cls}"><h5>${h}</h5><ul>${l.map((t) => (t.n ? `<li>${own(`**${t.n}**`)}<br>${o.from}: ${own(t.p)}${t.mid.map(([v, x]) => `<br>${v}: ${own(x)}`).join("")}<br>${o.to}${esc(t.tail)}: ${own(t.q)}</li>` : `<li>${own(t)}</li>`)).join("")}</ul></div>` : "");
  return `<div class="row"><h3>Compare any two versions</h3></div><p class="mut" style="margin:8px 0 18px">Pick them in either order. The change is always shown from the older one to the newer one.</p>
  <div class="cmpsel"><label for="cmp-a">First<select id="cmp-a">${opt(cmp[0])}</select></label><span>and</span><label for="cmp-b">Second<select id="cmp-b">${opt(cmp[1])}</select></label></div>
  <div class="mk" id="cmp-out">${same ? '<p style="margin-top:18px">Those are the same version. Pick two different ones.</p>' : `<p style="font-size:20px;font-weight:300;margin-top:20px">From ${o.from} to ${o.to}</p>${+o.to[1] - +o.from[1] > 1 ? `<p class="mut">This includes everything that came in between.</p>` : ""}<div class="dl">${blk("a", "Added", o.added)}${blk("c", "Changed", o.changed)}${blk("r", "Removed", o.removed)}${blk("s", "Stayed the same", o.same)}${blk("s", "Came and went in between", o.gone)}</div>`}</div>`;
}
function tripView() {
  const s = TRIP[stop];
  return `<h4 style="font-size:23px;font-weight:400;margin-bottom:6px">Follow one swap through Unichain</h4><p class="mut" style="margin-bottom:16px">Tap a stop, or use Next.</p><div class="stops" role="tablist" aria-label="Stops on the journey">${TRIP.map((t, i) => `<button class="stop" role="tab" data-stop="${i}" aria-selected="${i === stop}">${ICON[t.icon]}${esc(t.name)}</button>`).join("")}</div><div class="pane mk" id="stop-out">${explainer({ open: s.open, parts: s.parts, src: s.src }, "learn-unichain-" + (stop + 1))}</div><div class="nav2">${stop ? `<button class="btn out" data-stop="${stop - 1}">Back</button>` : "<span></span>"}${stop < TRIP.length - 1 ? `<button class="btn" data-stop="${stop + 1}">Next: ${esc(TRIP[stop + 1].name)}</button>` : `<button class="btn out" data-stop="0">Start again</button>`}</div>`;
}

// ---------- Taps ----------
const selTab = (b) => $$(".pill", b.parentElement).forEach((x) => x.setAttribute("aria-selected", x === b));
function pane(b, name, html) { const p = b.closest(".in,.card").querySelector(`[data-pane="${name}"]`); openTerm = null; p.style.animation = "none"; void p.offsetWidth; p.style.animation = ""; p.innerHTML = html; if (p.classList.contains("mk")) markTerms(p); after(p); centerPill(b); }
document.addEventListener("click", (e) => {
  const q = (s) => e.target.closest(s);
  let b;
  if ((b = q(".t"))) { e.preventDefault(); e.stopPropagation(); return tapTerm(b); }
  if ((b = q("[data-card]"))) return toggleCard(b);
  if ((b = q("[data-how]"))) return toggleHow(b);
  if ((b = q("[data-shut]"))) { const o = $(`[data-how="${b.dataset.shut}"]`); toggleHow(o); o.scrollIntoView({ block: "center" }); return; }
  if ((b = q("[data-more]"))) { const on = !$("#" + b.dataset.more).classList.contains("open"); $("#" + b.dataset.more).classList.toggle("open", on); b.textContent = on ? b.dataset.b : b.dataset.a; b.setAttribute("aria-expanded", on); return; }
  if ((b = q("[data-filter]"))) { pFilter = b.dataset.filter; const y = scrollY; render(); scrollTo({ top: y, behavior: "instant" }); return; }
  if ((b = q("[data-ptab]"))) { selTab(b); return pane(b, "p", pPane(S.proposals.find((p) => p.key === b.dataset.key), b.dataset.ptab)); }
  if ((b = q("[data-ftab]"))) { selTab(b); return pane(b, "f", fPane(S.forum[b.dataset.sec].posts.find((p) => p.id === b.dataset.key), b.dataset.ftab)); }
  if ((b = q("[data-fullpost]"))) {
    const p = S.forum[b.dataset.sec].posts.find((x) => x.id === b.dataset.fullpost), box = b.closest(".pane").querySelector(".orig"), on = box.dataset.full === "0";
    openTerm = null; box.dataset.full = on ? "1" : "0"; box.innerHTML = on ? md(p.body) : firstPara(p.body).h; markTerms(box);
    b.textContent = on ? "Show only the first paragraph" : "Show the full post"; b.setAttribute("aria-expanded", on);
    if (!on) box.scrollIntoView({ block: "center" });
    return;
  }
  if ((b = q("[data-copy]"))) { const done = (t) => { b.textContent = t; setTimeout(() => (b.textContent = "Copy the link"), 2200); }; try { navigator.clipboard.writeText(b.dataset.copy).then(() => done("Copied"), () => showCopy(b)); } catch { showCopy(b); } return; }
  if ((b = q("[data-ver]"))) { vNow = b.dataset.ver; selTab(b); return pane(b, "v", explainer(VERSIONS[vNow], "learn-versions-" + vNow)); }
  if ((b = q("[data-stop]"))) { stop = +b.dataset.stop; openTerm = null; const t = $("#trip"); const y = t.getBoundingClientRect().top; t.innerHTML = tripView(); markTerms($("#stop-out")); after(t); if (y < 0) t.scrollIntoView({ block: "start" }); }
});
function showCopy(b) { if (b.nextElementSibling?.matches("input")) return; const i = document.createElement("input"); i.readOnly = true; i.value = b.dataset.copy; i.setAttribute("aria-label", "Link to copy"); i.style.cssText = "width:100%;font-size:16px;padding:12px;border-radius:10px;border:1px solid #9dbbe0"; b.after(i); i.select(); }
document.addEventListener("change", (e) => { if (/^cmp-[ab]$/.test(e.target.id)) { cmp[e.target.id === "cmp-a" ? 0 : 1] = e.target.value; openTerm = null; const id = e.target.id; $("#compare").innerHTML = cmpView(); markTerms($("#cmp-out")); $("#" + id).focus(); } });
document.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".t")) { e.preventDefault(); tapTerm(e.target); } if (e.key === "Escape") closeTerm(); });
addEventListener("hashchange", render);
setInterval(() => $$("[data-left]").forEach((x) => (x.textContent = left(x.dataset.left))), 30000);
let seen = Date.now();
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - seen > 15 * 60000) { seen = Date.now(); Object.values(S.forum).forEach((f) => (f.fresh = false)); load(); } });
render();
load();
