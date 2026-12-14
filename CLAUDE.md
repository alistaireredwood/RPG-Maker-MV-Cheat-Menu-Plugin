# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Repository

- **`src/`** — the plugin, TypeScript + Vite (root `package.json` / `pnpm`)
- **`patcher/`** — Go CLI shipped in `release/Cheat_Menu/`, the one folder copied into a game; copies the plugin files into the game and adds their entries to `plugins.js` — see `patcher/CLAUDE.md`
- **`extensions/<name>/`** — local, git-ignored game-specific extensions (script and/or dictionary); `pnpm build:game <name>` builds `release/Cheat_Menu/` for that one game — see `extensions/README.md`
- **`examples/extension-template/`** — minimal game-specific extension built against `release/types` (`pnpm exec tsc -p examples/extension-template` after `pnpm build:types`)
- **`docs/`** — `ARCHITECTURE.md` (the architecture contract) and one detailed document per topic, listed at its end

## Architecture

**Read [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) before adding or changing a feature.** It is a contract the code follows, not a description of the code. **Never edit it as part of other work**, only when the user explicitly asks to change the architecture. If a task doesn't fit it, stop and ask.

Details live in the other files in `docs/`. Open one only when the task touches its topic (the table at the end of the contract says which), and record new details there, not in the contract.

**Read [`docs/game-specific-extensions.md`](docs/game-specific-extensions.md) before changing the extension contract or the public `api`** (`src/api.ts`, `src/createApi.ts`, `src/core/extensions.ts`).

Rules that are easy to break:

- One folder per feature in `src/features/<name>/`, registered in `src/features.ts`; a feature never imports another feature (shared code goes to `src/shared/`).
- No eager imports / no import-time side effects: modules only declare things; anything touching the DOM, the engine, timers or storage runs from `bootstrap()`, a lifecycle hook, or lazily on first use. No `import.meta.glob`.
- Imports leaving the file's directory use `@src/...`, never `../`; same-directory imports stay `./`.
- `feature.id` / `menu.id` are persisted in saves — never rename them.
- Engine patches only via `patchMethod`; never store flags on engine objects (they end up in save files).
- Draw menus only through the `MenuBuilder` (`ui.*` + `shared/controls`), never with hard-coded key numbers.
- Growing `api` is deliberate: update `createApi.test.ts`, keep `API_VERSION` (bump it only on a breaking change).
- Comments explain *why*, never *what*.

## Verification

After code changes run `pnpm typecheck` and `pnpm lint` (no `--fix`; lint is at 0 warnings and 0 errors — keep it there, boundary violations are errors). Run `pnpm test` when touching code covered by `*.test.ts` or adding pure logic. Lint does not check formatting and there is no pre-commit hook — run `pnpm exec prettier --write <files>`. `pnpm build` runs all of the above and bundles into `release/Cheat_Menu/plugins/`; `pnpm build:release` adds the patcher. Other scripts: `package.json`.

**Run `pnpm test:game` after a change that shows in the game** (about 40 s). It builds the plugin, installs it into every game in `test-game/` (or only `CHEAT_MENU_TEST_GAME`) and runs `game-tests/*.test.js` in the real NW.js of each game. Success is one line and a failure a few, with a screenshot in `test-results/`; look at it only when the text is not enough. Narrow a run with `-t "<name>"` or `--project <game>`. Add a scenario there instead of writing a throwaway script; the rules are in `docs/testing.md`.

To look at the menus of a real game, set `CHEAT_MENU_TEST_GAME` to its folder (or pass the folder): `pnpm install:game [dir]` copies the built plugin into it, `pnpm screenshots <outDir> [--game dir] [--shots items,variables]` renders the real menus in headless Chrome. Chrome is newer than the NW.js of MV, so it does not prove the plugin loads there.
