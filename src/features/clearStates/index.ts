import { defineFeature } from '@src/core/feature.ts';
import { updateMenu } from '@src/core/ui/render.ts';
import { getSearchKeyword } from '@src/core/ui/widgetState.ts';
import type { MenuBuilder } from '@src/core/ui/builder.ts';
import { actorSelector } from '@src/shared/controls/actorSelector.ts';
import { makeFavourites } from '@src/shared/controls/favourites.ts';
import {
  getIndexInfo,
  makeScroll,
  nameMatches,
  type IdMatcher,
} from '@src/shared/controls/listSelector.ts';
import { onOffLabel, playToggleSound } from '@src/shared/controls/status.ts';
import { escapeHtml } from '@src/shared/html.ts';
import { getSelectedActor } from '@src/shared/state.ts';
import {
  clearForcedStates,
  forceAddState,
  installForcedStates,
  restoreForcedStates,
  snapshotForcedStates,
  type SavedForcedStates,
} from './forcedStates.ts';
import { summarizeNames } from './states.ts';

const SEARCH_KEY = 'state';

const state = {
  selection: 1,
  /** a state id; 0 or one no longer starred shows the first favourite */
  favouriteSelection: 0,
  activeOnly: false,
  forcedStates: {} as SavedForcedStates,
};

const stateMatches: IdMatcher<DataState> = (item, keyword, id) => {
  if (!nameMatches(item, keyword)) return false;
  if (!state.activeOnly) return true;
  return !!getSelectedActor()?.isStateAffected(id);
};

const scroll = makeScroll({
  stateKey: SEARCH_KEY,
  getData: () => $dataStates,
  getIdx: () => state.selection,
  setIdx: (idx) => {
    state.selection = idx;
  },
  matches: stateMatches,
});

const favourites = makeFavourites({
  prefKey: 'stateFavourites',
  count: () => $dataStates.length,
  getSelection: () => state.favouriteSelection,
  setSelection: (id) => {
    state.favouriteSelection = id;
  },
  canAdd: (id) => !!$dataStates[id]?.name,
  emptyText: 'No favourites – mark a state with ☆ above',
});

function jumpToFirstMatch(keyword: string): void {
  const idx = $dataStates.findIndex(
    (item, id) => id >= 1 && !!item && stateMatches(item, keyword, id),
  );
  if (idx > 0) state.selection = idx;
}

function clearStates(actor: Game_Actor): void {
  if ((actor.states()?.length ?? 0) > 0) actor.clearStates();
}

function clearPartyStates(): void {
  $gameParty.allMembers().forEach(clearStates);
  SoundManager.playSystemSound(1);
}

function clearSelectedActorStates(): void {
  const actor = getSelectedActor();
  if (actor) clearStates(actor);
  SoundManager.playSystemSound(1);
  updateMenu();
}

function toggleState(id: number): void {
  const actor = getSelectedActor();
  if (!actor || !$dataStates[id]) return;
  if (actor.isStateAffected(id)) actor.removeState(id);
  else forceAddState(actor, id);
  playToggleSound(actor.isStateAffected(id));
  updateMenu();
}

function toggleActiveOnly(): void {
  state.activeOnly = !state.activeOnly;
  jumpToFirstMatch(getSearchKeyword(SEARCH_KEY));
  playToggleSound(state.activeOnly);
  updateMenu();
}

const statusLabel = (actor: Game_Actor | null, id: number): string =>
  actor && $dataStates[id] ? onOffLabel(actor.isStateAffected(id)) : 'NULL';

// Takes no keys: the rows above use all of them up to -, and three more
// (selector + status) would not fit.
function renderFavourites(ui: MenuBuilder, actor: Game_Actor | null): void {
  const id = favourites.renderHeader(ui);
  if (!id) return;
  const name = $dataStates[id]?.name;
  ui.scrollSelector(name ? escapeHtml(name) : 'NULL', favourites.scroll, {
    selectable: true,
    mouseOnly: true,
  });
  ui.cheat('Status:', statusLabel(actor, id), () => toggleState(id), {
    mouseOnly: true,
  });
}

const activeStateNames = (actor: Game_Actor): string[] =>
  $dataStates
    .filter((item) => !!item?.name && actor.isStateAffected(item.id))
    .map((item) => item.name);

export default defineFeature({
  id: 'clearStates',
  state,
  onInit: installForcedStates,
  onNewGame: clearForcedStates,
  onLoad: clearForcedStates,
  onStateRestored: () => restoreForcedStates(state.forcedStates),
  onSave: () => {
    state.forcedStates = snapshotForcedStates();
  },
  menus: [
    {
      id: 'clearStates',
      name: 'States',
      render(ui) {
        ui.cheatTitle();
        ui.cheat('Clear Party States', 'Activate', clearPartyStates);
        const actor = actorSelector(ui);

        ui.title('Current State');
        ui.cheat('Number Effects:', 'Clear', clearSelectedActorStates, {
          value: actor?.states()?.length ?? 0,
        });
        const summary = actor ? summarizeNames(activeStateNames(actor)) : '';
        if (summary) ui.description(escapeHtml(summary));

        const id = state.selection;
        const item = $dataStates[id];
        const { index, total } = getIndexInfo(
          $dataStates,
          id,
          stateMatches,
          getSearchKeyword(SEARCH_KEY),
        );

        ui.searchInput('Search states...', SEARCH_KEY, jumpToFirstMatch);
        ui.title('State', `${index}/${total}`, {
          actions: [favourites.starAction(id)],
        });
        ui.cheat(
          'Show:',
          state.activeOnly ? 'Active' : 'All',
          toggleActiveOnly,
        );
        ui.scrollSelector(item?.name ? escapeHtml(item.name) : 'NULL', scroll, {
          selectable: true,
        });
        ui.cheat('Status:', statusLabel(actor, id), () => toggleState(id));
        renderFavourites(ui, actor);
      },
    },
  ],
});
