import { describe, it, expect, vi } from 'vitest';
import { imageTypeOf, relinkImages, resolveRelativePath } from '../relinkImages';

const ID_A = 'a'.repeat(32);
const ID_B = 'b'.repeat(32);

describe('resolveRelativePath', () => {
  it('resolves against the document folder', () => {
    expect(resolveRelativePath('docs/guide', 'images/a.png')).toBe('docs/guide/images/a.png');
    expect(resolveRelativePath('docs/guide', './a.png')).toBe('docs/guide/a.png');
    expect(resolveRelativePath('docs/guide', '../img/a.png')).toBe('docs/img/a.png');
    expect(resolveRelativePath('', 'images/my%20photo.png?v=1')).toBe('images/my photo.png');
    expect(resolveRelativePath('', '<images/my photo.png>')).toBe('images/my photo.png');
  });

  it('leaves out links that are not relative paths inside the import', () => {
    expect(resolveRelativePath('docs', 'https://example.com/a.png')).toBeNull();
    expect(resolveRelativePath('docs', 'data:image/png;base64,AAA')).toBeNull();
    expect(resolveRelativePath('docs', 'printmd-image:' + ID_A)).toBeNull();
    expect(resolveRelativePath('docs', '/a.png')).toBeNull();
    expect(resolveRelativePath('docs', '#top')).toBeNull();
    expect(resolveRelativePath('docs', '../../a.png')).toBeNull();
  });
});

describe('imageTypeOf', () => {
  it('knows image extensions regardless of case', () => {
    expect(imageTypeOf('Photo.JPG')).toBe('image/jpeg');
    expect(imageTypeOf('logo.svg')).toBe('image/svg+xml');
    expect(imageTypeOf('notes.md')).toBeNull();
  });
});

describe('relinkImages', () => {
  const images: Record<string, File> = {
    'docs/images/a.png': new File(['a'], 'a.png'),
    'docs/b.jpg': new File(['b'], 'b.jpg'),
  };
  const findImage = (path: string) => images[path];
  const ids: Record<string, string> = { 'a.png': ID_A, 'b.jpg': ID_B };
  const save = () => vi.fn(async (file: File) => ({ id: ids[file.name] }));

  it('points Markdown, HTML and reference-style images at stored images', async () => {
    const saveImage = save();
    const md = [
      '![A](images/a.png "title")',
      '<img src="./b.jpg" width="100">',
      '![ref][logo]',
      '[logo]: images/a.png',
      '![web](https://example.com/c.png) [link](images/a.png) ![missing](images/none.png)',
    ].join('\n');
    const out = await relinkImages(md, 'docs', findImage, saveImage);
    expect(out).toBe([
      `![A](printmd-image:${ID_A} "title")`,
      `<img src="printmd-image:${ID_B}" width="100">`,
      '![ref][logo]',
      `[logo]: printmd-image:${ID_A}`,
      '![web](https://example.com/c.png) [link](images/a.png) ![missing](images/none.png)',
    ].join('\n'));
    // a.png is referenced twice but stored once.
    expect(saveImage).toHaveBeenCalledTimes(2);
  });

  it('keeps a reference as written when the image cannot be stored', async () => {
    const out = await relinkImages('![A](images/a.png)', 'docs', findImage, async () => {
      throw new Error('quota');
    });
    expect(out).toBe('![A](images/a.png)');
  });
});
