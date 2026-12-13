import { describe, expect, it } from 'vitest';
import {
  favouriteAfterRemoval,
  normalizeFavourites,
  scrollFavourite,
  shownFavourite,
  toggleFavourite,
} from './favourites.ts';

describe('normalizeFavourites', () => {
  it('keeps unique positive integer ids, sorted', () => {
    expect(normalizeFavourites([7, 3, 7, 1])).toEqual([1, 3, 7]);
  });

  it('drops what a hand-edited localStorage could hold', () => {
    expect(normalizeFavourites([0, -2, 1.5, '4', null, NaN, 5])).toEqual([5]);
    expect(normalizeFavourites('1,2')).toEqual([]);
  });

  it('drops ids past the last variable, when the count is known', () => {
    expect(normalizeFavourites([2, 9, 10], 10)).toEqual([2, 9]);
  });
});

describe('toggleFavourite', () => {
  it('adds an id in id order', () => {
    expect(toggleFavourite([2, 8], 5)).toEqual([2, 5, 8]);
  });

  it('removes an id that is there', () => {
    expect(toggleFavourite([2, 5, 8], 5)).toEqual([2, 8]);
  });
});

describe('shownFavourite', () => {
  it('shows the selection while it is a favourite', () => {
    expect(shownFavourite([2, 5], 5)).toBe(5);
  });

  it('falls back to the first favourite, or 0 for an empty list', () => {
    expect(shownFavourite([2, 5], 4)).toBe(2);
    expect(shownFavourite([], 4)).toBe(0);
  });

  it('falls back for a broken selection from a save', () => {
    expect(shownFavourite([2, 5], 2.5)).toBe(2);
    expect(shownFavourite([2, 5], NaN)).toBe(2);
  });
});

describe('scrollFavourite', () => {
  it('moves to the neighbour and wraps around', () => {
    expect(scrollFavourite([2, 5, 8], 5, 'right')).toBe(8);
    expect(scrollFavourite([2, 5, 8], 8, 'right')).toBe(2);
    expect(scrollFavourite([2, 5, 8], 2, 'left')).toBe(8);
  });

  it('starts from the shown one when the selection is not a favourite', () => {
    expect(scrollFavourite([2, 5, 8], 3, 'right')).toBe(5);
  });

  it('returns 0 for an empty list', () => {
    expect(scrollFavourite([], 3, 'left')).toBe(0);
  });
});

describe('favouriteAfterRemoval', () => {
  it('selects the next favourite, or the previous one after the last', () => {
    expect(favouriteAfterRemoval([2, 5, 8], 5)).toBe(8);
    expect(favouriteAfterRemoval([2, 5, 8], 8)).toBe(5);
  });

  it('returns 0 when the last favourite goes', () => {
    expect(favouriteAfterRemoval([5], 5)).toBe(0);
  });
});
