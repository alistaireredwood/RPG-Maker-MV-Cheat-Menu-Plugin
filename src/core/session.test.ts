import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CORE_DEFAULTS, SAVE_VERSION } from './persistence.ts';
import { restoreSession, saveSession } from './session.ts';
import { store } from './store.ts';

const newerSave = () => ({
  version: SAVE_VERSION + 1,
  core: { place: 'top' },
  items: { selected: [3] },
});

let gameSystem: { CheatMenu?: unknown };

beforeEach(() => {
  gameSystem = {};
  store.restored = false;
  vi.stubGlobal('$gameSystem', gameSystem);
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('restoreSession', () => {
  it('starts from the defaults for a save of a newer version', () => {
    store.position = 3;
    store.currentMenuId = 'items';
    gameSystem.CheatMenu = {
      version: SAVE_VERSION + 1,
      core: { position: 2, currentMenuId: 'armors' },
    };
    restoreSession();
    expect(store.position).toBe(CORE_DEFAULTS.position);
    expect(store.currentMenuId).toBe(CORE_DEFAULTS.currentMenuId);
  });
});

describe('saveSession', () => {
  it('writes the session into the save', () => {
    restoreSession();
    store.position = 3;
    saveSession();
    expect(gameSystem.CheatMenu).toMatchObject({
      version: SAVE_VERSION,
      core: { position: 3 },
    });
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('keeps the save as it is when the menu was never opened', () => {
    gameSystem.CheatMenu = { position: 2 };
    saveSession();
    expect(gameSystem.CheatMenu).toEqual({ position: 2 });
  });

  it('never overwrites data of a newer version, and says so', () => {
    gameSystem.CheatMenu = newerSave();
    restoreSession();
    store.position = 3;
    saveSession();
    expect(gameSystem.CheatMenu).toEqual(newerSave());
    expect(console.warn).toHaveBeenCalledOnce();
  });
});
