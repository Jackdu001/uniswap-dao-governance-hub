// Small helpers shared by every screen: escaping, a safe Markdown reader, tap-to-open terms and the diagram kit.
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// Links that open from inside someone else's text are limited to the official sites below. Anything else stays as plain text.
const OK_HOSTS = ["uniswap.org", "uniswapfoundation.org", "github.com", "snapshot.box", "snapshot.org", "cactushq.xyz", "etherscan.io", "unichain.org", "robinhood.com"];
function safeUrl(u) {
  try {
    const x = new URL(u);
    return x.protocol === "https:" && !x.username ? x : null;
  } catch { return null; }
}
const okHost = (u) => { const x = safeUrl(u); return !!x && OK_HOSTS.some((h) => x.hostname === h || x.hostname.endsWith("." + h)); };
const link = (u, text) => (safeUrl(u) ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${text}</a>` : text);

// ---------- Markdown ----------
function mdInline(src) {
  const keep = [];
  const hold = (html) => `\u0001${keep.push(html) - 1}\u0002`;
  let s = String(src);
  s = s.replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, __, c) => hold(`<code>${esc(c.trim())}</code>`));
  s = s.replace(/\\([\\`*_{}\[\]()#+\-.!|<>~&$])/g, (_, c) => hold(esc(c)));
  s = s.replace(/\[((?:[^\[\]]|\[[^\]]*\])*)\]\(\s*<?([^)\s>]+(?:\([^)\s]*\)[^)\s>]*)?)>?(?:\s+"[^"]*")?\s*\)/g, (_, t, u) => hold(okHost(u) ? link(u, mdInline(t)) : mdInline(t)));
  s = s.replace(/<(https?:\/\/[^\s>]+)>/g, (_, u) => hold(okHost(u) ? link(u, esc(u)) : esc(u)));
  s = s.replace(/https?:\/\/[^\s<>()\[\]"'\u0001]+[^\s<>()\[\]"'.,;:!?*_\u0001]/g, (u) => hold(okHost(u) ? link(u, esc(u)) : esc(u)));
  s = esc(s);
  s = s.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, "<b><i>$1</i></b>");
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, "<b>$1</b>").replace(/(^|[^\w])__(?=\S)([\s\S]*?\S)__(?!\w)/g, "$1<b>$2</b>");
  s = s.replace(/\*(?=[^\s*])([^*]*?[^\s*])\*/g, "<i>$1</i>").replace(/(^|[^\w])_(?=\S)([^_]*?\S)_(?!\w)/g, "$1<i>$2</i>");
  s = s.replace(/~~(.+?)~~/g, "<s>$1</s>");
  while (/\u0001\d+\u0002/.test(s)) s = s.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[i]);
  return s;
}
const reItem = /^(\s*)([-*+]|\d+[.)])\s+(.*)$/;
function mdBlocks(src) {
  const L = String(src).replace(/\r/g, "").replace(/\t/g, "    ").split("\n");
  const out = [];
  let i = 0;
  const isTable = (n) => /\|/.test(L[n] || "") && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(L[n + 1] || "") && /-/.test(L[n + 1]);
  const starts = (n) => /^\s*(#{1,6}\s|>|```|~~~)/.test(L[n]) || reItem.test(L[n]) || /^\s*([-*_])(\s*\1){2,}\s*$/.test(L[n]) || isTable(n);
  while (i < L.length) {
    const l = L[i];
    if (!l.trim()) { i++; continue; }
    let m;
    if ((m = l.match(/^\s*(```|~~~)/))) {
      const b = [];
      i++;
      while (i < L.length && !L[i].trim().startsWith(m[1])) b.push(L[i++]);
      i++;
      out.push({ k: "pre", h: `<pre><code>${esc(b.join("\n"))}</code></pre>`, t: b.join(" ") });
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { out.push({ k: "hr", h: "<hr>", t: "" }); i++; continue; }
    if ((m = l.match(/^\s*(#{1,6})\s+(.*?)\s*#*\s*$/))) { const n = Math.min(m[1].length, 4); out.push({ k: "h", h: `<h${n} data-md>${mdInline(m[2])}</h${n}>`, t: m[2] }); i++; continue; }
    if (/^\s*>/.test(l)) {
      const b = [];
      while (i < L.length && L[i].trim() && (/^\s*>/.test(L[i]) || !starts(i))) b.push(L[i++].replace(/^\s*>\s?/, ""));
      out.push({ k: "quote", h: `<blockquote>${mdBlocks(b.join("\n")).map((x) => x.h).join("")}</blockquote>`, t: b.join(" ") });
      continue;
    }
    if (isTable(i)) {
      const cells = (r) => r.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map((c) => mdInline(c.trim().replace(/\\\|/g, "|")));
      const hd = cells(L[i]);
      i += 2;
      const rows = [];
      while (i < L.length && /\|/.test(L[i])) rows.push(cells(L[i++]));
      const lab = hd.map((h) => esc(h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&")));
      out.push({ k: "table", h: `<table class="stack"><thead><tr>${hd.map((h) => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, n) => `<td data-l="${lab[n] || ""}">${c}</td>`).join("")}</tr>`).join("")}</tbody></table>`, t: "" });
      continue;
    }
    if ((m = l.match(reItem))) {
      const base = m[1].length;
      const ord = /\d/.test(m[2]);
      const start = parseInt(m[2], 10);
      const items = [];
      while (i < L.length) {
        const q = L[i].match(reItem);
        if (q && q[1].length <= base + 1 && /\d/.test(q[2]) === ord) { items.push([q[3]]); i++; continue; }
        if (q && q[1].length <= base + 1) break;
        if (!L[i].trim()) {
          const nx = L.slice(i + 1).find((z) => z.trim());
          const ni = nx && nx.match(reItem);
          if (nx && ((ni && (ni[1].length > base + 1 || /\d/.test(ni[2]) === ord)) || /^\s{2,}\S/.test(nx) && nx.search(/\S/) > base + 1)) { items[items.length - 1].push(""); i++; continue; }
          break;
        }
        if (L[i].search(/\S/) <= base && starts(i)) break;
        items[items.length - 1].push(L[i].replace(new RegExp(`^\\s{0,${base + (ord ? 3 : 2)}}`), ""));
        i++;
      }
      const inner = (a) => { const b = mdBlocks(a.join("\n")); return b.length && b[0].k === "p" ? b[0].in + b.slice(1).map((x) => x.h).join("") : b.map((x) => x.h).join(""); };
      const tag = ord ? "ol" : "ul";
      out.push({ k: "list", h: `<${tag}${ord && start > 1 ? ` start="${start}"` : ""}>${items.map((a) => `<li>${inner(a)}</li>`).join("")}</${tag}>`, t: "" });
      continue;
    }
    const b = [];
    while (i < L.length && L[i].trim() && (!b.length || !starts(i))) b.push(L[i++].trim());
    const h = b.map(mdInline).join("<br>");
    out.push({ k: "p", in: h, h: `<p>${h}</p>`, t: b.join(" ") });
  }
  return out;
}
const md = (s) => mdBlocks(s).map((b) => b.h).join("");
function firstPara(s) {
  const b = mdBlocks(s);
  return b.find((x) => x.k === "p" && x.t.replace(/[*_`]/g, "").length > 60 && !/^(\*|_)*(discussion|snapshot|author|executed onchain)/i.test(x.t)) || b.find((x) => x.k === "p") || b[0] || { h: "" };
}

// ---------- Live facts used inside explainers: {{name}} ----------
let FACTS = {};
const fill = (s) => String(s).replace(/\{\{(\w+)\}\}/g, (_, k) => FACTS[k] ?? BASE_FACTS[k] ?? "?");
// Our own text allows **bold** and [words](https://...) only.
const own = (s) => esc(fill(s)).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (_, t, u) => link(u.replace(/&amp;/g, "&"), t)).replace(/\[([^\]]+)\]\((#[a-z0-9-]+)\)/g, '<a href="$2">$1</a>');

// ---------- Terms: tap a word, only that word's meaning opens, right there ----------
const TERM_LIST = [];
for (const [key, t] of Object.entries(TERMS)) for (const w of [key, ...(t.a || [])]) TERM_LIST.push([w, key]);
TERM_LIST.sort((a, b) => b[0].length - a[0].length);
const termKey = new Map(TERM_LIST.map(([w, k]) => [w.toLowerCase(), k]));
const reTerm = new RegExp(`(?<![\\w$@./#-])(${TERM_LIST.map(([w]) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})(?![\\w@]|\\.\\w|-\\w)`, "gi");
// Everyday uses of words that also have a technical meaning. These stay plain text, so nobody taps into the wrong definition.
const PLAIN = /\b(?:sign|signs|signed|signing|hold|holds|enter|entering|legal|under an?|side|employment|service) contracts?\b|\bcontracts?\b(?= (?:with the (?:Foundation|DAO)|law))|\bcontract registry\b|\blarge blocks? of\b|\bblocks? (?:the|a|an|inbound|outbound|of shares)\b|\b(?:in|out)bound block\b|\bnever pools\b|\baudit(?=s? (?:committee|the|of|trail))|\baudited (?:financials?|accounts?|statements?)\b|\bchain of\b|\bat stake\b|\bOP Mainnet\b|\binformation bridge\b|\bLayer 1(?= \(Database)|\bLiquidity Book\b|\bActive Liquidity Framework\b|\b(?!Uniswap\b|With\b|But\b|If\b|Is\b|When\b|The\b|And\b|Because\b|So\b|While\b|As\b|That\b|By\b|Since\b|For\b|Only\b|Before\b|After\b|Then\b|What\b|Why\b|Can\b|Did\b|Until\b)[A-Z]\w+ (?:Labs|Foundation)\b/g;
const PROPER = /^(foundation|labs|cactus|tally|snapshot|sentinels?|franchiser|gauntlet)$/; // names, not everyday words: "a foundation" is not the Uniswap Foundation
const caps = (w) => /^[A-Z0-9-]{2,}s?$/.test(w);
function markTerms(root) {
  const skip = "a,code,pre,button,.t,.def,h1,h2,h3,h5,select,option,svg,.nt,[data-md],output,.chip,label";
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const list = [];
  while (w.nextNode()) if (w.currentNode.nodeValue.trim().length > 1 && !w.currentNode.parentElement.closest(skip)) list.push(w.currentNode);
  for (const n of list) {
    const s = n.nodeValue;
    const plain = [...s.matchAll(PLAIN)].map((x) => [x.index, x.index + x[0].length]);
    reTerm.lastIndex = 0;
    let m, at = 0, f = null;
    while ((m = reTerm.exec(s))) {
      if (plain.some(([a, b]) => m.index >= a && m.index < b)) continue;
      const key = termKey.get(m[1].toLowerCase());
      if (PROPER.test(m[1])) continue;
      const spelled = TERM_LIST.find((x) => x[0].toLowerCase() === m[1].toLowerCase())[0];
      if (caps(spelled) && spelled !== m[1]) continue; // acronyms only match in capitals
      f ??= document.createDocumentFragment();
      f.append(s.slice(at, m.index));
      const b = document.createElement("span");
      b.className = "t"; b.tabIndex = 0; b.setAttribute("role", "button"); b.setAttribute("aria-expanded", "false");
      b.dataset.t = key; b.textContent = m[1];
      f.append(b);
      at = m.index + m[1].length;
    }
    if (f) { f.append(s.slice(at)); n.replaceWith(f); }
  }
  // Every mention can be tapped. Only the first one in each part is colored, so the text stays calm to read.
  for (const part of new Set([...root.querySelectorAll(".t")].map((b) => b.closest(".part,.orig,.think,.vpane,.card") || root))) {
    const seen = new Set();
    for (const b of part.querySelectorAll(".t")) {
      if ((b.closest(".part,.orig,.think,.vpane,.card") || root) !== part) continue;
      const quiet = b.closest("h4,.ttl") || seen.has(b.dataset.t);
      b.classList.toggle("q", !!quiet);
      if (!quiet) seen.add(b.dataset.t);
    }
  }
}
let openTerm = null;
function closeTerm() {
  if (!openTerm) return;
  openTerm.b.classList.remove("on"); openTerm.b.setAttribute("aria-expanded", "false"); openTerm.d.remove(); openTerm = null;
}
function tapTerm(b) {
  const same = openTerm && openTerm.b === b;
  const y = b.getBoundingClientRect().top;
  closeTerm();
  if (!same) {
    const t = TERMS[b.dataset.t];
    const d = document.createElement("span");
    d.className = "def"; d.setAttribute("role", "note");
    d.innerHTML = `<b>${esc(t.n || b.dataset.t[0].toUpperCase() + b.dataset.t.slice(1))}:</b> ${own(t.d)}`;
    const host = b.closest("p,li,.nd,figcaption,.vr,td,.pair>div,.key>div,.bl,.tl>div,h4,.res,.facts>div,.think>div,.ttl,.mark,.ar,.back") || b.parentElement;
    if (host.matches("p,h4,figcaption,.ttl,.bl,.mark,.vr,.ar,.back,.tl>div,.key>div")) host.after(d); else host.append(d);
    b.classList.add("on"); b.setAttribute("aria-expanded", "true");
    openTerm = { b, d };
  }
  const dy = b.getBoundingClientRect().top - y;
  if (Math.abs(dy) > 1) scrollBy({ top: dy, behavior: "instant" });
}

// ---------- Diagram kit. Every figure is plain data, so a new explainer can carry one without touching the design ----------
const ARROW = '<svg viewBox="0 0 20 38" aria-hidden="true"><path d="M10 1V33M4 27l6 7 6-7"/><circle class="dot" cx="10" cy="3" r="3.2"/></svg>';
const LOOP = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.6-5.9M20 3v4h-4"/></svg>';
const nd = (n) => `<div class="nd ${esc(n.k || "")}"><b>${own(n.t)}</b>${n.s ? `<span>${own(n.s)}</span>` : ""}</div>`;
const FIG = {
  flow: (f) => `<div class="flow">${f.nodes.map((n, i) => (i ? `<div class="ar">${ARROW}<div>${own(n.a || "")}</div></div>` : "") + nd(n)).join("")}</div>${f.loop ? `<div class="back">${LOOP}<div>${own(f.loop)}</div></div>` : ""}`,
  fan: (f) => `${nd(f.from)}<div class="stem"></div><div class="fan">${f.to.map(nd).join("")}</div>`,
  split: (f) => { const sum = f.parts.reduce((a, p) => a + p.v, 0); return `<div class="split" aria-hidden="true">${f.parts.map((p, i) => `<i class="c${p.c ?? i}" style="flex:${(p.v / sum) * 100} 0 0"></i>`).join("")}</div><div class="key">${f.parts.map((p, i) => `<div><i class="c${p.c ?? i}"></i><div>${own(p.l)}${p.s ? `<span>${own(p.s)}</span>` : ""}</div><b>${own(p.t ?? p.v)}</b></div>`).join("")}</div>`; },
  bars: (f) => { const mx = f.max || Math.max(...f.rows.map((r) => r.v), f.mark ? f.mark.v : 0) * 1.02; return `<div class="bars">${f.rows.map((r, i) => `<div><div class="bl"><span>${own(r.l)}</span><b>${own(r.t ?? r.v)}</b></div><div class="bt"><i class="c${r.c ?? 0}" style="width:${Math.max(r.v > 0 ? 0.8 : 0, (r.v / mx) * 100)}%"></i>${f.mark ? `<u style="left:${(f.mark.v / mx) * 100}%"></u>` : ""}</div></div>`).join("")}</div>${f.mark ? `<p class="mark">${own(f.mark.l)}</p>` : ""}`; },
  vs: (f) => `<div class="vs"><div class="vh"><b>${own(f.cols[0])}</b><b>${own(f.cols[1])}</b></div>${f.rows.map((r) => `<div class="vr"><small>${own(r[0])}</small><div><span>${own(r[1])}</span><span>${own(r[2])}</span></div></div>`).join("")}</div>`,
  time: (f) => `<div class="tl">${f.steps.map((s) => `<div><b>${own(s[0])}</b><div>${own(s[1])}${s[2] ? `<span>${own(s[2])}</span>` : ""}</div></div>`).join("")}</div>`,
  line: (f) => {
    const W = 340, H = 190, L = 8, R = 8, T = 26, B = 30;
    const xs = f.pts.map((p) => p[0]), ys = f.pts.map((p) => p[1]).concat(f.flat ? [f.flat.v] : []);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = f.max || Math.max(...ys) * 1.08;
    const X = (v) => L + ((v - x0) / (x1 - x0)) * (W - L - R), Y = (v) => H - B - (v / y1) * (H - T - B);
    const d = f.pts.map((p, i) => `${i ? "L" : "M"}${X(p[0]).toFixed(1)} ${Y(p[1]).toFixed(1)}`).join("");
    return `<div class="ln"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(fill(f.aria || f.title || ""))}"><path d="${d}L${X(x1)} ${H - B}L${X(x0)} ${H - B}Z" fill="var(--c2)" opacity=".22"/><path d="${d}" fill="none" stroke="var(--vio)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>${f.flat ? `<path d="M${L} ${Y(f.flat.v)}H${W - R}" stroke="var(--c1)" stroke-width="2.5" stroke-dasharray="6 5"/><text x="${f.flat.end ? W - R : L}" y="${Y(f.flat.v) - 8}" text-anchor="${f.flat.end ? "end" : "start"}" class="p">${esc(fill(f.flat.l))}</text>` : ""}<path d="M${L} ${H - B}H${W - R}" stroke="var(--axis)"/>${(f.marks || []).map((m) => `<circle cx="${X(m[0])}" cy="${Y(m[1])}" r="5" fill="var(--vio)" stroke="#0e1017" stroke-width="2"/><text class="b" x="${X(m[0]) + (m[3] || 0)}" y="${Y(m[1]) + (m[4] ?? -12)}" text-anchor="${m[5] || "middle"}">${esc(fill(m[2]))}</text>`).join("")}<text x="${L}" y="${H - 9}">${esc(fill(f.x[0]))}</text>${f.x[2] ? `<text x="${W / 2}" y="${H - 9}" text-anchor="middle">${esc(fill(f.x[1]))}</text>` : ""}<text x="${W - R}" y="${H - 9}" text-anchor="end">${esc(fill(f.x.at(-1)))}</text></svg></div>`;
  },
  svg: (f) => `<div class="sv">${(ART[f.name] || (() => ""))()}</div>`,
};
const figure = (f) => (f && FIG[f.type] ? `<figure>${f.title ? `<div class="ttl">${own(f.title)}</div>` : ""}${FIG[f.type](f)}${f.cap ? `<figcaption>${own(f.cap)}</figcaption>` : ""}</figure>` : "");

// ---------- Explainer: one shape for proposals, forum posts, How it works and Learn ----------
// A later check can replace any built-in explainer (REDO) or put a dated note on top of it (CHECKS), without touching this file.
let REDO = {};
function explainer(x, key) {
  if (REDO[key]) x = { ...REDO[key], quiet: x && x.quiet };
  if (!x) return "";
  const chk = CHECKS[key] || CHECKS[key.replace(/-(more|v\d|\d)$/, "")] || {};
  let side = 0;
  const parts = (x.parts || []).map((p) => {
    const vis = !!(p.fig || p.sim);
    const cls = !vis ? "" : p.wide || (p.fig && ["vs", "fan"].includes(p.fig.type)) || p.pairs ? "wide" : `side ${side++ % 2 ? "flip" : ""}`;
    const paras = [].concat(p.p || []).map((t) => `<p>${own(t)}</p>`).join("");
    const after = [].concat(p.after || []).map((t) => `<p>${own(t)}</p>`).join("");
    return `<div class="part ${cls} rise">${p.h ? `<h4>${own(p.h)}</h4>` : ""}${paras}${p.ol ? `<ol class="st">${p.ol.map((t) => `<li>${own(t)}</li>`).join("")}</ol>` : ""}${p.pairs ? `<div class="pairs">${p.pk ? `<p class="pk">${own(p.pk)}</p>` : ""}${p.pairs.map(([a, b]) => `<div class="pair"><div><small>${esc((p.lab || ["How it works"])[0])}</small>${own(a)}</div><div><small>${esc((p.lab || [0, "Example"])[1])}</small>${own(b)}</div></div>`).join("")}</div>` : ""}${p.fig ? figure(p.fig) : ""}${p.sim ? `<div class="sim" data-sim="${esc(p.sim)}"></div>` : ""}${after}${p.go ? `<a class="btn out go" href="${esc(p.go[0])}">${esc(p.go[1])}</a>` : ""}</div>`;
  }).join("");
  const src = (x.src || []).map(([t, u]) => link(u, esc(t))).join(", ");
  return `<div class="x">${x.open ? `<p class="open1">${own(x.open)}</p>` : ""}${chk.note ? `<p class="upd">${own(chk.note)}</p>` : ""}${parts}${x.quiet ? "</div>" : `<p class="src nt">Last checked ${esc(day(chk.date || x.checked || CHECKED))}. ${src ? `Sources: ${src}.` : ""}</p></div>`}`;
}

// ---------- Dates and numbers ----------
const day = (d) => { const t = /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + "T12:00:00") : new Date(d); return isNaN(t) ? "" : t.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); };
const when = (d) => { const t = new Date(d); return isNaN(t) ? "" : t.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); };
const num = (n) => { n = +n; if (!isFinite(n)) return "0"; return n >= 1e9 ? (n / 1e9).toFixed(2) + "B" : n >= 1e6 ? (n / 1e6).toFixed(2).replace(/\.?0+$/, "") + "M" : n >= 1e4 ? (n / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : n >= 1 ? Math.round(n).toLocaleString("en-US") : n > 0 ? "under 1" : "0"; };
const left = (t) => { let s = Math.max(0, (new Date(t) - Date.now()) / 1000); const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60); const p = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`; return d ? `${p(d, "day")} ${p(h, "hour")}` : h ? `${p(h, "hour")} ${p(m, "minute")}` : p(Math.max(1, m), "minute"); };
