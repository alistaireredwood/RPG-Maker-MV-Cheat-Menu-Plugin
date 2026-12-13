// A collapsible Favourites section under a list menu. The list is per game,
// like the names: which entries matter is a fact about the game, not about
// one save. The selection inside it is per save, in the feature's state.

import { definePreference } from '@src/core/preferences.ts';
import type { MenuBuilder } from '@src/core/ui/builder.ts';
import { ICON_STAR, ICON_STAR_FILLED } from '@src/core/ui/icons.ts';
import { updateMenu } from '@src/core/ui/render.ts';
import type { ScrollHandler } from '@src/core/ui/widgets/scrollSelector.ts';
import type { TitleAction } from '@src/core/ui/widgets/text.ts';
import { playToggleSound } from './status.ts';
import {
  favouriteAfterRemoval,
  normalizeFavourites,
  scrollFavourite,
  shownFavourite,
  toggleFavourite,
} from '@src/shared/favourites.ts';

export type Favourites = {
  /** the id the section shows; 0 when the list is empty */
  current: () => number;
  /** for the section's ←/→ */
  scroll: ScrollHandler;
  /** the star in the main list's title */
  starAction: (id: number) => TitleAction;
  /**
   * Draws the title (and the empty-list note). Returns the id whose rows the
   * menu draws under it, or 0 while collapsed or empty.
   */
  renderHeader: (ui: MenuBuilder) => number;
};

export function makeFavourites(config: {
  /** persisted like a feature id — never rename */
  prefKey: string;
  /** length of the data array the ids index */
  count: () => number;
  getSelection: () => number;
  setSelection: (id: number) => void;
  /** whether the main list's selection can be starred (e.g. not a NULL) */
  canAdd: (id: number) => boolean;
  emptyText: string;
}): Favourites {
  const pref = definePreference(config.prefKey, {
    ids: [] as number[],
    collapsed: true,
  });

  const ids = () => normalizeFavourites(pref.get().ids, config.count());
  const current = () => shownFavourite(ids(), config.getSelection());

  function toggle(id: number): void {
    const list = ids();
    const on = !list.includes(id);
    if (on && !config.canAdd(id)) {
      SoundManager.playBuzzer();
      return;
    }
    const shown = current();
    if (on) {
      // without a pinned selection the section shows the first favourite, so
      // adding a lower id would swap the entry its controls change
      config.setSelection(shown || id);
    } else if (shown === id) {
      config.setSelection(favouriteAfterRemoval(list, id));
    }
    pref.update((value) => {
      // not `list`: ids past the end (an older game version) must survive
      value.ids = toggleFavourite(normalizeFavourites(value.ids), id);
    });
    playToggleSound(on);
    updateMenu();
  }

  function toggleCollapsed(): void {
    pref.update((value) => {
      value.collapsed = !value.collapsed;
    });
    SoundManager.playSystemSound(0);
    updateMenu();
  }

  const scroll: ScrollHandler = (direction) => {
    config.setSelection(
      scrollFavourite(ids(), config.getSelection(), direction),
    );
    SoundManager.playSystemSound(0);
    updateMenu();
  };

  function starAction(id: number): TitleAction {
    const on = ids().includes(id);
    return {
      icon: on ? ICON_STAR_FILLED : ICON_STAR,
      title: on ? 'Remove from favourites' : 'Add to favourites',
      active: on,
      onClick: () => toggle(id),
    };
  }

  function renderHeader(ui: MenuBuilder): number {
    const list = ids();
    const { collapsed } = pref.get();
    const id = current();
    const open = !collapsed && id !== 0;
    ui.title(
      'Favourites',
      open ? `${list.indexOf(id) + 1}/${list.length}` : String(list.length),
      {
        collapse: { collapsed, onToggle: toggleCollapsed },
        actions: open
          ? [
              {
                icon: ICON_STAR_FILLED,
                title: 'Remove from favourites',
                active: true,
                onClick: () => toggle(id),
              },
            ]
          : [],
      },
    );
    if (!collapsed && !id) ui.description(config.emptyText);
    return open ? id : 0;
  }

  return { current, scroll, starAction, renderHeader };
}
