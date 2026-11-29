# tiDE

An IDE for Texas Instruments calculators (TI-83+/84+ family): z80 assembler, TI-BASIC tokenizer,
TI-83+ emulator (Stetson), sprite editor, DoorsCS7 GUI designer, and project templates.

Originally a CodePlex project (2010-2011, MIT licensed). This repo is the archived source,
migrated to SDK-style projects so it builds with current tooling on Windows.

## Build (Windows)

Requirements: Windows 10/11 and the [.NET SDK 8+](https://dotnet.microsoft.com/download)
(or Visual Studio 2022). The projects target **.NET Framework 4.8**, which ships with Windows.

```powershell
dotnet build tiDE.sln -c Release
src\tiDE\bin\Release\net48\tiDE.exe
```

`Stetson.exe` (the standalone emulator) and `Assembly.exe` (the command-line assembler) are
built into their own `bin\Release\net48` folders.

## Layout

| Path | What it is |
| --- | --- |
| `src/tiDE` | The IDE (WinForms) |
| `src/Assembler` | z80 assembler/linker (`Assembly.exe`) |
| `src/Brazil` | z80 CPU core used by the emulator |
| `src/Stetson` | TI-83+ emulator |
| `src/Basic` | TI-BASIC / Axe tokenizer |
| `src/TI Developer API` | Project model, packers, signing tools |
| `src/WinFormsUI` | Vendored docking library (WeifenLuo) |
| `src/DCS7Design`, `src/TableFileEditor`, `src/Generate*` | Designer and dev tools |
| `libs/` | Third-party binary with no NuGet equivalent (ICSharpCode.TextEditor 3.2) |
| `legacy/wpf-rewrite-v1.5` | Abandoned WPF rewrite, kept for reference |
| `docs/codeplex-archive` | Original wiki, issue tracker and discussions |

See [MODERNIZATION.md](MODERNIZATION.md) for what changed and what is still open.

this modernisation was done by Claude + [Voblit](https://github.com/voblit).
