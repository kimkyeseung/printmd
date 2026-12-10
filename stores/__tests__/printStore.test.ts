import { describe, it, expect } from 'vitest';
import { migratePrintSettings, usePrintStore } from '../printStore';
import type { PrintSettings } from '@/types/print';

/** Settings as saved before v1, when the header and footer were on by default. */
function savedBeforeV1(overrides: Partial<PrintSettings> = {}): PrintSettings {
  return {
    paperSize: 'A4',
    orientation: 'portrait',
    margins: { top: 20, right: 20, bottom: 20, left: 20 },
    includeBackground: true,
    header: { enabled: true, left: '{title}', center: '', right: '{date}' },
    footer: { enabled: true, left: '', center: '{page} / {pages}', right: '' },
    ...overrides,
  };
}

describe('print settings defaults', () => {
  it('start with the header and footer off, their templates ready', () => {
    const { header, footer } = usePrintStore.getState().settings;
    expect(header).toEqual({ enabled: false, left: '{title}', center: '', right: '{date}' });
    expect(footer).toEqual({ enabled: false, left: '', center: '{page} / {pages}', right: '' });
  });
});

describe('migratePrintSettings', () => {
  it('turns off a header and footer still exactly as they came', () => {
    const { settings } = migratePrintSettings({ settings: savedBeforeV1() }, 0);
    expect(settings?.header.enabled).toBe(false);
    expect(settings?.footer.enabled).toBe(false);
    expect(settings?.header.left).toBe('{title}');
    expect(settings?.paperSize).toBe('A4');
  });

  it('keeps one the user edited', () => {
    const { settings } = migratePrintSettings(
      {
        settings: savedBeforeV1({
          header: { enabled: true, left: 'Quarterly report', center: '', right: '{date}' },
        }),
      },
      0,
    );
    expect(settings?.header).toEqual({ enabled: true, left: 'Quarterly report', center: '', right: '{date}' });
    expect(settings?.footer.enabled).toBe(false);
  });

  it('leaves settings that are already off alone', () => {
    const saved = savedBeforeV1({
      header: { enabled: false, left: '{title}', center: '', right: '{date}' },
    });
    const { settings } = migratePrintSettings({ settings: saved }, 0);
    expect(settings?.header).toEqual(saved.header);
  });

  it('changes nothing in settings saved since v1', () => {
    const saved = savedBeforeV1();
    expect(migratePrintSettings({ settings: saved }, 1)).toEqual({ settings: saved });
  });

  it('copes with nothing saved', () => {
    expect(migratePrintSettings(undefined, 0)).toEqual({});
  });
});
