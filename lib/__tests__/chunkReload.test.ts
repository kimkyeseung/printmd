import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import {
  RELOAD_GUARD_MS,
  isChunkLoadError,
  reloadForNewVersion,
  takeReloadNotice,
  withChunkReload,
} from '../chunkReload';

function chunkError(): Error {
  const error = new Error('Loading chunk 9066 failed.\n(error: https://printmd.app/_next/static/chunks/9066.js)');
  error.name = 'ChunkLoadError';
  return error;
}

describe('isChunkLoadError', () => {
  it('recognizes webpack and native dynamic import failures', () => {
    expect(isChunkLoadError(chunkError())).toBe(true);
    expect(isChunkLoadError(new Error('Loading CSS chunk 12 failed.'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: /a.js'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Importing a module script failed.'))).toBe(true);
  });

  it('ignores other errors and non-errors', () => {
    expect(isChunkLoadError(new Error('Cannot read properties of undefined'))).toBe(false);
    expect(isChunkLoadError('Loading chunk 1 failed')).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
});

describe('reloadForNewVersion', () => {
  const originalLocation = window.location;
  let reload: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    sessionStorage.clear();
    reload = vi.fn();
    Object.defineProperty(window, 'location', {
      configurable: true,
      value: { ...originalLocation, reload },
    });
  });

  afterEach(() => {
    Object.defineProperty(window, 'location', { configurable: true, value: originalLocation });
  });

  it('reloads once and leaves a notice for the reloaded page', () => {
    expect(reloadForNewVersion(1_000_000)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);

    expect(takeReloadNotice()).toBe(true);
    expect(takeReloadNotice()).toBe(false);
  });

  it('does not reload again within the guard window, but does after it', () => {
    reloadForNewVersion(1_000_000);
    expect(reloadForNewVersion(1_000_000 + RELOAD_GUARD_MS - 1)).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);

    expect(reloadForNewVersion(1_000_000 + RELOAD_GUARD_MS)).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('wraps a loader: reloads on a missing chunk instead of rejecting', async () => {
    const load = withChunkReload(() => Promise.reject(chunkError()));
    const settled = vi.fn();
    void load().then(settled, settled);

    await vi.waitFor(() => expect(reload).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    expect(settled).not.toHaveBeenCalled();
  });

  it('wraps a loader: passes other errors and repeated chunk failures through', async () => {
    const other = new Error('boom');
    await expect(withChunkReload(() => Promise.reject(other))()).rejects.toBe(other);

    reloadForNewVersion();
    reload.mockClear();
    await expect(withChunkReload(() => Promise.reject(chunkError()))()).rejects.toThrow(
      'Loading chunk 9066 failed',
    );
    expect(reload).not.toHaveBeenCalled();
  });

  it('passes the loaded module through', async () => {
    await expect(withChunkReload(() => Promise.resolve('mod'))()).resolves.toBe('mod');
  });
});
