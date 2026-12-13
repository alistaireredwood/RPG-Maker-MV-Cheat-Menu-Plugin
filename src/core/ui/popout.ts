import {
  forceGameActive,
  releaseGameActive,
} from '@src/core/engine/gameActive.ts';
import { store } from '@src/core/store.ts';
import { getPanel, getStylesheetHref } from './dom.ts';
import { positionMenu } from './position.ts';
import { updateMenu } from './render.ts';

// Pop-out mode: moves the cheat menu overlay into a separate native NW.js
// window so it no longer covers the game screen. The window shares the game's
// JS context (new_instance: false), so every feature keeps working unchanged —
// only the overlay's host document differs.

const POPOUT_OPTIONS = {
  title: 'Cheat Menu',
  width: 380,
  height: 640,
  // the menu itself needs 320
  min_width: 340,
  min_height: 200,
  always_on_top: true,
  focus: true,
  new_instance: false,
};

let popoutWin: NWWindow | null = null;
let onPopupKeyDown: (event: KeyboardEvent) => void = () => {};

const isNwjs = () => typeof nw !== 'undefined' && !!nw?.Window?.open;

export const canPopout = isNwjs;

/** Document currently hosting the overlay — use it instead of the global `document`. */
export const getMenuDocument = (): Document =>
  store.isPoppedOut && popoutWin ? popoutWin.window.document : document;

export const getMenuWindow = (): Window =>
  getMenuDocument().defaultView ?? window;

// Attaching the panel scrolls it to the top, away from the button that keeps
// the focus.
export function scrollToFocused(): void {
  const active = getMenuDocument().activeElement;
  if (getPanel().contains(active)) active?.scrollIntoView({ block: 'nearest' });
}

// The NW.js of MV (0.29) never calls back for about:blank, and keeps a page
// opened from a non-HTML file in quirks mode, which breaks the font sizes.
let blankPageUrl: string | null = null;
const getBlankPageUrl = (): string =>
  (blankPageUrl ??= URL.createObjectURL(
    new Blob(['<!doctype html>'], { type: 'text/html' }),
  ));

const SETUP_MARK = '__cheatMenuPopoutReady';
const WATCH_INTERVAL_MS = 200;
const ATTACH_TIMEOUT_MS = 5000;

let watchTimer: ReturnType<typeof setInterval> | null = null;

const stopWatch = () => {
  if (watchTimer) clearInterval(watchTimer);
  watchTimer = null;
};

const setupPopoutDocument = (popupWindow: Window, doc: Document) => {
  doc.open();
  doc.write(
    '<!doctype html><html><head><meta charset="utf-8"></head>' +
      '<body class="cheat-menu-popout"></body></html>',
  );
  doc.close();

  doc.title = POPOUT_OPTIONS.title;

  const css = doc.createElement('link');
  css.rel = 'stylesheet';
  css.type = 'text/css';
  css.href = getStylesheetHref();
  css.addEventListener('load', scrollToFocused);
  doc.head.appendChild(css);

  popupWindow.addEventListener('keydown', (event) => onPopupKeyDown(event));

  (doc as unknown as Record<string, boolean>)[SETUP_MARK] = true;
  console.log(
    `[CheatMenu] Pop-out document ready (${doc.URL}, ${doc.readyState})`,
  );
};

const ensureAttached = (): boolean => {
  if (!popoutWin) return false;

  let popupWindow: Window | undefined;
  let doc: Document | undefined;
  try {
    popupWindow = popoutWin.window;
    doc = popupWindow?.document;
  } catch (e) {
    console.error('[CheatMenu] Cannot access pop-out document:', e);
    closePopout(true);
    return false;
  }
  if (!popupWindow || !doc) return false;

  if (!(doc as unknown as Record<string, boolean>)[SETUP_MARK]) {
    setupPopoutDocument(popupWindow, doc);
  }
  if (!doc.body) return false;

  const panel = getPanel();
  if (store.isOpen && panel.parentNode !== doc.body) {
    doc.body.appendChild(panel);
    updateMenu();
    scrollToFocused();
  }
  return true;
};

export function openPopout(): void {
  if (store.isPoppedOut) {
    popoutWin?.focus();
    return;
  }
  if (!isNwjs()) {
    console.warn(
      '[CheatMenu] Pop-out window requires NW.js — staying in overlay mode.',
    );
    return;
  }

  nw.Window.open(getBlankPageUrl(), POPOUT_OPTIONS, (win) => {
    popoutWin = win;
    store.isPoppedOut = true;
    forceGameActive();

    win.on('closed', () => {
      if (popoutWin === win) closePopout(false);
    });
    win.on('loaded', () => ensureAttached());

    let attachedOnce = false;
    const startedAt = Date.now();
    stopWatch();
    watchTimer = setInterval(() => {
      if (ensureAttached()) {
        attachedOnce = true;
      } else if (!attachedOnce && Date.now() - startedAt > ATTACH_TIMEOUT_MS) {
        console.error(
          '[CheatMenu] Pop-out window never became ready — docking back.',
        );
        closePopout(true);
      }
    }, WATCH_INTERVAL_MS);
    ensureAttached();
  });
}

export function closePopout(keepMenuOpen = false): void {
  const win = popoutWin;
  popoutWin = null;
  const wasPoppedOut = store.isPoppedOut;
  store.isPoppedOut = false;
  stopWatch();
  releaseGameActive();

  const panel = getPanel();
  panel.remove();
  try {
    win?.close(true);
  } catch {
    // window already gone
  }

  if (!wasPoppedOut) return;

  if (keepMenuOpen && store.isOpen) {
    document.body.appendChild(panel);
    updateMenu();
    scrollToFocused();
  } else {
    store.isOpen = false;
    positionMenu();
  }
}

export function togglePopout(): void {
  if (store.isPoppedOut) {
    closePopout(true);
  } else if (isNwjs()) {
    getPanel().remove();
    openPopout();
  } else {
    openPopout();
    return;
  }
  SoundManager.playSystemSound(0);
}

export function installPopout(options: {
  onKeyDown: (event: KeyboardEvent) => void;
}): void {
  onPopupKeyDown = options.onKeyDown;
  window.addEventListener('beforeunload', () => closePopout());
}
