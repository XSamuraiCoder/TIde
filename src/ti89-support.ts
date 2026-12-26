// TI-89 TI-BASIC in the editor (beta): highlighting, completions, hover help, folding and checking.
// A program is the same kind of document as the other TI-BASIC ones; only its model's language
// changes with the target (main.ts).
import * as monaco from "monaco-editor/editor/editor.api.js";
import { analyze89, mask89 } from "./ti89";
import { onTargetChange } from "./target";

export const TI89_LANG = "tibasic89";

export interface Command89 { name: string; usage: string; doc: string; group: string; snippet?: string }

const c = (group: string, name: string, usage: string, doc: string, snippet?: string): Command89 => ({ group, name, usage, doc, snippet });

export const COMMANDS_89: Command89[] = [
  c("Blocks", "Prgm", "Prgm … EndPrgm", "A program's body.", "Prgm\n\t$0\nEndPrgm"),
  c("Blocks", "Func", "Func … EndFunc", "A function's body. It builds into a .89f.", "Func\n\t$0\nEndFunc"),
  c("Blocks", "If", "If condition Then … EndIf", "Runs a block when the condition is true. Without Then, only the next statement.", "If ${1:x>0} Then\n\t$0\nEndIf"),
  c("Blocks", "For", "For var,start,end[,step] … EndFor", "Repeats with the variable counting from start to end.", "For ${1:i},${2:1},${3:10}\n\t$0\nEndFor"),
  c("Blocks", "While", "While condition … EndWhile", "Repeats while the condition is true.", "While ${1:x<10}\n\t$0\nEndWhile"),
  c("Blocks", "Loop", "Loop … EndLoop", "Repeats until Exit, Goto or Return.", "Loop\n\t$0\nEndLoop"),
  c("Blocks", "Try", "Try … Else … EndTry", "Runs the Else block if an error happens.", "Try\n\t$0\nElse\n\tClrErr\nEndTry"),
  c("Blocks", "Dialog", "Dialog … EndDlog", "A dialog box of Title, Request, DropDown and Text.", "Dialog\n\tTitle \"${1:Title}\"\n\t$0\nEndDlog"),
  c("Blocks", "Custom", "Custom … EndCustm", "A custom menu, shown with CustmOn.", "Custom\n\tTitle \"${1:Menu}\"\n\t$0\nEndCustm"),
  c("Blocks", "Toolbar", "Toolbar … EndTBar", "A menu bar with Title and Item lines.", "ToolBar\n\tTitle \"${1:Menu}\"\n\t$0\nEndTBar"),
  c("Control", "Else", "Else", "What runs when the If (or Try) block doesn't."),
  c("Control", "ElseIf", "ElseIf condition Then", "Another condition in an If block."),
  c("Control", "Lbl", "Lbl name", "Marks a place to jump to."),
  c("Control", "Goto", "Goto name", "Jumps to a Lbl."),
  c("Control", "Cycle", "Cycle", "Skips to the loop's next turn."),
  c("Control", "Exit", "Exit", "Leaves the loop."),
  c("Control", "Return", "Return [value]", "Leaves the program or function, with a value from a function."),
  c("Control", "Stop", "Stop", "Ends the program."),
  c("Control", "Local", "Local var1[,var2…]", "Variables that exist only in this program or function."),
  c("Control", "DelVar", "DelVar var1[,var2…]", "Deletes variables."),
  c("Control", "ClrErr", "ClrErr", "Clears the error in a Try block."),
  c("Control", "PassErr", "PassErr", "Passes the error on."),
  c("Input and output", "Disp", "Disp [expr1,expr2…]", "Writes on the Program I/O screen."),
  c("Input and output", "Output", "Output row,column,expr", "Writes at a pixel position on the Program I/O screen."),
  c("Input and output", "Input", "Input [prompt,]var", "Asks for an expression and stores it."),
  c("Input and output", "InputStr", "InputStr [prompt,]var", "Asks for a string."),
  c("Input and output", "Prompt", "Prompt var1[,var2…]", "Asks for each variable by name."),
  c("Input and output", "Request", "Request prompt,var", "An input line in a dialog box."),
  c("Input and output", "Text", "Text \"message\"", "A message box, or a line of a Dialog."),
  c("Input and output", "Title", "Title \"text\"", "The title of a Dialog, menu or toolbar."),
  c("Input and output", "Item", "Item \"text\"[,label]", "A menu item that jumps to a label."),
  c("Input and output", "DropDown", "DropDown \"title\",{\"item\",…},var", "A choice list in a Dialog."),
  c("Input and output", "PopUp", "PopUp {\"item\",…},var", "A pop-up menu."),
  c("Input and output", "Pause", "Pause [expr]", "Waits for ENTER, showing the value if given."),
  c("Input and output", "getKey", "getKey()", "The code of the key just pressed, or 0."),
  c("Input and output", "ClrIO", "ClrIO", "Clears the Program I/O screen."),
  c("Input and output", "DispHome", "DispHome", "Shows the Home screen."),
  c("Graphics", "ClrDraw", "ClrDraw", "Clears the graph screen."),
  c("Graphics", "DispG", "DispG", "Shows the graph screen."),
  c("Graphics", "FnOff", "FnOff", "Turns the Y= functions off."),
  c("Graphics", "PtOn", "PtOn x,y", "Draws a point in window coordinates."),
  c("Graphics", "PxlOn", "PxlOn row,column", "Turns a pixel on (0–76, 0–158)."),
  c("Graphics", "PxlOff", "PxlOff row,column", "Turns a pixel off."),
  c("Graphics", "Line", "Line x1,y1,x2,y2", "Draws a line in window coordinates."),
  c("Graphics", "PxlLine", "PxlLine row1,col1,row2,col2", "Draws a line between pixels."),
  c("Graphics", "Circle", "Circle x,y,r", "Draws a circle in window coordinates."),
  c("Graphics", "PtText", "PtText string,x,y", "Writes text on the graph screen."),
  c("Graphics", "PxlText", "PxlText string,row,column", "Writes text at a pixel."),
  c("Math", "abs", "abs(x)", "Absolute value."),
  c("Math", "int", "int(x)", "The greatest whole number not above x."),
  c("Math", "iPart", "iPart(x)", "The whole part."),
  c("Math", "fPart", "fPart(x)", "The fraction part."),
  c("Math", "round", "round(x[,digits])", "Rounds."),
  c("Math", "mod", "mod(a,b)", "The remainder of a divided by b."),
  c("Math", "rand", "rand([n])", "A random number, or a whole one from 1 to n."),
  c("Math", "approx", "approx(expr)", "The decimal value."),
  c("Math", "solve", "solve(equation,var)", "Solves an equation."),
  c("Math", "factor", "factor(expr[,var])", "Factors."),
  c("Math", "expand", "expand(expr[,var])", "Multiplies out."),
  c("Strings and lists", "dim", "dim(list or string)", "How many elements or characters."),
  c("Strings and lists", "string", "string(expr)", "The expression as a string."),
  c("Strings and lists", "expr", "expr(string)", "Evaluates a string."),
  c("Strings and lists", "mid", "mid(source,start[,count])", "Part of a string or list."),
  c("Strings and lists", "left", "left(source,count)", "The first characters or elements."),
  c("Strings and lists", "right", "right(source,count)", "The last characters or elements."),
  c("Strings and lists", "inString", "inString(source,search[,start])", "Where a string is in another, or 0."),
  c("Strings and lists", "seq", "seq(expr,var,low,high[,step])", "A list made from an expression."),
];

const BY_NAME = new Map(COMMANDS_89.map(x => [x.name.toLowerCase(), x]));
const words = (...groups: string[]) => COMMANDS_89.filter(x => groups.includes(x.group)).map(x => x.name.toLowerCase());

export function registerTi89Language(): void {
  monaco.languages.register({ id: TI89_LANG });
  monaco.languages.setMonarchTokensProvider(TI89_LANG, {
    ignoreCase: true,
    control: [...words("Blocks", "Control"), "then", "endprgm", "endfunc", "endif", "endfor", "endwhile", "endloop", "endtry", "enddlog", "endcustm", "endtbar"],
    io: words("Input and output", "Graphics"),
    functions: words("Math", "Strings and lists"),
    operators: ["and", "or", "xor", "not"],
    tokenizer: {
      root: [
        [/©.*$/, "comment"],
        [/"[^"\n]*"?/, "string"],
        [/[A-Za-zθ][A-Za-z0-9_θ]*/, { cases: {
          "@control": "keyword.control", "@io": "keyword.io", "@functions": "support.function",
          "@operators": "operator", "@default": "variable",
        } }],
        [/\d*\.?\d+(?:ᴇ[-+⁻]?\d+)?/, "number"],
        [/[→+\-*/^=≠<>≤≥√|&!⁻]/, "operator"],
        [/:/, "delimiter"],
        [/[{}()[\],]/, "delimiter.bracket"],
      ],
    },
  });
  monaco.languages.setLanguageConfiguration(TI89_LANG, {
    wordPattern: /[A-Za-zθ0-9_]+/g,
    autoClosingPairs: [{ open: "(", close: ")" }, { open: "{", close: "}" }, { open: "[", close: "]" }, { open: '"', close: '"', notIn: ["string"] }],
    comments: { lineComment: "©" },
    indentationRules: {
      increaseIndentPattern: /^\s*(?:Prgm|Func|Loop|Try|Else|Dialog|Custom|ToolBar|For\b|While\b|(?:Else)?If\b.*\bThen)\b[^:]*$/i,
      decreaseIndentPattern: /^\s*(?:End[A-Za-z]+|Else|ElseIf)\b/i,
    },
  });
}

export function registerTi89(): monaco.IDisposable[] {
  const { CompletionItemKind: Kind, CompletionItemInsertTextRule: Rule } = monaco.languages;
  return [
    monaco.languages.registerCompletionItemProvider(TI89_LANG, {
      provideCompletionItems(model, position) {
        const before = model.getLineContent(position.lineNumber).slice(0, position.column - 1);
        if (mask89(before) !== before) return { suggestions: [] }; // in a string or a comment
        const word = model.getWordUntilPosition(position);
        const range = new monaco.Range(position.lineNumber, word.startColumn, position.lineNumber, word.endColumn);
        return { suggestions: COMMANDS_89.map(x => ({
          label: x.name, kind: x.group === "Blocks" ? Kind.Snippet : x.group === "Control" ? Kind.Keyword : Kind.Function,
          detail: x.usage, documentation: x.doc, range,
          insertText: x.snippet ?? x.name, ...(x.snippet ? { insertTextRules: Rule.InsertAsSnippet } : {}),
        })) };
      },
    }),
    monaco.languages.registerHoverProvider(TI89_LANG, {
      provideHover(model, position) {
        const word = model.getWordAtPosition(position);
        const x = word && BY_NAME.get(word.word.toLowerCase());
        return x ? { contents: [{ value: "```\n" + x.usage + "\n```" }, { value: x.doc }] } : null;
      },
    }),
    monaco.languages.registerFoldingRangeProvider(TI89_LANG, {
      provideFoldingRanges: model =>
        analyze89(model.getLinesContent()).blocks.filter(b => b.close - 1 > b.open).map(b => ({ start: b.open, end: b.close - 1 })),
    }),
  ];
}

/** Keeps a TI-89 program's problems up to date. Returns what stops it. */
export function watchModel89(model: monaco.editor.ITextModel): monaco.IDisposable {
  let timer: number | undefined;
  const run = () => {
    if (model.isDisposed() || model.getLanguageId() !== TI89_LANG) return;
    monaco.editor.setModelMarkers(model, "tide", analyze89(model.getLinesContent()).problems.map(p => ({
      severity: p.severity === "error" ? monaco.MarkerSeverity.Error : monaco.MarkerSeverity.Warning,
      message: p.message, source: "TIde",
      startLineNumber: p.line, startColumn: p.column, endLineNumber: p.line, endColumn: p.column + p.length,
    })));
  };
  const changes = model.onDidChangeContent(() => { window.clearTimeout(timer); timer = window.setTimeout(run, 250); });
  const stop = onTargetChange(run);
  run();
  return { dispose: () => { window.clearTimeout(timer); changes.dispose(); stop(); } };
}
