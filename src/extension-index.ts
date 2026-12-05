// The extensions published on the site, from the extensions branch: its index.json lists them, and each
// has a .TIdeex next to it.
export const EXTENSIONS_SITE = "https://xsamuraicoder.github.io/TIde/extensions/";

export interface IndexedExtension {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  /** The .TIdeex's name, next to index.json. */
  file: string;
  size: number;
  /** Its icon, next to index.json (an SVG). */
  icon?: string;
  runsCode: boolean;
  adds: string[];
}

let cached: Promise<IndexedExtension[]> | null = null;

/** The published extensions. Fails (and tries again next time) when the site can't be reached. */
export function fetchIndex(): Promise<IndexedExtension[]> {
  cached ??= fetch(`${EXTENSIONS_SITE}index.json`, { cache: "no-cache" })
    .then((r) => {
      if (!r.ok) throw new Error(`The extensions site answered ${r.status}.`);
      return r.json() as Promise<{ extensions?: IndexedExtension[] }>;
    })
    .then((j) => j.extensions ?? [])
    .catch((err) => {
      cached = null;
      throw err;
    });
  return cached;
}

/** Downloads an indexed extension's .TIdeex. */
export async function downloadExtension(e: IndexedExtension): Promise<Uint8Array> {
  const r = await fetch(`${EXTENSIONS_SITE}${encodeURIComponent(e.file)}`);
  if (!r.ok) throw new Error(`Downloading ${e.name} failed (${r.status}).`);
  return new Uint8Array(await r.arrayBuffer());
}
