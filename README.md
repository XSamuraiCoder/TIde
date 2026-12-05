# TIde extensions

The extensions for [TIde](https://github.com/XSamuraiCoder/TIde), each in its own folder under
`extensions/`, and packed as `.TIdeex` files in `packed/`.

Browse and download them at **https://xsamuraicoder.github.io/TIde/extensions/**, or install one from
TIde's Extensions view (Available).

| Folder | Extension |
|---|---|
| `extensions/ce-languages` | CE Languages: TI-Python, CE TI-BASIC, C, eZ80 assembly and py2ez80 support |
| `extensions/plus-languages` | The TI-83 Plus and TI-84 Plus family's languages |
| `extensions/nspire` | TI-Nspire CX: Lua and the Ndless SDK |
| `extensions/Birthday` | The Birthday theme |
| `extensions/extension-dev` | Writing extensions: check, pack as .TIdeex, bump version, API snippets |

## Changing one

Edit its folder, raise `version` in its `extension.json` (TIde installs a version only when it's newer),
and push to this branch. The **Extensions** workflow packs every folder with `scripts/build.mjs` and
publishes the packages and their index (`index.json`, `index.html`) to the site's `/extensions/`.

To pack locally: `node scripts/build.mjs packed` (Node 18 or later).

An extension is a folder with an `extension.json` and, if it runs code, a `main.js`; see the
[docs](https://xsamuraicoder.github.io/TIde/docs/).
