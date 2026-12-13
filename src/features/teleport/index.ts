import { defineFeature } from '@src/core/feature.ts';
import { renameV1Keys } from '@src/core/persistence.ts';
import { updateMenu } from '@src/core/ui/render.ts';
import { getSearchKeyword } from '@src/core/ui/widgetState.ts';
import type { Direction } from '@src/core/ui/widgets/scrollSelector.ts';
import {
  getIndexInfo,
  makeScroll,
  nameMatches,
} from '@src/shared/controls/listSelector.ts';
import { teleport } from '@src/shared/game/teleport.ts';
import { escapeHtml } from '@src/shared/html.ts';

const SEARCH_KEY = 'teleportMap';

const state = {
  location: { m: 1, x: 0, y: 0 },
};

// map dimensions are only known for the currently loaded map —
// $dataMapInfos has no size data, so other maps fall back to 255
const isCurrentMapSelected = () => state.location.m === $gameMap.mapId();
const maxX = () => (isCurrentMapSelected() ? $gameMap.width() - 1 : 255);
const maxY = () => (isCurrentMapSelected() ? $gameMap.height() - 1 : 255);

const step = (direction: Direction) => (direction === 'left' ? -1 : 1);

function stepWrapped(value: number, max: number, direction: Direction): number {
  const next = value + step(direction);
  if (direction === 'left') return next < 0 ? max : next;
  return next > max ? 0 : next;
}

const mapName = (mapId: number) => $dataMapInfos[mapId]?.name || 'NULL';

// Clamped on use, not when a map gets selected: a search passes through other
// maps while typing, and a small one would cut the coordinates for good.
const target = () => ({
  m: state.location.m,
  x: Math.min(state.location.x, maxX()),
  y: Math.min(state.location.y, maxY()),
});

function selectMap(mapId: number): void {
  state.location.m = mapId;
}

const scrollMap = makeScroll({
  stateKey: SEARCH_KEY,
  getData: () => $dataMapInfos,
  getIdx: () => state.location.m,
  setIdx: selectMap,
  matches: nameMatches,
});

function jumpToFirstMatch(keyword: string): void {
  const idx = $dataMapInfos.findIndex((map) => nameMatches(map, keyword));
  if (idx > 0) selectMap(idx);
}

function scrollX(direction: Direction): void {
  state.location.x = stepWrapped(target().x, maxX(), direction);
  SoundManager.playSystemSound(0);
  updateMenu();
}

function scrollY(direction: Direction): void {
  state.location.y = stepWrapped(target().y, maxY(), direction);
  SoundManager.playSystemSound(0);
  updateMenu();
}

function teleportToSelection(): void {
  const { m, x, y } = target();
  teleport(m, x, y);
  SoundManager.playSystemSound(1);
  updateMenu();
}

export default defineFeature({
  id: 'teleport',
  state,
  migrateV1: (v1) =>
    renameV1Keys<typeof state>(v1, { location: 'teleportLocation' }),
  menus: [
    {
      id: 'teleport',
      name: 'Teleport',
      tier: 'advanced',
      render(ui) {
        const { m, x, y } = target();
        const { index, total } = getIndexInfo(
          $dataMapInfos,
          m,
          nameMatches,
          getSearchKeyword(SEARCH_KEY),
        );
        ui.cheatTitle();
        ui.searchInput('Search maps...', SEARCH_KEY, jumpToFirstMatch);
        ui.title('Map', `${index}/${total}`);
        ui.scrollSelector(`${m}: ${escapeHtml(mapName(m))}`, scrollMap, {
          selectable: true,
        });
        ui.scrollSelector(`X: ${x}`, scrollX);
        ui.scrollSelector(`Y: ${y}`, scrollY);
        ui.cheat('Teleport', 'Activate', teleportToSelection);
      },
    },
  ],
});
