// Variables the user marked with a star. Per game, like the names: which
// variables matter is a fact about the game, not about one save.

import { definePreference } from '@src/core/preferences.ts';
import type { Direction } from '@src/core/ui/widgets/scrollSelector.ts';

/** `count`: the length of `$dataSystem.variables`, once it is known. */
export function normalizeFavourites(raw: unknown, count?: number): number[] {
  if (!Array.isArray(raw)) return [];
  const ids = raw.filter(
    (id): id is number =>
      Number.isInteger(id) &&
      (id as number) > 0 &&
      (count === undefined || (id as number) < count),
  );
  return [...new Set(ids)].sort((a, b) => a - b);
}

export function toggleFavourite(ids: readonly number[], id: number): number[] {
  return ids.includes(id)
    ? ids.filter((other) => other !== id)
    : normalizeFavourites([...ids, id]);
}

/** 0 when there is nothing to show. */
export const shownFavourite = (
  ids: readonly number[],
  selection: number,
): number => (ids.includes(selection) ? selection : (ids[0] ?? 0));

export function scrollFavourite(
  ids: readonly number[],
  selection: number,
  direction: Direction,
): number {
  if (ids.length === 0) return 0;
  const step = direction === 'left' ? -1 : 1;
  const idx = ids.indexOf(shownFavourite(ids, selection)) + step;
  return ids[(idx + ids.length) % ids.length];
}

/** The neighbour to select once `id` is removed from `ids`. */
export function favouriteAfterRemoval(
  ids: readonly number[],
  id: number,
): number {
  const idx = ids.indexOf(id);
  return ids[idx + 1] ?? ids[idx - 1] ?? 0;
}

const favouritesPref = definePreference('variableFavourites', {
  ids: [] as number[],
  collapsed: true,
});

export const favouriteIds = (count: number): number[] =>
  normalizeFavourites(favouritesPref.get().ids, count);

export function setFavourites(ids: readonly number[]): void {
  favouritesPref.update((value) => {
    value.ids = [...ids];
  });
}

export const favouritesCollapsed = (): boolean =>
  favouritesPref.get().collapsed;

export function toggleFavouritesCollapsed(): void {
  favouritesPref.update((value) => {
    value.collapsed = !value.collapsed;
  });
}
