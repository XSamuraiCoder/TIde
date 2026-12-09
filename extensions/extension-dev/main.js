// @ts-check
// Extension Development: what writing a TIde extension needs beyond the editor. Check the open
// extension's manifest and the files it names, pack its folder into a .TIdeex to share, and bump
// its version. Snippets for the extension API and extension.json are in extension.json.

/** @param {Tide} tide */
export function activate(tide) {
  const out = tide.output.channel("Extension Development");
  const SEP = (p) => (p.includes("\\") ? "\\" : "/");
  const join = (dir, name) => `${dir.replace(/[\\/]+$/, "")}${SEP(dir)}${name}`;
  const MANIFEST = "extension.json";
  const ID = /^[a-z0-9][a-z0-9.-]{0,63}$/;
  const THEME_ID = /^[A-Za-z0-9._-]+$/;
  const TAKEN_THEMES = ["dark", "light", "dark-modern", "light-modern", "monokai", "high-contrast-dark", "high-contrast-light", "graphite", "lcd", "retro"];
  const LANGUAGES = ["tibasic", "c", "cpp", "ez80", "z80", "tipython", "python", "lua", "json", "markdown", "makefile", "plaintext", "javascript"];

  /** The extension being worked on: the open folder, when it holds an extension.json. */
  async function current() {
    const project = tide.project();
    if (!project) { tide.message("Open an extension's folder first."); return null; }
    const path = join(project.root, MANIFEST);
    if (!(await tide.files.exists(path))) { tide.message(`${project.name} has no ${MANIFEST}: open an extension's folder.`); return null; }
    return { root: project.root, name: project.name, path, text: await tide.files.read(path) };
  }

  /** JSON with // and /* comments, as extension.json allows: the comments taken out, strings left alone. */
  function parseJsonc(text) {
    let clean = "", i = 0, inString = false;
    while (i < text.length) {
      const c = text[i], next = text[i + 1];
      if (inString) {
        clean += c;
        if (c === "\\") { clean += next ?? ""; i += 2; continue; }
        if (c === '"') inString = false;
        i++;
      } else if (c === '"') { inString = true; clean += c; i++; }
      else if (c === "/" && next === "/") { while (i < text.length && text[i] !== "\n") i++; }
      else if (c === "/" && next === "*") { i += 2; while (i < text.length && !(text[i] === "*" && text[i + 1] === "/")) i++; i += 2; }
      else { clean += c; i++; }
    }
    return JSON.parse(clean.replace(/,(\s*[}\]])/g, "$1"));
  }

  /** What's wrong with an extension, as lines: errors first, then things to fix before sharing it. */
  async function check(root, text) {
    const errors = [], notes = [];
    let m;
    try { m = parseJsonc(text); } catch (err) { return { errors: [`${MANIFEST} isn't valid JSON: ${err instanceof Error ? err.message : err}`], notes, manifest: null }; }
    if (!m || typeof m !== "object" || Array.isArray(m)) return { errors: [`${MANIFEST} must be an object.`], notes, manifest: null };
    if (!m.name) errors.push('"name" is missing.');
    if (m.id !== undefined && !ID.test(String(m.id))) errors.push(`"id" ${JSON.stringify(m.id)} must be 1–64 characters: lower-case letters, digits, "." and "-", starting with a letter or digit.`);
    if (m.id === undefined) notes.push('No "id": TIde makes one from the name. Set one before you share it, so updates replace the install.');
    if (m.version === undefined) notes.push('No "version": add one so users can tell updates apart.');
    else if (!/^\d+\.\d+\.\d+([-+].+)?$/.test(String(m.version))) notes.push(`"version" ${JSON.stringify(m.version)} isn't like 1.0.0.`);
    if (!m.description) notes.push('No "description".');
    if (!m.author) notes.push('No "author".');
    if (m.main !== undefined) {
      const path = join(root, String(m.main));
      if (!(await tide.files.exists(path))) errors.push(`"main" is ${JSON.stringify(m.main)}, but there is no such file.`);
      else if (!/export\s+(async\s+)?function\s+activate\b|export\s*\{[^}]*\bactivate\b/.test(await tide.files.read(path)))
        errors.push(`${m.main} doesn't export activate(tide).`);
    }
    const c = m.contributes ?? {};
    const declared = new Set((c.languages ?? []).map((l) => l?.id).filter(Boolean));
    const known = (id) => declared.has(id) || LANGUAGES.includes(id);
    const language = (kind, i, item) => {
      if (item?.language && !known(item.language)) notes.push(`${kind} #${i + 1}: language ${JSON.stringify(item.language)} isn't one of TIde's or declared in "languages".`);
    };
    (c.snippets ?? []).forEach((s, i) => {
      language("Snippet", i, s);
      if (!s?.prefix) errors.push(`Snippet #${i + 1} has no "prefix".`);
      if (s?.body === undefined) errors.push(`Snippet ${JSON.stringify(s?.prefix ?? i + 1)} has no "body".`);
    });
    (c.completions ?? []).forEach((x, i) => { language("Completion", i, x); if (!x?.label) errors.push(`Completion #${i + 1} has no "label".`); });
    (c.hovers ?? []).forEach((h, i) => { language("Hover", i, h); if (!h?.word || !h?.contents) errors.push(`Hover #${i + 1} needs "word" and "contents".`); });
    const seen = new Set();
    for (const [i, t] of (c.themes ?? []).entries()) {
      const id = String(t?.id ?? "");
      if (!THEME_ID.test(id)) errors.push(`Theme #${i + 1} needs an "id" of letters, digits, ".", "-" or "_".`);
      else if (TAKEN_THEMES.includes(id)) errors.push(`Theme id ${JSON.stringify(id)} is one of TIde's.`);
      else if (seen.has(id)) errors.push(`Theme id ${JSON.stringify(id)} is used twice.`);
      seen.add(id);
      if (t?.base !== "dark" && t?.base !== "light") errors.push(`Theme ${JSON.stringify(id)}: "base" must be "dark" or "light".`);
      if (t?.css && !(await tide.files.exists(join(root, String(t.css))))) errors.push(`Theme ${JSON.stringify(id)}: the stylesheet ${JSON.stringify(t.css)} is missing.`);
    }
    for (const [i, l] of (c.languages ?? []).entries()) if (!l?.id) errors.push(`Language #${i + 1} has no "id".`);
    return { errors, notes, manifest: m };
  }

  tide.commands.register("check", "Extension: Check this extension", async () => {
    const ext = await current();
    if (!ext) return;
    const { errors, notes } = await check(ext.root, ext.text);
    out.appendLine(`Checking ${ext.name}…`);
    for (const e of errors) out.error(`  error: ${e}`);
    for (const n of notes) out.appendLine(`  note: ${n}`);
    out.appendLine(errors.length ? `${errors.length} error${errors.length === 1 ? "" : "s"}.` : "No errors.");
    if (errors.length || notes.length) out.show();
    tide.message(errors.length ? `${ext.name}: ${errors.length} error${errors.length === 1 ? "" : "s"}, see Output` : notes.length ? `${ext.name}: fine, ${notes.length} note${notes.length === 1 ? "" : "s"} in Output` : `${ext.name}: no problems`);
  }, { when: { project: true } });

  // ── Packing ──
  const TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    return t;
  })();
  const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  async function deflate(bytes) {
    return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  }

  /** A zip with the archive comment "TIdeex 1": what TIde installs. Each file is deflated unless that's bigger. */
  async function zip(files) {
    const enc = new TextEncoder();
    const locals = [], centrals = [];
    let offset = 0;
    const d = new Date();
    const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
    const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    for (const file of files) {
      const name = enc.encode(file.path);
      const packed = await deflate(file.bytes);
      const store = packed.length >= file.bytes.length;
      const data = store ? file.bytes : packed;
      const crc = crc32(file.bytes);
      const header = (sig, central) => {
        const h = new DataView(new ArrayBuffer(central ? 46 : 30));
        let at = 0;
        const u16 = (v) => { h.setUint16(at, v, true); at += 2; };
        const u32 = (v) => { h.setUint32(at, v, true); at += 4; };
        u32(sig);
        if (central) u16(20);
        u16(20); u16(0x0800); u16(store ? 0 : 8); u16(time); u16(date);
        u32(crc); u32(data.length); u32(file.bytes.length); u16(name.length); u16(0);
        if (central) { u16(0); u16(0); u16(0); u32(0); u32(offset); }
        return new Uint8Array(h.buffer);
      };
      const local = header(0x04034b50, false);
      locals.push(local, name, data);
      centrals.push(header(0x02014b50, true), name);
      offset += local.length + name.length + data.length;
    }
    const comment = enc.encode("TIdeex 1");
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true);
    end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, centrals.reduce((n, c) => n + c.length, 0), true); end.setUint32(16, offset, true); end.setUint16(20, comment.length, true);
    const parts = [...locals, ...centrals, new Uint8Array(end.buffer), comment];
    const result = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
    let at = 0;
    for (const p of parts) { result.set(p, at); at += p.length; }
    return result;
  }

  /** Every file under the extension's folder that belongs in the package, as {path, bytes}. */
  async function collect(root) {
    const files = [];
    const norm = (p) => p.replace(/\\/g, "/");
    const base = norm(root).replace(/\/+$/, "") + "/";
    const walk = async (dir) => {
      for (const entry of await tide.files.list(dir)) {
        if (entry.name.startsWith(".") || entry.name === "node_modules" || /\.tideex$/i.test(entry.name)) continue;
        if (entry.isDir) await walk(entry.path);
        else files.push({ path: norm(entry.path).replace(base, ""), bytes: await tide.files.readBinary(entry.path) });
      }
    };
    await walk(undefined);
    return files;
  }

  tide.commands.register("pack", "Extension: Pack as .TIdeex", async () => {
    const ext = await current();
    if (!ext) return;
    const { errors, manifest } = await check(ext.root, ext.text);
    if (errors.length || !manifest) {
      for (const e of errors) out.error(`  error: ${e}`);
      out.show();
      return tide.message(`Fix ${errors.length} error${errors.length === 1 ? "" : "s"} first: see Output`);
    }
    const files = await collect(ext.root);
    if (files.length > 1000) return tide.message(`${files.length} files: an extension can have up to 1000.`);
    if (files.reduce((n, f) => n + f.bytes.length, 0) > 32 * 1024 * 1024) return tide.message("An extension can be up to 32 MB unpacked.");
    const id = String(manifest.id ?? manifest.name).toLowerCase().replace(/[^a-z0-9.]+/g, "-").replace(/^-+|-+$/g, "");
    const target = join(ext.root, `${id}${manifest.version ? `-${manifest.version}` : ""}.TIdeex`);
    const bytes = await zip(files);
    await tide.files.writeBinary(target, bytes);
    out.appendLine(`Packed ${files.length} file${files.length === 1 ? "" : "s"} into ${target} (${(bytes.length / 1024).toFixed(1)} KB).`);
    for (const f of files) out.appendLine(`  ${f.path}`);
    tide.message(`Packed ${target.split(/[\\/]/).pop()}`);
  }, { when: { project: true } });

  tide.commands.register("bump", "Extension: Bump version", async () => {
    const ext = await current();
    if (!ext) return;
    const match = /"version"\s*:\s*"(\d+)\.(\d+)\.(\d+)([^"]*)"/.exec(ext.text);
    if (!match) return tide.message('Give extension.json a "version" like "1.0.0" first.');
    const [maj, min, pat] = [Number(match[1]), Number(match[2]), Number(match[3])];
    const next = await tide.ui.pick([
      { label: `Patch  ${maj}.${min}.${pat + 1}`, detail: "a fix", value: `${maj}.${min}.${pat + 1}` },
      { label: `Minor  ${maj}.${min + 1}.0`, detail: "something new", value: `${maj}.${min + 1}.0` },
      { label: `Major  ${maj + 1}.0.0`, detail: "a change that can break what users had", value: `${maj + 1}.0.0` },
    ], { title: `Bump from ${maj}.${min}.${pat}` });
    if (!next) return;
    const text = ext.text.replace(match[0], match[0].replace(/"\d[^"]*"$/, `"${next}"`));
    const open = tide.editor.file();
    if (open?.path && open.path.replace(/\\/g, "/") === ext.path.replace(/\\/g, "/")) {
      tide.editor.setText(text); // the open tab: undoable, and saving it reloads the extension
      tide.message(`Version ${next}: save to keep it`);
    } else {
      await tide.files.write(ext.path, text);
      tide.message(`Version ${next}`);
    }
  }, { when: { project: true } });
}

export function deactivate() {}
