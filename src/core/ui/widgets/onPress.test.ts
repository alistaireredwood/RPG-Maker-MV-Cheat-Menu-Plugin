import { afterEach, describe, expect, it, vi } from 'vitest';
import { widgetState } from '@src/core/ui/widgetState.ts';
import { onPress } from './onPress.ts';

type Handler = (event: object) => void;

function setup(activeElement: object | null = null) {
  let press: Handler = () => {};
  const button = {
    ownerDocument: { activeElement },
    addEventListener: (_type: string, handler: Handler) => {
      press = handler;
    },
  };
  const action = vi.fn();
  onPress(button as unknown as HTMLButtonElement, action);
  const event = { stopPropagation: vi.fn(), preventDefault: vi.fn() };
  return { action, press: (which = 0) => press({ ...event, button: which }) };
}

const field = (className: string) => ({
  classList: { contains: (name: string) => name === className },
  blur: vi.fn(),
});

afterEach(() => {
  widgetState.activeFieldKey = null;
});

describe('onPress', () => {
  it('forgets the active field before the action, even when a refresh has just taken its focus', () => {
    widgetState.activeFieldKey = 'amount';
    const { action, press } = setup(field('body'));
    action.mockImplementation(() => {
      expect(widgetState.activeFieldKey).toBeNull();
    });
    press();
    expect(action).toHaveBeenCalledOnce();
  });

  it('blurs a focused field, but not a value input (its typed text would be lost)', () => {
    const search = field('cheat-menu-search-input');
    setup(search).press();
    expect(search.blur).toHaveBeenCalledOnce();

    const value = field('cheat-menu-value-input');
    setup(value).press();
    expect(value.blur).not.toHaveBeenCalled();
  });

  it('ignores other mouse buttons', () => {
    widgetState.activeFieldKey = 'amount';
    const { action, press } = setup();
    press(2);
    expect(action).not.toHaveBeenCalled();
    expect(widgetState.activeFieldKey).toBe('amount');
  });
});
