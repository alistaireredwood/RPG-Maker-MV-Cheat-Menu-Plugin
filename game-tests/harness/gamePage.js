import { mkdirSync, writeFileSync } from 'fs';
import { dirname } from 'path';
import { connect, waitFor } from '../../scripts/lib/devtools.js';

// Functions passed to call() / run() execute inside the game, in Chromium 65
// for MV: no `?.`, `??` or newer built-ins there.

const DATABASE = ['$dataActors', '$dataItems', '$dataStates', '$dataSystem'];

function installPageHelpers() {
  const all = (selector) => [...document.querySelectorAll(selector)];
  const withoutKeys = (element) => {
    const copy = element.cloneNode(true);
    copy
      .querySelectorAll('.cheat-menu-key, .scroll-selector-buttons')
      .forEach((e) => e.remove());
    return copy.textContent.trim();
  };
  const click = (element) => {
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    element.click();
  };
  window.cheatMenuTest = { all, withoutKeys, click, database: {} };
}

/** Drives the plugin in a running game, the way a player would. */
export async function openGamePage(url) {
  const { send, listen, call, evaluate } = await connect(url);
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
  // enabling replays what earlier tests logged
  errors.length = 0;
  if (!(await evaluate('!!window.cheatMenuTest'))) {
    await call(installPageHelpers);
  }

  const waitForMap = () =>
    waitFor(
      'the map',
      () =>
        evaluate(`!SceneManager.isSceneChanging() &&
          SceneManager._scene.constructor.name === 'Scene_Map' &&
          SceneManager._scene.isActive() &&
          !$gamePlayer.isTransferring()`),
      15_000,
    );

  const isMenuOpen = () => evaluate(`!!document.getElementById('cheat-menu')`);

  const key = (name) =>
    call((key) => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true }),
      );
    }, name);

  async function closeMenu() {
    if (await isMenuOpen()) await key('1');
  }

  return {
    errors,
    key,
    isMenuOpen,
    waitForMap,
    /** Runs a function inside the game; it sees only its arguments. */
    run: call,

    /** A new game on its first map, with the original database. */
    async newGame() {
      await closeMenu();
      await call((names) => {
        const { database } = window.cheatMenuTest;
        for (const name of names) {
          if (database[name]) window[name] = JSON.parse(database[name]);
          else database[name] = JSON.stringify(window[name]);
        }
        DataManager.setupNewGame();
        SceneManager.goto(Scene_Map);
      }, DATABASE);
      await waitForMap();
    },

    /** A real save and load, up to the map; the cheat menu stays closed. */
    async saveAndLoad() {
      await closeMenu();
      await call(async () => {
        $gameSystem.onBeforeSave();
        // MV returns false on a failure, MZ rejects
        if ((await DataManager.saveGame(1)) === false) throw Error('not saved');
        if ((await DataManager.loadGame(1)) === false) {
          throw Error('not loaded');
        }
        SceneManager.goto(Scene_Map);
      });
      await waitForMap();
    },

    /** Without a name: the main menu, with every group expanded. */
    async openMenu(name = null) {
      if (!(await isMenuOpen())) await key('1');
      await call((name) => {
        const { all, click } = window.cheatMenuTest;
        all('.cheat-menu-back-button').forEach(click);
        let collapsed;
        const findCollapsed = () =>
          all('.cheat-menu-group-header').find((h) => h.title === 'Expand');
        while ((collapsed = findCollapsed())) collapsed.click();
        if (name === null) return;
        const button = all('.cheat-menu-grid-button').find(
          (b) => b.textContent === name,
        );
        if (!button) throw Error(`no "${name}" button in the main menu`);
        button.click();
      }, name);
    },

    menuNames: () =>
      call(() =>
        window.cheatMenuTest
          .all('.cheat-menu-grid-button')
          .map((b) => b.textContent),
      ),

    text: () => call(() => document.getElementById('cheat-menu').textContent),

    /** What the "← value →" rows show. */
    selectors: () =>
      call(() => {
        const { all, withoutKeys } = window.cheatMenuTest;
        return all('.scroll-selector-row').map((row) => {
          const input = row.querySelector('input');
          return input ? input.value : withoutKeys(row);
        });
      }),

    /** The button text of a "label  [button]" row. */
    status: (label) =>
      call((label) => {
        const { all, withoutKeys } = window.cheatMenuTest;
        const row = all('.cheat-menu-cheat-row').find(
          (r) => r.cells[0].textContent === label,
        );
        if (!row) throw Error(`no "${label}" row`);
        return withoutKeys(row.querySelector('.cheat-menu-status'));
      }, label),

    /** Presses the button of a "label  [button]" row, or a button by its text. */
    press: (label) =>
      call((label) => {
        const { all, click, withoutKeys } = window.cheatMenuTest;
        const row = all('.cheat-menu-cheat-row').find(
          (r) => r.cells[0].textContent === label,
        );
        const target = row
          ? row.querySelector('.cheat-menu-buttons')
          : all('.cheat-menu-row-button').find((b) => withoutKeys(b) === label);
        if (!target) throw Error(`nothing to press called "${label}"`);
        click(target);
      }, label),

    /** Types into the nth matching field; `enter` commits it. */
    type: (selector, text, { index = 0, enter = false } = {}) =>
      call(
        (selector, text, index, enter) => {
          const field = window.cheatMenuTest.all(`#cheat-menu ${selector}`)[
            index
          ];
          if (!field) throw Error(`no ${selector} in the menu`);
          field.focus();
          field.value = text;
          field.dispatchEvent(new Event('input', { bubbles: true }));
          if (!enter) return;
          field.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
          );
        },
        selector,
        text,
        index,
        enter,
      ),

    async screenshot(file) {
      const { data } = await send('Page.captureScreenshot', { format: 'png' });
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, Buffer.from(data, 'base64'));
    },
  };
}
