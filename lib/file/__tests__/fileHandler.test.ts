import { describe, it, expect } from 'vitest';
import { zipSync, strToU8 } from 'fflate';
import { canOpenFile, fileTitle, isSupportedFile, readFile, UnsupportedFileError } from '../fileHandler';
import { serializeDocumentFile, DocumentFileError } from '@/lib/share/documentFile';
import { defaultStyles } from '@/lib/themes/presets';
import { buildHwp, paragraph, text } from '@/lib/import/__tests__/hwpFixture';

describe('fileHandler', () => {
  it('accepts Markdown, HWPX and HWP files', () => {
    expect(isSupportedFile(new File([''], 'notes.md'))).toBe(true);
    expect(isSupportedFile(new File([''], '보고서.HWPX'))).toBe(true);
    expect(isSupportedFile(new File([''], '보고서.hwp'))).toBe(true);
    expect(isSupportedFile(new File([''], 'image.png'))).toBe(false);
  });

  it('strips the extension for the tab title', () => {
    expect(fileTitle('README.md')).toBe('README');
    expect(fileTitle('모집공고.hwpx')).toBe('모집공고');
    expect(fileTitle('보고서.HWP')).toBe('보고서');
    expect(fileTitle('archive.tar.gz')).toBe('archive.tar.gz');
  });

  it('opens printmd .json files in a tab but leaves them out of folder imports', () => {
    const file = new File(['{}'], '회의록.printmd.json');
    expect(canOpenFile(file)).toBe(true);
    expect(isSupportedFile(file)).toBe(false);
    expect(canOpenFile(new File([''], 'notes.md'))).toBe(true);
    expect(canOpenFile(new File([''], 'image.png'))).toBe(false);
  });

  it('strips the printmd file suffix for the tab title', () => {
    expect(fileTitle('회의록.printmd.json')).toBe('회의록');
  });

  it('reads a printmd file with its title and styles', async () => {
    const data = serializeDocumentFile({
      title: '회의록',
      content: '# 회의록',
      styles: { globalStyles: { ...defaultStyles, fontSize: 18 }, listStyles: {}, headingStyles: {}, elementStyles: {} },
    });
    const info = await readFile(new File([data], '회의록.printmd (1).json'));
    expect(info.content).toBe('# 회의록');
    expect(info.title).toBe('회의록');
    expect(info.styles?.globalStyles.fontSize).toBe(18);
  });

  it('rejects JSON that is not a printmd document', async () => {
    await expect(readFile(new File(['{"name":"app"}'], 'package.json'))).rejects.toBeInstanceOf(DocumentFileError);
  });

  it('rejects unsupported files with UnsupportedFileError', async () => {
    await expect(readFile(new File(['x'], 'slides.pptx'))).rejects.toBeInstanceOf(UnsupportedFileError);
  });

  it('converts .hwpx files to Markdown', async () => {
    // TextEncoder output comes from Node's realm; copy it so fflate sees a Uint8Array.
    const u8 = (text: string) => Uint8Array.from(strToU8(text));
    const archive = zipSync({
      mimetype: u8('application/hwp+zip'),
      'Contents/section0.xml': u8(
        '<hs:sec xmlns:hs="s" xmlns:hp="p"><hp:p><hp:run><hp:t>안녕하세요</hp:t></hp:run></hp:p></hs:sec>'
      ),
    });
    const info = await readFile(new File([archive as BlobPart], '인사.hwpx'));
    expect(info.content).toBe('안녕하세요\n');
    expect(info.convertedFrom).toBe('hwpx');
  });

  it('converts .hwp files to Markdown', async () => {
    const hwp = buildHwp({ sections: [[paragraph(0, { runs: [text('한글 문서')] })]] });
    const info = await readFile(new File([hwp as BlobPart], '보고서.hwp'));
    expect(info.content).toBe('한글 문서\n');
    expect(info.convertedFrom).toBe('hwp');
  });
});
