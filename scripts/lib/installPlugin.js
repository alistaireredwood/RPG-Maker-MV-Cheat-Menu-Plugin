import { copyFileSync, existsSync, readdirSync, readFileSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const builtDir = resolve(root, 'release/www/js/plugins');

const ENABLED_ENTRY =
  /["']?name["']?\s*:\s*["']Cheat_Menu["']\s*,\s*["']?status["']?\s*:\s*true/;

/** Copies the built plugin into a game. */
export function installPlugin(gameDir) {
  if (!existsSync(resolve(builtDir, 'Cheat_Menu.js'))) {
    throw new Error('nothing is built yet, run pnpm build first');
  }
  // deployed MV games keep js/ in www/; MZ games and MV projects don't
  const jsDir = ['www/js', 'js']
    .map((dir) => resolve(gameDir, dir))
    .find((dir) => existsSync(resolve(dir, 'plugins.js')));
  if (!jsDir) throw new Error(`no js/plugins.js in ${gameDir}`);

  const pluginsDir = resolve(jsDir, 'plugins');
  const files = readdirSync(builtDir);
  for (const file of files) {
    copyFileSync(resolve(builtDir, file), resolve(pluginsDir, file));
  }
  const pluginsFile = resolve(jsDir, 'plugins.js');
  return {
    files,
    pluginsDir,
    pluginsFile,
    isEnabled: ENABLED_ENTRY.test(readFileSync(pluginsFile, 'utf8')),
  };
}
