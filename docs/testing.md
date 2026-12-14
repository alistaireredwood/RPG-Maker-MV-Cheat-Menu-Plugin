# Testing

Unit tests and tests in real games. The contract is in [`ARCHITECTURE.md`](ARCHITECTURE.md); if the two disagree, the contract wins.

- `pnpm test` (Vitest, Node environment) runs `src/**/*.test.ts` and is part of `pnpm build`.
- Unit-test pure logic directly. Test engine-dependent logic with small fakes and `vi.stubGlobal` (as in `features/godMode/godMode.test.ts`: a fake actor plus fake timers), never with a real engine.
- `features.test.ts` guards feature / menu id uniqueness, the Basic / Advanced split and v1 save compatibility.
- UI rendering isn't unit-tested. `pnpm test:game` covers it in real games.

## Game tests

`game-tests/*.test.js` drive the built plugin in a running game through the DevTools protocol (`game-tests/harness/`). MZ games use their own NW.js, MV games the one of the editor (found in the Steam folders, or set `CHEAT_MENU_NWJS_MV`), because the `Game.exe` of a deployed MV game has no DevTools. Without one they run in Chrome, with a warning. They aren't part of `pnpm build`, because they need a game.

- **A test sets up its own data** (`game.run(() => { $dataItems[1].name = … })`) and never relies on what a certain game contains. `newGame()` puts the database back before every test. Game and character names stay out of the repository.
- **Act like a player:** open menus, press keys and buttons by their label, then check the game objects or the visible text.
- **Functions passed to `game.run` execute inside the game**, so they see only their arguments and must run in Chromium 65 (no `?.` or `??`).
- **An error logged by the game fails the test**, even when every check passed.
- **On Windows the games run on a separate, invisible desktop** (`scripts/lib/hiddenDesktop.ps1`), so their windows don't cover yours or take the focus. Set `CHEAT_MENU_SHOW_GAME=1` to watch them.
- Saves and the browser profile go to temp folders; only the plugin files in the game folder are replaced.
- The harness uses its own small protocol client, shared with `pnpm screenshots` (`scripts/lib/`), instead of Playwright: it works with both the Chromium 65 of MV and the current one of MZ, without a new dependency.
