import { expect, test } from './harness/test.js';

function findLayoutProblems() {
  const problems = [];
  const panel = document.getElementById('cheat-menu');
  if (panel.textContent.includes('Render failed')) problems.push('throws');
  const box = panel.getBoundingClientRect();
  if (
    box.left < 0 ||
    box.top < 0 ||
    box.right > window.innerWidth ||
    box.bottom > window.innerHeight
  ) {
    problems.push('leaves the window');
  }
  if (panel.scrollWidth > panel.clientWidth) problems.push('too wide');
  const keys = window.cheatMenuTest
    .all('.cheat-menu-key')
    .map((e) => e.textContent);
  const repeated = keys.filter((key, i) => keys.indexOf(key) !== i);
  if (repeated.length > 0) problems.push(`repeated keys: ${repeated}`);
  return problems;
}

test('every menu renders, fits the window and has unique keys', async ({
  game,
}) => {
  await game.openMenu();
  const names = await game.menuNames();
  expect(names.length).toBeGreaterThan(20);

  const problems = {};
  for (const name of names) {
    await game.openMenu(name);
    const found = await game.run(findLayoutProblems);
    if (found.length > 0) problems[name] = found;
  }
  expect(problems).toEqual({});
});

test('keys 2 and 3 switch menus, 1 closes', async ({ game }) => {
  await game.openMenu('Weapons');
  await game.key('3');
  expect(await game.text()).toMatch(/^Back *Armors/);
  await game.key('2');
  await game.key('2');
  expect(await game.text()).toMatch(/^Back *Items/);
  await game.key('1');
  expect(await game.isMenuOpen()).toBe(false);
});

test('the open menu comes back after a load', async ({ game }) => {
  await game.openMenu('Armors');
  await game.saveAndLoad();
  await game.key('1');
  expect(await game.text()).toMatch(/^Back *Armors/);
});

test('a save from a newer version keeps its cheat data', async ({ game }) => {
  const newer = { version: 99, core: {}, items: { selected: [3] } };
  await game.run((data) => {
    $gameSystem.CheatMenu = data;
  }, newer);
  await game.saveAndLoad();
  await game.openMenu('Armors');
  await game.saveAndLoad();
  expect(await game.run(() => $gameSystem.CheatMenu)).toEqual(newer);
});
