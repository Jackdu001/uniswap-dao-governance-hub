// Puts the pieces in src/ together into one file, index.html, which is the page as it is published.
import { readFileSync, writeFileSync } from "node:fs";
const r = (f) => readFileSync(new URL(f, import.meta.url), "utf8").trim();
const js = ["terms", "how", "learn", "forum", "lib", "kit", "app"].map((f) => r(`src/${f}.js`)).join("\n\n");
if (js.includes("</script")) throw new Error("a script may not contain a closing script tag");
// The letters and the banner's pictures go inside the page, so it looks the same everywhere and loads nothing else.
const mime = { woff2: "font/woff2", webp: "image/webp" };
const css = r("src/style.css").replace(/url\(((?:font|art)\/[\w-]+\.(\w+))\)/g, (_, f, x) => `url(data:${mime[x]};base64,${readFileSync(new URL(f, import.meta.url)).toString("base64")})`);
const out = r("src/index.html").replace("/*STYLE*/", () => css).replace("<!--LOGO-->", () => r("../assets/logo-mark.svg").replace(/<\?xml[^>]*>/, "")).replace("/*SCRIPT*/", () => js);
writeFileSync(new URL("index.html", import.meta.url), out + "\n");
console.log("index.html", (out.length / 1024).toFixed(0) + " KB");
