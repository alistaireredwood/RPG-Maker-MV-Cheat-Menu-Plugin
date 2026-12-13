import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeFavourites } from './favourites.ts';

const playBuzzer = vi.fn();

beforeEach(() => {
  playBuzzer.mockClear();
  vi.stubGlobal('SoundManager', { playSystemSound: vi.fn(), playBuzzer });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// preferences are shared in memory, so each test needs its own key
let nextKey = 0;

function setup(selection = 0) {
  const game = { count: 100, selection };
  const favourites = makeFavourites({
    prefKey: `testFavourites${nextKey++}`,
    count: () => game.count,
    getSelection: () => game.selection,
    setSelection: (id) => {
      game.selection = id;
    },
    canAdd: (id) => id !== 13,
    emptyText: '',
  });
  const star = (id: number) => favourites.starAction(id).onClick();
  const isStarred = (id: number) => favourites.starAction(id).active;
  return { game, favourites, star, isStarred };
}

describe('makeFavourites', () => {
  it('keeps showing the same favourite when one with a lower id is added', () => {
    const { favourites, star } = setup();
    star(52);
    star(51);
    expect(favourites.current()).toBe(52);
  });

  it('keeps the shown one when the stale selection is starred again', () => {
    const { favourites, star } = setup(60);
    star(52);
    star(60);
    expect(favourites.current()).toBe(52);
  });

  it('moves to the next favourite when the shown one is removed', () => {
    const { favourites, star } = setup();
    [5, 2, 8].forEach(star);
    expect(favourites.current()).toBe(5);
    star(5);
    expect(favourites.current()).toBe(8);
  });

  it('keeps showing the same favourite when another one is removed', () => {
    const { favourites, star } = setup();
    [5, 2, 8].forEach(star);
    star(2);
    expect(favourites.current()).toBe(5);
  });

  it('refuses to add what the menu cannot list', () => {
    const { star, isStarred } = setup();
    star(13);
    expect(isStarred(13)).toBe(false);
    expect(playBuzzer).toHaveBeenCalledOnce();
  });

  it('hides ids past the end of the data without losing them', () => {
    const { game, favourites, star, isStarred } = setup();
    star(80);
    game.count = 50;
    expect(favourites.current()).toBe(0);
    star(3);
    expect(isStarred(80)).toBe(false);
    game.count = 100;
    expect(isStarred(80)).toBe(true);
  });
});
