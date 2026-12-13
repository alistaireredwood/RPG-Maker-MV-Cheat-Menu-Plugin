import { expect, test } from './harness/test.js';

test('gold: keys add the chosen amount, typing sets the exact value', async ({
  game,
}) => {
  const gold = () => game.run(() => $gameParty.gold());
  await game.run(() => $gameParty.gainGold(500 - $gameParty.gold()));
  await game.openMenu('Gold');
  await game.key('5'); // amount 1 -> 10
  await game.key('7');
  expect(await gold()).toBe(510);
  await game.key('6');
  expect(await gold()).toBe(500);

  await game.type('input', '1234', { index: 1, enter: true });
  expect(await gold()).toBe(1234);
});

test('items: markup in a name is shown as text, a key gives the item', async ({
  game,
}) => {
  const name = '<b>Bold</b> & "Quoted"';
  await game.run((name) => {
    $dataItems[1].name = name;
  }, name);
  await game.openMenu('Items');
  expect(await game.selectors()).toContain(name);

  const count = () => game.run(() => $gameParty.numItems($dataItems[1]));
  const before = await count();
  await game.key('9');
  expect(await count()).toBe(before + 1);
});
