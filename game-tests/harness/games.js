import { existsSync, readdirSync } from 'fs';
import { basename, resolve } from 'path';

/** Deployed MV games keep the page in www/. */
export const findPage = (dir) =>
  ['www/index.html', 'index.html']
    .map((file) => resolve(dir, file))
    .find((file) => existsSync(file));

/** CHEAT_MENU_TEST_GAME, or every game in test-game/. */
export function findGames(root) {
  const chosen = process.env.CHEAT_MENU_TEST_GAME;
  const folder = resolve(root, 'test-game');
  let dirs = [];
  if (chosen) dirs = [resolve(chosen)];
  else if (existsSync(folder)) {
    dirs = readdirSync(folder).map((name) => resolve(folder, name));
  }
  const games = dirs.filter(findPage);
  if (games.length === 0) {
    throw new Error(
      chosen
        ? `no game in ${chosen}`
        : 'no game to test: set CHEAT_MENU_TEST_GAME or put one in test-game/',
    );
  }
  return games.map((dir) => ({ dir, name: basename(dir) }));
}

const isMz = (dir) => existsSync(resolve(dir, 'js/rmmz_core.js'));

const STEAM_DIRS = ['Steam', 'SteamLibrary', 'Program Files (x86)/Steam'];
const MV_EDITOR_NWJS = 'steamapps/common/RPG Maker MV/nwjs-win-test/Game.exe';

/** The NW.js a game runs in, or undefined (Chrome is used then). */
export function findNwjs(dir) {
  const candidates = [];
  // first: the Game.exe of a deployed MV game has no DevTools to connect to
  if (!isMz(dir)) {
    candidates.push(process.env.CHEAT_MENU_NWJS_MV ?? '');
    for (const drive of 'CDEFGH') {
      for (const steam of STEAM_DIRS) {
        candidates.push(`${drive}:/${steam}/${MV_EDITOR_NWJS}`);
      }
    }
  }
  candidates.push(...['nw.exe', 'Game.exe'].map((exe) => resolve(dir, exe)));
  return candidates.find((file) => existsSync(file));
}
