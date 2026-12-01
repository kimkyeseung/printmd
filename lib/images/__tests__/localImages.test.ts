import { describe, it, expect } from 'vitest';
import { unzipSync, strFromU8 } from 'fflate';
import {
  findLocalImageIds,
  localImageIdFromUrl,
  localImageMarkdown,
  resolveLocalImagesInHtml,
  type LocalImage,
} from '../localImages';
import { buildMarkdownZip, zipImageFileName } from '../markdownZip';
import { parseMarkdown } from '@/lib/markdown/parser';
import { sanitizeHtml } from '@/lib/markdown/sanitizer';

const A = 'a'.repeat(32);
const B = 'b'.repeat(32);
const C = 'c'.repeat(32);

describe('local image references', () => {
  it('reads ids only from well-formed references', () => {
    expect(localImageIdFromUrl(`printmd-image:${A}`)).toBe(A);
    expect(localImageIdFromUrl('printmd-image:nope')).toBeNull();
    expect(localImageIdFromUrl('https://x.y/a.png')).toBeNull();
    expect(findLocalImageIds(`![](printmd-image:${A}) ![](printmd-image:${B}) ![](printmd-image:${A})`)).toEqual([A, B]);
  });

  it('writes markdown with the file name as alt text', () => {
    expect(localImageMarkdown({ id: A, name: 'my [shot].png' })).toBe(`![my shot](printmd-image:${A})`);
  });

  it('renders as an <img> without src that survives sanitizing, then fills in the URL', () => {
    const html = sanitizeHtml(parseMarkdown(`![cat](printmd-image:${A})`));
    expect(html).toContain(`data-local-image="${A}"`);
    expect(html).not.toContain('src=');
    expect(html).toContain('alt="cat"');
    const resolved = resolveLocalImagesInHtml(html, (id) => (id === A ? 'blob:http://x/1' : undefined));
    expect(resolved).toContain(`data-local-image="${A}" src="blob:http://x/1"`);
  });

  it('leaves ordinary images alone', () => {
    const html = parseMarkdown('![x](https://example.com/a.png)');
    expect(html).toContain('src="https://example.com/a.png"');
    expect(html).not.toContain('data-local-image');
  });
});

describe('buildMarkdownZip', () => {
  const store: Record<string, LocalImage> = {
    [A]: { id: A, name: 'my photo (1).png', type: 'image/png', blob: new Blob([new Uint8Array([1, 2, 3])]), createdAt: 0 },
    [B]: { id: B, name: 'my photo (1).png', type: 'image/png', blob: new Blob([new Uint8Array([4])]), createdAt: 0 },
  };
  const get = async (id: string) => store[id];

  it('packs the .md and its images, rewriting references to relative paths', async () => {
    const md = `# Doc\n\n![a](printmd-image:${A})\n\n![b](printmd-image:${B})\n\n![gone](printmd-image:${C})\n`;
    const zip = await buildMarkdownZip('Doc', md, get);
    const files = unzipSync(zip!);
    expect(Object.keys(files).sort()).toEqual(['Doc.md', 'images/my-photo-1-2.png', 'images/my-photo-1.png']);
    const text = strFromU8(files['Doc.md']);
    expect(text).toContain('![a](images/my-photo-1.png)');
    expect(text).toContain('![b](images/my-photo-1-2.png)');
    // Not in this browser: the reference stays.
    expect(text).toContain(`![gone](printmd-image:${C})`);
    expect([...files['images/my-photo-1.png']]).toEqual([1, 2, 3]);
  });

  it('returns null without stored images, for a plain .md download', async () => {
    expect(await buildMarkdownZip('Doc', '# no images', get)).toBeNull();
    expect(await buildMarkdownZip('Doc', `![x](printmd-image:${C})`, get)).toBeNull();
  });

  it('names files safely and adds an extension from the type', () => {
    expect(zipImageFileName({ name: 'a/b:c?.jpg', type: 'image/jpeg' })).toBe('a-b-c.jpg');
    expect(zipImageFileName({ name: 'image', type: 'image/webp' })).toBe('image.webp');
    expect(zipImageFileName({ name: '', type: 'image/png' })).toBe('image.png');
  });
});
