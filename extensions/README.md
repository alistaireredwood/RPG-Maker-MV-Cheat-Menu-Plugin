# Game-specific extensions

One folder per game. Everything except this README and `tsconfig.base.json` is
git-ignored, so the folders stay local.

```
extensions/<name>/
  src/index.ts                  optional: the extension script
  Cheat_Menu.dictionary.json    optional: names / translations
  tsconfig.json                 needed with src/
  ...                           anything else (notes, analysis) is ignored by the build
```

`<name>` (letters, digits, `_`, `-`) becomes the plugin name: the script is
built as `Cheat_Menu.<name>.js`, and that name ends up in the game's
`plugins.js`. Renaming the folder later leaves a dead entry for the old name in
`plugins.js`, which you have to remove by hand.

`tsconfig.json` for a folder with `src/`:

```json
{
  "extends": "../tsconfig.base.json",
  "include": ["src", "../../release/types/engine"]
}
```

`examples/extension-template/` has the same layout (`src/` and a sample
`Cheat_Menu.dictionary.json`), so copying it here is a quick start. Its
`package.json` and `vite.config.ts` are only for building outside this repo.

The extension code follows `examples/extension-template/src/` and
`docs/game-specific-extensions.md`. No `vite.config.ts` is needed: the build
script sets the output.

## Building for a game

```sh
pnpm build:game <name>
pnpm build:game
```

Without a name it builds the only game there is, or lists the games to pick
from when there are more. A folder with neither `src/index.ts` nor a dictionary
is not a game. Outside a terminal (CI, piped input) more than one game needs
the name.

This rebuilds `release/Cheat_Menu/` with Cheat Menu, the patcher and the files
of that one game. Copy the whole folder next to the game's `Game.exe` and run
`patcher.exe` in it. A `Cheat_Menu.dictionary.json` already in the game is
replaced.

`release/types/` is for extension authors only and never goes into a game.
`build:game` refreshes it when the game has a script. For the editor to resolve
`cheat-menu` before the first build, run `pnpm build:types`.

`pnpm build:release` builds Cheat Menu alone, without any game files.
