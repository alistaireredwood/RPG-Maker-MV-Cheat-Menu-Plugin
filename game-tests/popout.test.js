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

test('the menu looks the same in its own window', async ({ game, skip }) => {
  const rowStyle = () =>
    game.run(() => {
      const row = window.cheatMenuTest.all('.cheat-menu-cheat-row td')[0];
      const { fontSize, fontFamily, color } =
        row.ownerDocument.defaultView.getComputedStyle(row);
      return { fontSize, fontFamily, color };
    });
  await game.openMenu('States');
  const docked = await rowStyle();
  await popOut(game, skip);
  await game.openMenu('States');
  // the stylesheet of the new window loads on its own
  await expect.poll(rowStyle).toEqual(docked);
  expect(
    await game.run(() => {
      const { body } = window.cheatMenuTest.panel().ownerDocument;
      return body.scrollWidth <= body.clientWidth;
    }),
  ).toBe(true);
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
