const STYLESHEET_URL = 'js/plugins/Cheat_Menu.css';
const INDICATOR_ID = 'cheat-menu-indicator';

let panel: HTMLDivElement | null = null;
let overlay: HTMLTableElement | null = null;
let stylesheet: HTMLLinkElement | null = null;

/** The box on screen. It scrolls, which the table inside it can't do itself. */
export function getPanel(): HTMLDivElement {
  if (!panel) {
    panel = document.createElement('div');
    panel.id = 'cheat-menu';
    panel.appendChild(getOverlay());
    // clicks inside the menu must not reach the game (e.g. touch-to-move),
    // nor the wheel: the game cancels it, which would block scrolling
    for (const type of ['mousedown', 'wheel']) {
      panel.addEventListener(type, (event) => event.stopPropagation(), {
        passive: true,
      });
    }
  }
  return panel;
}

/** The table the widgets add their rows to. */
export function getOverlay(): HTMLTableElement {
  overlay ??= document.createElement('table');
  return overlay;
}

export function insertSectionStartRow(className: string): HTMLTableRowElement {
  const rows = getOverlay().rows;
  const previous = rows[rows.length - 1];
  if (
    previous &&
    !previous.classList.contains('cheat-menu-nav-row') &&
    !previous.classList.contains('cheat-menu-search-row')
  ) {
    previous.classList.add('cheat-menu-section-end');
  }
  const row = getOverlay().insertRow();
  row.className = className;
  return row;
}

export function installStylesheet(): void {
  if (stylesheet) return;
  stylesheet = document.createElement('link');
  stylesheet.type = 'text/css';
  stylesheet.rel = 'stylesheet';
  stylesheet.href = STYLESHEET_URL;
  document.head.appendChild(stylesheet);
}

/** Absolute stylesheet URL — usable from documents with another base URL. */
export const getStylesheetHref = (): string =>
  stylesheet?.href ?? STYLESHEET_URL;

/** The small "[1]" hint shown in the game window while the menu is closed. */
export function installIndicator(): void {
  if (document.getElementById(INDICATOR_ID)) return;
  const indicator = document.createElement('div');
  indicator.id = INDICATOR_ID;
  document.body.appendChild(indicator);
}

export const getIndicator = (): HTMLElement | null =>
  document.getElementById(INDICATOR_ID);
