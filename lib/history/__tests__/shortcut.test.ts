import { describe, expect, it } from 'vitest';
import { isHistoryShortcut } from '../shortcut';
import { dayLabel } from '../format';

const key = (init: KeyboardEventInit) => new KeyboardEvent('keydown', init);

describe('isHistoryShortcut', () => {
  it('is Ctrl+Alt+Shift+H off a Mac', () => {
    expect(isHistoryShortcut(key({ key: 'H', code: 'KeyH', ctrlKey: true, altKey: true, shiftKey: true }), false)).toBe(true);
    expect(isHistoryShortcut(key({ key: 'h', code: 'KeyH', ctrlKey: true, altKey: true }), false)).toBe(false);
  });

  it('lets AltGr letters through (AltGr is Ctrl+Alt on Windows)', () => {
    expect(isHistoryShortcut(key({ key: 'ħ', code: 'KeyH', ctrlKey: true, altKey: true, shiftKey: true }), false)).toBe(false);
  });

  it('is ⌘⌥⇧H on a Mac, whatever letter Option makes', () => {
    expect(isHistoryShortcut(key({ key: 'Ó', code: 'KeyH', metaKey: true, altKey: true, shiftKey: true }), true)).toBe(true);
    // ⌘⌥H alone is the Mac's "Hide Others".
    expect(isHistoryShortcut(key({ key: '˙', code: 'KeyH', metaKey: true, altKey: true }), true)).toBe(false);
  });
});

describe('dayLabel', () => {
  const words = { today: 'Today', yesterday: 'Yesterday' };
  const now = new Date(2026, 11, 4, 9, 0).getTime();

  it('names today and yesterday', () => {
    expect(dayLabel(new Date(2026, 11, 4, 0, 5).getTime(), 'en', words, now)).toBe('Today');
    expect(dayLabel(new Date(2026, 11, 3, 23, 59).getTime(), 'en', words, now)).toBe('Yesterday');
  });

  it('gives older days as dates, with the year only for other years', () => {
    expect(dayLabel(new Date(2026, 10, 30).getTime(), 'en', words, now)).toBe('November 30');
    expect(dayLabel(new Date(2025, 10, 30).getTime(), 'en', words, now)).toBe('November 30, 2025');
  });
});
