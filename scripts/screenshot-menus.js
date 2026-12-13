import { spawn } from 'child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'fs';
import { tmpdir } from 'os';
import { join, resolve } from 'path';
import { clearTimeout, setTimeout } from 'timers';
import { setTimeout as sleep } from 'timers/promises';
import { pathToFileURL } from 'url';
import { parseArgs } from 'util';

const USAGE = `Screenshots the menus of the plugin installed in a game, in headless Chrome.

usage: node scripts/screenshot-menus.js <outDir> [options]
  --game <dir>     game folder (default: CHEAT_MENU_TEST_GAME)
  --save <n>       load this save file instead of starting a new game
  --shots <a,b>    only these, e.g. "items,variables-filters"
  --css <file>     stylesheet used instead of the installed Cheat_Menu.css
  --init <file>    script run in the page before the game starts
  --chrome <file>  Chrome executable (default: CHROME_PATH or the usual place)`;

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    game: { type: 'string', default: process.env.CHEAT_MENU_TEST_GAME },
    save: { type: 'string' },
    shots: { type: 'string' },
    css: { type: 'string' },
    init: { type: 'string' },
    chrome: {
      type: 'string',
      default:
        process.env.CHROME_PATH ??
        'C:/Program Files/Google/Chrome/Application/chrome.exe',
    },
  },
});

const outDir = positionals[0];
if (!outDir || !options.game) {
  console.error(USAGE);
  process.exit(1);
}

const page = ['www/index.html', 'index.html']
  .map((file) => resolve(options.game, file))
  .find((file) => existsSync(file));
if (!page) {
  console.error(`✗ no index.html in ${options.game}`);
  process.exit(1);
}
const gameRoot = resolve(page, '..');
const only = options.shots?.split(',');

const MENUS = {
  'god-mode': 'God Mode',
  items: 'Items',
  gold: 'Gold',
  stats: 'Stats',
  speed: 'Speed',
  states: 'States',
  switches: 'Switches',
  variables: 'Variables',
  'save-recall': 'Save and Recall',
  teleport: 'Teleport',
  dictionary: 'Dictionary',
  evaluate: 'Evaluate',
};

const SEND_TIMEOUT_MS = 60_000;
const CONNECTION_LOST = 'the connection to Chrome is closed';

const VARIABLE_ACTIONS = { favourite: 0, filters: 1, rename: 2 };

const profile = mkdtempSync(join(tmpdir(), 'cheat-menu-screenshots-'));
const chrome = spawn(
  options.chrome,
  [
    '--headless=new',
    // RPG Maker needs WebGL, which headless Chrome has only in software
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--ignore-gpu-blocklist',
    '--allow-file-access-from-files',
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--hide-scrollbars',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);
let chromeError = null;
chrome.once('error', (e) => (chromeError = e));

let socket;
let lastId = 0;
const pending = new Map();
const listeners = [];

async function waitFor(what, check, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    if (chromeError) throw chromeError;
    const result = await check();
    if (result) return result;
    await sleep(200);
  }
  throw new Error(`timed out waiting for ${what}`);
}

async function connect() {
  const portFile = join(profile, 'DevToolsActivePort');
  const url = await waitFor('Chrome', async () => {
    try {
      const port = readFileSync(portFile, 'utf8').split('\n')[0];
      const response = await fetch(`http://127.0.0.1:${port}/json`);
      const targets = await response.json();
      return targets.find((t) => t.type === 'page')?.webSocketDebuggerUrl;
    } catch {
      return null;
    }
  });
  socket = new WebSocket(url);
  await new Promise((done, failed) => {
    socket.addEventListener('open', done);
    socket.addEventListener('error', failed);
  });
  socket.addEventListener('close', () => {
    for (const { method, failed } of pending.values()) {
      failed(new Error(`${method}: ${CONNECTION_LOST}`));
    }
    pending.clear();
  });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      pending.get(message.id)?.settle(message);
    } else {
      listeners.forEach((listener) => listener(message));
    }
  });
}

async function send(method, params = {}) {
  if (socket.readyState !== WebSocket.OPEN) {
    throw new Error(`${method}: ${CONNECTION_LOST}`);
  }
  const id = ++lastId;
  let timer;
  try {
    return await new Promise((done, failed) => {
      timer = setTimeout(
        () => failed(new Error(`${method}: no answer from Chrome`)),
        SEND_TIMEOUT_MS,
      );
      const settle = ({ result, error }) =>
        error ? failed(new Error(`${method}: ${error.message}`)) : done(result);
      pending.set(id, { method, failed, settle });
      socket.send(JSON.stringify({ id, method, params }));
    });
  } finally {
    clearTimeout(timer);
    pending.delete(id);
  }
}

// For event listeners: nothing awaits them, and an unhandled rejection would
// end the process before shutdown() removes the profile.
const sendFromListener = (method, params) =>
  void send(method, params).catch((e) => console.error(`✗ ${e.message}`));

async function evaluate(expression) {
  const { result, exceptionDetails } = await send('Runtime.evaluate', {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  if (exceptionDetails) {
    throw new Error(
      exceptionDetails.exception?.description ?? exceptionDetails.text,
    );
  }
  return result.value;
}

const call = (fn, ...args) => evaluate(`(${fn})(...${JSON.stringify(args)})`);

function logPageErrors(message) {
  if (message.method === 'Runtime.exceptionThrown') {
    const details = message.params.exceptionDetails;
    console.error('page:', details.exception?.description ?? details.text);
  }
}

function answerDialogs({ method, params }) {
  if (method !== 'Page.javascriptDialogOpening') return;
  console.log(`page ${params.type}: ${params.message}`);
  sendFromListener('Page.handleJavaScriptDialog', {
    accept: true,
    promptText: params.defaultPrompt,
  });
}

async function replaceStylesheet(file) {
  const body = readFileSync(file).toString('base64');
  listeners.push(({ method, params }) => {
    if (method !== 'Fetch.requestPaused') return;
    sendFromListener('Fetch.fulfillRequest', {
      requestId: params.requestId,
      responseCode: 200,
      responseHeaders: [{ name: 'Content-Type', value: 'text/css' }],
      body,
    });
  });
  await send('Fetch.enable', {
    patterns: [{ urlPattern: '*Cheat_Menu.css*' }],
  });
}

// Outside NW.js the engine looks for saves in browser storage, so the file is
// read here and only unpacked by the game.
function readSave(n) {
  for (const extension of ['rpgsave', 'rmmzsave']) {
    const file = join(gameRoot, 'save', `file${n}.${extension}`);
    if (existsSync(file)) {
      return { extension, content: readFileSync(file, 'utf8') };
    }
  }
  throw new Error(`no save file ${n} in ${join(gameRoot, 'save')}`);
}

async function startGame() {
  await send('Page.navigate', { url: pathToFileURL(page).href });
  await waitFor('the title screen', () =>
    evaluate(`typeof SceneManager !== 'undefined' && !!SceneManager._scene &&
      SceneManager._scene.constructor.name !== 'Scene_Boot' &&
      DataManager.isDatabaseLoaded()`),
  );
  await sleep(1000);

  if (options.save) {
    const { extension, content } = readSave(options.save);
    await call(
      /* js */ `async (isMz, content) => {
        const json = isMz
          ? await StorageManager.zipToJson(content)
          : LZString.decompressFromBase64(content);
        DataManager.createGameObjects();
        DataManager.extractSaveContents(JsonEx.parse(json));
        $gamePlayer.reserveTransfer($gameMap.mapId(), $gamePlayer.x, $gamePlayer.y);
        $gamePlayer.requestMapReload();
      }`,
      extension === 'rmmzsave',
      content,
    );
  } else {
    await evaluate('DataManager.setupNewGame()');
  }
  await evaluate('SceneManager.goto(Scene_Map)');
  await waitFor('the map', () =>
    evaluate(`SceneManager._scene.constructor.name === 'Scene_Map' &&
      SceneManager._scene.isReady()`),
  );
  await sleep(2000);
}

const pressKey = (key) =>
  call(
    `(key) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
    }`,
    key,
  );

const press = (selector, { index = 0, text = null } = {}) =>
  call(
    `(selector, index, text) => {
      const element = [...document.querySelectorAll(selector)]
        .filter((e) => text === null || e.textContent.trim() === text)[index];
      if (!element) return false;
      element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
      element.click();
      return true;
    }`,
    selector,
    index,
    text,
  );

async function goToMenu(name) {
  await press('.cheat-menu-back-button');
  await sleep(200);
  if (!(await press('.cheat-menu-grid-button', { text: name }))) {
    throw new Error(`no "${name}" button in the main menu`);
  }
  await sleep(300);
}

const openMenu = (name) => async () => {
  await goToMenu(name);
};

async function titleAction(index) {
  if (!(await press('.cheat-menu-title-action', { index }))) {
    throw new Error(`no title button number ${index + 1} in this menu`);
  }
}

const openVariablesWith = (action) => async () => {
  await goToMenu('Variables');
  await titleAction(VARIABLE_ACTIONS[action]);
};

async function addFavourites(menu, nextKey, count) {
  await goToMenu(menu);
  for (let i = 0; i < count; i++) {
    await titleAction(0);
    await sleep(150);
    await pressKey(nextKey);
    await sleep(150);
  }
  await press('.cheat-menu-title-toggle');
}

async function renameVariable() {
  await openVariablesWith('rename')();
  await sleep(300);
  await evaluate(`(() => {
    const input = document.querySelector('.cheat-menu-value-input');
    input.focus();
    input.value += ' (edited)';
    input.dispatchEvent(new Event('input'));
  })()`);
}

async function showManyStates() {
  await evaluate(`$dataStates.slice(2, 12).forEach((state) => {
    if (state && state.name) $gameParty.members()[0].addNewState(state.id);
  })`);
  await goToMenu('States');
  await pressKey('8');
}

// Each shot starts from what the previous ones left, so those that change the
// menu for good (favourites, rename mode, the filter panel) come last.
const shots = {
  'main-grid': async () => {},
  ...Object.fromEntries(
    Object.entries(MENUS).map(([shot, name]) => [shot, openMenu(name)]),
  ),
  'variables-favourites': () => addFavourites('Variables', '7', 3),
  'states-favourites': () => addFavourites('States', '0', 2),
  'states-many': showManyStates,
  'variables-rename': renameVariable,
  'variables-filters': openVariablesWith('filters'),
  'main-edit-layout': async () => {
    await press('.cheat-menu-back-button');
    await sleep(300);
    await press('.cheat-menu-topbar-button');
  },
};

async function capture(name) {
  const margin = 24;
  const clip = await call(
    `(margin) => {
      const r = document.getElementById('cheat-menu').getBoundingClientRect();
      return {
        x: Math.max(0, r.x - margin),
        y: Math.max(0, r.y - margin),
        width: r.width + 2 * margin,
        height: r.height + 2 * margin,
        scale: 1,
      };
    }`,
    margin,
  );
  const { data } = await send('Page.captureScreenshot', {
    format: 'png',
    clip,
    captureBeyondViewport: true,
  });
  writeFileSync(join(outDir, `${name}.png`), Buffer.from(data, 'base64'));
  console.log(`✓ ${name}`);
}

async function main() {
  const unknown = only?.filter((name) => !(name in shots)) ?? [];
  if (unknown.length > 0) {
    throw new Error(
      `unknown shots: ${unknown.join(', ')}; available: ${Object.keys(shots).join(', ')}`,
    );
  }
  mkdirSync(outDir, { recursive: true });

  await connect();
  listeners.push(logPageErrors, answerDialogs);
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1280,
    height: 720,
    deviceScaleFactor: 2,
    mobile: false,
  });
  if (options.css) await replaceStylesheet(options.css);
  if (options.init) {
    await send('Page.addScriptToEvaluateOnNewDocument', {
      source: readFileSync(options.init, 'utf8'),
    });
  }

  await startGame();
  await pressKey('1');
  await sleep(500);
  if (!(await evaluate(`!!document.getElementById('cheat-menu')`))) {
    throw new Error(
      'the menu did not open: check that the plugin is installed and has an enabled Cheat_Menu entry in plugins.js',
    );
  }
  await press('.cheat-menu-back-button');
  await sleep(300);
  await evaluate(`[...document.querySelectorAll('.cheat-menu-group-header')]
    .filter((e) => e.textContent.startsWith('▸')).forEach((e) => e.click())`);
  await sleep(300);

  for (const [name, setup] of Object.entries(shots)) {
    if (only && !only.includes(name)) continue;
    await setup();
    await sleep(400);
    await capture(name);
  }
}

const chromeExited = () =>
  chrome.exitCode !== null || chrome.signalCode !== null;

let shuttingDown = null;
function shutdown() {
  shuttingDown ??= (async () => {
    if (!chromeError && !chromeExited()) {
      const exited = new Promise((done) => chrome.once('exit', done));
      if (socket?.readyState === WebSocket.OPEN) {
        send('Browser.close').catch(() => {});
      } else {
        chrome.kill();
      }
      await Promise.race([exited, sleep(5000)]);
      if (!chromeExited()) chrome.kill();
    }
    // Chrome keeps the profile locked until its last process is gone
    rmSync(profile, {
      recursive: true,
      force: true,
      maxRetries: 10,
      retryDelay: 500,
    });
  })();
  return shuttingDown;
}

process.on('SIGINT', () => void shutdown().then(() => process.exit(130)));

let exitCode = 0;
try {
  await main();
} catch (e) {
  console.error(`✗ ${e.message}`);
  exitCode = 1;
} finally {
  await shutdown();
}
process.exit(exitCode);
