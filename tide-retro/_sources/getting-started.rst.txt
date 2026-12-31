Getting started
===============

Download
--------

Every push to the ``retro`` branch publishes a prerelease named **Latest Retro Build**
(tag ``latest-retro``) on the repository's Releases page. Download ``tiDE-release.zip``, unzip it
anywhere, and run ``tiDE.exe``. tiDE targets **.NET Framework 4.8**, which ships with Windows 10
and 11.

Build from source
-----------------

You need Windows 10 or 11 and the `.NET SDK 8 or newer <https://dotnet.microsoft.com/download>`_
(or Visual Studio 2022).

.. code-block:: powershell

   git checkout retro
   dotnet build tiDE.sln -c Release
   src\tiDE\bin\Release\net48\tiDE.exe

``Stetson.exe`` (the standalone emulator) and ``Assembly.exe`` (the command-line assembler) are built
into their own ``bin\Release\net48`` folders.

Your first program
------------------

#. Start tiDE and choose **File → New Project**.
#. Pick a template, for example **Nostub** under *TI-83/84+ (SE) Assembly*, and give the project a
   name.
#. Edit the generated ``.asm`` file. It includes ``ti83plus.inc`` for the system's names.
#. Build the project to produce an ``.8xp`` program, then run it in the emulator.

See :doc:`templates` for the templates that come with tiDE.
