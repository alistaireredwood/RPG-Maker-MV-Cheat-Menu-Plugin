import { widgetState } from '@src/core/ui/widgetState.ts';

// Not `click`: a re-render between press and release (the 1 s refresh, or a
// focused input's blur) replaces the button, and the click is lost.
export function onPress(button: HTMLButtonElement, handler: () => void): void {
  button.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    // the browser moves focus after this handler, so it would take it away
    // from what the re-render has just focused (the main grid)
    event.preventDefault();
    leaveField(button.ownerDocument);
    handler();
  });
}

// A field removed by a re-render counts as still focused and would catch the
// next keys. Value inputs stay: their blur drops the text typed so far.
function leaveField(doc: Document): void {
  // cleared here too: until the next frame a re-rendered field has no focus
  // yet, so there is nothing to blur
  widgetState.activeFieldKey = null;
  const active = doc.activeElement as HTMLElement | null;
  if (!active?.classList.contains('cheat-menu-value-input')) active?.blur();
}
