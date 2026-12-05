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
  const adds = Object.entries(manifest.contributes ?? {}).filter(([, v]) => Array.isArray(v) && v.length).map(([k, v]) => `${v.length} ${k}`);
  entries.push({ id, name: manifest.name, version: manifest.version ?? "", author: manifest.author ?? "", description: manifest.description ?? "", file, size: bytes.length, runsCode: !!manifest.main, adds });
}
writeFileSync(join(out, "index.json"), JSON.stringify({ format: 1, extensions: entries }, null, 2) + "\n");

const kb = (n) => (n < 1024 ? `${n} B` : `${(n / 1024).toFixed(n < 10240 ? 1 : 0)} KB`);
const cards = entries.map((e) => `
    <article>
      <h2>${esc(e.name)} <small>${esc(e.version)}${e.author ? ` · ${esc(e.author)}` : ""}</small></h2>
      <p>${esc(e.description)}</p>
      ${e.adds.length ? `<p class="adds">Adds ${esc(e.adds.join(", "))}.</p>` : ""}
      ${e.runsCode ? `<p class="warn">Runs its own code in TIde.</p>` : ""}
      <p class="get"><a class="btn" href="tide://extension/${encodeURIComponent(e.id)}" aria-label="Install ${esc(e.name)} in TIde">Install in TIde</a><a class="btn alt" href="${esc(e.file)}" download>Download .TIdeex</a><span>${kb(e.size)} · id ${esc(e.id)}</span></p>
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
<style>
  :root { color-scheme: dark; --ink: #08122a; --panel: #0e1c3b; --line: #213766; --text: #e8eefc; --dim: #93a8d2; --wave: #38b6ff; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--ink); color: var(--text); font: 15px/1.55 system-ui, -apple-system, "Segoe UI", sans-serif; }
  .wrap { max-width: 980px; margin: 0 auto; padding: 0 20px; }
  nav { display: flex; gap: 18px; align-items: center; padding: 14px 0; }
  nav a { color: var(--dim); text-decoration: none; font-size: .9rem; }
  nav a:hover { color: var(--text); }
  nav .brand { margin-right: auto; color: var(--text); font-weight: 800; font-size: 1.1rem; display: flex; gap: 8px; align-items: center; }
  nav img { width: 24px; height: 24px; border-radius: 6px; }
  h1 { font-size: 2rem; letter-spacing: -.02em; margin: 18px 0 6px; }
  .lede { color: var(--dim); margin: 0 0 22px; max-width: 38em; }
  .how { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 12px 16px; margin-bottom: 22px; color: var(--dim); font-size: .9rem; }
  .how a { color: var(--wave); }
  .how b { color: var(--text); }
  #list { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 14px; }
  article { display: flex; flex-direction: column; background: var(--panel); border: 1px solid var(--line); border-radius: 14px; padding: 16px 18px; }
  article .get { margin-top: auto; padding-top: 12px; flex-wrap: wrap; }
  article h2 { font-size: 1.1rem; margin: 0 0 2px; }
  article h2 small { color: var(--dim); font-weight: 400; font-size: .8rem; display: block; margin-top: 2px; }
  article p { margin: 4px 0; color: var(--dim); }
  article .adds { font-size: .85rem; }
  article .warn { font-size: .8rem; color: #e9b872; }
  .get { display: flex; align-items: center; gap: 10px; margin-top: 10px; }
  .get span { font-size: .8rem; flex-basis: 100%; }
  .btn { display: inline-block; padding: 5px 14px; border-radius: 8px; background: var(--wave); color: #03152b; font-weight: 600; font-size: .88rem; text-decoration: none; }
  .btn:hover { background: #6bcaff; }
  .btn.alt { background: transparent; color: var(--text); border: 1px solid var(--line); }
  .btn.alt:hover { border-color: var(--wave); background: transparent; }
  .skip { position: absolute; left: 12px; top: -60px; background: var(--wave); color: #03152b; padding: 8px 14px; border-radius: 8px; font-weight: 600; text-decoration: none; }
  .skip:focus { top: 10px; }
  article a:not(.btn), .how a, footer a { text-underline-offset: 3px; }
  footer { color: var(--dim); font-size: .82rem; padding: 26px 0 28px; border-top: 1px solid var(--line); }
  footer a { color: var(--dim); }
  :focus-visible { outline: 2px solid var(--wave); outline-offset: 3px; }
</style>
</head>
<body>
<a class="skip" href="#list">Skip to the extensions</a>
<a class="skip" href="#list">Skip to the extensions</a>
<div class="wrap">
  <nav aria-label="Site"><a class="brand" href="../"><img src="../web/pwa/icon-192.png" alt="" />TIde</a><a href="../">Download</a><a href="../docs/">Docs</a></nav>
  <main>
  <h1>Extensions</h1>
  <p class="lede">Add language support, snippets, themes and commands to TIde. They install in the desktop app.</p>
  <p class="how"><b>To install:</b> press Install in TIde (it opens TIde and asks), or in TIde open the Extensions view and pick one under Available, or download a .TIdeex here and use Extensions → More ▾ → Install from .TIdeex. <a href="index.json" style="color:var(--wave)">index.json</a> lists them for tools.</p>
<div id="list">${cards}
  </div>
  </main>
  <footer>Made with the <a href="${SITE}docs/">extension API</a>. The source of each is on the <a href="https://github.com/XSamuraiCoder/TIde/tree/extensions">extensions branch</a>.</footer>
</div>
</body>
</html>
`);
console.log(`Packed ${entries.length} extensions into ${out}/: ${entries.map((e) => e.file).join(", ")}`);
