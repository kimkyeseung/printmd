import { describe, it, expect } from 'vitest';
import {
  normalizeCodeLanguage,
  readFenceLanguage,
  readFenceWrap,
  setFenceLanguage,
  setFenceWrap,
  infoWraps,
  CODE_LANGUAGES,
} from '../codeLanguages';
import { hljs } from '../hljs';

describe('fence language helpers', () => {
  it('reads the language from backtick and tilde fences', () => {
    expect(readFenceLanguage('```ts')).toBe('ts');
    expect(readFenceLanguage('~~~python')).toBe('python');
    expect(readFenceLanguage('```')).toBe('');
    expect(readFenceLanguage('const x = 1;')).toBeNull();
  });

  it('rewrites only the language, keeping indent, fence length and extras', () => {
    expect(setFenceLanguage('```ts', 'python')).toBe('```python');
    expect(setFenceLanguage('  ````js title="a.js"', 'tsx')).toBe('  ````tsx title="a.js"');
    expect(setFenceLanguage('```', 'go')).toBe('```go');
    expect(setFenceLanguage('```rust', '')).toBe('```');
  });

  it('maps aliases to list values', () => {
    expect(normalizeCodeLanguage('ts')).toBe('typescript');
    expect(normalizeCodeLanguage('Py')).toBe('python');
    expect(normalizeCodeLanguage('text')).toBe('');
    expect(normalizeCodeLanguage('elixir')).toBe('elixir');
  });

  it('only offers languages highlight.js can colour', () => {
    for (const { value } of CODE_LANGUAGES) {
      expect(hljs.getLanguage(value), value).toBeTruthy();
    }
  });
});

describe('fence wrap flag', () => {
  it('reads whether long lines wrap', () => {
    expect(readFenceWrap('```js wrap')).toBe(true);
    expect(readFenceWrap('``` wrap')).toBe(true);
    expect(readFenceWrap('```wrap')).toBe(true);
    expect(readFenceWrap('~~~python title="a.py" WRAP')).toBe(true);
    expect(readFenceWrap('```js')).toBe(false);
    expect(readFenceWrap('```js wrapper')).toBe(false);
    expect(readFenceWrap('const x = 1;')).toBeNull();
  });

  it('does not take a lone wrap flag for a language', () => {
    expect(readFenceLanguage('```wrap')).toBe('');
    expect(readFenceLanguage('``` wrap')).toBe('');
    expect(readFenceLanguage('```js wrap')).toBe('js');
  });

  it('adds and removes the flag, keeping everything else', () => {
    expect(setFenceWrap('```js', true)).toBe('```js wrap');
    expect(setFenceWrap('```', true)).toBe('``` wrap');
    expect(setFenceWrap('  ~~~~js title="a.js"', true)).toBe('  ~~~~js title="a.js" wrap');
    expect(setFenceWrap('```js wrap', true)).toBe('```js wrap');
    expect(setFenceWrap('```js wrap', false)).toBe('```js');
    expect(setFenceWrap('```js wrap title="a.js"', false)).toBe('```js title="a.js"');
    expect(setFenceWrap('```wrap', false)).toBe('```');
    expect(setFenceWrap('``` wrap', false)).toBe('```');
    expect(setFenceWrap('not a fence', true)).toBe('not a fence');
  });

  it('keeps the flag when the language changes', () => {
    expect(setFenceLanguage('```js wrap', 'python')).toBe('```python wrap');
    expect(setFenceLanguage('```wrap', 'go')).toBe('```go wrap');
    expect(setFenceLanguage('```js wrap', '')).toBe('``` wrap');
  });

  it('reads the flag from an info string', () => {
    expect(infoWraps('js wrap')).toBe(true);
    expect(infoWraps('wrap')).toBe(true);
    expect(infoWraps('js')).toBe(false);
    expect(infoWraps('')).toBe(false);
  });
});
