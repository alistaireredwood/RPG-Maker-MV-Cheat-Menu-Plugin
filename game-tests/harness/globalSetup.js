import { existsSync, rmSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
import { CHROME, CHROME_ARGS } from '../../scripts/lib/chrome.js';
import { connect, launch } from '../../scripts/lib/devtools.js';
import { installPlugin } from '../../scripts/lib/installPlugin.js';
import {
  collectErrors,
  describeErrors,
  prepareGame,
  waitForTitle,
} from './boot.js';
import { findNwjs, findPage } from './games.js';

// Otherwise the game stops as soon as another window covers it.
const KEEP_RUNNING_COVERED = [
  '--disable-features=CalculateNativeWinOcclusion',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
];

export default async function startGame(project) {
  const { gameDir } = project.config.provide;
  const { isEnabled, pluginsFile } = installPlugin(gameDir);
  if (!isEnabled) {
    throw new Error(`no enabled Cheat_Menu entry in ${pluginsFile}`);
  }

  const nwjs = findNwjs(gameDir);
  if (!nwjs) {
    console.warn(
      `⚠ ${project.name}: no NW.js found, testing in Chrome, which hides syntax too new for the game (for MV set CHEAT_MENU_NWJS_MV)`,
    );
  }
  const appDir = existsSync(resolve(gameDir, 'package.json'))
    ? gameDir
    : resolve(gameDir, 'www');
  const browser = nwjs
    ? launch(nwjs, [...KEEP_RUNNING_COVERED, appDir], {
        hidden: !process.env.CHEAT_MENU_SHOW_GAME,
      })
    : launch(CHROME, CHROME_ARGS);

  let client;
  let saveDir;
  let errors = [];
  const stop = async () => {
    await browser.close(client);
    if (saveDir) rmSync(saveDir, { recursive: true, force: true });
  };
  try {
    const url = await browser.pageUrl();
    client = await connect(url);
    errors = await collectErrors(client);
    if (!nwjs) {
      await client.send('Page.navigate', {
        url: pathToFileURL(findPage(gameDir)).href,
      });
    }
    await waitForTitle(client);
    saveDir = await prepareGame(client);
    if (errors.length > 0) throw new Error('errors while starting');
    project.provide('pageUrl', url);
    project.provide('saveDir', saveDir);
  } catch (e) {
    await stop();
    const logged = errors.length > 0 ? `\n${describeErrors(errors)}` : '';
    throw new Error(`${project.name}: ${e.message}${logged}`, { cause: e });
  }
  return stop;
}
