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
writeFileSync(join(out, "index.json"), JSON.stringify({ format: 1, extensions: entries }, null, 2) + "\n");

const kb = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`);

// A small picture of what each extension is about: a few lines in its language, or in its theme's colors.
// {kw:text} marks a token; the classes are coloured below (a theme sets the colours itself).
const SAMPLES = {
  "tide.ce-languages": [":{kw:Repeat} K", ":{fn:getKey}{op:→}K", ":{fn:Output}(4,6,{st:\"HELLO\"})", ":{kw:End}"],
  "tide.plus-languages": ["{cm:; a TI-83 Plus program}", "{kw:#include} {st:\"ion.inc\"}", "  {fn:bcall}(_ClrLCDFull)", "  {kw:ld} hl,{nu:msg}"],
  "tide.nspire": ["{kw:function} on.{fn:paint}(gc)", "  gc:{fn:drawString}({st:\"Hello\"}, {nu:10}, {nu:20})", "{kw:end}"],
  "birthday.theme": ["{cm:// a theme}", "{kw:if} (x > {nu:0}) {", "  {kw:return} {fn:greet}({st:\"hi\"});", "}"],
};
const themeOf = (id) => {
  const m = JSON.parse(readFileSync(join("extensions", readdirSync("extensions").find((f) => JSON.parse(readFileSync(join("extensions", f, "extension.json"), "utf8")).id === id), "extension.json"), "utf8"));
  return m.contributes?.themes?.[0];
};
const token = (line) => esc(line).replace(/\{(kw|fn|st|nu|op|cm):([^}]*)\}/g, (_, c, t) => `<i class="${c}">${t}</i>`);
function preview(e) {
  const lines = SAMPLES[e.id] ?? [`{cm:// ${e.name}}`];
  const theme = e.adds.some((a) => a.endsWith("themes")) ? themeOf(e.id) : null;
  const style = theme
    ? ` style="--pbg:${theme.colors.body};--ptext:${theme.syntax?.text ?? theme.colors.ink};--kw:${theme.syntax?.keyword};--fn:${theme.syntax?.function};--st:${theme.syntax?.string};--nu:${theme.syntax?.number};--cm:${theme.syntax?.comment};--op:${theme.syntax?.operator}"`
    : "";
  const swatch = theme ? `<span class="sw">${["key", "warn", "wave-bot", "ok", "ink"].map((k) => `<b style="background:${theme.colors[k]}"></b>`).join("")}</span>` : "";
  return `<div class="pv${theme ? " themed" : ""}"${style} aria-hidden="true"><span class="dots"><b></b><b></b><b></b></span>${swatch}<code>${lines.map(token).join("\n")}</code></div>`;
}

const cards = entries.map((e) => `
    <article>
      ${preview(e)}
      <div class="body">
        <h2>${esc(e.name)}</h2>
        <p class="meta">v${esc(e.version)}${e.author ? ` · ${esc(e.author)}` : ""} · ${kb(e.size)}</p>
        <p class="desc">${esc(e.description)}</p>
        <ul class="tags">${e.adds.map((a) => `<li>${esc(a)}</li>`).join("")}${e.runsCode ? `<li class="code">runs its own code</li>` : ""}</ul>
      </div>
      <p class="get"><a class="btn" href="tide://extension/${encodeURIComponent(e.id)}" aria-label="Install ${esc(e.name)} in TIde">Install</a><a class="btn alt" href="${esc(e.file)}" download aria-label="Download ${esc(e.name)} as a .TIdeex file">.TIdeex</a></p>
    </article>`).join("\n");
writeFileSync(join(out, "index.html"), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>TIde extensions</title>
<meta name="description" content="Extensions for TIde, the IDE for TI calculators: language support, snippets, themes and more." />
<meta name="theme-color" content="#08122a" />
<link rel="icon" href="../web/pwa/icon-192.png" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,600;12..96,800&display=swap" />
<style>
  :root { color-scheme: dark; --ink: #08122a; --panel: #0e1c3b; --line: #213766; --text: #e8eefc; --dim: #9db1d9; --wave: #38b6ff; }
  * { box-sizing: border-box; }
  body { margin: 0; background: radial-gradient(1200px 500px at 85% -10%, #14306a55, transparent 60%), var(--ink); color: var(--text); font: .9375rem/1.55 "Bricolage Grotesque", system-ui, -apple-system, "Segoe UI", sans-serif; }
  a { color: inherit; }
  :focus-visible { outline: 2px solid var(--wave); outline-offset: 3px; border-radius: 6px; }
  .skip { position: absolute; left: 12px; top: -60px; background: var(--wave); color: #03152b; padding: 8px 14px; border-radius: 8px; font-weight: 600; text-decoration: none; }
  .skip:focus { top: 10px; }
  .wrap { max-width: 1000px; margin: 0 auto; padding: 0 22px; }
  nav { display: flex; gap: 20px; align-items: center; padding: 16px 0; }
  nav a { color: var(--dim); text-decoration: none; font-size: .92rem; }
  nav a:hover { color: var(--text); text-decoration: underline; text-underline-offset: 4px; }
  nav .brand { margin-right: auto; color: var(--text); font-weight: 800; font-size: 1.15rem; display: flex; gap: 9px; align-items: center; }
  nav .brand:hover { text-decoration: none; }
  nav img { width: 26px; height: 26px; border-radius: 7px; }
  .hero { position: relative; padding: 34px 0 30px; overflow: hidden; }
  .hero svg { position: absolute; right: -30px; top: 6px; width: 340px; opacity: .9; pointer-events: none; }
  h1 { font-size: clamp(2rem, 5vw, 3.1rem); line-height: 1.04; letter-spacing: -.03em; font-weight: 800; margin: 0 0 10px; max-width: 12em; }
  .lede { color: var(--dim); margin: 0 0 20px; max-width: 34em; }
  .how { background: #0e1c3bcc; border: 1px solid var(--line); border-radius: 12px; padding: 12px 16px; margin: 0 0 26px; color: var(--dim); font-size: .9rem; max-width: 46em; }
  .how b { color: var(--text); }
  .how a { color: var(--wave); text-underline-offset: 3px; }
  #list { display: grid; grid-template-columns: repeat(auto-fill, minmax(215px, 1fr)); gap: 18px; }
  article { display: flex; flex-direction: column; background: linear-gradient(180deg, #112245, #0c1936); border: 1px solid var(--line); border-radius: 16px; overflow: hidden; transition: transform .18s, border-color .18s, box-shadow .18s; }
  article:hover { transform: translateY(-3px); border-color: #3a5fae; box-shadow: 0 18px 40px -22px #000; }
  .pv { position: relative; background: var(--pbg, #0a1328); border-bottom: 1px solid var(--line); padding: 30px 18px 16px; min-height: 142px; --kw: #e0759a; --fn: #f2c97d; --st: #8bd2a1; --nu: #ff9d73; --op: #5fc2ff; --cm: #6f86b6; --ptext: #cfdcf6; }
  .pv code { display: block; white-space: pre; font: 12.5px/1.65 ui-monospace, "SF Mono", Menlo, Consolas, monospace; color: var(--ptext); overflow: hidden; }
  .pv i { font-style: normal; } .pv .kw { color: var(--kw); } .pv .fn { color: var(--fn); } .pv .st { color: var(--st); } .pv .nu { color: var(--nu); } .pv .op { color: var(--op); } .pv .cm { color: var(--cm); }
  .pv.themed .cm { color: color-mix(in srgb, var(--ptext) 72%, var(--pbg)); }
  .pv .dots { position: absolute; left: 14px; top: 11px; display: flex; gap: 5px; }
  .pv .dots b { width: 8px; height: 8px; border-radius: 50%; background: #ffffff26; }
  .pv .sw { position: absolute; right: 14px; top: 9px; display: flex; gap: 4px; }
  .pv .sw b { width: 14px; height: 14px; border-radius: 50%; box-shadow: 0 0 0 1px #ffffff2e; }
  .body { padding: 16px 18px 6px; }
  h2 { font-size: 1.2rem; letter-spacing: -.01em; margin: 0; }
  .meta { margin: 2px 0 10px; color: var(--dim); font-size: .82rem; }
  .desc { margin: 0 0 12px; color: #c3d1ee; font-size: .9rem; display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; }
  .tags { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .tags li { font-size: .78rem; color: var(--dim); border: 1px solid var(--line); border-radius: 99px; padding: 2px 10px; }
  .tags li.code { color: #f0c27f; border-color: #6b5530; }
  .get { display: flex; gap: 8px; margin: auto 0 0; padding: 14px 18px 18px; }
  .btn { display: inline-flex; align-items: center; justify-content: center; padding: 8px 16px; min-height: 36px; border-radius: 10px; background: var(--wave); color: #03152b; font-weight: 600; font-size: .9rem; text-decoration: none; transition: background .15s; }
  .btn:first-child { flex: 1; }
  .btn:hover { background: #6bcaff; }
  .btn.alt { background: transparent; color: var(--text); border: 1px solid var(--line); }
  .btn.alt:hover { border-color: var(--wave); background: #38b6ff1a; }
  footer { color: var(--dim); font-size: .85rem; padding: 34px 0 30px; }
  footer a { text-underline-offset: 3px; }
  @media (max-width: 640px) { .hero svg { display: none; } }
  @media (prefers-reduced-motion: reduce) { article, .btn { transition: none; } article:hover { transform: none; } }
  @media (forced-colors: active) { .btn, article { border: 1px solid CanvasText; } }
</style>
</head>
<body>
<a class="skip" href="#list">Skip to the extensions</a>
<div class="wrap">
  <nav aria-label="Site"><a class="brand" href="../"><img src="../web/pwa/icon-192.png" alt="" />TIde</a><a href="../">Download</a><a href="../docs/">Docs</a><a href="https://github.com/XSamuraiCoder/TIde/tree/extensions">Source</a></nav>
  <main>
  <header class="hero">
    <svg viewBox="0 0 340 150" aria-hidden="true" fill="none" stroke-linecap="round" stroke-width="16"><path d="M20 38c40-26 70 26 110 0s70-26 110 0 50 8 80-6" stroke="#38b6ff"/><path d="M20 78c40-26 70 26 110 0s70-26 110 0 50 8 80-6" stroke="#1d7fe0"/><path d="M20 118c40-26 70 26 110 0s70-26 110 0 50 8 80-6" stroke="#2447c9"/></svg>
    <h1>Make TIde fit the way you work.</h1>
    <p class="lede">Language support, snippets, themes and commands, one click each. Extensions install in the desktop app.</p>
    <p class="how"><b>To install:</b> press Install in TIde, which opens TIde and asks first. Or in TIde open the Extensions view and pick one under Available. A .TIdeex works through Extensions → More ▾ → Install from .TIdeex, and <a href="index.json">index.json</a> lists them all for tools.</p>
  </header>
  <div id="list">${cards}
  </div>
  </main>
  <footer>Made with the <a href="${SITE}docs/">extension API</a>. The source of each is on the <a href="https://github.com/XSamuraiCoder/TIde/tree/extensions">extensions branch</a>.</footer>
</div>
</body>
</html>
`);
console.log(`Packed ${entries.length} extensions into ${out}/: ${entries.map((e) => e.file).join(", ")}`);
