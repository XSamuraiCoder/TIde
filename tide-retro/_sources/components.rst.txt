Components
==========

.. list-table::
   :header-rows: 1
   :widths: 30 70

   * - Path
     - What it is
   * - ``src/tiDE``
     - The IDE (WinForms)
   * - ``src/Assembler``
     - The z80 assembler and linker (``Assembly.exe``), driven by the ``z80.tab`` opcode table
   * - ``src/Brazil``
     - The z80 CPU core the emulator uses
   * - ``src/Stetson``
     - The TI-83+ emulator, also a standalone ``Stetson.exe``
   * - ``src/Basic``, ``src/Tokenizer``
     - The TI-BASIC and Axe tokenizer
   * - ``src/TI Developer API``
     - The project model, packers and signing tools
   * - ``src/WinFormsUI``
     - The vendored docking library (WeifenLuo)
   * - ``src/DCS7Design``
     - The DoorsCS7 GUI designer
   * - ``src/TableFileEditor``, ``src/Generate*``
     - Developer tools that generate tables, highlighting and documentation
   * - ``libs``
     - ICSharpCode.TextEditor 3.2, which has no NuGet package
   * - ``legacy/wpf-rewrite-v1.5``
     - An abandoned WPF rewrite, kept for reference

Why .NET Framework 4.8
----------------------

The assembler's opcode table, the solution and project files, the keymap and the start-page cache use
``BinaryFormatter``, which later .NET versions removed. ICSharpCode.TextEditor and the signing tools
(``rabbitsign.exe``, ``Build8XU.exe``, ``Hex2ROM.exe``) are .NET Framework binaries. The target is one
property, ``TiDETargetFramework``, in ``Directory.Build.props``.
