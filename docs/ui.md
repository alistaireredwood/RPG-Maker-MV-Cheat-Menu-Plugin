# UI

Render model, drawing menus, keys and the main grid. The contract is in [`ARCHITECTURE.md`](ARCHITECTURE.md); if the two disagree, the contract wins.

## Render model

- **The overlay is rebuilt from scratch on every render.** No DOM reference may outlive a render. State that must survive one (focus, caret, typed drafts, search terms) lives in `core/ui/widgetState.ts`, keyed by something stable, never by DOM identity or index.
  - Why: an open menu re-renders every second so values changed by the game show up, and any click may rebuild it. The tick is skipped while text is selected or a textarea is focused, so the user's interaction isn't destroyed.
- **Key bindings are re-bound on every render** by the widgets that draw them.
- **A render may fail without breaking the menu.** A throwing `render` shows an error inside the menu.
- **Never use the global `document` / `window` for overlay work** (focus, selection, `requestAnimationFrame`). Use `getMenuDocument()` / `getMenuWindow()` from `core/ui/popout.ts`. Why: the overlay can be moved into an always-on-top NW.js pop-out window (F7) that shares the game's JS context but has its own document.

## Drawing menus and keys

- `render(ui)` draws **only** through the `MenuBuilder` (`core/ui/builder.ts`, each method documented there) and `shared/controls`. The low-level `core/ui/widgets/append*` functions are the builder's building blocks; features never call them.
- **Every menu starts with `ui.cheatTitle()`** (the sub-menu switcher).
- **Keys are never hard-coded.** Action keys (`4 5 6 7 8 9 0 - =`) are handed out in row order, so reordering rows changes their keys. To keep keys stable:
  - when a row is conditionally hidden, `ui.skipKeys(n)` reserves its keys;
  - a row drawn *below* optional rows reserves its key first (`const key = ui.nextKey()` at the top of `render`, then `ui.cheat(…, { key })`).
- **Mouse-only controls take no keys** (icon buttons in titles, collapsible titles), so adding or removing one never shifts the keys of later rows.
- **Rows past the last free key are mouse-only** (`mouseOnly` on `scrollSelector` / `valueInput` / `cheat`) rather than sharing a key. They go below every keyed row, so they never shift a key (the Favourites sections, `shared/controls/favourites.ts`).
- **Text inputs stop key propagation**, so typing never triggers menu or game keys. Numeric inputs restrict typed characters (`accept: 'integer' | 'decimal'`), but their commit handler still validates.
- **Text from the user or the game goes through `escapeHtml`** (`shared/html.ts`) before it reaches `innerHTML`.
- **Reserved keys**, never used by a feature: 1 (toggle menu), 2 / 3 (switch sub-menu), `` ` `` (move menu), F7 (pop-out), F8 (dev tools), F9 (engine debug menu).

## Main grid layout

- **The registry order never changes** at runtime. Why: extensions' `after` relies on it. The user's layout (order, groups, collapsed state) is computed on top of it by pure, unit-tested functions (`core/ui/layout.ts`) and stored as a per-game preference.
- **Store only deviations from the defaults.** A menu's group is saved only when the user moved it out of its default `tier`, so a later change of a default still reaches it.
- **The layout tolerates change.** A menu missing from the saved layout (new feature or extension) appears after its registry predecessor, in its default group. Unknown ids are ignored.
- **The extension decides where its menus go.** `after` inherits the group of the anchor menu (including one the user moved it to) and follows chains of `after`. An explicit `tier` wins over `after`. An extension menu without a known anchor goes to the end of Basic.
- **Focus survives a rebuild through a stable per-button key**, not the button's index, so a button keeps focus after it was moved.
