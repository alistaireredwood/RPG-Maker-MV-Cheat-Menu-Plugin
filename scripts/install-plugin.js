import { installPlugin } from './lib/installPlugin.js';

function fail(message) {
  console.error(`✗ ${message}`);
  process.exit(1);
}

const gameDir = process.argv[2] ?? process.env.CHEAT_MENU_TEST_GAME;
if (!gameDir) {
  fail('pass a game folder or set CHEAT_MENU_TEST_GAME');
}

try {
  const { files, pluginsDir, pluginsFile, isEnabled } = installPlugin(gameDir);
  for (const file of files) console.log(`✓ ${file}`);
  console.log(`installed in ${pluginsDir}`);
  if (!isEnabled) {
    console.warn(
      `⚠ the game will not load the plugin: no enabled Cheat_Menu entry in ${pluginsFile}; run the patcher or turn it on in the Plugin Manager`,
    );
  }
} catch (e) {
  fail(e.message);
}
