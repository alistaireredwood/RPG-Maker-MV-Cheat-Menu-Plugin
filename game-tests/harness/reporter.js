import { relative } from 'path';

const MAX_MESSAGE_LINES = 6;
const MAX_LINE_LENGTH = 200;

const shorten = (message) =>
  message
    .split('\n')
    .filter((line) => line.trim())
    .slice(0, MAX_MESSAGE_LINES)
    .map((line) => line.slice(0, MAX_LINE_LENGTH))
    .join('\n    ');

function describeError(error) {
  const frame = error.stacks?.find(({ file }) => file.endsWith('.test.js'));
  const place = frame
    ? `${relative(process.cwd(), frame.file)}:${frame.line}`.replace(/\\/g, '/')
    : '';
  const message = error.message.replace(' // Object.is equality', '');
  return [place, shorten(message)].filter(Boolean).join('\n    ');
}

/**
 * Short on purpose: the output is read by AI agents too, and every line costs
 * tokens. The same failure in several games is printed once. For the full
 * report run with --reporter=default.
 */
export default class CompactReporter {
  onInit() {
    this.startedAt = Date.now();
  }

  onTestRunEnd(modules, unhandledErrors) {
    const failures = new Map();
    const add = (text, game, screenshot) => {
      const failure = failures.get(text) ?? { games: [], screenshots: [] };
      failure.games.push(game);
      if (screenshot) failure.screenshots.push(screenshot);
      failures.set(text, failure);
    };

    const skipped = new Map();
    let passed = 0;
    let failed = 0;
    for (const module of modules) {
      const game = module.project.name;
      for (const error of module.errors()) add(describeError(error), game);
      for (const test of module.children.allTests()) {
        const { state, errors, note } = test.result();
        if (state === 'passed') passed++;
        // without a note it was only filtered out (-t)
        if (state === 'skipped' && note) {
          const key = `[${game}] ${note}`;
          skipped.set(key, (skipped.get(key) ?? 0) + 1);
        }
        if (state !== 'failed') continue;
        failed++;
        add(
          // a failed fixture is reported once per hook
          [test.fullName, ...new Set(errors.map(describeError))].join('\n  '),
          game,
          test.meta().screenshot,
        );
      }
    }
    for (const error of unhandledErrors) add(describeError(error), 'run');

    for (const [text, { games, screenshots }] of failures) {
      console.log(`✗ [${games.join(', ')}] ${text}`);
      if (screenshots.length > 0) console.log(`  ${screenshots[0]}`);
    }
    for (const [reason, count] of skipped) {
      console.log(`- ${count} skipped ${reason}`);
    }
    if (passed + failed === 0 && failures.size === 0) {
      console.log('✗ no test ran');
      return;
    }
    const games = new Set(modules.map((module) => module.project.name));
    const seconds = Math.round((Date.now() - this.startedAt) / 1000);
    console.log(
      `${failures.size > 0 ? '✗' : '✓'} ${passed} passed, ${failed} failed in ${[...games].join(', ')} (${seconds} s)`,
    );
  }
}
