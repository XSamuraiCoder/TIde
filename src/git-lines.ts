// The editor's change bars, as VS Code has them: which lines of a file differ from what git has
// staged (or committed). Lines added, lines changed, and the places lines were deleted.

/** A run of the file's lines (1-based, inclusive) that was added or changed, or the line after
 * which lines were deleted (0: before the first line). */
export type LineChange =
  | { kind: "added" | "modified"; from: number; to: number }
  | { kind: "deleted"; after: number };

/** Past this many differing lines the diff isn't worth its time: no bars rather than a stall. */
const MAX_EDITS = 4000;

/**
 * Myers' diff of two lists of lines, as hunks: old lines [a0, a1) became new lines [b0, b1).
 * Null if they differ in too many places.
 */
function hunks(a: string[], b: string[]): { a0: number; a1: number; b0: number; b1: number }[] | null {
  // The lines both start and end with take no work.
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length, endB = b.length;
  while (endA > start && endB > start && a[endA - 1] === b[endB - 1]) endA--, endB--;
  const n = endA - start, m = endB - start;
  if (!n && !m) return [];
  if (!n || !m) return [{ a0: start, a1: endA, b0: start, b1: endB }];
  const max = Math.min(n + m, MAX_EDITS);
  const offset = max + 1;
  const v = new Int32Array(2 * max + 3);
  const trace: Int32Array[] = [];
  let found = false;
  for (let d = 0; d <= max && !found; d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[offset + k - 1] < v[offset + k + 1]) ? v[offset + k + 1] : v[offset + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[start + x] === b[start + y]) x++, y++;
      v[offset + k] = x;
      if (x >= n && y >= m) {
        found = true;
        break;
      }
    }
  }
  if (!found) return null;
  // Walk back through the trace for the edits, then gather them into hunks.
  const edits: { a: number; b: number; del: boolean }[] = [];
  let x = n, y = m;
  for (let d = trace.length - 1; d > 0; d--) {
    const prev = trace[d];
    const k = x - y;
    const down = k === -d || (k !== d && prev[offset + k - 1] < prev[offset + k + 1]);
    const pk = down ? k + 1 : k - 1;
    const px = prev[offset + pk], py = px - pk;
    while (x > px && y > py) x--, y--;
    if (down) edits.push({ a: x, b: py, del: false }); // line b[py] inserted
    else edits.push({ a: px, b: y, del: true }); // line a[px] deleted
    x = px;
    y = py;
  }
  edits.reverse();
  const out: { a0: number; a1: number; b0: number; b1: number }[] = [];
  for (const e of edits) {
    const last = out[out.length - 1];
    const a0 = start + e.a, b0 = start + e.b;
    if (last && last.a1 === a0 && last.b1 === b0) {
      if (e.del) last.a1++;
      else last.b1++;
    } else out.push({ a0, a1: a0 + (e.del ? 1 : 0), b0, b1: b0 + (e.del ? 0 : 1) });
  }
  return out;
}

/** How `now` differs from `base`, line by line, for the editor's change bars. */
export function lineChanges(base: string, now: string): LineChange[] {
  const split = (s: string) => (s === "" ? [] : s.replace(/\r\n?/g, "\n").replace(/\n$/, "").split("\n"));
  const found = hunks(split(base), split(now));
  if (!found) return [];
  return found.map(({ a0, a1, b0, b1 }): LineChange => {
    if (a0 === a1) return { kind: "added", from: b0 + 1, to: b1 };
    if (b0 === b1) return { kind: "deleted", after: b0 };
    return { kind: "modified", from: b0 + 1, to: b1 };
  });
}
