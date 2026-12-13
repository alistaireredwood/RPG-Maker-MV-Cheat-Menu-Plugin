import { expect, test } from './harness/test.js';

const VALUE_FIELD = { index: 2, enter: true };

async function openVariables(game) {
  await game.run(() => {
    $dataSystem.variables = ['', 'Test number', 'Test text', 'Test list', ''];
    $gameVariables.setValue(1, 5);
    $gameVariables.setValue(2, 'abc');
    $gameVariables.setValue(3, [1, 2]);
  });
  await game.openMenu('Variables');
}

const value = (game, id) => game.run((id) => $gameVariables.value(id), id);

// the last row above Favourites with a name in it
const shownName = async (game) => (await game.selectors())[1];

test('a typed value keeps its type and is saved', async ({ game }) => {
  await openVariables(game);
  await game.type('input', '42', VALUE_FIELD);
  expect(await value(game, 1)).toBe(42);
  await game.key('9');
  expect(await value(game, 1)).toBe(43);
  await game.type('input', 'some text', VALUE_FIELD);
  expect(await value(game, 1)).toBe('some text');

  await game.saveAndLoad();
  expect(await value(game, 1)).toBe('some text');
});

test('arrows walk the named variables, a list is read-only', async ({
  game,
}) => {
  await openVariables(game);
  expect(await game.text()).toContain('1/3');
  await game.key('7');
  await game.key('7');
  expect(await shownName(game)).toBe('Test list');
  expect(await game.selectors()).toContain('[Array]');
  await game.key('9');
  expect(await value(game, 3)).toEqual([1, 2]);
});

test('filters by type, range and unnamed', async ({ game }) => {
  await openVariables(game);
  await game.press('Filters');
  await game.press('Text');
  await game.press('Apply');
  expect(await shownName(game)).toBe('Test text');
  expect(await game.text()).toContain('1/1');

  await game.press('Filters');
  await game.press('Reset');
  expect(await game.text()).toContain('/3');

  await game.press('Filters');
  await game.type('input', '5');
  await game.press('Apply');
  expect(await shownName(game)).toBe('Test number');
  expect(await game.text()).toContain('1/1');

  await game.press('Filters');
  await game.press('Reset');
  await game.press('Filters');
  await game.press('Show unnamed');
  await game.press('Apply');
  expect(await game.text()).toContain('/4');
});

test('a new name is only a label and outlives a new game', async ({ game }) => {
  await openVariables(game);
  await game.press('Rename variables');
  try {
    await game.type('input', 'My <i>name</i>', VALUE_FIELD);
    await game.press('Stop renaming');
    expect(await shownName(game)).toBe('My <i>name</i>');
    expect(await game.run(() => $dataSystem.variables[1])).toBe('Test number');

    await game.newGame();
    await openVariables(game);
    expect(await shownName(game)).toBe('My <i>name</i>');
  } finally {
    // names are kept per game, so they would reach the next tests
    await openVariables(game);
    if ((await game.text()).includes('Reset all names')) {
      await game.press('Stop renaming');
    }
    await game.press('Rename variables');
    await game.press('Reset all names');
    await game.press('Stop renaming');
  }
  expect(await shownName(game)).toBe('Test number');
});
