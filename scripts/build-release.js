import { execSync } from 'child_process';
import { resolve } from 'path';
import { distributableDir, root } from './lib/paths.js';

const exeName = process.platform === 'win32' ? 'patcher.exe' : 'patcher';
const outPath = resolve(distributableDir, exeName).replace(/\\/g, '/');
execSync(`go build -o "${outPath}" .`, {
  cwd: resolve(root, 'patcher'),
  stdio: 'inherit',
});
console.log(`✓ ${exeName}`);
