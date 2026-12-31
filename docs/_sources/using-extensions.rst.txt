Using extensions
================

An extension adds language support, snippets, themes or tools to TIde. TIde ships with none built
in: the ones the TIde project publishes are on the `extensions page
<https://xsamuraicoder.github.io/TIde/extensions/>`_, and the Extensions view in the app lists them.
To write one, see :doc:`extensions`.

The Extensions view
-------------------

Open it with :kbd:`Ctrl+Shift+X`, or **View → Extensions**. It works like VS Code's:

- **Installed** lists what you have, each with its icon, name, version, one line of description and
  publisher. Click a row for the rest: what it adds, where it lives and its id.
- **Marketplace** lists the published extensions you don't have, each with an **Install** button.
  An installed one with a newer version published shows **Update**.
- The gear (or right-click) on an installed extension has **Disable** or **Enable**, **Uninstall**,
  **Edit extension.json**, **Show in folder**, **Publish…**, **Export as .TIdeex…** and **Copy extension id**.
- The search box filters both lists. ``@installed`` shows only the installed ones; ``@enabled`` and
  ``@disabled`` narrow them further.
- **More ▾** has **New extension…** (a starter folder to edit), **Install from .TIdeex…**,
  **Open extensions folder** and **Reload extensions**.

Installing
----------

- **From the list:** press **Install**. TIde shows what it is, who made it, and whether it runs its
  own code before you confirm.
- **From the web:** on the extensions page, **Install** opens ``tide://extension/<id>`` in the
  desktop app, which asks the same. The ``.TIdeex`` button downloads the file instead.
- **From a file:** open a ``.TIdeex``, drop it on TIde, or **More ▾ → Install from .TIdeex…**.

An extension with ``runs its own code`` has a ``main.js`` that runs inside TIde with TIde's access to
your files, so install only code you trust. Extensions that only add snippets, hovers, themes or
languages run no code.

Installed extensions need the desktop app, or the Android app with its native toolchain on (see
:doc:`phones`). The web version and the iPhone app list the published extensions but have no folder
to install them into.

The published ones
------------------

CE Languages
   Completions, hover help, problems as you type and quick fixes for TI-BASIC, TI-Python, C, eZ80
   assembly and py2ez80. TIde itself has none of these, so install it if you write any of them.

Plus Languages
   TI-BASIC patterns and z80 assembly for the TI-83 Plus and TI-84 Plus.

Nspire
   Lua and the Ndless SDK for the TI-Nspire CX, with commands to build and send.

Extension Development
   Check, pack and bump the version of an extension you're writing, and snippets for the extension
   API.

Birthday
   A warm dark theme.

They come from TIde's extension registry, not from TIde itself. A ``.TIdeex`` file is a zip of the
extension's folder, so you can read its source once it's installed.
