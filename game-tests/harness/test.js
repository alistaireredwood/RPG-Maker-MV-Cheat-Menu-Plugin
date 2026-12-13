import { relative, resolve } from 'path';
import { test as base, inject } from 'vitest';
import { describeErrors } from './boot.js';
import { openGamePage } from './gamePage.js';

export { describe, expect } from 'vitest';

const RESULTS_DIR = resolve(import.meta.dirname, '../../test-results');

/** `game` is a fresh new game; a test also fails on any error the game logs. */
export const test = base.extend({
  game: async ({ task, onTestFailed }, use) => {
    const page = await openGamePage(inject('pageUrl'), inject('saveDir'));
    onTestFailed(async () => {
      const name = `${inject('gameName')}-${task.name}`;
      const file = resolve(
        RESULTS_DIR,
        `${name.replace(/[^\w.-]+/g, '-')}.png`,
      );
      await page.screenshot(file);
      task.meta.screenshot = relative(process.cwd(), file);
    });
    await page.newGame();
    await use(page);
    if (page.errors.length > 0) {
      throw new Error(describeErrors(page.errors));
    }
  },
});
