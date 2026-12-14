# Patcher (`patcher/`)

CLI shipped as `release/Cheat_Menu/patcher.exe`. The user copies the whole `Cheat_Menu/` folder next to `Game.exe` and runs it there; the game is the **parent of the folder the executable is in**, not the working directory.

- `install.go`: `Install` copies every file of `Cheat_Menu/plugins/` (subfolders are skipped with a warning) into the `plugins/` folder next to the game's `plugins.js`, then registers every `.js` among them. That folder is the only list of what to install. Files are copied first, because an entry without its script stops the game at start. Re-running it refreshes the files.
- `rpg_maker_type.go`: `DetectEngines` goes by the location of `plugins.js` (MV = `www/js/`, MZ = `js/`). `InjectPatchPlugin` parses `plugins.js` with the otto JS parser and splices an entry into `$plugins`; an already-present plugin is a yellow "skipping" warning, not an error; one with `"status": false` is reported but left off, since the user may have turned it off on purpose. `plugins.js.bak` is written before the first change and never overwritten, so it keeps the unpatched file. After a game update it is out of date; `Install` says when it kept an older one.
- `main.go`: the only prompt (promptui) asks for the engine when a game has both `plugins.js` files; cancelling it changes nothing.

Build with `go build` in `patcher/` (or `pnpm build:release`); run tests with `go test ./...` in `patcher/`.
