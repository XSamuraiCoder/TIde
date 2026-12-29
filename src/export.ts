import { make8xp } from "./build";
import { fs } from "./store";

/**
 * Turns tokenized program bytes into a .8xp file.
 * Desktop: save dialog, then written to disk. Returns the path, or null if cancelled.
 * Browser: a plain download. Returns the file name.
 */
export async function exportProgram(name: string, tokens: number[], previous?: string): Promise<string | null> {
  return saveProgram(`${name}.8xp`, make8xp(name, tokens), previous);
}

/** The same for a file an extension built (a TI-89's .89p, say): saved as it is. */
export async function exportBuilt(file: string, bytes: Uint8Array, previous?: string): Promise<string | null> {
  return saveProgram(file, bytes, previous);
}

async function saveProgram(file: string, bytes: Uint8Array, previous?: string): Promise<string | null> {
  if (!fs.available) {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([bytes as BlobPart], { type: "application/octet-stream" }));
    link.download = file;
    link.click();
    URL.revokeObjectURL(link.href);
    return file;
  }

  // Rebuild: the path was picked before, so overwrite it in place.
  if (previous) {
    await fs.writeBinary(previous, bytes);
    return previous;
  }

  const extension = file.slice(file.lastIndexOf(".") + 1);
  const path = await fs.pickSaveFile(file, { name: extension.startsWith("89") ? "TI-89 program" : "TI-84 program", extensions: [extension] });
  if (!path) return null;
  await fs.writeBinary(path, bytes);
  return path;
}