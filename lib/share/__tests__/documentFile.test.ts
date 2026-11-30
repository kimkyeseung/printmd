import { describe, it, expect } from 'vitest';
import { serializeDocumentFile, parseDocumentFile, DocumentFileError } from '../documentFile';
import { defaultStyles } from '@/lib/themes/presets';
import type { StyleSnapshot } from '@/types/style';

const styles: StyleSnapshot = {
  globalStyles: { ...defaultStyles, fontSize: 18, textColor: '#123456' },
  listStyles: {},
  headingStyles: {},
  elementStyles: { h1: { color: '#ff0000' }, inlineCode: { backgroundColor: '#eeeeee' } },
};

describe('documentFile', () => {
  it('round-trips the title, content and styles', () => {
    const text = serializeDocumentFile({ title: '회의록', content: '# 회의록\n\n내용', styles });
    expect(parseDocumentFile(text)).toEqual({ title: '회의록', content: '# 회의록\n\n내용', styles });
  });

  it('reads a file saved without styles', () => {
    const text = serializeDocumentFile({ title: 'notes', content: 'hello' });
    expect(parseDocumentFile(text)).toEqual({ title: 'notes', content: 'hello' });
  });

  it('turns away JSON that is not a printmd document', () => {
    expect(() => parseDocumentFile('{"name":"my-app","version":"1.0.0"}')).toThrow(DocumentFileError);
    expect(() => parseDocumentFile('{"type":"printmd-document"}')).toThrow(DocumentFileError);
    expect(() => parseDocumentFile('[1, 2, 3]')).toThrow(DocumentFileError);
    expect(() => parseDocumentFile('not json')).toThrow(DocumentFileError);
  });

  it('drops settings a damaged file has in the wrong shape', () => {
    const text = JSON.stringify({
      type: 'printmd-document',
      version: 1,
      title: 'edited',
      content: 'x',
      styles: {
        globalStyles: {
          fontSize: 'big',
          padding: null,
          maxWidth: 720,
          margins: { top: 'a' },
          codeTheme: 'github',
          textColor: '#222222',
        },
        elementStylesVersion: 2,
      },
    });
    expect(parseDocumentFile(text).styles?.globalStyles).toEqual({
      maxWidth: 720,
      codeTheme: 'github',
      textColor: '#222222',
    });
  });

  it('gives inline code the old code look in files from before the split', () => {
    const text = JSON.stringify({
      type: 'printmd-document',
      version: 1,
      title: 'old',
      content: '`x`',
      styles: {
        globalStyles: defaultStyles,
        elementStyles: { code: { color: '#00ff00', padding: '4px' } },
        elementStylesVersion: 1,
      },
    });
    const { styles: parsed } = parseDocumentFile(text);
    expect(parsed?.elementStyles.inlineCode).toEqual({ color: '#00ff00' });
    expect(parsed?.listStyles).toEqual({});
  });
});
