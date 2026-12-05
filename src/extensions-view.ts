// The Extensions view in the side bar: every extension with its switch, what it adds and any error,
// plus New extension, the extensions folder and Reload in its menu.
import { createExtension, extensions, extensionsFolder, installPackage, onExtensionsChange, packageExtension, readPackage, reloadExtensions,
  setExtensionEnabled, uninstallExtension, type Extension } from "./extensions";
import { showMenu } from "./menu";
import { downloadExtension, fetchIndex, EXTENSIONS_SITE, type IndexedExtension } from "./extension-index";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const fileName = (path: string) => path.split(/[\\/]/).pop() ?? path;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

export function createExtensionsView(opts: {
  available: boolean;
  /** The desktop app: uninstalling goes to the Recycle Bin, and the folder can be shown. */
  desktop: boolean;
  say: (text: string) => void;
  openFile: (path: string) => Promise<void>;
  reveal: (path?: string) => Promise<void>;
  pickPackage: () => Promise<string | null>;
  pickSaveFile: (name: string) => Promise<string | null>;
  readBinary: (path: string) => Promise<Uint8Array>;
  writeBinary: (path: string, bytes: Uint8Array) => Promise<void>;
  /** Shows the Extensions view. */
  show: () => void;
}) {
  const list = $("ext-list"), find = $<HTMLInputElement>("ext-find");
  let naming = false;

  function card(ext: Extension): HTMLElement {
    const m = ext.manifest;
    const toggle = el("input", { type: "checkbox", checked: ext.enabled, ariaLabel: `${m.name} on or off` });
    toggle.addEventListener("change", () => void setExtensionEnabled(ext, toggle.checked)
      .then(() => opts.say(`${m.name} is ${toggle.checked ? "on" : "off"}.`)));
    const row = el("div", { className: `ext${ext.enabled ? "" : " off"}`, title: ext.dir ?? "Runs from TIde itself" },
      el("div", { className: "ext-name" }, m.name, el("small", {}, [m.version && `v${m.version}`, m.author, ext.bundled && "comes with TIde"].filter(Boolean).join(" · "))),
      el("label", { className: "switch-toggle" }, toggle, el("span")),
      ...(m.description ? [el("div", { className: "ext-desc" }, m.description)] : []),
      ...(ext.enabled && ext.added.length ? [el("div", { className: "ext-adds" }, `Adds ${ext.added.join(", ")}.`)] : []),
      ...(ext.error ? [el("div", { className: "ext-error" }, ext.error)] : []),
      ...(ext.dir ? [el("div", { className: "ext-actions" }, el("button", { type: "button", onclick: () => void uninstall(ext) }, "Uninstall"))] : []));
    if (ext.dir) {
      const dir = ext.dir;
      const sep = dir.includes("\\") ? "\\" : "/";
      row.addEventListener("contextmenu", e => {
        e.preventDefault();
        e.stopPropagation();
        showMenu(e.clientX, e.clientY, [
          { label: "Edit extension.json", run: () => void opts.openFile(`${dir}${sep}extension.json`) },
          ...(m.main ? [{ label: `Edit ${m.main}`, run: () => void opts.openFile(`${dir}${sep}${m.main}`) }] : []),
          { label: "Show in folder", run: () => void opts.reveal(dir) },
          "-",
          { label: "Export as .TIdeex…", run: () => void exportPackage(ext) },
          { label: "Uninstall…", run: () => void uninstall(ext) },
        ]);
      });
      row.addEventListener("dblclick", () => void opts.openFile(`${dir}${sep}extension.json`));
    }
    return row;
  }

  async function uninstall(ext: Extension) {
    const m = ext.manifest;
    const again = Array.isArray(online) && online.some(e => e.id === ext.id) ? " You can install it again from Available." : "";
    if (!confirm(`Uninstall ${m.name}?${opts.desktop ? " Its folder goes to the Recycle Bin." : ""}${again}`)) return;
    try {
      await uninstallExtension(ext);
      opts.say(`Uninstalled ${m.name}.`);
    } catch (err) {
      opts.say(`Could not uninstall ${m.name}: ${err instanceof Error ? err.message : err}`);
    }
  }

  /** The extensions published on the site, once loaded (null: loading; "failed": couldn't). */
  let online: IndexedExtension[] | null | "failed" = null;
  const newer = (a: string, b = "0") => {
    const pa = a.split(".").map((n) => parseInt(n, 10) || 0), pb = b.split(".").map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0);
    return false;
  };
  function loadOnline() {
    if (!opts.available || online) return;
    void fetchIndex().then(list => { online = list; render(); }, () => { online = "failed"; render(); });
  }

  /** A card for a published extension that isn't installed (or has a newer version), with an Install button. */
  function onlineCard(e: IndexedExtension, installedVersion: string | undefined): HTMLElement {
    const button = el("button", { type: "button" }, installedVersion ? "Update" : "Install");
    button.addEventListener("click", () => {
      button.disabled = true;
      void downloadExtension(e).then(bytes => install({ name: e.file, bytes }))
        .catch(err => opts.say(`Could not get ${e.name}: ${err instanceof Error ? err.message : err}`))
        .finally(() => { button.disabled = false; });
    });
    return el("div", { className: "ext off" },
      el("div", { className: "ext-name" },
        ...(e.icon ? [el("img", { src: `${EXTENSIONS_SITE}${e.icon}`, alt: "", width: 20, height: 20, style: "border-radius:5px;vertical-align:-5px;margin-right:8px" })] : []),
        e.name, el("small", {}, [e.version && `v${e.version}`, e.author].filter(Boolean).join(" · "))),
      ...(e.description ? [el("div", { className: "ext-desc" }, e.description)] : []),
      ...(e.adds.length ? [el("div", { className: "ext-adds" }, `Adds ${e.adds.join(", ")}.`)] : []),
      el("div", { className: "ext-actions" }, button));
  }

  function nameBox(): HTMLElement {
    const input = el("input", { className: "name-input", placeholder: "Extension name, then Enter", spellcheck: false });
    input.style.margin = "4px 14px 8px";
    input.style.width = "calc(100% - 28px)";
    let done = false;
    const finish = async (make: boolean) => {
      if (done) return;
      done = true;
      naming = false;
      const name = input.value.trim();
      render();
      if (!make || !name) return;
      try {
        const dir = await createExtension(name);
        const sep = dir.includes("\\") ? "\\" : "/";
        opts.say(`Made ${name}. Edit it, save, and it reloads.`);
        await opts.openFile(`${dir}${sep}main.js`);
        await opts.openFile(`${dir}${sep}extension.json`);
      } catch (err) {
        opts.say(`Could not make the extension: ${err instanceof Error ? err.message : err}`);
      }
    };
    input.addEventListener("keydown", e => {
      e.stopPropagation();
      if (e.key === "Enter") void finish(true);
      else if (e.key === "Escape") void finish(false);
    });
    input.addEventListener("blur", () => void finish(!!input.value.trim()));
    queueMicrotask(() => input.focus());
    return input;
  }

  /** Installs a .TIdeex file, after showing what it is and asking. */
  async function install(from: string | { name: string; bytes: Uint8Array }) {
    const path = typeof from === "string" ? from : from.name;
    opts.show();
    try {
      const pkg = await readPackage(typeof from === "string" ? await opts.readBinary(from) : from.bytes);
      const m = pkg.manifest;
      const lines = [
        `Install ${m.name}${m.version ? ` ${m.version}` : ""}${m.author ? ` by ${m.author}` : ""}?`,
        ...(m.description ? ["", m.description] : []),
        ...(pkg.replaces ? ["", `It replaces the installed ${pkg.replaces.manifest.name}${pkg.replaces.manifest.version ? ` ${pkg.replaces.manifest.version}` : ""}.`] : []),
        ...(m.main ? ["", "It runs its own code in TIde, with TIde's access to your files. Only install extensions you trust."] : []),
      ];
      if (!confirm(lines.join("\n"))) return;
      const ext = await installPackage(pkg);
      opts.say(ext.error ? `Installed ${m.name}, but it has a problem: ${ext.error}` : `Installed ${m.name}.`);
    } catch (err) {
      opts.say(`Could not install ${fileName(path)}: ${err instanceof Error ? err.message : err}`);
    }
  }

  async function exportPackage(ext: Extension) {
    const m = ext.manifest;
    const path = await opts.pickSaveFile(`${ext.id}${m.version ? `-${m.version}` : ""}.tideex`);
    if (!path) return;
    try {
      await opts.writeBinary(path, await packageExtension(ext));
      opts.say(`Exported ${m.name} to ${fileName(path)}.`);
    } catch (err) {
      opts.say(`Could not export ${m.name}: ${err instanceof Error ? err.message : err}`);
    }
  }

  function render() {
    const q = find.value.trim().toLowerCase();
    const all = extensions().filter(x => !q || `${x.manifest.name} ${x.manifest.description ?? ""} ${x.manifest.author ?? ""}`.toLowerCase().includes(q));
    const installed = all.filter(x => !x.builtIn), builtIn = all.filter(x => x.builtIn);
    loadOnline();
    const have = new Map(extensions().filter(x => !x.builtIn).map(x => [x.id, x.manifest.version]));
    const available = Array.isArray(online)
      ? online.filter(e => (!have.has(e.id) || newer(e.version, have.get(e.id))) && (!q || `${e.name} ${e.description}`.toLowerCase().includes(q)))
      : [];
    list.replaceChildren(
      ...(naming ? [nameBox()] : []),
      el("h3", {}, "Installed"),
      ...(installed.length ? installed.map(card) : [el("p", { className: "hint" }, opts.available
        ? (q ? "None match." : "None. More ▾ → New extension makes one; Install from .TIdeex adds one.")
        : "Installed extensions load in the desktop app.")]),
      ...(opts.available ? [el("h3", {}, "Available"),
        ...(online === "failed" ? [el("p", { className: "hint" }, `Couldn't reach ${EXTENSIONS_SITE}. Check your connection.`)]
          : online === null ? [el("p", { className: "hint" }, "Loading…")]
          : available.length ? available.map(e => onlineCard(e, have.get(e.id)))
          : [el("p", { className: "hint" }, q ? "None match." : "You have every published extension.")])] : []),
      ...(builtIn.length ? [el("h3", {}, "Comes with TIde"), ...builtIn.map(card)] : []),
    );
  }

  find.addEventListener("input", render);
  onExtensionsChange(render);
  $("ext-menu").addEventListener("click", e => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    showMenu(r.left, r.bottom + 2, [
      { label: "New extension…", disabled: !opts.available, run: () => { naming = true; render(); } },
      { label: "Install from .TIdeex…", disabled: !opts.available, run: () => void opts.pickPackage().then(p => { if (p) void install(p); }) },
      ...(opts.desktop ? [{ label: "Open extensions folder", run: () => void opts.reveal() }] : []),
      { label: "Reload extensions", disabled: !opts.available, run: () => void reloadExtensions().then(() => opts.say(`Reloaded ${extensions().filter(x => !x.builtIn).length} installed extensions.`)) },
    ]);
  });
  render();
  return { render, folder: extensionsFolder, install };
}
