// Writes docs/reference/*.rst from the same tables the editor's help uses, so the two can't drift apart.
// Run after changing them: node scripts/gen-reference.mjs
import { runnerImport } from "vite";
import { mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Vite reads the TypeScript; the editor itself isn't needed to read the tables, so it is a stand-in.
const { module: d } = await runnerImport(fileURLToPath(new URL("./reference-data.ts", import.meta.url)), {
  configFile: false,
  logLevel: "error",
  environments: { inline: { resolve: { noExternal: true } } },
  plugins: [{ name: "no-monaco", enforce: "pre",
    resolveId: (id) => (id.startsWith("monaco-editor") ? "\0monaco" : undefined),
    load: (id) => (id === "\0monaco" ? "export const languages = {}, editor = {}, Range = null, MarkerSeverity = {};" : undefined) }],
});

/** The tables' markdown (backticked code in plain text) as reStructuredText. */
const rst = (text) => String(text).split(/(`[^`]+`)/).map((part) =>
  part.startsWith("`") && part.length > 1 ? "``" + part.slice(1, -1) + "``" : part.replace(/([*|\\])/g, "\\$1").replace(/_(?=\W|$)/g, "\\_")).join("").replace(/\s*\n\s*/g, " ");
const heading = (text, ch) => `${text}\n${ch.repeat([...text].length)}\n`;
const code = (lang, text) => `.. code-block:: ${lang}\n\n${text.split("\n").map((l) => "   " + l).join("\n")}\n`;
const params = (list) => list.length ? "**Parameters**\n\n" + list.map(([name, doc]) => `* \`\`${name}\`\`${doc ? ": " + rst(doc) : ""}`).join("\n") + "\n" : "";
const page = (title, intro, groups) => [heading(title, "="), intro + "\n", ".. contents:: Sections\n   :local:\n   :depth: 1\n", ...groups.map(([name, entries]) => [heading(name, "-"), ...entries].join("\n"))].join("\n");
const entry = (name, ...parts) => [heading(name, "~"), ...parts.filter(Boolean)].join("\n");
const note = "This page is generated from the editor's own help (``scripts/gen-reference.mjs``).";

await mkdir("docs/reference", { recursive: true });
await writeFile("docs/reference/c.rst", page("C functions", `The CE toolchain's library functions, as TIde's completion, hover and parameter help show them. The toolchain's own documentation is the authority. ${note}`,
  d.C_LIBRARY.map((g) => [g.group, g.entries.map((e) => entry(e.name, code("c", e.sig), rst(e.doc) + ".\n".repeat(!/[.!?]$/.test(e.doc)) , params(d.parameters(e.sig).map((p) => [p, d.cParamDoc(e.name, p)]))))])));
await writeFile("docs/reference/python.rst", page("Python (py2ez80)", `What py2ez80 programs can call. ${note}`,
  d.PY_LIBRARY.map((g) => [g.group, g.entries.map((e) => entry(e.name, code(e.sig.includes("…") ? "text" : "python", e.sig), rst(e.doc), params(e.params.map((p) => [p, d.pyParamDoc(e.name, p)]))))])));
const listed = new Set(d.COMMANDS.map((c) => c.name));
const tiGroups = [
  ["Common commands", d.COMMANDS.map((c) => entry(c.name, code("text", c.params ? d.signature(c).label : c.name), rst(c.doc), params((c.params ?? []).map((p) => [p.name, (p.optional ? "(optional) " : "") + p.doc]))))],
  ...d.TI_CATEGORIES.map((cat) => [cat, Object.entries(d.TI_DOCS).filter(([name, t]) => t.category === cat && !listed.has(name)).map(([name, t]) => entry(name, code("text", t.usage), rst(t.doc)))]).filter(([, e]) => e.length),
];
await writeFile("docs/reference/ti-basic.rst", page("TI-BASIC commands", `Every command TIde knows, with its form and what it does. ${note}`, tiGroups));
await writeFile("docs/reference/assembly.rst", page("eZ80 assembly", `Instructions and directives. ${note}`,
  d.ASM_LIBRARY.map((g) => [g.group, g.entries.map((e) => entry(e.name, code("text", e.forms.join("\n") || e.name), rst(e.doc)))])));
console.log("Wrote docs/reference/");
