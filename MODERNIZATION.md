# Modernization notes

## What changed
- All 14 solution projects converted from VS2010-era csproj to SDK-style (`Microsoft.NET.Sdk`).
  Item lists are explicit (`EnableDefaultItems=false`) so no stray files get compiled.
- Shared settings live in `Directory.Build.props`. Target framework is **net48**, controlled by one
  property (`TiDETargetFramework`).
- `HtmlAgilityPack` is now a NuGet package instead of a committed DLL.
- Source-control cruft removed (`*.vspscc`, `*.vssscc`, `*.vsmdi`, `.testsettings`, TFS build templates).
- Stray WPF files (`App.xaml`, `MainWindow.xaml`, `AssemblyTextBox.xaml`) that were never part of the
  build were removed from the main project. The v1.5 WPF rewrite is preserved in `legacy/`.
- Added `LICENSE` (MIT, from the CodePlex license record), `.gitignore`, and a GitHub Actions
  workflow that builds on `windows-latest`.

## Why net48 and not net8
- `BinaryFormatter` is used for the assembler opcode table (`z80.tab`), solution/project files,
  the keymap and the start-page cache. It is removed in .NET 9 and unsafe by design.
- `ICSharpCode.TextEditor` 3.2 and the signing tools (`rabbitsign.exe`, `Build8XU.exe`, `Hex2ROM.exe`)
  are .NET Framework binaries.