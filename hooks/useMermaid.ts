import { useEffect, useMemo, useState } from 'react';
import { isChunkLoadError } from '@/lib/chunkReload';

/**
 * ```mermaid blocks, drawn as diagrams.
 *
 * The parser leaves each block as its escaped source in
 * `<pre class="mermaid-source"><code>…</code></pre>`; this hook loads Mermaid
 * (only when a document has a diagram — it's a large library), draws each
 * source once and swaps the SVG in. Mermaid runs in strict mode, which escapes
 * labels and disables click handlers, so its SVG is safe to add after
 * sanitizing.
 */

const SOURCE_RE = /<pre class="mermaid-source"><code>([\s\S]*?)<\/code><\/pre>/g;

/** Drawn diagrams (or error markup) by source, shared by every view. */
const rendered = new Map<string, string>();
let queue: Promise<unknown> = Promise.resolve();
let counter = 0;

function unescapeHtml(s: string): string {
  return s
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export function findMermaidSources(html: string): string[] {
  return [...new Set([...html.matchAll(SOURCE_RE)].map((m) => unescapeHtml(m[1])))];
}

export function resolveMermaidInHtml(html: string, diagrams: (source: string) => string | undefined): string {
  return html.replace(SOURCE_RE, (block, escaped: string) => diagrams(unescapeHtml(escaped)) ?? block);
}

/**
 * Draws one source into `rendered`. When Mermaid's code can't be downloaded
 * (offline, and not used before), the source is left undrawn to try again.
 */
async function draw(source: string): Promise<void> {
  let mermaid: (typeof import('mermaid'))['default'];
  try {
    mermaid = (await import('mermaid')).default;
  } catch {
    return;
  }
  mermaid.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'default' });
  const id = `printmd-mermaid-${++counter}`;
  try {
    const { svg } = await mermaid.render(id, source);
    rendered.set(source, svg);
  } catch (error) {
    // Mermaid leaves its error graphic in the body when rendering fails.
    document.getElementById(`d${id}`)?.remove();
    // Each diagram type is a download of its own.
    if (isChunkLoadError(error)) return;
    const message = error instanceof Error ? error.message : String(error);
    rendered.set(
      source,
      `<pre class="mermaid-error"><code>${escapeHtml(source)}</code></pre>` +
        `<p class="mermaid-error-message">${escapeHtml(message.split('\n')[0])}</p>`,
    );
  }
}

/** Draw the sources not drawn yet, one at a time (Mermaid isn't re-entrant). */
function drawAll(sources: string[]): Promise<unknown> {
  queue = queue.then(() =>
    sources.reduce<Promise<unknown>>(
      (p, source) => p.then(() => (rendered.has(source) ? undefined : draw(source))),
      Promise.resolve(),
    ),
  );
  return queue;
}

export function useMermaidHtml(html: string): string {
  const sources = useMemo(() => findMermaidSources(html), [html]);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    const missing = sources.filter((s) => !rendered.has(s));
    if (missing.length === 0) return;
    let cancelled = false;
    const run = () =>
      void drawAll(missing).then(() => {
        if (!cancelled) setVersion((n) => n + 1);
      });
    run();
    // Draws what couldn't be downloaded; sources already drawn are skipped.
    window.addEventListener('online', run);
    return () => {
      cancelled = true;
      window.removeEventListener('online', run);
    };
  }, [sources]);

  // `version` re-runs this once diagrams are drawn.
  return useMemo(
    () => (sources.length ? resolveMermaidInHtml(html, (s) => rendered.get(s)) : html),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [html, sources, version],
  );
}
