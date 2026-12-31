// Interactive pieces and the two hand-drawn charts.
const usd = (n) => "$" + Math.round(n).toLocaleString("en-US");
const SIMS = {
  // Sliding the value in the jar shows when opening it pays.
  burn(el) {
    const n = (k) => +String(FACTS[k] ?? BASE_FACTS[k]).replace(/[^\d.]/g, "");
    const uni = n("burnEth"), price = n("uniUsd"), cost = uni * price;
    el.innerHTML = `<div class="ttl nt">Would you open the jar?</div><div class="figwrap"></div><label for="s-jar">Value of the tokens in the jar: <output></output></label><input id="s-jar" type="range" min="0" max="${Math.round(cost * 2)}" step="100" value="${Math.round(cost * 0.6)}"><div class="res nt" role="status"></div><p class="sm mut nt" style="margin-top:10px">Uses the current price on Ethereum, ${uni.toLocaleString("en-US")} UNI, and UNI at $${price}.</p>`;
    const r = $("input", el);
    const draw = () => {
      const v = +r.value, d = v - cost;
      $("output", el).textContent = usd(v);
      $(".figwrap", el).innerHTML = FIG.bars({ max: cost * 2, rows: [{ l: "In the jar", v, t: usd(v), c: 2 }, { l: "Price to open it, fixed", v: cost, t: usd(cost), c: 1 }] });
      $(".res", el).innerHTML = d <= 0 ? `<b>Nobody does.</b> You'd give up ${usd(cost)} of UNI to get ${usd(v)}, a loss of ${usd(-d)}. The jar keeps filling.` : d < cost * 0.04 ? `<b>Barely worth it.</b> You'd be ahead by ${usd(d)}, before gas. This is about where the fastest bot steps in.` : `<b>Yes, at once.</b> You'd be ahead by ${usd(d)}. In practice a bot would've opened it long before it got this full.`;
    };
    r.addEventListener("input", draw); draw();
  },
  // The sample pool: x times y may not shrink.
  pool(el) {
    el.innerHTML = `<div class="ttl nt">Sell ETH into the sample pool</div><label for="s-eth">You put in: <output></output></label><input id="s-eth" type="range" min="1" max="50" step="1" value="1"><div class="figwrap"></div><div class="res nt" role="status"></div>`;
    const r = $("input", el);
    const draw = () => {
      const d = +r.value, inn = d * 0.997, out = (200000 * inn) / (100 + inn), E = 100 + d, S = 200000 - out, p = S / E;
      $("output", el).textContent = `${d} ETH`;
      $(".figwrap", el).innerHTML = FIG.bars({ rows: [{ l: "ETH now in the pool", v: E / 150, t: E.toLocaleString("en-US"), c: 2 }, { l: "USDC now in the pool", v: S / 300000, t: Math.round(S).toLocaleString("en-US"), c: 3 }], max: 1 });
      $(".res", el).innerHTML = `You get <b>${Math.round(out).toLocaleString("en-US")} USDC</b>, which is ${usd(out / d)} for each ETH. ETH now costs <b>${usd(p)}</b> in this pool.${d > 9 ? " That's a poor deal, because your own trade pushed the price down." : ""}`;
    };
    r.addEventListener("input", draw); draw();
  },
  // Narrower range, harder-working money.
  range(el) {
    el.innerHTML = `<div class="ttl nt">Choose Maya's price range</div><div class="sv"></div><label for="s-rng">How wide: <output></output></label><input id="s-rng" type="range" min="2" max="100" step="1" value="11"><div class="res nt" role="status"></div>`;
    const r = $("input", el);
    const draw = () => {
      const k = 1 + +r.value / 100, lo = 2000 / k, hi = 2000 * k, m = 1 / (1 - 1 / Math.sqrt(k));
      $("output", el).textContent = `${usd(lo)} to ${usd(hi)}`;
      const X = (p) => 20 + ((p - 800) / (4200 - 800)) * 300, h = Math.min(104, 9 + m * 1.9);
      $(".sv", el).innerHTML = `<svg viewBox="0 0 340 160" role="img" aria-label="Maya's money sits between ${usd(lo)} and ${usd(hi)}"><rect x="20" y="126" width="300" height="4" fill="#b9c5e6"/><rect x="${X(lo)}" y="${126 - h}" width="${X(hi) - X(lo)}" height="${h}" rx="4" fill="#7a5be0"/><path d="M${X(2000)} 14V130" stroke="#e0508f" stroke-width="2.5" stroke-dasharray="5 4"/><text x="${X(2000) + 8}" y="22" style="fill:#a81f60">$2,000 now</text><text x="20" y="150">$800</text><text x="320" y="150" text-anchor="end">$4,200</text></svg>`;
      $(".res", el).innerHTML = `Her $40,000 works like <b>${usd(Math.round((40000 * m) / 1000) * 1000)}</b> spread over every price, about ${m.toFixed(m < 10 ? 1 : 0)} times as hard. ${+r.value < 6 ? "But a small move in ETH would push the price out of her range, and she'd earn nothing." : +r.value > 60 ? "It's safe from most price moves, but it earns less from each trade." : "If ETH leaves the range, she stops earning until it comes back."}`;
    };
    r.addEventListener("input", draw); draw();
  },
};
const ART = {
  flat: () => `<svg viewBox="0 0 340 150" role="img" aria-label="A low, flat band of money across every price from zero to infinity, with only the part near 2,000 dollars in use"><rect x="14" y="84" width="312" height="30" rx="4" fill="#cfc8f5"/><rect x="126" y="84" width="22" height="30" fill="#7a5be0"/><path d="M137 30V118" stroke="#e0508f" stroke-width="2.5" stroke-dasharray="5 4"/><text x="137" y="22" text-anchor="middle" style="fill:#a81f60">Price now: $2,000</text><text x="14" y="138">$0</text><text x="326" y="138" text-anchor="end">Any price above</text></svg>`,
  tight: () => `<svg viewBox="0 0 340 150" role="img" aria-label="The same money stacked in a tall narrow block between 1,800 and 2,222 dollars"><rect x="14" y="112" width="312" height="3" fill="#b9c5e6"/><rect x="118" y="38" width="42" height="74" rx="4" fill="#7a5be0"/><path d="M137 30V118" stroke="#e0508f" stroke-width="2.5" stroke-dasharray="5 4"/><text x="137" y="22" text-anchor="middle" style="fill:#a81f60">Price now: $2,000</text><text x="110" y="136" text-anchor="end">$1,800</text><text x="168" y="136">$2,222</text></svg>`,
};
const ic = (p) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON = {
  tap: ic('<rect x="6" y="2.5" width="12" height="19" rx="3"/><path d="M10 18.5h4M9 8h6M13 6l2 2-2 2"/>'),
  line: ic('<path d="M4 6h10M4 12h10M4 18h10M19 4v15M16.5 16.5 19 19l2.5-2.5"/>'),
  bolt: ic('<path d="M13 2.5 5 13.5h6l-1 8 8-11h-6z"/>'),
  pool: ic('<ellipse cx="12" cy="7" rx="8" ry="3.5"/><path d="M4 7v9c0 2 3.6 3.5 8 3.5s8-1.500 8-3.500V7M4 11.500c0 2 3.600 3.500 8 3.500s8-1.500 8-3.500"/>'),
  coin: ic('<circle cx="8.500" cy="12" r="5.500"/><circle cx="16.500" cy="12" r="5"/>'),
  down: ic('<rect x="4" y="3" width="16" height="6" rx="2"/><path d="M12 9v11M8 16.500l4 4 4-4"/>'),
  clock: ic('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.500 2"/>'),
  fire: ic('<path d="M12 21c4 0 6.500-2.700 6.500-6.200 0-4.300-4-6-4.300-10.300-2.700 1.200-4.300 3.700-4 6.400C9 10.400 8.400 9.300 8.300 8 6.500 9.800 5.500 12 5.500 14.600 5.500 18.300 8 21 12 21z"/>'),
};
