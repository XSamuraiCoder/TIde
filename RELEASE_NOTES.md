## Coming in TIde 2.2.0

New in the nightly builds since 2.1.1:

- **A menu bar:** File, Edit, View, Run, Calculator and Help now sit across the top of the window, in place of the Explorer's File menu. Edit has undo, the clipboard, find and replace, go to line and the command palette; View has the side bar's views, the terminal, word wrap, the minimap and line numbers; Run has building, running, the project's `tide.json` scripts and extensions' commands. Hover from one menu to the next, or use ← and →.
- **More windows** (desktop app): **File → New window** (`Ctrl+Shift+N`) and **Open folder in new window…** let you work on several projects at once. Each window has its own folder, tabs, terminal and Source Control; settings are shared between them.
- **Workspaces:** **File → Add folder to workspace…** puts several folders in one window, each under its own heading in the Explorer. The folder of the file you're in is the active one: builds, Source Control, the terminal and `tide.json` follow it. **Save workspace…** keeps the folders in a `.tide-workspace` file to open again.
- **New themes:** Dark Modern, Light Modern and Monokai, modeled on VS Code's, and redesigned High Contrast Dark and Light, alongside TIde Dark and Light, Graphite and LCD. **Retro** makes TIde a classic Windows program, like the original tiDE from 2010: grey 3D buttons and bevels, sunken white fields, navy title bars, Tahoma and Courier New, and tiDE's blue, green and red code. Extensions can add themes too (see the extension guide), and now go further than colors: a theme can set the fonts, turn off bold keywords and italic comments, set any of the editor's own colors, and bring a stylesheet that restyles any part of the window. Syntax colours now tell types and variables apart.
- **Fonts:** **Settings → Font** picks TIde's font for the window, the editor and the terminal: the default pair (Inter and JetBrains Mono), Fira Code, Source Code Pro, Roboto Mono, IBM Plex Mono, IBM Plex Sans, Source Sans 3, the system's, or a `.ttf`, `.otf`, `.woff` or `.woff2` file of your own, which TIde keeps a copy of. All but the system's come with TIde, so they work offline. **Ligatures** joins `->` and `!=` in fonts that have them.
- **TilEm runs the TI-73 to 86:** the calculator panel's TI-73, 81, 82, 83, 83 Plus, 84 Plus, 85 and 86 now run on TilEm's core instead of Wabbitemu's, with TIde's own link to send programs, groups (to RAM or archive) and Flash apps. The keypad hides when the panel is too small for it; your computer's keyboard still works the calculator. Wabbitemu saves (`.sav`) no longer open: add the calculator's ROM instead.
- **Mac shortcuts:** TIde's shortcuts use Cmd on macOS, and the menus show them as ⌘, ⇧ and ⌥. **⌘E** builds from the editor too, Ctrl+E and the other Ctrl keys move the cursor in text boxes again, the terminal stays on Ctrl+` (Cmd+` switches windows), and in the terminal Ctrl+C always stops the command.
- **A resizable side bar:** drag its edge to make it wider or narrower (double-click for the default). TIde remembers the width.
- **Source Control:** the **Initialize repository** button is a normal size again, instead of filling the side bar.
- **Settings fit your project:** with a folder open, Settings shows only what applies to it, from its `tide.json` calculator and language. TI-BASIC settings show in TI-BASIC projects, the CE toolchain and `clibs.8xg` in CE C projects, and the Ndless SDK and Luna in Nspire ones. **Show all** brings back the rest. With no folder open, project settings don't show at all.
- **Toolchain folders:** a new **Toolchains** section in Settings (desktop app) has the **CE toolchain folder** (`CEDEV`), the **Ndless SDK folder**, the **Luna command**, and **More folders on PATH** for tools like spasm-ng, Python or SDCC. Every build, script, prerun and postrun step uses them, and Run looks for `clibs.8xg` in the CE toolchain folder. A path can start with `~`.
- **Install the toolchain from TIde:** when you open a project, or build one, whose toolchain isn't installed, TIde asks about it. For CE C projects it can download and install the official CE toolchain (CEdev) itself, and use it for every CE project. For the Ndless SDK and Luna, which have no ready-made downloads, it links to how to install them and lets you show it where yours is. It also says when `make` is missing. **Don't ask again** turns it off for that project.
- **A bigger extension API:** extensions can now add tabs of their own, side bar views with an activity bar button, and status bar items; ask with a list, a text box, OK or Cancel, or a notice with buttons; keep values between runs; write to their own section of Output; open their own kinds of file from the Explorer; read the calculator's screen; and run any command or editor action. A command's `shortcut` is now a real key (Cmd on macOS), not just a hint, and `change` and `close` events join `open` and `save`. The extension guide has the whole API and a walk-through of building a tool. New extensions start from a template that shows a shortcut, a status bar item and a tab.
- **Commands for your project:** the Nspire extension's commands appear in the Run menu only in TI-Nspire projects. Extension authors can do the same with `tide.commands.register(…, { when: { calculator: ["nspire"] } })`, and `tide.project()` now includes the project's calculator and language.
- **New dropdowns:** every dropdown opens TIde's own list instead of the system's grey one, in dark and light mode. Use the arrow keys, or type to jump to an option. Text boxes, search boxes and number fields share one look and focus ring.
- **Linux:**
  - TIde's icon now shows on Wayland when it runs from the `.tar.gz` or an AppImage, not only when it's installed from a package.
  - The window icon is sharp on X11.
  - The app menu lists TIde under Development instead of Lost & Found.
  - The `.deb` package is now named `tide` instead of `t-ide`, and installing it replaces `t-ide`.

## TIde 2.1.1

- **Linux updates that couldn't install now can:** the updater only knew how to replace an AppImage or install a `.deb` or `.rpm`, so TIde installed any other way (a converted package, a copy in a folder only root can change) couldn't update itself. Each release now includes `TIde_<version>_amd64.tar.gz`, signed like the other updates, and when the usual update fails TIde installs from it instead, asking for your password if the folder needs it. It's also a way to run TIde without installing it: unpack it and run `TIde/tide`. This works from 2.1.1 on, so an install that can't update from 2.1.0 needs 2.1.1 downloaded once by hand.

### Also in 2.1.0

- **What's a ROM?** The **Calculator images** window now explains what a ROM is and why TIde can't include one, on every tab. Thanks to @Asmodecode for this, in their first contribution to TIde (#3).
- **New type:** TIde now comes with its own fonts, Inter for the interface and JetBrains Mono for code, the terminal and the console, so it looks the same on every system, offline too.
- **The calculator panel:**
  - **Calculator images** no longer shrinks to a single line: the window fits its images and scrolls when there are many.
  - The model menu matches the rest of the bar instead of showing the system's grey box, and the bar wraps onto a second row in narrow windows.
  - In small windows, the screen and keypad can always be scrolled into view.
  - In light mode, pressed keys keep their colours.
- **Linux:** TIde's icon now shows on Wayland desktops, in the taskbar and window switcher, and the packages include sharper large icons.

Everything in 2.0.1 and 2.0.0 is here too: nightly updates, the installable web version, the TI-Nspire CX, every CE calculator, setting up a folder, and images in the editor.
