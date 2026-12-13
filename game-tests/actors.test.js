import { describe, expect, test } from './harness/test.js';

const changeHp = (game) =>
  game.run(() => {
    $gameActors.actor(1).gainHp(-1);
    $gameActors.actor(1).refresh();
  });

describe('a state the actor resists', () => {
  const STATE = 'Halves ATK';

  async function forceState(game) {
    await game.run((name) => {
      const RESIST = 14;
      const PARAM_RATE = 21;
      const ATK = 2;
      // state 1 is Knockout, which refresh() adds and removes by itself
      Object.assign($dataStates[2], {
        name,
        restriction: 0,
        traits: [{ code: PARAM_RATE, dataId: ATK, value: 0.5 }],
      });
      $dataActors[1].traits.push({ code: RESIST, dataId: 2, value: 1 });
      $gameParty._actors = [1];
    }, STATE);
    await game.openMenu('States');
    await game.type('.cheat-menu-search-input', STATE.toLowerCase());
    expect(await game.status('Status:')).toBe('false');
    await game.press('Status:');
    expect(await game.status('Status:')).toBe('true');
  }

  const isForced = (game) =>
    game.run(() => $gameActors.actor(1).isStateAffected(2));

  test('stays until it is switched off', async ({ game }) => {
    await forceState(game);
    await changeHp(game);
    expect(await isForced(game)).toBe(true);

    await game.press('Status:');
    expect(await isForced(game)).toBe(false);
    expect(await game.run(() => $gameActors.actor(1).isStateResist(2))).toBe(
      true,
    );
  });

  test('survives loads without opening the menu', async ({ game }) => {
    await forceState(game);
    for (let i = 0; i < 2; i++) {
      await game.saveAndLoad();
      await changeHp(game);
      expect(await isForced(game)).toBe(true);
    }
  });

  test('counts in the equip preview', async ({ game }) => {
    await forceState(game);
    const atk = await game.run(() => {
      const actor = $gameActors.actor(1);
      let preview;
      const list = Object.create(Window_EquipItem.prototype);
      Object.assign(list, {
        _actor: actor,
        _slotId: 0,
        item: () => actor.equips()[0],
        setHelpWindowItem() {},
        _statusWindow: {
          setTempActor(copy) {
            preview = copy;
          },
        },
      });
      list.updateHelp();
      return { real: actor.atk, preview: preview.atk };
    });
    expect(atk.preview).toBe(atk.real);
  });
});

test('god mode keeps HP full, also after a load', async ({ game }) => {
  const hpAfterHit = () =>
    game.run(() => {
      const actor = $gameActors.actor(1);
      actor.gainHp(-5);
      return actor.hp === actor.mhp ? 'full' : 'lost';
    });
  await game.run(() => {
    $gameParty._actors = [1];
  });
  await game.openMenu('God Mode');
  await game.press('Status:');
  expect(await hpAfterHit()).toBe('full');

  await game.saveAndLoad();
  await game.openMenu('God Mode');
  expect(await game.status('Status:')).toBe('true');
  expect(await hpAfterHit()).toBe('full');
  await game.press('Status:');
  expect(await hpAfterHit()).toBe('lost');
});
