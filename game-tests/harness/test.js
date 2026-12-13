import { relative, resolve } from 'path';
import { test as base, inject } from 'vitest';
import { openGamePage } from './gamePage.js';

export { describe, expect } from 'vitest';

const RESULTS_DIR = resolve(import.meta.dirname, '../../test-results');

/** `game` is a fresh new game; a test also fails on any error the game logs. */
export const test = base.extend({
  game: async ({ task, onTestFailed }, use) => {
    const page = await openGamePage(inject('pageUrl'));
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
      // the stacks point into the minified plugin, so only the messages help
      const messages = page.errors.map((error) => error.split('\n')[0]);
      throw new Error(`the game logged: ${[...new Set(messages)].join('\n')}`);
    }
  },
});
