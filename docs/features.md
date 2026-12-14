# Features

How to write a feature: lifecycle hooks, the `defineFeature` contract, engine patches, shared code and the checklist. The contract is in [`ARCHITECTURE.md`](ARCHITECTURE.md); if the two disagree, the contract wins.

## Lifecycle

`bootstrap(features, options)` is called once by `main.ts` and is the only place that installs anything (UI, input, engine hooks). Features act only through lifecycle hooks, which come with these guarantees:

| Hook | Runs | Use it for |
|---|---|---|
| `onInit` | once at boot, after all built-in features are registered; for an extension, as soon as it is registered | prototype patches via `patchMethod` |
| `onNewGame` / `onLoad` | *before* the engine replaces its game objects | resetting runtime data tied to the old game objects |
| `onStateRestored` | after state was restored from the save (or reset to defaults) | re-applying state to game objects: per-object patches, validating nested state |
| `onSave` | right before state is written into the save | flushing runtime data into `state` |

- **Restoring is lazy**: state is restored on the first menu open after a new game or a load, not when the load happens. Why: game objects (`$gameActors`, `$gamePlayer`, …) only exist once a game is running. So never assume restored state in `onInit`, `onNewGame` or `onLoad`.
- **A patch that must work before the menu is opened** (forced states: the engine would erase them first) reads its slice with `readSavedSlice(id)` (`core/session.ts`) on first use, once per `$gameSystem` object, and validates it.
- **A save never touches data the menu didn't restore.** If the menu wasn't opened since the last load, nothing is written, so the loaded data stays as it was.
- **Isolation:** a throwing hook is logged and skipped, and the other features still run. A hook must not rely on another feature's hook having run.

## Feature contract

```ts
export default defineFeature({
  id: 'godMode',                 // persisted slice key — never rename
  state: godModeState,           // live persisted state (initial values = defaults)
  onInit() {},
  onStateRestored() {},
  migrateV1: (v1) => renameV1Keys(v1, { actors: 'godModeActors' }),
  menus: [
    { id: 'godMode', name: 'God Mode', render(ui, state) { /* … */ } },
  ],
});
```

- **`state`** is a plain, JSON-serializable object owned by the feature module. It is the *live* object: saves are restored into it in place, so module code may keep a reference to it. Mutate it, never replace it. Its values at registration are the defaults.
- **Runtime-only data** (timers, caches, "patch installed" flags, multipliers) lives in module variables, never in `state`. Reset it in `onNewGame` / `onLoad` when it is tied to game objects.
- **Ids are persisted.** `feature.id` is the save slice key and `menu.id` is stored as the open menu, so renaming either loses saved data. Pick a stable camelCase id once.
- **A feature may have several menus or none.** Group menus that share state in one feature (Party HP / MP / TP). A feature with no menu may exist only to own shared state.
- **`after`** places a feature's menus right after a given menu id. It is for extensions only; built-ins are ordered by `features.ts`.
- **`menu.tier: 'advanced'`** is for tools that act on the game's internals and can break events or a save when used carelessly (Switches, Variables, Evaluate, Teleport). Everything else is Basic (the default). `features.test.ts` pins the built-in split, so changing a tier is a deliberate change.
- **`migrateV1`** exists only for state that already lived in the pre-v2 save format. New features never add it.

## Engine patches

- **Every patch of an engine method goes through `patchMethod(target, name, original => wrapper)`** (`core/engine/patch.ts`). Its `restore()` won't undo someone else's later patch.
- **Prototype patches** are installed once in `onInit` and check the feature's state on every call, so turning a cheat off needs no un-patching.
- **Per-object patches** (god mode on one actor) are installed in `onStateRestored` or on demand, and tracked in a `WeakMap`. **Never store flags or data on engine objects.** Why: engine objects are saved by `JsonEx`, so anything on them ends up in save files.
- **Engine APIs that games commonly override are called defensively**: `try/catch`, then show a placeholder (`?`, `NULL`) instead of breaking the whole menu.

## Shared code

- Before writing a helper, check `src/shared/` and the `MenuBuilder`. Reuse wins over a local variant; extend the shared block if it almost fits.
- When a second feature needs something a feature folder has, move it to `shared/` (`controls/` for UI, `game/` for engine logic) instead of importing across features.
- Examples of what belongs there: the shared actor picker (`actorSelector`), the amount picker with its ±amount applier (`makeApplyAmount`), and a factory for a whole family of similar features (`defineInventoryFeature` for Items / Weapons / Armors).

## Adding a feature: checklist

1. Create `src/features/<name>/index.ts` exporting `defineFeature({...})`. Pick a stable camelCase `id` (and menu `id`).
2. Add the import and the array entry in `src/features.ts` at the desired grid position. Set `tier: 'advanced'` if the menu acts on game internals.
3. Persisted values go in a module-level `state` object. Runtime-only values go in module variables. Per-game settings use `definePreference`.
4. Draw with `ui.cheatTitle()` first, then `MenuBuilder` widgets and `shared/controls`. No hard-coded keys.
5. Engine patches: `patchMethod` in `onInit` (prototypes) or `onStateRestored` (game objects). Nothing at import time.
6. Shared needs go to `shared/`, never an import from another feature.
7. Pure logic in its own file + `*.test.ts`. If the feature replaces v1 state, add `migrateV1` and extend `features.test.ts`.
8. `pnpm build` must pass (types, boundaries, tests, bundle).
