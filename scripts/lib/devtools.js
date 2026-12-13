import { spawn } from 'child_process';
import { mkdtempSync, readFileSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { clearTimeout, setTimeout } from 'timers';
import { setTimeout as sleep } from 'timers/promises';
import { fileURLToPath, URL } from 'url';

const SEND_TIMEOUT_MS = 60_000;
const CONNECTION_LOST = 'the connection to the browser is closed';

export async function waitFor(what, check, timeoutMs = 60_000) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const result = await check();
    if (result) return result;
    await sleep(50);
  }
  throw new Error(`timed out waiting for ${what}`);
}

/** A DevTools protocol client for one page. */
export async function connect(url) {
  const socket = new WebSocket(url);
  let lastId = 0;
  const pending = new Map();
  const listeners = [];

  await new Promise((done, failed) => {
    socket.addEventListener('open', done);
    socket.addEventListener('error', () =>
      failed(new Error(`cannot connect to ${url}`)),
    );
  });
  socket.addEventListener('close', () => {
    for (const { method, failed } of pending.values()) {
      failed(new Error(`${method}: ${CONNECTION_LOST}`));
    }
    pending.clear();
  });
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    if (message.id) {
      pending.get(message.id)?.settle(message);
    } else {
      listeners.forEach((listener) => listener(message));
    }
  });

  async function send(method, params = {}) {
    if (socket.readyState !== WebSocket.OPEN) {
      throw new Error(`${method}: ${CONNECTION_LOST}`);
    }
    const id = ++lastId;
    let timer;
    try {
      return await new Promise((done, failed) => {
        timer = setTimeout(
          () => failed(new Error(`${method}: no answer from the browser`)),
          SEND_TIMEOUT_MS,
        );
        const settle = ({ result, error }) =>
          error
            ? failed(new Error(`${method}: ${error.message}`))
            : done(result);
        pending.set(id, { method, failed, settle });
        socket.send(JSON.stringify({ id, method, params }));
      });
    } finally {
      clearTimeout(timer);
      pending.delete(id);
    }
  }

  // For event listeners: nothing awaits them, and an unhandled rejection would
  // end the process before the browser is closed and its profile removed.
  const sendFromListener = (method, params) =>
    void send(method, params).catch((e) => console.error(`✗ ${e.message}`));

  async function evaluate(expression) {
    const { result, exceptionDetails } = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) {
      throw new Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text,
      );
    }
    return result.value;
  }

  return {
    send,
    sendFromListener,
    evaluate,
    call: (fn, ...args) => evaluate(`(${fn})(...${JSON.stringify(args)})`),
    listen: (listener) => void listeners.push(listener),
    isOpen: () => socket.readyState === WebSocket.OPEN,
    close: () => socket.close(),
  };
}

const HIDDEN_DESKTOP = fileURLToPath(
  new URL('hiddenDesktop.ps1', import.meta.url),
);

function spawnHidden(command) {
  const commandLine = command.map((part) => `"${part}"`).join(' ');
  return spawn(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-ExecutionPolicy',
      'Bypass',
      '-File',
      HIDDEN_DESKTOP,
      Buffer.from(commandLine).toString('base64'),
    ],
    { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true },
  );
}

/**
 * Starts Chrome or NW.js with a temporary profile. `hidden` keeps its windows
 * off the screen (Windows only).
 */
export function launch(executable, args, { hidden = false } = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'cheat-menu-browser-'));
  const command = [
    executable,
    '--mute-audio',
    '--remote-debugging-port=0',
    `--user-data-dir=${profile}`,
    ...args,
  ];
  const browser =
    hidden && process.platform === 'win32'
      ? spawnHidden(command)
      : spawn(command[0], command.slice(1), { stdio: 'ignore' });
  let launchError = null;
  browser.once('error', (e) => (launchError = e));
  const hasExited = () =>
    browser.exitCode !== null || browser.signalCode !== null;

  const pageUrl = () =>
    waitFor('the browser', async () => {
      if (launchError) throw launchError;
      try {
        const portFile = join(profile, 'DevToolsActivePort');
        const port = readFileSync(portFile, 'utf8').split('\n')[0];
        const response = await fetch(`http://127.0.0.1:${port}/json`);
        const targets = await response.json();
        // the game window is an "app" in the NW.js of MV
        return targets.find((t) => t.type === 'page' || t.type === 'app')
          ?.webSocketDebuggerUrl;
      } catch {
        return null;
      }
    });

  let closing = null;
  function close(client) {
    closing ??= (async () => {
      if (!launchError && !hasExited()) {
        const exited = new Promise((done) => browser.once('exit', done));
        if (client?.isOpen()) client.send('Browser.close').catch(() => {});
        else browser.kill();
        await Promise.race([exited, sleep(5000)]);
        if (!hasExited()) browser.kill();
      }
      // the profile stays locked until the last browser process is gone
      rmSync(profile, {
        recursive: true,
        force: true,
        maxRetries: 10,
        retryDelay: 500,
      });
    })();
    return closing;
  }

  return { pageUrl, close };
}
