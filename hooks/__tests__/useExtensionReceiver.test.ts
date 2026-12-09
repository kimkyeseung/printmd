import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useExtensionReceiver } from '../useExtensionReceiver';
import { useTabsStore } from '@/stores';
import { encodeDocumentToUrl } from '@/lib/share/documentUrl';
import { encodeContentParam } from '@/lib/share/contentParam';
import { toast } from 'sonner';

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }));

function post(data: unknown, init: { origin?: string; source?: MessageEventSource | null } = {}) {
  window.dispatchEvent(
    new MessageEvent('message', {
      data,
      origin: init.origin ?? window.location.origin,
      source: init.source === undefined ? window : init.source,
    })
  );
}

const tabs = () => useTabsStore.getState().tabs;

describe('useExtensionReceiver', () => {
  beforeEach(() => {
    useTabsStore.setState({ tabs: [], activeTabId: null });
    window.history.replaceState({}, '', '/ko');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.mocked(toast.error).mockClear();
  });

  it('opens a shared ?doc= link as an unsaved tab and clears the URL', async () => {
    const encoded = await encodeDocumentToUrl('# 공유 문서');
    window.history.replaceState({}, '', `/ko?doc=${encoded}`);
    renderHook(() => useExtensionReceiver());

    await waitFor(() => expect(tabs()).toHaveLength(1));
    expect(tabs()[0].content).toBe('# 공유 문서');
    expect(tabs()[0].isDirty).toBe(true);
    expect(window.location.search).toBe('');
  });

  it('opens a ?content= example in a new tab, once, and clears the URL', () => {
    const markdown = '$$\n\\frac{a}{b}\n$$\n\n한글 :rocket:';
    window.history.replaceState({}, '', `/ko?content=${encodeURIComponent(encodeContentParam(markdown))}`);
    renderHook(() => useExtensionReceiver());
    renderHook(() => useExtensionReceiver());

    expect(tabs()).toHaveLength(1);
    expect(tabs()[0].content).toBe(markdown);
    expect(window.location.search).toBe('');
  });

  it('ignores a ?content= value that is not valid', () => {
    window.history.replaceState({}, '', '/ko?content=%%%');
    renderHook(() => useExtensionReceiver());
    expect(tabs()).toHaveLength(0);
    expect(window.location.search).toBe('');
  });

  it('announces it is listening when opened with ?ext=', () => {
    window.history.replaceState({}, '', '/ko?ext=abc');
    const postMessage = vi.spyOn(window, 'postMessage');
    renderHook(() => useExtensionReceiver());
    expect(postMessage).toHaveBeenCalledWith({ type: 'PRINTMD_READY' }, window.location.origin);
  });

  it('does not announce without ?ext=', () => {
    const postMessage = vi.spyOn(window, 'postMessage');
    renderHook(() => useExtensionReceiver());
    expect(postMessage).not.toHaveBeenCalled();
  });

  it('converts handed-off HTML to Markdown, titles the tab and clears ?ext=', async () => {
    window.history.replaceState({}, '', '/ko?ext=h1');
    renderHook(() => useExtensionReceiver());
    post({
      type: 'PRINTMD_CONTENT',
      id: 'h1',
      format: 'html',
      title: 'left-pad',
      content: '<h1>left-pad</h1><ul><li>pads strings</li></ul>',
      sourceUrl: 'https://www.npmjs.com/package/left-pad',
    });

    // The converter is a cold dynamic import (turndown); under a full parallel
    // test run it can take longer than waitFor's default 1s.
    await waitFor(() => expect(tabs()).toHaveLength(1), { timeout: 5000 });
    expect(tabs()[0].content).toBe('# left-pad\n\n- pads strings');
    expect(tabs()[0].title).toBe('left-pad');
    expect(window.location.search).toBe('');
  });

  it('opens each handoff only once, even across remounts', async () => {
    window.history.replaceState({}, '', '/ko?ext=dup');
    const first = renderHook(() => useExtensionReceiver());
    first.unmount();
    renderHook(() => useExtensionReceiver());
    renderHook(() => useExtensionReceiver());
    const message = { type: 'PRINTMD_CONTENT', id: 'dup', format: 'markdown', content: '# Hi' };
    post(message);
    post(message);

    await waitFor(() => expect(tabs()).toHaveLength(1));
    await new Promise((r) => setTimeout(r, 20));
    expect(tabs()).toHaveLength(1);
  });

  it('ignores messages from other origins or other windows', async () => {
    renderHook(() => useExtensionReceiver());
    const message = { type: 'PRINTMD_CONTENT', content: '# x' };
    post(message, { origin: 'https://github.com' });
    post(message, { source: null });
    await new Promise((r) => setTimeout(r, 20));
    expect(tabs()).toHaveLength(0);
  });

  it('still accepts Markdown messages from older extension versions', async () => {
    renderHook(() => useExtensionReceiver());
    post({ type: 'PRINTMD_CONTENT', content: '# Legacy **md**' });
    await waitFor(() => expect(tabs()).toHaveLength(1));
    expect(tabs()[0].content).toBe('# Legacy **md**');
    expect(tabs()[0].title).toBe('From Extension');
  });

  it('opens a ?src= raw GitHub file in a tab and clears the URL', async () => {
    window.history.replaceState({}, '', `/ko?src=${encodeURIComponent('https://raw.githubusercontent.com/o/r/HEAD/README.md')}`);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('# Readme'));
    renderHook(() => useExtensionReceiver());

    await waitFor(() => expect(tabs()).toHaveLength(1));
    expect(tabs()[0].content).toBe('# Readme');
    expect(window.location.search).toBe('');
  });

  it('says so and clears the URL when a ?src= file cannot be loaded', async () => {
    window.history.replaceState({}, '', `/ko?src=${encodeURIComponent('https://raw.githubusercontent.com/o/r/main/README.md')}`);
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('404: Not Found', { status: 404 }));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    renderHook(() => useExtensionReceiver());

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(tabs()).toHaveLength(0);
    expect(window.location.search).toBe('');
  });

  it('says so when ?src= points at a host it does not fetch from', async () => {
    window.history.replaceState({}, '', `/ko?src=${encodeURIComponent('https://example.com/a.md')}`);
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    renderHook(() => useExtensionReceiver());

    await waitFor(() => expect(toast.error).toHaveBeenCalledTimes(1));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(window.location.search).toBe('');
  });
});
