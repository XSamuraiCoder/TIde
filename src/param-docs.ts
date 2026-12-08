// What each parameter of the CE toolchain's C functions (and py2ez80's) means, for signature help, hovers and the
// reference pages in docs/. The libraries use their names consistently, so one table by name covers them, with
// entries per function where a name means something particular there. Written from the CE toolchain's headers'
// conventions; the toolchain's own documentation is the authority.

const C: Record<string, string> = {
  // Positions and sizes
  x: "Horizontal position in pixels, from the left edge (0 to 319 on screen).",
  y: "Vertical position in pixels, from the top edge (0 to 239 on screen).",
  x0: "X of the first point.", y0: "Y of the first point.",
  x1: "X of the next point.", y1: "Y of the next point.",
  x2: "X of the third point.", y2: "Y of the third point.",
  width: "Width in pixels.", height: "Height in pixels.", length: "Length of the line in pixels.",
  radius: "Radius in pixels.", a: "Horizontal radius of the ellipse, in pixels.", b: "Vertical radius of the ellipse, in pixels.",
  x_offset: "How far into the map, in pixels, drawing starts horizontally.",
  y_offset: "How far into the map, in pixels, drawing starts vertically.",
  col: "Column in the tile map, counting from 0.", row: "Row in the tile map, counting from 0.",
  xmin: "Left edge of the region.", ymin: "Top edge of the region.",
  xmax: "Right edge of the region (not drawn).", ymax: "Bottom edge of the region (not drawn).",
  x_min: "Left edge of the text window, in pixels.", y_min: "Top edge of the text window, in pixels.",
  points: "Array of coordinates, alternating x and y.", num_points: "Number of points (pairs) in the array.",
  region: "The region to clip to the screen; it is changed in place.",
  // Colors and palette
  color: "Palette index, 0 to 255.", index: "Palette index, 0 to 255.", forecolor: "Palette index of the text.",
  backcolor: "Palette index behind the text.", amount: "How much to change the color, 0 to 255.",
  palette: "Pointer to the palette's 16-bit color entries.", offset: "Position to start at, counted from 0.",
  mode: "Which mode to use (see the library's constants).",
  // Sprites and tile maps
  sprite: "The sprite: its width, height and pixel data.", sprite_in: "The sprite to read.",
  sprite_out: "Where the result goes; must be allocated and large enough.", sprite_buffer: "Where the screen pixels are copied; set its width and height first.",
  tilemap: "The tile map: its tiles, map data and drawing area.",
  angle: "Rotation, where 256 is a full turn (64 is 90°).", scale: "Size in 64ths: 64 is original size, 128 is double.",
  width_scale: "How many times wider to draw.", height_scale: "How many times taller to draw.",
  malloc_routine: "Function that provides the memory, usually `malloc`.",
  // Screen buffers
  src: "Which buffer to copy from (`gfx_screen` or `gfx_buffer`).", dst: "Which buffer to copy to.",
  location: "Where to draw: `gfx_screen` or `gfx_buffer`.", y_loc: "First row to copy.", num_lines: "Number of rows to copy.",
  src_x: "Left edge of the area to copy.", src_y: "Top edge of the area to copy.", dst_x: "Left edge of where it goes.", dst_y: "Top edge of where it goes.",
  pixels: "How many pixels to shift by.",
  // Text and fonts
  c: "The character.", ch: "The character.", string: "Text ending in a zero byte.", str: "Text ending in a zero byte.",
  n: "The number to print.", config: "Text configuration constant.", spacing: "Array with the width of each character.",
  data: "Pointer to the data.", font_data: "The font to use.", font_pack: "The font pack in memory.",
  font_pack_name: "Name of the AppVar holding the font pack.", appvar_name: "Name of the AppVar.",
  flags: "Option flags, combined with `|` (0 for none).", max_characters: "Most characters to read or draw.",
  code_point: "The character code.", codepoint: "The character code.", glyph: "The character code of the glyph.",
  size_min: "Smallest font height wanted.", size_max: "Largest font height wanted.",
  weight_min: "Lightest weight wanted.", weight_max: "Heaviest weight wanted.",
  style_bits_set: "Style bits the font must have.", style_bits_reset: "Style bits the font must not have.",
  transparency: "`true` to leave the background untouched.", space_above: "Extra pixels above each line.", space_below: "Extra pixels below each line.",
  italic_spacing_adjustment: "Pixels of overlap between italic characters.", minus: "Character used as the minus sign.",
  zero: "Character used as the digit 0.", options: "Option flags (see the library's constants).",
  // Files and variables
  handle: "The file handle returned by `ti_Open`.", name: "Variable name, up to 8 characters.",
  type: "OS variable type (for example `OS_TYPE_APPVAR`).", var_type: "OS variable type to look for.",
  size: "Size in bytes of one item.", count: "Number of items.", origin: "`SEEK_SET`, `SEEK_CUR` or `SEEK_END`.",
  vat_ptr: "Search position; set to `NULL` to start from the beginning.", detect_string: "Bytes the file must start with, or `NULL` for any.",
  old_name: "Current name.", new_name: "New name.", from: "Name of the source.", to: "Name of the destination.",
  type_from: "Type of the source variable.", type_to: "Type of the destination variable.",
  archive: "`true` to move it to the archive, `false` to keep it in RAM.", num_bytes: "Space needed, in bytes.",
  read_pointer: "Position in the token data; moved past the token read.", token_len: "Receives the token's length in bytes.",
  str_len: "Receives the length of the returned text.", before: "Called before a garbage collect.", after: "Called after a garbage collect.",
  len: "Length in bytes.", dim: "Number of elements.", rows: "Number of rows.", cols: "Number of columns.",
  // LCD
  cmd: "LCD controller command byte.", sized_cmd: "Command and parameter count packed together.", params: "The parameters to send.",
  param: "The command's parameter.", param1: "First parameter.", param2: "Second parameter.",
  // USB and serial
  device: "The USB device.", dev: "The USB device.", usb: "The USB device.", root: "Device to search under, or `NULL` for all.",
  endpoint: "The USB endpoint.", buffer: "Memory read from or written to.", transferred: "Receives the number of bytes transferred (may be `NULL`).",
  descriptor: "Memory holding the descriptor.", setup: "The control request's setup packet.", retries: "How many times to try again on failure.",
  handler: "Function called when the event happens.", timer: "A USB timer you declare.", langid: "USB language ID of the string.",
  interface: "Interface number.", alternate_setting: "Receives the active alternate setting.", address: "Endpoint address.",
  device_descriptors: "Descriptors your program presents as a device, or `NULL` for the defaults.",
  timeout_cycles: "Delay in CPU cycles.", interval_cycles: "Time between calls, in CPU cycles.", ms: "Time in milliseconds.",
  srl: "The serial device structure.", rate: "Baud rate.", event: "The USB event.", event_data: "Data belonging to the event.",
  callback_data: "The pointer given to `usb_Init`.",
  // Storage
  msd: "The mass storage device structure.", xfer: "The transfer description; must stay valid until it finishes.",
  lba: "First block number.", info: "Receives the drive's block size and count.", partitions: "Array that receives the partitions.",
  max: "Size of that array.", fat: "The FAT volume structure.", file: "The open file structure.", dir: "The open folder structure.",
  filepath: "Full path of the file.", path: "Full path.", attrib: "FAT attribute bits (`FAT_RDONLY`, `FAT_HIDDEN` and so on).",
  read: "Function that reads blocks.", write: "Function that writes blocks.", usr: "Passed to the read and write functions.",
  base_lba: "First block of the volume.", entry: "Receives the folder entry.", label: "Buffer for the volume label.", block: "Block position in the file.",
  // Timers
  value: "The value to set.", direction: "`TIMER_UP` or `TIMER_DOWN`.", interrupt: "`TIMER_0INT` or `TIMER_NOINT`.",
  "...": "The parameter bytes or words to send.",
};

/** Where a name means something else in one function. */
const C_FOR: Record<string, Record<string, string>> = {
  gfx_SetPalette: { size: "Size of the palette data in bytes.", offset: "First palette index to change." },
  ti_Seek: { offset: "Bytes to move from the origin (may be negative)." },
  ti_Write: { data: "The bytes to write." }, ti_Read: { data: "Where the bytes read go." },
  ti_Open: { mode: "`\"r\"`, `\"w\"`, `\"a\"`, `\"r+\"`, `\"w+\"` or `\"a+\"`." },
  ti_OpenVar: { mode: "`\"r\"`, `\"w\"`, `\"a\"`, `\"r+\"`, `\"w+\"` or `\"a+\"`." },
  gfx_SetFontData: { data: "8 bytes per character." }, gfx_SetCharData: { data: "8 bytes, one per row.", index: "Which character." },
  kb_ScanGroup: { row: "Keypad group, 1 to 7." }, msd_Read: { count: "Number of blocks." }, msd_Write: { count: "Number of blocks." },
};

const PY: Record<string, string> = {
  value: "What to print or convert.", x: "Horizontal position in pixels.", y: "Vertical position in pixels.",
  start: "First value.", stop: "Stop before this value.", n: "The number.", a: "First value.", b: "Second value.",
  color: "Palette index, 0 to 255.", idx: "Palette index to set.", r: "Red, 0 to 255.", g: "Green, 0 to 255.",
  w: "Width in pixels.", h: "Height in pixels.", x1: "X of the first point.", y1: "Y of the first point.",
  x2: "X of the second point.", y2: "Y of the second point.", str: "The text.", s: "The sprite.",
  data: "List variable holding the pixel colors, row by row.", sw: "Sprite width in pixels.", sh: "Sprite height in pixels.", name: "The name.",
};
const PY_FOR: Record<string, Record<string, string>> = { "graphics.set_rgb": { b: "Blue, 0 to 255." } };

/** The parameters in a C signature, split at its top-level commas (a function-pointer parameter has its own). */
export function parameters(sig: string): string[] {
  const open = sig.indexOf("("), close = sig.lastIndexOf(")");
  const inside = sig.slice(open + 1, close).trim();
  if (!inside || inside === "void") return [];
  const out: string[] = [];
  let depth = 0, start = 0;
  for (let i = 0; i < inside.length; i++) {
    const c = inside[i];
    if (c === "(") depth++;
    else if (c === ")") depth--;
    else if (c === "," && depth === 0) { out.push(inside.slice(start, i).trim()); start = i + 1; }
  }
  out.push(inside.slice(start).trim());
  return out;
}

/** The parameter's name in a declaration: "const uint8_t *data" is data, "void (*before)(void)" is before. */
export function paramName(declaration: string): string {
  return /\(\s*\*\s*(\w+)\s*\)/.exec(declaration)?.[1] ?? /(\w+|\.\.\.)\s*(?:\[[^\]]*\])?\s*$/.exec(declaration)?.[1] ?? declaration;
}

export const cParamDoc = (fn: string, declaration: string): string => {
  const name = paramName(declaration);
  return C_FOR[fn]?.[name] ?? C[name] ?? "";
};

export const pyParamDoc = (fn: string, name: string): string => PY_FOR[fn]?.[name] ?? PY[name] ?? "";

/** A markdown list of the parameters, for hovers. */
export function paramList(params: string[], doc: (p: string) => string): string {
  return params.map((p) => `- \`${p}\`${doc(p) ? `: ${doc(p)}` : ""}`).join("\n");
}
