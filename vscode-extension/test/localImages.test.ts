import { describe, expect, it } from 'vitest';
import { hasLocalImages } from '../src/localImages';

describe('hasLocalImages', () => {
  it.each([
    '![shot](./images/shot.png)',
    '![shot](images/shot.png "Title")',
    '![shot](<my images/shot.png>)',
    '![shot](/abs/shot.png)',
    '![shot](../shot.png)',
    '<img src="diagram.svg" width="200">',
    "<img alt='x' src='./a.png'>",
    '![logo][logo]\n\n[logo]: ./logo.png',
    '![logo]\n\n[logo]: assets/logo.png',
  ])('finds a local image in %j', (md) => {
    expect(hasLocalImages(md)).toBe(true);
  });

  it.each([
    '# No images here\n\n[a link](./other.md)',
    '![remote](https://example.com/a.png)',
    '![remote](http://example.com/a.png)',
    '![cdn](//cdn.example.com/a.png)',
    '![inline](data:image/png;base64,AAAA)',
    '<img src="https://example.com/a.png">',
    '![logo][logo]\n\n[logo]: https://example.com/logo.png',
    '```md\n![shot](./in-code-block.png)\n```',
    'Use `![shot](./inline-code.png)` syntax.',
  ])('ignores %j', (md) => {
    expect(hasLocalImages(md)).toBe(false);
  });
});
