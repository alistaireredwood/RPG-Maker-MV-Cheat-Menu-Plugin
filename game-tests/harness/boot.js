import { waitFor } from '../../scripts/lib/devtools.js';

// Functions passed to call() execute inside the game (see gamePage.js).

/** Every error the game logs from now on, and the ones it logged before. */
export async function collectErrors({ listen, send }) {
  const errors = [];
  listen(({ method, params }) => {
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = params.exceptionDetails;
      errors.push(exception?.description ?? text);
    }
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') {
      errors.push(params.args.map((a) => a.description ?? a.value).join(' '));
    }
  });
  await send('Runtime.enable');
  return errors;
}

// the stacks point into the minified plugin, so only the messages help
export const describeErrors = (errors) =>
  `the game logged: ${[...new Set(errors.map((e) => String(e).split('\n')[0]))].join('\n')}`;

/** After an uncaught error the engine ends its loop for good. */
export const hasStopped = ({ evaluate }) =>
  evaluate(`!!SceneManager._stopped ||
    !!(Graphics._app && Graphics._app.ticker && !Graphics._app.ticker.started)`);

export const waitForTitle = ({ evaluate }) =>
  waitFor('the title screen', () =>
    evaluate(`typeof SceneManager !== 'undefined' &&
      !!SceneManager._scene &&
      SceneManager._scene.constructor.name !== 'Scene_Boot' &&
      DataManager.isDatabaseLoaded()`),
  );

/**
 * Saves go to a temp folder, so the ones in the game folder are never touched.
 * Returns it (null in Chrome); pass it again after a reload.
 */
export const prepareGame = ({ call }, saveDir = null) =>
  call((saveDir) => {
    SceneManager.isGameActive = () => true;
    if (typeof require === 'undefined') return null;
    const path = require('path');
    const dir =
      saveDir ||
      require('fs').mkdtempSync(
        path.join(require('os').tmpdir(), 'cheat-menu-saves-'),
      );
    const getDir = () => dir + path.sep;
    StorageManager.localFileDirectoryPath = getDir;
    StorageManager.fileDirectoryPath = getDir;
    return dir;
  }, saveDir);

export async function reloadGame(client, saveDir) {
  await client.evaluate('window.isOldPage = true');
  await client.send('Page.reload');
  await waitFor('the game to reload', () =>
    // fails while the old page is being replaced
    client.evaluate('!window.isOldPage').catch(() => false),
  );
  await waitForTitle(client);
  await prepareGame(client, saveDir);
}
