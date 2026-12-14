import { defineConfig } from 'vite';

// The file name becomes the plugin name in plugins.js.
const PLUGIN_FILE = 'Cheat_Menu.example.js';

export default defineConfig({
  build: {
    target: 'chrome65',
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: 'src/index.ts',
      // a classic <script>: the IIFE keeps every top-level name out of window
      formats: ['iife'],
      name: 'CheatMenuExample',
      fileName: () => PLUGIN_FILE,
    },
  },
});
