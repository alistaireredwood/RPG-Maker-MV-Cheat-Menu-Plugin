import { copyFileSync, existsSync, readdirSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const builtDir = resolve(root, 'release/www/js/plugins');

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const gameDir = process.argv[2] ?? process.env.CHEAT_MENU_TEST_GAME;
if (!gameDir) {
  fail('pass a game folder or set CHEAT_MENU_TEST_GAME');
}
if (!existsSync(resolve(builtDir, 'Cheat_Menu.js'))) {
  fail('nothing is built yet, run pnpm build first');
}

// deployed MV games keep js/ in www/; MZ games and MV projects don't
const jsDir = ['www/js', 'js']
  .map((dir) => resolve(gameDir, dir))
  .find((dir) => existsSync(resolve(dir, 'plugins.js')));
if (!jsDir) fail(`no js/plugins.js in ${gameDir}`);

for (const file of readdirSync(builtDir)) {
  copyFileSync(resolve(builtDir, file), resolve(jsDir, 'plugins', file));
  console.log(`✓ ${file}`);
}
console.log(`installed in ${resolve(jsDir, 'plugins')}`);
