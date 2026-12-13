import { insertSectionStartRow } from '@src/core/ui/dom.ts';
import { getMenuWindow } from '@src/core/ui/popout.ts';
import { isUpdatingMenu, updateMenu } from '@src/core/ui/render.ts';
import { activateField, widgetState } from '@src/core/ui/widgetState.ts';

export function appendSearchInput(
  placeholder: string,
  stateKey: string,
  onSearchChange?: (keyword: string) => void,
): void {
  const fieldKey = `search:${stateKey}`;
  const row = insertSectionStartRow('cheat-menu-search-row');
  const cell = row.insertCell();
  cell.colSpan = 3;
  cell.className = 'cheat-menu-cell cheat-menu-search-cell';

  const input = document.createElement('input');
  input.type = 'text';
  input.placeholder = placeholder;
  input.value = widgetState.searchKeywords[stateKey] || '';
  input.className = 'cheat-menu-search-input';

  ['keydown', 'keyup', 'keypress'].forEach((evt) => {
    input.addEventListener(evt, (e) => e.stopPropagation());
  });
  input.addEventListener('mousedown', (e) => e.stopPropagation());

  input.addEventListener('focus', () => {
    activateField(fieldKey);
  });

  input.addEventListener('blur', () => {
    if (!isUpdatingMenu() && widgetState.activeFieldKey === fieldKey) {
      widgetState.activeFieldKey = null;
    }
  });

  input.addEventListener('input', () => {
    const keyword = input.value.toLowerCase();
    widgetState.searchKeywords[stateKey] = keyword;
    onSearchChange?.(keyword);
    updateMenu();
  });

  cell.appendChild(input);

  if (widgetState.activeFieldKey === fieldKey) {
    getMenuWindow().requestAnimationFrame(() => {
      // the user may have moved to another field since the render
      if (widgetState.activeFieldKey !== fieldKey) return;
      input.focus({ preventScroll: true });
      const len = input.value.length;
      input.setSelectionRange(len, len);
    });
  }
}
