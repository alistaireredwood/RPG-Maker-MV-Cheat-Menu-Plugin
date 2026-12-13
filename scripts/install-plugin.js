import { copyFileSync, existsSync, readdirSync, readFileSync } from 'fs';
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

const enabledEntry =
  /["']?name["']?\s*:\s*["']Cheat_Menu["']\s*,\s*["']?status["']?\s*:\s*true/;
const pluginsFile = resolve(jsDir, 'plugins.js');
if (!enabledEntry.test(readFileSync(pluginsFile, 'utf8'))) {
  console.warn(
    `⚠ the game will not load the plugin: no enabled Cheat_Menu entry in ${pluginsFile}; run the patcher or turn it on in the Plugin Manager`,
  );
}
