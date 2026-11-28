# Roadmap

Where TIde is headed. **Now** is in the nightly builds today; **Next** is planned for the coming releases; **Later** are ideas worth doing that nobody has started yet. Only **Now** is a promise: the rest can move, change or drop off as TIde grows. Ideas and requests are welcome in [issues](https://github.com/XSamuraiCoder/TIde/issues).

## Now: TIde 2.2.0 (in the nightlies)

Already on `main` and in every nightly build ([release notes](RELEASE_NOTES.md)):

- A menu bar, more windows and workspaces
- New themes (and themes from extensions), bundled fonts and ligatures
- TilEm runs the TI-73 to 86, with TIde's own link to send programs, groups and Flash apps
- Shortcuts use Cmd on macOS, and the menus show them the Mac way
- A resizable side bar, TIde's own dropdowns, and settings that fit the open project
- A Toolchains section in Settings, and installing the CE toolchain from TIde
- Extension commands that show only in some projects
- Linux icon and packaging fixes

Before 2.2.0 is released:

- **Check TilEm on every model.** The TI-84 Plus has been tested end to end; the TI-73, 81, 82, 83, 83 Plus SE, 84 Plus SE, 85 and 86, and sending Flash apps, still need a run each with a real ROM.
- **Check the Mac shortcuts on a Mac**, above all that ⌘W closes the tab and not the window. macOS's default menu bar has its own ⌘W, which may win.

## Next

- **macOS:**
  - A real Mac menu bar (TIde, File, Edit, View, Window), so ⌘W, ⌘N and ⌘, are TIde's and the in-window menu bar isn't needed there.
  - ⌘R alongside F5 for Run, as F5 needs Fn on most Mac keyboards.
- **TI-84 Evo:** send files to an Evo over USB from TIde, instead of through TI Connect Evo.
- **Shortcut clean-up:** Ctrl+Shift+O both opens a folder and, in the editor, shows the outline. Give one of them its own key.
- **The web version:** run more of a makefile's own recipes in the browser, where today only the CE toolchain's targets build and the rest needs the desktop app.
- **py2ez80:** follow py2ez80 as it adds `**`, one-line `x if y else z` and the rest the checker flags today, so TIde stops flagging what py2ez80 accepts.
- **Extensions:** Make more extensions and tools for TIde (by the TIde team), that come built in or are recommended. Ideas include:
  - Sprite design/editor extension, for the CE
  - Built-in AI agent? (we would need API changes)
  - Memory Inspector?
  - Tile Map Designer? (where users can easily design and format tiles for CE games)
  - Animation Studio? (Tool for making on-calculator animations easier to build and test)
  - Collision Lab? (For drawing hitboxes and testing object interactions, probably not a high priority)
  - Game Logic Map Tool (Also lower priority, but it could be super useful for building visual state machines for menus, enemies, player behavior, and game progression)


## Later

- **Signed apps** for macOS and Windows, so installing doesn't need `xattr -cr` or "Run anyway".
- **Source Control in the web version**, with git running in the browser.
- **The TI-Nspire toolchain from TIde:** install the Ndless SDK and Luna the way TIde installs the CE toolchain, if they get ready-made downloads.
- **A TI-84 Evo emulator**, if one becomes possible.

## Released

Every released version and what it brought are in [RELEASE_NOTES.md](RELEASE_NOTES.md) and on the [releases page](https://github.com/XSamuraiCoder/TIde/releases).
