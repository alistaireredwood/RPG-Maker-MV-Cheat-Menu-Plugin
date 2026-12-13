import { expect, test } from './harness/test.js';

const enemyHp = (game) =>
  game.run(() =>
    $gameTroop.members().map((enemy) => {
      if (enemy.hp === enemy.mhp) return 'full';
      if (enemy.hp === Math.floor(enemy.mhp / 2)) return 'half';
      return enemy.hp;
    }),
  );

test('enemy HP changes in a battle, 0 wins it', async ({ game }) => {
  await game.startBattle();
  await game.openMenu('Enemy HP');
  await game.press('Enemy Half HP');
  expect(await enemyHp(game)).toEqual(['half', 'half']);
  await game.press('Enemy HP to 1');
  expect(await enemyHp(game)).toEqual([1, 1]);
  await game.press('Enemy Full HP');
  expect(await enemyHp(game)).toEqual(['full', 'full']);

  await game.press('Enemy HP to 0');
  expect(await enemyHp(game)).toEqual([0, 0]);
  await game.finishBattle();
});

test('god mode protects an actor from an enemy attack', async ({ game }) => {
  await game.run(() => {
    $gameParty._actors = [1];
  });
  await game.startBattle();
  const hpAfterAttack = () =>
    game.run(() => {
      const actor = $gameActors.actor(1);
      const enemy = $gameTroop.members()[0];
      const action = new Game_Action(enemy);
      action.setAttack();
      action.executeDamage(actor, 10);
      return actor.mhp - actor.hp;
    });
  expect(await hpAfterAttack()).toBe(10);
  await game.openMenu('God Mode');
  await game.press('Status:');
  expect(await hpAfterAttack()).toBe(0);
});

test('save game refuses to save in a battle', async ({ game }) => {
  await game.startBattle();
  await game.openMenu('Save Game');
  await game.press('Save');
  expect(await game.text()).toContain('Unavailable in battle');
});
