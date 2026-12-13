// Not `click`: a re-render between press and release (the 1 s refresh, or a
// focused input's blur) replaces the button, and the click is lost.
export function onPress(button: HTMLButtonElement, handler: () => void): void {
  button.addEventListener('mousedown', (event) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    handler();
  });
}
