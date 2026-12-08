// Docs for the TI-Nspire (Lua, Python, Ndless C) and for z80 assembly on the monochrome calculators: the main
// calls of each, not the whole of their libraries. Each language's own documentation is the authority.

export interface MoreEntry { name: string; usage: string[]; doc: string; params?: { name: string; doc: string; optional?: boolean }[] }
export interface MoreGroup { group: string; entries: MoreEntry[] }

/** e("name", "how it's written", "what it does", ["param: what it is", "optional?: …"]) */
const e = (name: string, usage: string, doc: string, params: string[] = []): MoreEntry => ({
  name, usage: usage ? usage.split("\n") : [], doc,
  params: params.map((p) => {
    const at = p.indexOf(": ");
    const key = p.slice(0, at);
    return { name: key.replace(/\?$/, ""), doc: p.slice(at + 2), optional: key.endsWith("?") };
  }),
});

const X = "x: Pixels from the left (the CX screen is 318 wide).";
const Y = "y: Pixels from the top (212 high).";
const W = "width: Width in pixels.";
const H = "height: Height in pixels.";

export const LUA_DOCS: MoreGroup[] = [
  { group: "Events", entries: [
    e("on.paint", "function on.paint(gc)\n    …\nend", "Draws the screen. The Nspire calls it whenever the window needs redrawing.", ["gc: The graphics context to draw with."]),
    e("on.charIn", "function on.charIn(char)", "A character key was typed.", ["char: The character."]),
    e("on.enterKey", "function on.enterKey()", "Enter was pressed."),
    e("on.escapeKey", "function on.escapeKey()", "Esc was pressed."),
    e("on.arrowKey", "function on.arrowKey(key)", "An arrow was pressed.", ['key: "up", "down", "left" or "right".']),
    e("on.timer", "function on.timer()", "The timer fired (see timer.start)."),
    e("on.mouseDown", "function on.mouseDown(x, y)", "The pointer was pressed.", [X, Y]),
    e("on.resize", "function on.resize(width, height)", "The window got a new size; also called at the start.", [W, H]),
  ] },
  { group: "Drawing (gc)", entries: [
    e("gc:drawString", "gc:drawString(text, x, y, anchor)", "Draws text.", ["text: The text.", X, Y, 'anchor?: Which part of the text sits at y: "top", "middle", "bottom".']),
    e("gc:setColorRGB", "gc:setColorRGB(red, green, blue)", "Sets the color for what's drawn next.", ["red: 0 to 255.", "green: 0 to 255.", "blue: 0 to 255."]),
    e("gc:setFont", "gc:setFont(family, style, size)", "Sets the text font.", ['family: "sansserif" or "serif".', 'style: "r", "b", "i" or "bi".', "size: Point size, such as 7, 9, 10, 11, 12, 16 or 24."]),
    e("gc:setPen", "gc:setPen(width, style)", "Sets the line used for outlines.", ['width: "thin", "medium" or "thick".', 'style: "smooth", "dotted" or "dashed".']),
    e("gc:drawLine", "gc:drawLine(x1, y1, x2, y2)", "Draws a line.", ["x1: Start x.", "y1: Start y.", "x2: End x.", "y2: End y."]),
    e("gc:drawRect", "gc:drawRect(x, y, width, height)", "Draws a rectangle outline.", [X, Y, W, H]),
    e("gc:fillRect", "gc:fillRect(x, y, width, height)", "Draws a filled rectangle.", [X, Y, W, H]),
    e("gc:drawArc", "gc:drawArc(x, y, width, height, start, angle)", "Draws part of an ellipse inside a box; 0 to 360 is a full one.", [X, Y, W, H, "start: Starting angle in degrees.", "angle: How far round, in degrees."]),
    e("gc:getStringWidth", "gc:getStringWidth(text)", "How wide the text will be, in pixels.", ["text: The text."]),
    e("gc:drawImage", "gc:drawImage(image, x, y)", "Draws an image made with image.new.", ["image: The image.", X, Y]),
  ] },
  { group: "Window and time", entries: [
    e("platform.window:invalidate", "platform.window:invalidate()", "Asks for the screen to be drawn again."),
    e("platform.window:width", "platform.window:width()", "The window's width in pixels."),
    e("platform.window:height", "platform.window:height()", "The window's height in pixels."),
    e("timer.start", "timer.start(seconds)", "Calls on.timer every so often.", ["seconds: Time between calls, such as 0.05."]),
    e("timer.stop", "timer.stop()", "Stops the timer."),
    e("platform.apiLevel", 'platform.apiLevel = "2.0"', "Which Lua API version the script uses."),
  ] },
  { group: "Variables and math", entries: [
    e("var.store", "var.store(name, value)", "Stores a value the rest of the document can use.", ["name: Variable name.", "value: A number, string, list or matrix."]),
    e("var.recall", "var.recall(name)", "Reads a document variable.", ["name: Variable name."]),
    e("math.eval", "math.eval(expression)", "Evaluates a Nspire math expression.", ["expression: The expression as text."]),
  ] },
];

export const NSPIRE_PY_DOCS: MoreGroup[] = [
  { group: "ti_draw", entries: [
    e("draw_text", "draw_text(x, y, text)", "Writes text on the drawing screen.", [X, Y, "text: The text."]),
    e("draw_line", "draw_line(x1, y1, x2, y2)", "Draws a line.", ["x1: Start x.", "y1: Start y.", "x2: End x.", "y2: End y."]),
    e("draw_rect", "draw_rect(x, y, width, height)", "Draws a rectangle outline.", [X, Y, W, H]),
    e("fill_rect", "fill_rect(x, y, width, height)", "Draws a filled rectangle.", [X, Y, W, H]),
    e("draw_circle", "draw_circle(x, y, radius)", "Draws a circle.", ["x: Center x.", "y: Center y.", "radius: Radius in pixels."]),
    e("set_color", "set_color(red, green, blue)", "Sets the drawing color.", ["red: 0 to 255.", "green: 0 to 255.", "blue: 0 to 255."]),
    e("clear", "clear()", "Clears the drawing screen."),
  ] },
  { group: "ti_system", entries: [
    e("get_key", "get_key(wait)", "The key being pressed, as text.", ["wait?: 1 to wait for a key."]),
    e("recall_value", "recall_value(name)", "Reads a variable of the document.", ["name: Variable name."]),
    e("store_value", "store_value(name, value)", "Stores a variable in the document.", ["name: Variable name.", "value: The value."]),
    e("sleep", "sleep(seconds)", "Waits (from the time module).", ["seconds: How long."]),
  ] },
  { group: "ti_plotlib", entries: [
    e("plt.window", "plt.window(xmin, xmax, ymin, ymax)", "Sets the graph's bounds.", ["xmin: Left.", "xmax: Right.", "ymin: Bottom.", "ymax: Top."]),
    e("plt.scatter", "plt.scatter(x_list, y_list, mark)", "Plots points.", ["x_list: The x values.", "y_list: The y values.", 'mark?: "o", "+", "x" or ".".']),
    e("plt.plot", "plt.plot(x_list, y_list, mark)", "Plots joined points.", ["x_list: The x values.", "y_list: The y values.", "mark?: The point style."]),
    e("plt.show_plot", "plt.show_plot()", "Shows the finished graph until a key is pressed."),
  ] },
];

export const NDLESS_DOCS: MoreGroup[] = [
  { group: "libndls: keys", entries: [
    e("wait_key_pressed", "void wait_key_pressed(void)", "Waits until a key is pressed."),
    e("wait_no_key_pressed", "void wait_no_key_pressed(void)", "Waits until all keys are released."),
    e("any_key_pressed", "BOOL any_key_pressed(void)", "Whether any key is down."),
    e("isKeyPressed", "BOOL isKeyPressed(KEY_NSPIRE_ENTER)", "Whether one key is down.", ["key: A KEY_NSPIRE_ constant from libndls.h."]),
  ] },
  { group: "libndls: screen and dialogs", entries: [
    e("lcd_init", "bool lcd_init(scr_type_t type)", "Chooses the screen format before drawing; call with SCR_TYPE_INVALID when done.", ["type: Such as SCR_320x240_565."]),
    e("lcd_blit", "void lcd_blit(void *buffer, scr_type_t type)", "Copies a frame to the screen.", ["buffer: The pixels.", "type: Their format."]),
    e("show_msgbox", "void show_msgbox(const char *title, const char *message)", "Shows a message window.", ["title: Window title.", "message: The text."]),
    e("clrscr", "void clrscr(void)", "Clears the text screen."),
  ] },
  { group: "libndls: system", entries: [
    e("msleep", "void msleep(unsigned ms)", "Waits, saving power.", ["ms: Milliseconds."]),
    e("idle", "void idle(void)", "Sleeps until the next interrupt."),
    e("enable_relative_paths", "int enable_relative_paths(char **argv)", "Lets file names be relative to the program's folder.", ["argv: main's argv."]),
  ] },
];

export const Z80_DOCS: MoreGroup[] = [
  { group: "Instructions", entries: [
    e("ld", "ld destination, source", "Copies a value.", ["destination: A register or address.", "source: A register, address or number."]),
    e("add", "add a, value\nadd hl, pair", "Adds, setting the flags.", ["value: A register, (hl) or a number."]),
    e("sub", "sub value", "Subtracts from a.", ["value: A register, (hl) or a number."]),
    e("inc", "inc register", "Adds 1.", ["register: A register, pair or (hl)."]),
    e("dec", "dec register", "Subtracts 1.", ["register: A register, pair or (hl)."]),
    e("cp", "cp value", "Compares with a: z set when equal, c set when a is smaller.", ["value: A register, (hl) or a number."]),
    e("jp", "jp condition, address", "Jumps.", ["condition?: z, nz, c, nc, p, m, pe or po.", "address: Where to go."]),
    e("jr", "jr condition, label", "Short jump, within 127 bytes.", ["condition?: z, nz, c or nc.", "label: Where to go."]),
    e("djnz", "djnz label", "Subtracts 1 from b and jumps unless it reaches 0.", ["label: Where to go."]),
    e("call", "call condition, address", "Calls a routine.", ["condition?: As for jp.", "address: The routine."]),
    e("ret", "ret condition", "Returns from a routine.", ["condition?: As for jp."]),
    e("push", "push pair", "Puts a pair on the stack.", ["pair: af, bc, de, hl, ix or iy."]),
    e("pop", "pop pair", "Takes a pair off the stack.", ["pair: af, bc, de, hl, ix or iy."]),
    e("ldir", "ldir", "Copies bc bytes from (hl) to (de)."),
  ] },
  { group: "TI-OS routines (ti83plus.inc)", entries: [
    e("_ClrLCDFull", "bcall(_ClrLCDFull)", "Clears the screen."),
    e("_HomeUp", "bcall(_HomeUp)", "Moves the cursor to the top left."),
    e("_PutS", "ld hl, text\nbcall(_PutS)", "Prints a zero-ended string at the cursor."),
    e("_PutC", "ld a, 'A'\nbcall(_PutC)", "Prints the character in a."),
    e("_DispHL", "ld hl, 1234\nbcall(_DispHL)", "Prints the number in hl."),
    e("_NewLine", "bcall(_NewLine)", "Moves to the next line."),
    e("_GetKey", "bcall(_GetKey)", "Waits for a key and puts its code in a."),
    e("_GetCSC", "bcall(_GetCSC)", "Reads a key without waiting; 0 when none."),
  ] },
];
