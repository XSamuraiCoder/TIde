// Packs every folder in extensions/ into a .TIdeex (a zip that holds extension.json and the files it
// uses, with the archive comment "TIdeex 1": see src/tideex.ts in the TIde repository), and writes
// the index of them: index.json, which TIde's Extensions view reads, and index.html, the site.
//
//   node scripts/build.mjs [out]      out: where it all goes (default: packed)
import { deflateRawSync } from "node:zlib";
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";

const out = process.argv[2] ?? "packed";
const SITE = "https://xsamuraicoder.github.io/TIde/";

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
const crc32 = (b) => { let c = 0xffffffff; for (const x of b) c = CRC[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** A zip with each file deflated (or stored if that is no smaller), and the comment "TIdeex 1". */
function zip(files) {
  const locals = [], centrals = [];
  let offset = 0;
  const d = new Date(0);
  const time = 0, date = ((1980 - 1980) << 9) | (1 << 5) | 1; // a fixed date: the same files make the same package
  for (const { path, bytes } of files) {
    const name = Buffer.from(path), deflated = deflateRawSync(bytes, { level: 9 });
    const store = deflated.length >= bytes.length, data = store ? bytes : deflated, crc = crc32(bytes);
    const head = (central) => {
      const h = Buffer.alloc(central ? 46 : 30); let at = 0;
      const u16 = (v) => { h.writeUInt16LE(v, at); at += 2; }, u32 = (v) => { h.writeUInt32LE(v, at); at += 4; };
      u32(central ? 0x02014b50 : 0x04034b50);
      if (central) u16(20);
      u16(20); u16(0x0800); u16(store ? 0 : 8); u16(time); u16(date);
      u32(crc); u32(data.length); u32(bytes.length); u16(name.length); u16(0);
      if (central) { u16(0); u16(0); u16(0); u32(0); u32(offset); }
      return h;
    };
    const local = head(false);
    locals.push(local, name, data); centrals.push(head(true), name);
    offset += local.length + name.length + data.length;
  }
  const comment = Buffer.from("TIdeex 1"), size = centrals.reduce((n, c) => n + c.length, 0);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(size, 12); end.writeUInt32LE(offset, 16); end.writeUInt16LE(comment.length, 20);
  return Buffer.concat([...locals, ...centrals, end, comment]);
}

function walk(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name.startsWith(".") || e.name === "node_modules") return [];
    const p = join(dir, e.name);
    return e.isDirectory() ? walk(p) : [p];
  });
}
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const entries = [];
for (const folder of readdirSync("extensions", { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort()) {
  const root = join("extensions", folder);
  const manifest = JSON.parse(readFileSync(join(root, "extension.json"), "utf8"));
  const id = manifest.id ?? folder.toLowerCase();
  const files = walk(root).sort().map((p) => ({ path: relative(root, p).split(sep).join("/"), bytes: readFileSync(p) }));
  if (manifest.main && !files.some((f) => f.path === manifest.main.replace(/^\.\//, ""))) throw new Error(`${id}: main ${manifest.main} is missing.`);
  const file = `${id}-${manifest.version ?? "0"}.TIdeex`;
  const bytes = zip(files);
  writeFileSync(join(out, file), bytes);
  const adds = Object.entries(manifest.contributes ?? {}).filter(([, v]) => Array.isArray(v) && v.length).map(([k, v]) => `${v.length} ${v.length === 1 ? k.replace(/s$/, "").replace(/^(completion|hover|snippet|theme|language)$/, "$1") : k}`);
  entries.push({ id, name: manifest.name, version: manifest.version ?? "", author: manifest.author ?? "", description: manifest.description ?? "", file, size: bytes.length, runsCode: !!manifest.main, adds });
}

const kb = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`);

// An icon for each extension: a gradient tile with a white glyph, as an SVG (64 × 64).
const GLYPHS = {
  // < / >
  "tide.ce-languages": { from: "#38b6ff", to: "#1f4fd8", glyph: `<path d="M26 22 14 32l12 10M38 22l12 10-12 10" /><path d="M35 19 29 45" />` },
  // a plus above lines of code
  "tide.plus-languages": { from: "#2ed3a3", to: "#0b8f7a", glyph: `<path d="M32 14v16M24 22h16" /><path d="M16 38h32M16 46h22" />` },
  // Lua's moon and its satellite
  "tide.nspire": { from: "#a78bfa", to: "#5b3fd1", glyph: `<circle cx="30" cy="34" r="13" /><circle cx="44" cy="20" r="4" fill="#fff" stroke="none" />` },
  // a cake with a candle
  "birthday.theme": { from: "#ff9a62", to: "#c93a3a", glyph: `<path d="M15 52V36a3 3 0 0 1 3-3h28a3 3 0 0 1 3 3v16M15 52h34" /><path d="M15 43c4.500 4 8.500 4 12.500 0s8.500-4 12.500 0 6 2 9 0" /><path d="M32 33V25" /><path d="M32 12c3.500 3.500 3.500 7 0 9.500-3.500-2.500-3.500-6 0-9.500z" fill="#fff" stroke="none" />` },
};
const FALLBACK = { from: "#64748b", to: "#334155", glyph: `<path d="M24 20h8v-4a4 4 0 1 1 8 0v4h8v10h-4a4 4 0 1 0 0 8h4v10H24V38h4a4 4 0 1 0 0-8h-4z" />` };
const iconSvg = (id) => {
  const g = GLYPHS[id] ?? FALLBACK;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${g.from}"/><stop offset="1" stop-color="${g.to}"/></linearGradient></defs><rect width="64" height="64" rx="15" fill="url(#g)"/><g fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round">${g.glyph}</g></svg>\n`;
};
mkdirSync(join(out, "icons"));
for (const e of entries) { e.icon = `icons/${e.id}.svg`; writeFileSync(join(out, e.icon), iconSvg(e.id)); }
writeFileSync(join(out, "index.json"), JSON.stringify({ format: 1, extensions: entries }, null, 2) + "\n");

// Material Symbols (Google's icon font), by ligature name. aria-hidden: the words next to them say it.
const M = (name) => `<span class="ms" aria-hidden="true">${name}</span>`;
const TAG_ICON = { snippets: "content_cut", completions: "lightbulb", hovers: "chat_bubble", themes: "palette", languages: "translate" };
const TILE = { // each extension's tile: a Material glyph on a gradient
  "tide.ce-languages": ["code", "#1f6feb", "#1f6feb"],
  "tide.plus-languages": ["calculate", "#2a8f6a", "#2a8f6a"],
  "tide.nspire": ["dark_mode", "#6b4fbb", "#6b4fbb"],
  "birthday.theme": ["cake", "#b5452c", "#b5452c"],
};
const tagKind = (a) => a.replace(/^\d+ /, "").replace(/s$/, "") + "s";
const CATEGORIES = (e) => [
  ...(e.adds.some((a) => /theme/.test(a)) ? ["Themes"] : []),
  ...(e.adds.some((a) => /language|completion|hover/.test(a)) ? ["Languages"] : []),
  ...(e.adds.some((a) => /snippet/.test(a)) ? ["Snippets"] : []),
];
const ALL_CATS = ["Languages", "Themes", "Snippets"];

const rows = entries.map((e) => {
  const [glyph, from, to] = TILE[e.id] ?? ["extension", "#64748b", "#334155"];
  const cats = CATEGORIES(e);
  return `
      <li class="row" data-cats="${esc(cats.join(","))}" data-text="${esc(`${e.name} ${e.description} ${e.id} ${e.author} ${cats.join(" ")}`.toLowerCase())}">
        <span class="tile" style="background:${from}">${M(glyph)}</span>
        <div class="main">
          <h2>${esc(e.name)}</h2>
          <p class="by">${e.author ? `${esc(e.author)} ${e.author === "TIde" ? M("verified") : ""}` : ""}<span class="v">v${esc(e.version)} · ${kb(e.size)}</span></p>
          <p class="desc">${esc(e.description)}</p>
          <ul class="tags">${e.adds.map((a) => `<li>${M(TAG_ICON[tagKind(a)] ?? "extension")}${esc(a)}</li>`).join("")}${e.runsCode ? `<li class="code">${M("shield")}runs its own code</li>` : ""}</ul>
        </div>
        <div class="act">
          <a class="btn" href="tide://extension/${encodeURIComponent(e.id)}" aria-label="Install ${esc(e.name)} in TIde">${M("add")}Install</a>
          <a class="link" href="${esc(e.file)}" download aria-label="Download ${esc(e.name)} as a .TIdeex file">${M("download")}.TIdeex</a>
        </div>
      </li>`;
}).join("\n");
const filters = ["All", ...ALL_CATS].map((c, i) => {
  const n = c === "All" ? entries.length : entries.filter((e) => CATEGORIES(e).includes(c)).length;
  return `<button type="button" class="cat" data-cat="${c}" aria-pressed="${i === 0}">${c}<span>${n}</span></button>`;
}).join("");

writeFileSync(join(out, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>TIde extensions</title>
<meta name="description" content="Extensions for TIde, the IDE for TI calculators: language support, snippets, themes and more." />
<meta name="theme-color" content="#252526" />
<link rel="icon" href="../web/pwa/icon-192.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..24,400,0..1,0&display=block" />
<style>
  :root { color-scheme: dark; --bg: #1e1e1e; --side: #252526; --bar: #333333; --line: #3c3c3c; --text: #cccccc; --dim: #9d9d9d; --link: #3794ff; --btn: #0e639c; --btn-hover: #1177bb; --focus: #007fd4; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--bg); color: var(--text); font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, "Helvetica Neue", Arial, sans-serif; }
  a { color: var(--link); }
  :focus-visible { outline: 1px solid var(--focus); outline-offset: 1px; }
  .ms { font-family: "Material Symbols Outlined"; font-weight: 400; font-style: normal; font-size: 16px; line-height: 1; letter-spacing: normal; text-transform: none; white-space: nowrap; display: inline-block; font-feature-settings: "liga"; -webkit-font-feature-settings: "liga"; -webkit-font-smoothing: antialiased; user-select: none; vertical-align: -3px; }
  .skip { position: absolute; left: 8px; top: -50px; background: var(--btn); color: #fff; padding: 6px 12px; text-decoration: none; }
  .skip:focus { top: 8px; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 0 24px; }

  header.top { background: var(--side); border-bottom: 1px solid var(--line); }
  nav { display: flex; gap: 22px; align-items: center; height: 44px; }
  nav a { color: var(--text); text-decoration: none; }
  nav a:hover { color: #fff; text-decoration: underline; }
  nav .brand { margin-right: auto; font-weight: 600; font-size: 14px; display: flex; gap: 8px; align-items: center; }
  nav .brand:hover { text-decoration: none; }
  nav img { width: 20px; height: 20px; }
  .hero { padding: 16px 0 18px; }
  h1 { font-size: 20px; font-weight: 400; margin: 0 0 10px; color: #fff; }
  .search { position: relative; max-width: 560px; }
  .search .ms { position: absolute; left: 9px; top: 7px; color: var(--dim); font-size: 18px; }
  .search input { width: 100%; font: inherit; color: var(--text); background: #3c3c3c; border: 1px solid transparent; border-radius: 2px; padding: 7px 10px 7px 34px; }
  .search input::placeholder { color: #8c8c8c; }
  .search input:focus { outline: none; border-color: var(--focus); }

  .page { display: grid; grid-template-columns: 200px 1fr; gap: 32px; padding: 20px 0 8px; align-items: start; }
  .side h2 { font-size: 11px; font-weight: 400; color: var(--dim); text-transform: none; margin: 0 0 6px; }
  .cats { display: flex; flex-direction: column; }
  .cat { display: flex; justify-content: space-between; font: inherit; color: var(--text); background: none; border: 0; border-left: 2px solid transparent; padding: 5px 10px; cursor: pointer; text-align: left; }
  .cat span { color: var(--dim); }
  .cat:hover { background: #2a2d2e; }
  .cat[aria-pressed="true"] { background: #37373d; border-left-color: var(--focus); color: #fff; }
  .side .how { margin-top: 18px; color: var(--dim); font-size: 12px; }
  .count { color: var(--dim); margin: 0 0 8px; }
  ul.results { list-style: none; margin: 0; padding: 0; }
  .row { display: grid; grid-template-columns: 48px 1fr auto; gap: 14px; padding: 14px 8px; border-top: 1px solid var(--line); }
  .row:hover { background: #2a2d2e; }
  .row[hidden] { display: none; }
  .tile { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 2px; }
  .tile .ms { font-size: 28px; color: #fff; vertical-align: 0; }
  .main { min-width: 0; }
  .main h2 { font-size: 14px; font-weight: 600; margin: 0; color: #fff; }
  .by { margin: 0 0 3px; color: var(--dim); font-size: 12px; }
  .by .ms { font-size: 14px; color: var(--link); vertical-align: -2px; }
  .by .v::before { content: "·"; margin: 0 6px; }
  .by .v:first-child::before { content: none; }
  .desc { margin: 0 0 6px; max-width: 68ch; }
  .tags { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 2px 16px; color: var(--dim); font-size: 12px; }
  .tags li { display: inline-flex; align-items: center; gap: 4px; }
  .tags .ms { font-size: 14px; vertical-align: 0; }
  .tags li.code { color: #cca700; }
  .act { display: flex; flex-direction: column; align-items: stretch; gap: 6px; min-width: 96px; }
  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 4px 14px; min-height: 26px; background: var(--btn); color: #fff; border-radius: 2px; text-decoration: none; }
  .btn:hover { background: var(--btn-hover); }
  .btn .ms { font-size: 16px; vertical-align: 0; }
  .link { display: inline-flex; align-items: center; justify-content: center; gap: 4px; color: var(--link); text-decoration: none; min-height: 24px; }
  .link:hover { text-decoration: underline; }
  .link .ms { font-size: 15px; vertical-align: 0; }
  .none { color: var(--dim); padding: 20px 8px; border-top: 1px solid var(--line); }
  footer { color: var(--dim); font-size: 12px; padding: 18px 0 24px; border-top: 1px solid var(--line); margin-top: 8px; }
  @media (max-width: 760px) {
    .page { grid-template-columns: 1fr; gap: 12px; }
    .cats { flex-direction: row; flex-wrap: wrap; gap: 4px; }
    .cat { border: 1px solid var(--line); gap: 8px; }
    .cat[aria-pressed="true"] { border-color: var(--focus); }
    .side .how { display: none; }
    .row { grid-template-columns: 40px 1fr; }
    .tile { width: 40px; height: 40px; } .tile .ms { font-size: 24px; }
    .act { grid-column: 2; flex-direction: row; align-items: center; }
  }
  @media (forced-colors: active) { .btn, .cat[aria-pressed="true"] { border: 1px solid CanvasText; } }
</style>
</head>
<body>
<a class="skip" href="#results">Skip to the extensions</a>
<header class="top"><div class="wrap">
  <nav aria-label="Site"><a class="brand" href="../"><img src="../web/pwa/icon-192.png" alt="" />TIde</a><a href="../">Download</a><a href="../docs/">Docs</a><a href="https://github.com/XSamuraiCoder/TIde/tree/extensions">Source</a></nav>
  <div class="hero">
    <h1>Extensions for TIde</h1>
    <div class="search" role="search"><span class="ms" aria-hidden="true">search</span><input id="q" type="search" placeholder="Search extensions" aria-label="Search extensions" autocomplete="off" /></div>
  </div>
</div></header>
<div class="wrap">
  <main class="page">
    <aside class="side" aria-label="Filter">
      <h2>Categories</h2>
      <div class="cats" role="group" aria-label="Categories">${filters}</div>
      <p class="how">Install opens TIde and asks first. A downloaded .TIdeex installs from Extensions → More ▾ → Install from .TIdeex. <a href="index.json">index.json</a> lists them for tools.</p>
    </aside>
    <section aria-label="Results">
      <p class="count" id="count" role="status"></p>
      <ul class="results" id="results">${rows}
      </ul>
      <p class="none" id="none" hidden>No extensions match. Try fewer words, or pick All.</p>
    </section>
  </main>
  <footer>Made with the <a href="${SITE}docs/">extension API</a>. The source of each is on the <a href="https://github.com/XSamuraiCoder/TIde/tree/extensions">extensions branch</a>.</footer>
</div>
<script>
(() => {
  const rows = [...document.querySelectorAll(".row")], q = document.getElementById("q");
  const cats = [...document.querySelectorAll(".cat")];
  let cat = "All";
  function apply() {
    const words = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
    let n = 0;
    for (const r of rows) {
      const ok = (cat === "All" || r.dataset.cats.split(",").includes(cat)) && words.every((w) => r.dataset.text.includes(w));
      r.hidden = !ok; if (ok) n++;
    }
    document.getElementById("count").textContent = n + (n === 1 ? " extension" : " extensions");
    document.getElementById("none").hidden = n > 0;
  }
  q.addEventListener("input", apply);
  for (const b of cats) b.addEventListener("click", () => { cat = b.dataset.cat; cats.forEach((x) => x.setAttribute("aria-pressed", String(x === b))); apply(); });
  apply();
})();
</script>
</body>
</html>
`);
console.log(`Packed ${entries.length} extensions into ${out}/: ${entries.map((e) => e.file).join(", ")}`);
