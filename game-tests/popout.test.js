import { expect, test } from './harness/test.js';

const isPoppedOut = (game) =>
  game.run(() => {
    const panel = window.cheatMenuTest.panel();
    return panel.isConnected && panel.ownerDocument !== document;
  });

async function popOut(game, skip) {
  const isNwjs = await game.run(() => typeof nw !== 'undefined');
  if (!isNwjs) skip('the pop-out window needs NW.js');
  await game.openMenu('Gold');
  await game.key('F7');
  await expect.poll(() => isPoppedOut(game), { timeout: 10_000 }).toBe(true);
}

test('the menu works in its own window and docks back', async ({
  game,
  skip,
}) => {
  await popOut(game, skip);
  expect(await game.text()).toMatch(/^Back *Gold/);

  const gold = await game.run(() => $gameParty.gold());
  await game.key('7');
  expect(await game.run(() => $gameParty.gold())).toBe(gold + 1);
  expect(await game.selectors()).toContain(String(gold + 1));

  const frame = await game.run(() => Graphics.frameCount);
  await expect
    .poll(() => game.run(() => Graphics.frameCount))
    .toBeGreaterThan(frame);

  await game.key('F7');
  await expect.poll(() => isPoppedOut(game)).toBe(false);
  expect(await game.isMenuOpen()).toBe(true);
  expect(await game.text()).toMatch(/^Back *Gold/);
});

test('closing the window closes the menu, 1 opens it in the game', async ({
  game,
  skip,
}) => {
  await popOut(game, skip);
  await game.run(() =>
    window.cheatMenuTest.panel().ownerDocument.defaultView.close(),
  );
  await expect.poll(game.isMenuOpen).toBe(false);
  await game.key('1');
  expect(await game.isMenuOpen()).toBe(true);
  expect(await isPoppedOut(game)).toBe(false);
});
