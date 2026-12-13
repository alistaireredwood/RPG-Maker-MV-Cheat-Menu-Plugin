import { existsSync, rmSync } from 'fs';
import { resolve } from 'path';
import { pathToFileURL } from 'url';
import { CHROME, CHROME_ARGS } from '../../scripts/lib/chrome.js';
import { connect, launch, waitFor } from '../../scripts/lib/devtools.js';
import { installPlugin } from '../../scripts/lib/installPlugin.js';
import { findNwjs, findPage } from './games.js';

// Otherwise the game stops as soon as another window covers it.
const KEEP_RUNNING_COVERED = [
  '--disable-features=CalculateNativeWinOcclusion',
  '--disable-backgrounding-occluded-windows',
  '--disable-renderer-backgrounding',
];

// Saves go to a temp folder, so the ones in the game folder are never touched.
function prepareGame() {
  SceneManager.isGameActive = () => true;
  if (typeof require === 'undefined') return null;
  const path = require('path');
  const dir = require('fs').mkdtempSync(
    path.join(require('os').tmpdir(), 'cheat-menu-saves-'),
  );
  const saveDir = () => dir + path.sep;
  StorageManager.localFileDirectoryPath = saveDir;
  StorageManager.fileDirectoryPath = saveDir;
  return dir;
}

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
    ? launch(nwjs, [...KEEP_RUNNING_COVERED, appDir])
    : launch(CHROME, CHROME_ARGS);

  let client;
  let saveDir;
  const stop = async () => {
    await browser.close(client);
    if (saveDir) rmSync(saveDir, { recursive: true, force: true });
  };
  try {
    const url = await browser.pageUrl();
    client = await connect(url);
    if (!nwjs) {
      await client.send('Page.navigate', {
        url: pathToFileURL(findPage(gameDir)).href,
      });
    }
    await waitFor('the title screen', () =>
      client.evaluate(`typeof SceneManager !== 'undefined' &&
        !!SceneManager._scene &&
        SceneManager._scene.constructor.name !== 'Scene_Boot' &&
        DataManager.isDatabaseLoaded()`),
    );
    saveDir = await client.call(prepareGame);
    project.provide('pageUrl', url);
  } catch (e) {
    await stop();
    throw new Error(`${project.name}: ${e.message}`, { cause: e });
  }
  return stop;
}
