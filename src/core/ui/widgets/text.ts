import { getOverlay, insertSectionStartRow } from '@src/core/ui/dom.ts';

export type TitleAction = {
  /** SVG markup, e.g. from `core/ui/icons.ts` */
  icon: string;
  /** tooltip */
  title: string;
  /** highlighted, e.g. while a filter is applied */
  active?: boolean;
  onClick: () => void;
};

export type TitleOptions = {
  actions?: readonly TitleAction[];
  /** makes the title a ▸/▾ toggle for the rows the menu draws under it */
  collapse?: { collapsed: boolean; onToggle: () => void };
};

export function appendTitle(
  title: string,
  sideText?: string,
  options: TitleOptions = {},
): void {
  const titleRow = insertSectionStartRow('cheat-menu-title-row');
  const titleText = titleRow.insertCell();
  const sideCell = titleRow.insertCell();
  // a count plus a few icons is wider than the status column
  const wideSide = !!options.actions?.length;
  titleText.colSpan = wideSide ? 1 : 2;
  sideCell.colSpan = wideSide ? 2 : 1;
  titleText.className = 'cheat-menu-cell-title';
  sideCell.className = wideSide
    ? 'cheat-menu-cell-title cheat-menu-title-side cheat-menu-title-side-wide'
    : 'cheat-menu-cell-title cheat-menu-title-side';
  if (options.collapse) {
    titleText.appendChild(createCollapseToggle(title, options.collapse));
  } else {
    titleText.innerHTML = title;
  }
  if (sideText) sideCell.innerHTML = sideText;
  for (const action of options.actions ?? []) {
    sideCell.appendChild(createTitleAction(action));
  }
}

// Not `click`: a re-render between press and release (the 1 s refresh, or a
// focused input's blur) replaces the button, and the click is lost.
function onPress(button: HTMLButtonElement, handler: () => void): void {
  button.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    handler();
  });
}

// Mouse only, like the pop-out button: an action key here would shift the
// keys of every row below whenever a menu adds or removes an icon.
function createTitleAction(action: TitleAction): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = action.active
    ? 'cheat-menu-title-action active'
    : 'cheat-menu-title-action';
  button.title = action.title;
  button.innerHTML = action.icon;
  button.tabIndex = -1;
  onPress(button, action.onClick);
  return button;
}

function createCollapseToggle(
  title: string,
  collapse: NonNullable<TitleOptions['collapse']>,
): HTMLButtonElement {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'cheat-menu-title-toggle';
  button.title = collapse.collapsed ? 'Expand' : 'Collapse';
  button.innerHTML = `${collapse.collapsed ? '▸' : '▾'} ${title}`;
  button.tabIndex = -1;
  onPress(button, collapse.onToggle);
  return button;
}

export function appendDescription(html: string): void {
  const row = getOverlay().insertRow();
  const cell = row.insertCell();
  cell.colSpan = 3;
  cell.className = 'cheat-menu-cell cheat-menu-search-cell';
  const text = document.createElement('div');
  text.className = 'cheat-menu-wide-text';
  text.innerHTML = html;
  cell.appendChild(text);
}
