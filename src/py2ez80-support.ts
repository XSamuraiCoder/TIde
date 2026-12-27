// Editor support for py2ez80 (https://github.com/Voblit/py2ez80): a Python-subset transpiler that
// emits C and calls CEdev. Everything here is derived from that project's README and documentation.md:
// the `graphics`, `math` and `random` modules, the built-ins, and a checker for the Python features
// the transpiler documents as unsupported. Monaco already tokenizes Python, so only the extras live here.

export interface PyFn { name: string; sig: string; doc: string; insert: string; params: string[] }
export interface PySnippet { label: string; doc: string; body: string }
export interface CatalogEntry { name: string; insert: string; hint: string; detail?: string }

const f = (name: string, params: string[], doc: string): PyFn => ({
  name, params, doc,
  sig: `${name}(${params.join(", ")})`,
  insert: params.length ? `${name}(${params.map((p, i) => `\${${i + 1}:${p}}`).join(", ")})` : `${name}()`,
});

export const PY_LIBRARY: { group: string; entries: PyFn[] }[] = [
  {
    group: "Built-ins",
    entries: [
      { ...f("print", ["value"], "Prints on the home screen. Several values go on one line, separated by spaces. Lines past 26 characters wrap."), sig: "print(value, …)" },
      f("input", [], "Asks for text on the home screen (shows a `:` prompt) and returns it as a string."),
      f("len", ["x"], "Length of a list, array or string. On a fixed array it only works for arrays defined at the top of the program, not ones passed into a function."),
      f("int", ["x"], "Converts to int. `int(\"12\")` parses text. Ints are 24-bit (−8,388,608 to 8,388,607) and wrap."),
      f("float", ["x"], "Converts to float (single precision, about 7 digits). Printing always shows 6 decimals."),
      f("str", ["x"], "Converts to str. Strings built with `+`, `str()` and `input()` are only freed when the program ends."),
      { ...f("range", ["start", "stop"], "Counts for a `for` loop. Takes one or two arguments; there is no step."), sig: "range([start,] stop)", insert: "range(${1:start}, ${2:stop})" },
    ],
  },
  {
    group: "math",
    entries: [f("math.sqrt", ["x"], "Square root. Needs `import math`. Returns a float.")],
  },
  {
    group: "random",
    entries: [
      f("random.seed", ["n"], "Seeds the generator. Without it you get the same numbers every run. Needs `import random`."),
      f("random.randint", ["a", "b"], "Random whole number from a to b, both ends included."),
      f("random.random", [], "Random float from 0 to 1."),
    ],
  },
  {
    group: "graphics — screen and drawing",
    entries: [
      f("graphics.init", [], "Starts palettized graphics (gfx_Begin + gfx_SetDrawBuffer)."),
      f("graphics.end", [], "Puts graphics back to normal. Call it before the program ends."),
      f("graphics.swap", [], "Swaps the draw buffer with the onscreen display (gfx_SwapDraw)."),
      f("graphics.fill", ["color"], "Fills the whole screen with a palette index (0–255)."),
      f("graphics.color", ["color"], "Sets the drawing color index for shapes and lines."),
      f("graphics.set_rgb", ["idx", "r", "g", "b"], "Assigns a custom RGB color to a palette index."),
      f("graphics.rect", ["x", "y", "w", "h"], "Draws an unfilled rectangle."),
      f("graphics.circle", ["x", "y", "r"], "Draws an unfilled circle."),
      f("graphics.line", ["x1", "y1", "x2", "y2"], "Draws a straight line."),
      f("graphics.text", ["str", "x", "y"], "Draws text at (x, y). Accepts expressions like `\"SCORE \" + str(score)`."),
      f("graphics.text_color", ["color"], "Sets the text color."),
    ],
  },
  {
    group: "graphics — sprites",
    entries: [
      f("graphics.sprite", ["w", "h", "data"], "Makes a sprite from a list variable of w*h palette indices (up to 255×255). The list must be a variable, not written inline. Make sprites once, not every frame."),
      f("graphics.draw", ["s", "x", "y"], "Draws a sprite. Clipped, so drawing partly off-screen is safe."),
      f("graphics.draw_t", ["s", "x", "y"], "Draws a sprite, skipping the transparent color."),
      f("graphics.transparent", ["color"], "Sets which palette index is see-through for `draw_t` and `scale_t`."),
      f("graphics.scale", ["s", "x", "y", "sw", "sh"], "Draws a sprite sw× wider and sh× taller. Not clipped: skipped if it won't fit."),
      f("graphics.scale_t", ["s", "x", "y", "sw", "sh"], "Like `scale`, with transparency."),
      f("graphics.flip_x", ["s"], "Returns a new sprite flipped left to right."),
      f("graphics.flip_y", ["s"], "Returns a new sprite flipped top to bottom."),
      f("graphics.rotate", ["s"], "Returns a new sprite turned 90° clockwise."),
      f("graphics.get_sprite", ["x", "y", "w", "h"], "Copies a piece of the screen into a new sprite."),
      f("graphics.free", ["s"], "Frees a sprite's memory. Never call it on a sprite from `graphics.load`."),
      f("graphics.load", ['"name"'], "A sprite made by convimg, by its name in your `gfx` folder. Must be a plain string."),
      f("graphics.palette", ['"name"'], "Switches to a convimg palette. Call it right after `graphics.init()`."),
    ],
  },
  {
    group: "TI functions",
    entries: [
      f("os_ClrHome", [], "Clears the text home screen."),
      f("os_GetCSC", [], "Polls the keypad. Returns a key code, or 0 when nothing is pressed. Does not block."),
    ],
  },
];

export const PY_SNIPPETS: PySnippet[] = [
  { label: "graphics program", doc: "Draw once, wait for a key, exit.",
    body: "import graphics\n\ngraphics.init()\ngraphics.fill(${1:255})\n$0\ngraphics.swap()\nwhile os_GetCSC() == 0:\n    pass\ngraphics.end()" },
  { label: "def", doc: "Function. Types come from the first call; always pass the same kinds of values.", body: "def ${1:name}(${2:a}, ${3:b}):\n    $0\n    return ${4:0}" },
  { label: "if / elif / else", doc: "Conditional.", body: "if ${1:condition}:\n    $2\nelif ${3:condition}:\n    $4\nelse:\n    $0" },
  { label: "for range", doc: "Counted loop. range() has no step.", body: "for ${1:i} in range(${2:0}, ${3:10}):\n    $0" },
  { label: "while", doc: "While loop.", body: "while ${1:condition}:\n    $0" },
  { label: "try / except / finally", doc: "One except per try; no nesting. `raise` takes a number.", body: "try:\n    $1\nexcept:\n    $2\nfinally:\n    $0" },
  { label: "class", doc: "Classes are only partly supported: methods and attributes are very limited.", body: "class ${1:Name}:\n    pass" },
  { label: "fixed array", doc: "A constant size at the top of the program makes a fast fixed array (max 2000 items).", body: "${1:MAX} = ${2:50}\n${3:table} = [0] * ${1:MAX}" },
  { label: "sprite from list", doc: "Sprite data must be a list variable.", body: "${1:BALL} = [${2:0, 1, 1, 0}]\n${3:ball} = graphics.sprite(${4:2}, ${5:2}, ${1:BALL})" },
  { label: "wait for key", doc: "Blocks until a key is pressed.", body: "while os_GetCSC() == 0:\n    pass" },
];

export const PY_CATALOG: { group: string; entries: CatalogEntry[] }[] = [
  { group: "Snippets", entries: PY_SNIPPETS.map(s => ({ name: s.label, insert: s.body, hint: s.doc })) },
  ...PY_LIBRARY.map(g => ({
    group: g.group,
    entries: g.entries.map(e => ({ name: e.name, insert: e.insert, hint: e.doc, detail: e.sig })),
  })),
];
