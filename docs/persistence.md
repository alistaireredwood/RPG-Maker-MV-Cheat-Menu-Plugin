# Persistence

Save format, v1 compatibility and per-game preferences. The contract is in [`ARCHITECTURE.md`](ARCHITECTURE.md); if the two disagree, the contract wins.

Per-save state lives in `$gameSystem.CheatMenu`, saved by the engine with the game, as one slice per feature id plus a core slice.

- **Pure format, thin glue.** Reading, writing and migrating the format is pure code with unit tests (`core/persistence.ts`). Only a thin layer (`core/session.ts`) touches `$gameSystem`.
- **Reading is defensive.** Only keys present in a feature's defaults are taken (`readSlice`), so a save from another plugin version can't inject fields. Values are copied as they are, so a feature whose state holds nested objects validates them in `onStateRestored` (Variables' `normalizeFilter`).
- **Writing preserves the unknown.** Slices of features that aren't registered are carried over, so removing a feature and adding it back doesn't lose its data.
- **A save from a newer format version is never overwritten.** The menu starts from the defaults and works, but `saveSession` leaves the stored data alone, so nothing set in that session is saved. Why: the data comes back when the player returns to the newer plugin. Only the data, not its effects in the game: a state forced on an actor that resists it is erased on the next refresh, because this version can't read that it was forced.
- **v1 saves stay loadable.** Each feature maps its own old keys (`migrateV1`), and `V1_MENU_ORDER` in `features.ts` maps the old open-menu index to a menu id. `V1_MENU_ORDER` is frozen. `src/features.test.ts` pins the migration of a full v1 save; extend it whenever a feature that existed in v1 gains state.

## Per-save state vs per-game preferences

Ask: **"should a new game reset this?"** If yes, it goes in the feature's `state`. If no (display names, menu layout), it is a per-game preference declared with `definePreference(key, defaults)` (`core/preferences.ts`).

- Preferences live in `localStorage` under a key that includes the game title. Why: many MV games keep the default `package.json` name, and NW.js shares `localStorage` between apps with the same name.
- `definePreference` only declares; storage is read on first use, so it may be called at module scope.
- Reading takes only known keys whose value has the same kind as the default (`readPrefSlice`). Why: `localStorage` is easy to edit by hand.
- Slices of preferences not defined right now are kept on write, and data from a newer format version is never overwritten.
- The preference key is persisted like a feature id: never rename it.
