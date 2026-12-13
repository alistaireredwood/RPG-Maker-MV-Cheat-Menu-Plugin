import { expect, test } from './harness/test.js';

// answers the system file dialog, which nobody could click here
const importFile = async (game, content) => {
  await game.run((content) => {
    const { click } = HTMLInputElement.prototype;
    HTMLInputElement.prototype.click = function () {
      HTMLInputElement.prototype.click = click;
      const transfer = new DataTransfer();
      transfer.items.add(new File([content], 'names.json'));
      this.files = transfer.files;
      this.dispatchEvent(new Event('change'));
    };
  }, content);
  await game.press('Import file…');
};

const firstLabel = async (game, menu, row) => {
  await game.openMenu(menu);
  return (await game.selectors())[row];
};

async function openDictionary(game) {
  await game.run(() => {
    $dataSystem.variables = ['', ''];
    $dataSystem.switches = ['', 'Test switch'];
  });
  await game.openMenu('Dictionary');
}

test('an imported dictionary names variables and switches', async ({
  game,
}) => {
  await openDictionary(game);
  try {
    await importFile(
      game,
      JSON.stringify({
        format: 1,
        variables: { byId: { 1: 'Filled in' } },
        switches: { byName: { 'Test switch': 'Translated' } },
      }),
    );
    await expect.poll(game.text).toContain('Imported: names.json: 2 names');
    expect(await firstLabel(game, 'Variables', 1)).toBe('Filled in');
    expect(await firstLabel(game, 'Switches', 0)).toBe('Translated');
    expect(await game.run(() => $dataSystem.switches[1])).toBe('Test switch');
  } finally {
    // the import is kept per game, so it would reach the next tests
    await game.openMenu('Dictionary');
    if ((await game.text()).includes('Remove imported')) {
      await game.press('Remove imported');
    }
  }
  expect(await firstLabel(game, 'Switches', 0)).toBe('Test switch');
});

test('a broken file is refused', async ({ game }) => {
  await openDictionary(game);
  await importFile(game, '{ "format": 1, ');
  await expect.poll(game.text).toContain('names.json: not valid JSON');
  expect(await game.text()).not.toContain('Remove imported');
});

test('copy puts every name on the clipboard', async ({ game, skip }) => {
  const isNwjs = await game.run(() => typeof nw !== 'undefined');
  if (!isNwjs) skip('the clipboard is captured only in NW.js');
  await openDictionary(game);
  // captured, so the clipboard of whoever runs the tests stays as it was
  const copied = await game.run(() => {
    const { Clipboard } = require('nw.gui');
    const { get } = Clipboard;
    let text = null;
    Clipboard.get = () => ({
      set(data) {
        text = data;
      },
    });
    const { all, click, withoutKeys } = window.cheatMenuTest;
    click(
      all('.cheat-menu-row-button').find(
        (b) => withoutKeys(b) === 'Copy all names',
      ),
    );
    Clipboard.get = get;
    return text;
  });
  expect(JSON.parse(copied).switches.byId).toEqual({ 1: 'Test switch' });
});
