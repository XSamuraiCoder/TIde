// The docs page: full documentation for every catalog, one language at a time, in a tab of its own
// (main.ts). It's built from the same tables as the catalogs, so the two never disagree.
import { BLOCKS, COMMANDS, usage, type Command } from "./commands";
import { OTHER_COMMANDS, SYMBOL_ENTRIES, isCeOnly } from "./language";
import { TI_CATEGORIES } from "./ti-docs";
import { C_LIBRARY, C_SNIPPETS } from "./c-support";
import { cParamDoc, paramName, parameters, pyParamDoc } from "./param-docs";
import { PY_LIBRARY, PY_SNIPPETS } from "./py2ez80-support";
import { ASM_LIBRARY, ASM_SNIPPETS } from "./asm-support";
import { TI_PYTHON_SNIPPETS } from "./tipython-support";
import { LUA_DOCS, NDLESS_DOCS, NSPIRE_PY_DOCS, Z80_DOCS } from "./docs-more";
import { TARGETS, type Target } from "./target";
import { buildProvider } from "./extensions";

export type DocLangId = "tibasic" | "c" | "python" | "tipython" | "ez80" | "z80" | "lua" | "nspy" | "ndless" | "ti89";
interface DocEntry { name: string; usage: string[]; doc: string; params?: Command["params"]; tags?: string[] }
interface DocGroup { group: string; entries: DocEntry[] }
interface DocLang { id: DocLangId; label: string; intro: string; groups: DocGroup[] }

/** Snippet text as it reads once inserted: ${1:name} becomes name, and a bare tab stop (where your code goes) becomes "…". */
const plain = (snippet: string) => snippet.replace(/\$\{\d+:([^}]*)\}/g, "$1").replace(/\$\d+/g, "…").replace(/\t/g, "    ").trimEnd();
const snippets = (list: { label: string; doc: string; body: string }[]): DocGroup =>
  ({ group: "Snippets", entries: list.map(s => ({ name: s.label, usage: [plain(s.body)], doc: s.doc })) });

function tiBasic(): DocLang {
  const ce = (insert: string) => (isCeOnly(insert) ? ["CE only"] : []);
  return {
    id: "tibasic", label: "TI-BASIC",
    intro: "Every command the tokenizer accepts, for the TI-84 Plus CE and the TI-84 Plus. Commands marked CE only are errors when the target is the Plus.",
    groups: [
      { group: "Blocks", entries: BLOCKS.map(b => ({ name: b.label, usage: [plain(b.snippet)], doc: b.doc })) },
      ...TI_CATEGORIES.map(group => ({
        group,
        entries: [
          ...COMMANDS.filter(c => c.group === group).map(c => ({ name: c.name, usage: [usage(c)], doc: c.doc, params: c.params, tags: ce(c.name) })),
          ...OTHER_COMMANDS.filter(c => c.doc?.category === group)
            .map(c => ({ name: c.name, usage: [c.doc!.usage], doc: c.doc!.doc, tags: ce(c.insert) })),
        ],
      })),
      { group: "Symbols", entries: SYMBOL_ENTRIES.map(s => ({ name: s.name, usage: [], doc: s.hint + "." })) },
      { group: "Other", entries: OTHER_COMMANDS.filter(c => !c.doc).map(c => ({ name: c.name, usage: [], doc: "Accepted by the tokenizer.", tags: ce(c.insert) })) },
    ].filter(g => g.entries.length),
  };
}

export const DOCS: DocLang[] = [
  tiBasic(),
  {
    id: "ti89", label: "TI-89 BASIC",
    // The TI-89 extension supplies the commands: without it there are none to list.
    get intro() { return buildProvider("89") ? "Beta. The common TI-BASIC commands of the TI-89 and TI-89 Titanium. A program builds into a .89p (a function into a .89f) as text, which the calculator tokenizes the first time it runs. Type -> <= >= != for → ≤ ≥ ≠." : "TI-89 support is an extension: install TI-89 (beta) from the Extensions view to list its commands here."; },
    get groups() {
      const commands = buildProvider("89")?.commands ?? [];
      return [...new Set(commands.map(c => c.group))].map(group => ({
        group, entries: commands.filter(c => c.group === group).map(c => ({ name: c.name, usage: [c.usage], doc: c.doc })),
      }));
    },
  },
  {
    id: "c", label: "C libraries",
    intro: "Every public function of the CE C toolchain's libraries, with the header's description. Include the library's header to use them.",
    groups: [snippets(C_SNIPPETS), ...C_LIBRARY.map(g => ({ group: g.group, entries: g.entries.map(e => ({
      name: e.name, usage: [e.sig], doc: e.doc,
      params: parameters(e.sig).map(p => ({ name: p, doc: cParamDoc(e.name, p) })),
    })) }))],
  },
  {
    id: "python", label: "py2ez80",
    intro: "The Python subset that py2ez80 turns into C: its built-ins and the graphics, math and random modules.",
    groups: [snippets(PY_SNIPPETS), ...PY_LIBRARY.map(g => ({ group: g.group, entries: g.entries.map(e => ({
      name: e.name, usage: [e.sig], doc: e.doc,
      params: e.params.map(p => ({ name: p, doc: pyParamDoc(e.name, p) })),
    })) }))],
  },
  {
    id: "tipython", label: "TI-Python",
    intro: "Python programs for the TI-84 Evo and TI-84 Plus CE Python. These are ordinary .py files; transfer them with TI Connect Evo or TI Connect CE.",
    groups: [
      snippets(TI_PYTHON_SNIPPETS),
      { group: "TI modules", entries: [
        { name: "ti_system", usage: ["import ti_system"], doc: "TI calculator system and device functions." },
        { name: "ti_draw", usage: ["import ti_draw"], doc: "Drawing functions for the calculator screen." },
        { name: "ti_plotlib", usage: ["import ti_plotlib"], doc: "Plotting and graphing functions." },
        { name: "ti_hub_module", usage: ["import ti_hub_module"], doc: "TI-Innovator Hub functions." },
        { name: "ti_rover", usage: ["import ti_rover"], doc: "TI-Innovator Rover functions." },
      ] },
    ],
  },
  {
    id: "ez80", label: "eZ80 assembly",
    intro: "The CE's eZ80 instruction set, the fasmg directives the CE toolchain uses, and common TI-OS routines and addresses from ti84pceg.inc. CE programs run in ADL mode, so register pairs and addresses are 24-bit.",
    groups: [snippets(ASM_SNIPPETS), ...ASM_LIBRARY.map(g => ({ group: g.group, entries: g.entries.map(e => ({ name: e.name, usage: e.forms, doc: e.doc })) }))],
  },
  { id: "z80", label: "z80 assembly", intro: "Assembly for the TI-83 Plus and TI-84 Plus, built with spasm-ng: the common instructions and TI-OS routines.", groups: Z80_DOCS },
  { id: "lua", label: "Lua", intro: "TI-Nspire Lua scripts, which TIde packs into a .tns with Luna: the events, drawing and variables most scripts use.", groups: LUA_DOCS },
  { id: "nspy", label: "Python", intro: "The Nspire's Python modules most programs use. TIde packs a .py into a .tns with Luna.", groups: NSPIRE_PY_DOCS },
  { id: "ndless", label: "C (Ndless)", intro: "C and C++ for a TI-Nspire with Ndless: the libndls calls most programs use.", groups: NDLESS_DOCS },
];

/** Which languages each calculator has, in tab order. */
export const CALC_DOCS: Record<Target, DocLangId[]> = {
  ce: ["tibasic", "c", "python", "tipython", "ez80"],
  plus: ["tibasic", "z80"],
  nspire: ["lua", "nspy", "ndless"],
  "89": ["ti89"],
};
/** The same kind of language on another calculator: C on the Nspire is Ndless, assembly on the Plus is z80. */
const ALIKE: DocLangId[][] = [["c", "ndless"], ["tipython", "nspy", "python"], ["ez80", "z80"], ["tibasic", "ti89"]];
const forCalc = (calc: Target, lang: DocLangId): DocLangId =>
  CALC_DOCS[calc].includes(lang) ? lang : ALIKE.find(a => a.includes(lang))?.find(l => CALC_DOCS[calc].includes(l)) ?? CALC_DOCS[calc][0];

/** An id-safe form of a name that keeps ≠ and ≤ (and sin( and sinh) apart. */
const slug = (s: string) => s.replace(/[^A-Za-z0-9]/g, c => `_${c.codePointAt(0)!.toString(16)}`);

function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...kids);
  return node;
}

/** Doc text with `code` spans. */
function rich(text: string): (Node | string)[] {
  return text.split(/`([^`]+)`/).map((part, i) => (i % 2 ? el("code", {}, part) : part));
}

/** The signature with the entry's own name picked out. */
function signatureText(usage: string, name: string): (Node | string)[] {
  const key = name.replace(/\($/, "");
  const at = key ? usage.indexOf(key) : -1;
  return at < 0 ? [usage] : [usage.slice(0, at), el("b", {}, key), usage.slice(at + key.length)];
}

/** A parameter: its name, its type where the declaration has one, and what it is. */
function parameterRow(p: { name: string; doc: string; optional?: boolean }): Node[] {
  const name = paramName(p.name);
  const type = name !== p.name && !p.name.includes("(") ? p.name.slice(0, p.name.lastIndexOf(name)).trim() : p.name.includes("(") ? p.name : "";
  return [
    el("dt", {}, el("code", {}, name), ...(type ? [el("span", { className: "type" }, type)] : []), ...(p.optional ? [el("span", { className: "type" }, "optional")] : [])),
    el("dd", {}, ...rich(p.doc)),
  ];
}

export interface DocsView {
  /** Shows a language's page, at the named entry if given. `root` must be on the page already. With `fixed`
   * (a project is open) only its calculator's languages show; without, there are calculator tabs too. */
  open(lang?: DocLangId, name?: string, calc?: Target, fixed?: boolean): void;
}

/** Builds the docs page inside `root`. */
export function createDocs(root: HTMLElement): DocsView {
  let lang: DocLangId = "tibasic";
  let calc: Target = "ce";
  let fixed = false;
  const calcs = el("div", { className: "docs-calcs", role: "tablist", ariaLabel: "Calculator" });
  const tabs = el("div", { className: "docs-langs", role: "tablist" });
  const search = el("input", { type: "search", placeholder: "Search these docs…", spellcheck: false });
  const jump = el("select", { title: "Jump to a section" });
  const body = el("div", { className: "docs-body", tabIndex: -1 });
  const nav = el("nav", { className: "docs-nav", ariaLabel: "Sections" });
  root.replaceChildren(el("div", { className: "docs-head" }, calcs, tabs, el("div", { className: "docs-tools" }, search, jump)), el("div", { className: "docs-main" }, nav, body));

  /** Marks the section being read in the list at the side. */
  const mark = () => {
    const sections = [...body.querySelectorAll<HTMLElement>("section")];
    const top = body.getBoundingClientRect().top + 60;
    const here = sections.filter(x => x.getBoundingClientRect().top <= top).pop() ?? sections[0];
    for (const b of nav.querySelectorAll("button")) {
      if (b.dataset.to === here?.id) b.setAttribute("aria-current", "true");
      else b.removeAttribute("aria-current");
    }
  };
  body.addEventListener("scroll", mark, { passive: true });

  function render() {
    lang = forCalc(calc, lang);
    const page = DOCS.find(l => l.id === lang)!;
    calcs.hidden = fixed;
    calcs.replaceChildren(...(["ce", "plus", "nspire", "89"] as Target[]).map(c => el("button", {
      type: "button", role: "tab", ariaSelected: String(c === calc),
      onclick: () => { calc = c; search.value = ""; render(); body.scrollTop = 0; },
    }, TARGETS[c].name)));
    tabs.replaceChildren(...CALC_DOCS[calc].map(id => DOCS.find(d => d.id === id)!).map(l => el("button", {
      type: "button", role: "tab", ariaSelected: String(l.id === lang),
      onclick: () => { lang = l.id; search.value = ""; render(); body.scrollTop = 0; },
    }, l.label)));

    const q = search.value.trim().toLowerCase();
    const groups = page.groups
      .map(g => ({ ...g, entries: g.entries.filter(e => !(calc === "plus" && e.tags?.includes("CE only")) && (!q || `${e.name} ${e.usage.join(" ")} ${e.doc}`.toLowerCase().includes(q))) }))
      .filter(g => g.entries.length);
    const count = groups.reduce((n, g) => n + g.entries.length, 0);

    jump.replaceChildren(el("option", { value: "" }, "Jump to…"), ...groups.map(g => el("option", { value: slug(g.group) }, `${g.group} (${g.entries.length})`)));
    // The outline: each section's title, with its entries under it as subtitles when it is the one being read.
    nav.replaceChildren(...groups.map(g => {
      const id = `docs-${slug(g.group)}`;
      const title = el("button", { type: "button", className: "title", onclick: () => document.getElementById(id)?.scrollIntoView({ block: "start" }) },
        el("span", {}, g.group), el("span", { className: "count" }, String(g.entries.length)));
      title.dataset.to = id;
      const subs = el("div", { className: "subs" }, ...g.entries.map(e => el("button", {
        type: "button", onclick: () => document.getElementById(`docs-${lang}-${slug(e.name)}`)?.scrollIntoView({ block: "start" }),
      }, e.name)));
      return el("div", { className: "outline-group" }, title, subs);
    }));
    body.replaceChildren(
      el("h1", {}, page.label),
      el("p", { className: "docs-sub" }, TARGETS[calc].name),
      el("p", { className: "docs-intro" }, page.intro, " ", el("span", { className: "hint" }, q ? `${count} matching.` : `${count} entries.`)),
      ...(groups.length ? groups.map(g => el("section", { id: `docs-${slug(g.group)}` },
        el("h2", {}, g.group),
        ...g.entries.map(e => el("article", { className: "docs-entry", id: `docs-${lang}-${slug(e.name)}` },
          el("h3", {}, el("code", {}, e.name), ...(e.tags ?? []).map(t => el("span", { className: "tag" }, t))),
          el("p", { className: "docs-what" }, ...rich(e.doc)),
          ...(e.usage.length ? [el("pre", {}, ...(e.usage.length === 1 ? signatureText(e.usage[0], e.name) : [e.usage.join("\n")]))] : []),
          ...(e.params?.length ? [el("dl", { className: "docs-params" }, ...e.params.flatMap(parameterRow))] : []),
        )),
      )) : [el("p", { className: "hint" }, "Nothing matches.")]),
    );
    mark();
  }

  search.addEventListener("input", () => { render(); body.scrollTop = 0; });
  jump.addEventListener("change", () => {
    document.getElementById(`docs-${jump.value}`)?.scrollIntoView({ block: "start" });
    jump.value = "";
  });

  const view: DocsView = {
    open(to, name, forTarget, isFixed) {
      if (forTarget) calc = forTarget;
      fixed = !!isFixed;
      if (to) lang = to;
      search.value = "";
      render();
      const target = name ? document.getElementById(`docs-${lang}-${slug(name)}`) : null;
      if (target) {
        target.scrollIntoView({ block: "start" });
        target.classList.add("flash");
        window.setTimeout(() => target.classList.remove("flash"), 1200);
        body.focus({ preventScroll: true });
      } else {
        body.scrollTop = 0;
        search.focus();
      }
    },
  };
  return view;
}
