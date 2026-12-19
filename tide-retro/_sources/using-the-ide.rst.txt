Using the IDE
=============

tiDE is a docking WinForms application (the vendored WeifenLuo library), so every window can be
dragged, tabbed or floated.

Windows
-------

Start page
   News feeds and recent projects.

Solution Explorer
   The solution's projects and files. Files a template marks as ``External`` or ``Exclude`` are part
   of the project but are not built.

Code window
   The editor (ICSharpCode.TextEditor 3.2) with syntax highlighting, code folding, and code
   completion for z80 instructions and TI-BASIC tokens. Source insight shows help for the
   instruction under the cursor.

Output and error windows
   The assembler's and linker's messages. Errors and warnings list the file and line.

Find and Replace
   Search the current file or the project.

Sprite editor
   Draw sprites and export them as assembly data.

Running and debugging
---------------------

The emulator is built in: running a project sends it, and the template's *dependencies*, to Stetson
for the project's selected model, then starts it. Integrated debugging is partial: see :doc:`status`.

Add-ins
-------

Add-ins extend the IDE. The ``src/tiDE/AddIns`` folder holds the add-in support, and a featured
add-in from the CodePlex days modifies boot code.

Reporting bugs
--------------

Open an issue on the repository. The original CodePlex wiki, issues and discussions are kept in
``docs/codeplex-archive``.
