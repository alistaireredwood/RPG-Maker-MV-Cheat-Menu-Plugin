# Architecture contract

This is the contract for how the repository is structured. The project follows from it, never the other way round: where code and contract disagree, the code is wrong.

## Changing this contract

- **It changes only when the maintainer decides to change the architecture.** A feature, a fix or a refactor is never a reason to edit it.
- **Work that doesn't fit the contract stops.** Change the approach, or describe the conflict and ask the maintainer. Never adjust the contract to make a change fit.
- **It holds principles only.** How something works, API details, examples, checklists and lessons learned go to the [detailed documents](#detailed-documents), which are updated together with the code.

## Goal

**Every cheat is a self-contained feature folder.** Removing a feature means deleting its folder and its line in the feature list; nothing else may break. Every rule below serves this goal or the safety of the player's save.

## Layers

Every file in `src/` belongs to exactly one layer.

| Layer | Holds | Never holds |
|---|---|---|
| **app** (files directly in `src/`) | Assembly: entry point, the list of features, the public extension API | Feature logic, UI widgets |
| **core** | The menu as a mechanism: lifecycle, persistence, input, UI, engine patching | Knowledge of any concrete cheat |
| **shared** | Building blocks used by two or more features | Anything used by a single feature |
| **features/&lt;name&gt;** | One cheat; `index.ts` is its only public file | Code another feature needs |
| **types** | Ambient typings | Runtime code |

| From | May import |
|---|---|
| `core` | `core` |
| `shared` | `core`, `shared` |
| `features/<name>` | `core`, `shared`, its own folder |
| `app` | everything, but a feature only through its `index.ts` |

- A feature never imports another feature. What two features need moves to `shared`.
- Core reaches features only through the feature contract.
- The linter enforces these boundaries as errors. They are never bypassed or disabled. A new app file, layer or kind of folder needs a linter rule first.

## Rules

1. **Explicit start.** Importing a module has no side effects. Everything that acts starts from the bootstrap, a lifecycle hook, or lazily on first use.
2. **Explicit registration.** Features are listed by hand in one place. There is no auto-discovery.
3. **One feature contract.** Every feature, built-in or from an extension, is declared with `defineFeature` and acts only through its hooks and menus.
4. **Isolation.** A failing feature, hook, menu or extension never breaks the others or the game.
5. **The player's save is safe.** Persisted ids are never renamed, older saves stay loadable, and the saved state of features that aren't registered is preserved.
6. **Nothing foreign on engine objects.** Engine methods are changed only through the core patching mechanism, and no plugin data is stored on engine objects, except the one save container owned by core.
7. **One way to draw.** Menus are drawn only through the `MenuBuilder` and shared controls, and hold no state in the DOM.
8. **The plugin knows no game.** Game-specific code lives in extensions, which see only the public, versioned `api`. Growing it is a deliberate decision.
9. **The oldest supported runtime sets the limit.** Shipped code runs in the NW.js of RPG Maker MV 1.6 (Chromium 65) as well as in MZ.
10. **Logic is testable without the engine.** Pure logic is separated from the glue that touches the engine or the DOM.
11. **`release/` is the only build output** and always the complete distributable.

## Detailed documents

Read one only when the task touches its topic.

| Document | Read when |
|---|---|
| [`features.md`](features.md) | adding or changing a feature, a lifecycle hook, an engine patch or shared code |
| [`persistence.md`](persistence.md) | changing saved state, save migration or preferences |
| [`ui.md`](ui.md) | changing menus, widgets, keys, the grid or the pop-out window |
| [`code-style.md`](code-style.md) | unsure about imports, allowed built-ins or comments |
| [`testing.md`](testing.md) | writing or changing unit tests or game tests |
| [`game-specific-extensions.md`](game-specific-extensions.md) | changing the extension contract or the public `api` |
