import { defineConfig } from 'vitest/config';
import { findGames } from './game-tests/harness/games.js';

export default defineConfig({
  test: {
    reporters: ['./game-tests/harness/reporter.js'],
    projects: findGames(import.meta.dirname).map(({ dir, name }) => ({
      test: {
        name,
        include: ['game-tests/**/*.test.js'],
        environment: 'node',
        globalSetup: './game-tests/harness/globalSetup.js',
        provide: { gameDir: dir, gameName: name },
        // every file drives the same game window
        fileParallelism: false,
        testTimeout: 30_000,
        hookTimeout: 60_000,
      },
    })),
  },
});
