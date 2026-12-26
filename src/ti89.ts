// TI-89 and TI-89 Titanium TI-BASIC (beta): the checks, and the .89p / .89f writer. Pure functions,
// no Monaco or Tauri dependency.
//
// The 68k calculators keep a new program as its text, and tokenize it the first time it runs, so
// TIde writes that text form and needs no tokenizer. Layouts: the TI-89 / TI-92 Plus Developer
// Guide, table 14.15 (a program stored as text), and tilibs' files9x.cc (the file around it).

export interface Problem89 { line: number; column: number; length: number; message: string; severity: "error" | "warning" }

/** Codes of the calculator's character set outside ASCII, by the character the editor shows. */
const CHARS: Record<string, number> = {
  "▶": 0x12, "→": 0x16, "α": 0x80, "β": 0x81, "Γ": 0x82, "γ": 0x83, "Δ": 0x84, "δ": 0x85, "ε": 0x86,
  "ζ": 0x87, "θ": 0x88, "λ": 0x89, "ξ": 0x8a, "Π": 0x8b, "π": 0x8c, "ρ": 0x8d, "Σ": 0x8e, "σ": 0x8f,
  "τ": 0x90, "φ": 0x91, "ψ": 0x92, "Ω": 0x93, "ω": 0x94, "ᴇ": 0x95, "≤": 0x9c, "≠": 0x9d, "≥": 0x9e,
  "∠": 0x9f, "…": 0xa0, "√": 0xa8, "⁻": 0xad, "⁻¹": 0xb4, "∂": 0xbc, "∫": 0xbd, "∞": 0xbe,
};
/** What can be typed for the symbols a keyboard lacks (outside strings and comments). */
const TYPED: [string, string][] = [["->", "→"], ["<=", "≤"], [">=", "≥"], ["!=", "≠"], ["/=", "≠"]];

/** The character's code on the calculator, or undefined if it has no such character. */
export function code89(char: string): number | undefined {
  const c = char.codePointAt(0)!;
  if (c >= 32 && c < 127) return c;
  // Latin-1 keeps its place, but for the codes the calculator uses for something else (0xAD, 0xB8, 0xBC–0xBE).
  if (c >= 0xa1 && c <= 0xff && c !== 0xad && c !== 0xb8 && (c < 0xbc || c > 0xbe)) return c;
  return CHARS[char];
}

/** A line with strings' contents and any comment blanked out, the same length as before. */
export function mask89(line: string): string {
  let out = "", inString = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') { inString = !inString; out += c; }
    else if (!inString && c === "©") return out + " ".repeat(line.length - i);
    else out += inString ? " " : c;
  }
  return out;
}

/** The line as the calculator will have it: typed stand-ins turned into its symbols. */
function symbols(line: string): string {
  const code = mask89(line);
  let out = "";
  for (let i = 0; i < line.length;) {
    const hit = TYPED.find(([typed]) => code.startsWith(typed, i));
    out += hit ? hit[1] : line[i];
    i += hit ? hit[0].length : 1;
  }
  return out;
}

export interface Statement { text: string; line: number; column: number }

/** The statements of a program: lines split at ":" outside strings, without comments. */
export function statements89(lines: string[]): Statement[] {
  const out: Statement[] = [];
  lines.forEach((line, i) => {
    let at = 0;
    for (const part of mask89(line).split(":")) {
      const text = part.trim();
      if (text) out.push({ text, line: i + 1, column: at + part.indexOf(text) + 1 });
      at += part.length + 1;
    }
  });
  return out;
}

const CLOSERS: Record<string, string> = {
  prgm: "EndPrgm", func: "EndFunc", if: "EndIf", for: "EndFor", while: "EndWhile", loop: "EndLoop",
  try: "EndTry", custom: "EndCustm", toolbar: "EndTBar", dialog: "EndDlog",
};

export interface Block89 { open: number; close: number }
export interface Analysis89 { problems: Problem89[]; blocks: Block89[]; labels: { name: string; line: number; column: number }[] }

export function analyze89(lines: string[]): Analysis89 {
  const problems: Problem89[] = [], blocks: Block89[] = [], labels: Analysis89["labels"] = [];
  const open: { word: string; at: Statement }[] = [];
  const gotos: { name: string; at: Statement }[] = [];
  const report = (at: Statement, message: string, severity: Problem89["severity"] = "error") =>
    problems.push({ line: at.line, column: at.column, length: at.text.length, message, severity });

  for (const s of statements89(lines)) {
    const word = /^[A-Za-z]+/.exec(s.text)?.[0].toLowerCase() ?? "";
    if (word === "lbl" || word === "goto") {
      const name = s.text.slice(word.length).trim();
      if (word === "goto") gotos.push({ name: name.toLowerCase(), at: s });
      else if (name) labels.push({ name, line: s.line, column: s.column + s.text.length - name.length });
    }
    // "If x" without Then runs just the next statement, so it opens nothing.
    const opens = word === "if" ? /\bThen$/i.test(s.text) : word in CLOSERS;
    if (opens) open.push({ word, at: s });
    else if (word === "else" || word === "elseif") {
      const inside = open[open.length - 1]?.word;
      if (inside !== "if" && !(word === "else" && inside === "try"))
        report(s, `${word === "else" ? "Else" : "ElseIf"} has no If … Then to belong to.`);
    } else if (word.startsWith("end")) {
      const match = Object.keys(CLOSERS).find(k => CLOSERS[k].toLowerCase() === word);
      if (!match) continue;
      const at = open.map(o => o.word).lastIndexOf(match);
      if (at < 0) { report(s, `${CLOSERS[match]} has nothing to close.`); continue; }
      // Blocks still open inside it are the mistake: each is reported once, where it starts.
      for (const o of open.splice(at + 1)) report(o.at, `This needs ${CLOSERS[o.word]}.`);
      blocks.push({ open: open.pop()!.at.line, close: s.line });
    }
  }
  for (const o of open) report(o.at, `This needs ${CLOSERS[o.word]}.`);
  for (const g of gotos)
    if (g.name && !labels.some(l => l.name.toLowerCase() === g.name)) report(g.at, `There is no Lbl ${g.at.text.slice(4).trim()}.`, "warning");

  lines.forEach((line, i) => {
    let column = 1;
    for (const char of symbols(line)) {
      if (char !== "\t" && code89(char) === undefined)
        problems.push({ line: i + 1, column, length: char.length, message: `The TI-89 has no "${char}" character: it becomes "?".`, severity: "error" });
      column += char.length;
    }
  });
  return { problems, blocks, labels };
}

/**
 * The program as the calculator stores it: its parameter list, then Prgm … EndPrgm (or Func …
 * EndFunc). Source that starts with Prgm or Func gets an empty list; plain statements get all of it.
 */
export function program89(source: string): { lines: string[]; func: boolean } {
  const lines = source.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n").map(l => symbols(l.replace(/\t/g, "  ")));
  const found = statements89(lines);
  const first = found[0]?.text ?? "";
  const listed = first.startsWith("(");
  const head = found[listed ? 1 : 0]?.text ?? "";
  const func = /^Func\b/i.test(head);
  if (!func && !/^Prgm\b/i.test(head)) {
    const body = listed ? lines.slice(found[0].line) : lines;
    return { lines: [listed ? lines[found[0].line - 1] : "()", "Prgm", ...body, "EndPrgm"], func };
  }
  return { lines: listed ? lines : ["()", ...lines], func };
}

/** The variable's data: its length, the text, the cursor, and the tags that say what it is. */
export function data89(source: string): { data: Uint8Array; func: boolean } {
  const { lines, func } = program89(source);
  const text = [...lines.join("\r")].map(c => (c === "\r" ? 13 : code89(c) ?? 63));
  const body = [
    ...text, 0x00,
    0x00, 0x01, // cursor position
    func ? 0x17 : 0x19, 0xe4, 0xe5, // FUNC_BEGIN_TAG or PRGM_TAG, COMMAND_TAG, END_TAG
    0x00, 0x00, 0x08, // flags: the last has FF_PARSE, "still text"
    0xdc, // USER_DEF_TAG
  ];
  if (body.length > 0xfff0) throw new Error("This program is too big for the TI-89 (64 KB at most).");
  return { data: Uint8Array.from([body.length >> 8, body.length & 0xff, ...body]), func };
}

/** A .89p (program) or .89f (function) file holding `source`, in the "main" folder. */
export function make89(name: string, source: string, comment = "Created with TIde"): { bytes: Uint8Array; extension: "89p" | "89f" } {
  const { data, func } = data89(source);
  const padded = (s: string, size: number) => Array.from({ length: size }, (_, i) => (i < s.length ? s.charCodeAt(i) & 0xff : 0));
  const u32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];
  const size = 0x52 + 4 + data.length + 2; // the whole file
  const sum = data.reduce((total, b) => (total + b) & 0xffff, 0);
  const bytes = Uint8Array.from([
    ...padded("**TI89**", 8), 0x01, 0x00, ...padded("main", 8), ...padded(comment, 40), 0x01, 0x00,
    ...u32(0x52), ...padded(name.toLowerCase().slice(0, 8), 8), func ? 0x13 : 0x12, 0x00, 0x00, 0x00,
    ...u32(size), 0xa5, 0x5a, 0, 0, 0, 0,
    ...data, sum & 0xff, sum >> 8,
  ]);
  return { bytes, extension: func ? "89f" : "89p" };
}
