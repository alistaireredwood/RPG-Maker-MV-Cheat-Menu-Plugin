import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
export const distributableDir = resolve(root, 'release/Cheat_Menu');
// vite.config.ts builds into the same folder
export const builtPluginsDir = resolve(distributableDir, 'plugins');
