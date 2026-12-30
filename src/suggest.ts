// "Install this extension to program this": when a file or a calculator needs support that lives in an
// extension that isn't installed, offers to install it (once per session, and never again if asked not to).
import { fetchIndex, type IndexedExtension } from "./extension-index";
import { extensions } from "./extensions";
import { notify } from "./ext-ui";

/** Files whose support is an extension's, by file extension. */
const BY_FILE: Record<string, { id: string; what: string }> = {
  casio: { id: "tide.casio", what: "Casio BASIC" },
  z80: { id: "tide.plus-languages", what: "TI-83 Plus and TI-84 Plus assembly" },
};
export const TI89 = { id: "tide.ti89", what: "the TI-89" };

const NEVER = "tide-suggest-never";
const never = (): string[] => { try { return JSON.parse(localStorage.getItem(NEVER) ?? "[]"); } catch { return []; } };
const asked = new Set<string>();

let install: ((e: IndexedExtension) => Promise<boolean>) | null = null;
/** Gives it the way to install one (the Extensions view's, which asks first). */
export function setInstaller(fn: (e: IndexedExtension) => Promise<boolean>) { install = fn; }

/** Offers an extension, unless it's installed, was offered already, or they said never. */
export async function suggestExtension(target: { id: string; what: string }, say: (text: string) => void) {
  if (!install || asked.has(target.id) || never().includes(target.id) || extensions().some(x => x.id === target.id)) return;
  asked.add(target.id);
  let found: IndexedExtension | undefined;
  try { found = (await fetchIndex()).find(e => e.id === target.id); } catch { return; }
  if (!found) return;
  const answer = await notify(`Install ${found.name} to program ${target.what}.`, { actions: ["Install", "Don't ask again"], timeout: 20000 });
  if (answer === "Don't ask again") {
    try { localStorage.setItem(NEVER, JSON.stringify([...never(), target.id])); } catch { /* storage unavailable */ }
  } else if (answer === "Install") {
    try { if (await install(found)) say(`Installed ${found.name}.`); } catch (err) { say(`Could not install ${found.name}: ${err instanceof Error ? err.message : err}`); }
  }
}

/** Offers the extension for a file's kind, if it has one. */
export function suggestForFile(name: string, say: (text: string) => void) {
  const target = BY_FILE[name.slice(name.lastIndexOf(".") + 1).toLowerCase()];
  if (target) void suggestExtension(target, say);
}
