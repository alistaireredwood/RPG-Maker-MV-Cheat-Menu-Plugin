# Code style

Modules, imports, target runtime and comments. The contract is in [`ARCHITECTURE.md`](ARCHITECTURE.md); if the two disagree, the contract wins.

## Modules and imports

- **No eager imports and no import-time side effects.** Importing a module must not touch the DOM, the engine (`$game*`, prototypes, `DataManager`), timers or `localStorage`. Module scope may only declare constants, types, state objects and pure factories (`makeScroll(...)`, `makeApplyAmount(...)`). Anything that *does* something runs from `bootstrap()`, from a lifecycle hook, or lazily on first use (Evaluate, for example, reads its saved script on the first render, not on import).
  - Why: start order stays explicit (`bootstrap()` is the single place that installs anything), and every module can be imported in unit tests without an engine or a DOM.
- **No `import.meta.glob` or auto-discovery.** Features are imported explicitly in `src/features.ts`.
  - Why: a typo fails the build instead of silently dropping a menu, and menu order is defined in one place.
- **Import paths:** anything outside the file's own directory goes through the `@src/...` alias (`tsconfig.json` `paths`), never `../`. Imports from the file's own directory or its subdirectories stay relative (`./godMode.ts`).
  - Why: a feature folder can be moved or renamed without editing its files.
- **Explicit `.ts` extensions** in import paths.

## Code

- **Target is Chromium 65** (MV 1.6's NW.js). Vite transpiles syntax but adds no polyfills, so newer built-ins (`Array.prototype.flatMap` / `flat` / `at`, `Object.fromEntries`, `String.prototype.trimStart` / `trimEnd`, `structuredClone`, …) must not be used outside tests. `tsconfig` `lib` is ES2020, so the type checker doesn't catch all of them.
- **Comments explain why, never what.** Engine quirks, MV / MZ differences, save-compatibility reasons and rejected alternatives deserve a comment. What the code does should be readable from names and small functions.
- **Pure logic goes in its own file** (`format.ts`, `parseVariableInput.ts`) so it can be unit-tested without the engine.
- Prettier formats everything (`pnpm format`). ESLint (`typescript-eslint` recommended + boundaries) stays at 0 warnings and 0 errors and runs as part of the build.
