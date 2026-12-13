import { expect, test } from './harness/test.js';

test('switches: the toggle changes the game and is saved', async ({ game }) => {
  const value = () => game.run(() => $gameSwitches.value(1));
  await game.openMenu('Switches');
  const before = await value();
  await game.press('Status:');
  expect(await game.status('Status:')).toBe(String(!before));
  await game.saveAndLoad();
  expect(await value()).toBe(!before);
});

test('no clip switches walking through walls', async ({ game }) => {
  const isThrough = () => game.run(() => $gamePlayer.isThrough());
  await game.openMenu('No Clip');
  await game.press('Status:');
  expect(await isThrough()).toBe(true);
  await game.press('Status:');
  expect(await isThrough()).toBe(false);
});

test('teleport moves the player', async ({ game }) => {
  await game.openMenu('Teleport');
  await game.press('Teleport');
  await game.waitForMap();
  expect(
    await game.run(() => [$gameMap.mapId(), $gamePlayer.x, $gamePlayer.y]),
  ).toEqual([1, 0, 0]);
});

test('save game writes a save that loads', async ({ game }) => {
  await game.run(() => $gameVariables.setValue(1, 77));
  await game.openMenu('Save Game');
  await game.press('Save');
  await expect.poll(game.text).toContain('Saved to slot 1');
  const value = await game.run(async () => {
    $gameVariables.setValue(1, 0);
    await DataManager.loadGame(1);
    return $gameVariables.value(1);
  });
  expect(value).toBe(77);
});

test('evaluate runs a script and inserts a snippet', async ({ game }) => {
  await game.openMenu('Evaluate');
  await game.type('textarea', '$gameVariables.setValue(1, 42); 6 * 7');
  await game.press('Run (Ctrl+Enter)');
  expect(await game.run(() => $gameVariables.value(1))).toBe(42);
  expect(await game.text()).toContain('Result42');

  await game.run(() => {
    const { all, click } = window.cheatMenuTest;
    click(all('.cheat-menu-title-action')[0]);
  });
  await game.press('Gold +10000');
  const script = await game.run(
    () => document.querySelector('#cheat-menu textarea').value,
  );
  expect(script).toMatch(/6 \* 7\s+\$gameParty\.gainGold\(10000\)/);
});
