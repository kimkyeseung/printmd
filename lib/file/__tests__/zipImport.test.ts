import { describe, it, expect } from 'vitest';
import { strToU8, zipSync } from 'fflate';
import { fixZipName, MAX_ZIP_BYTES, readZip } from '../zipImport';
import type { DroppedFolder, DroppedTree } from '../folderImport';

const u8 = (text: string) => new Uint8Array(strToU8(text));
const zipFile = (entries: Record<string, string>, name = 'notes.zip') =>
  new File([zipSync(Object.fromEntries(Object.entries(entries).map(([k, v]) => [k, u8(v)]))) as BlobPart], name);

const names = (folder: Pick<DroppedFolder, 'folders' | 'files'> & { name?: string }): unknown => ({
  name: folder.name,
  files: folder.files.map((f) => f.name),
  folders: folder.folders.map(names),
});
const shape = (tree: DroppedTree) => ({ files: tree.files.map((f) => f.name), folders: tree.folders.map(names) });

describe('readZip', () => {
  it('keeps a zip of one folder as that folder', async () => {
    const tree = await readZip(zipFile({
      'docs/intro.md': '# Intro',
      'docs/images/a.png': 'png',
      'docs/notes.pdf': 'pdf',
      '__MACOSX/docs/._intro.md': 'junk',
      'docs/.DS_Store': 'junk',
    }));
    expect(shape(tree)).toEqual({
      files: [],
      folders: [{ name: 'docs', files: ['intro.md'], folders: [{ name: 'images', files: ['a.png'], folders: [] }] }],
    });
    expect(tree.folders[0].folders[0].files[0].type).toBe('image/png');
    expect(await tree.folders[0].files[0].text()).toBe('# Intro');
  });

  it('puts loose files in a folder named after the zip', async () => {
    const tree = await readZip(zipFile({ 'a.md': 'a', 'images/x.png': 'x' }, '보고서.zip'));
    expect(shape(tree)).toEqual({
      files: [],
      folders: [{ name: '보고서', files: ['a.md'], folders: [{ name: 'images', files: ['x.png'], folders: [] }] }],
    });
  });

  it('turns away zips over the size limit without reading them', async () => {
    const big = new File([], 'big.zip');
    Object.defineProperty(big, 'size', { value: MAX_ZIP_BYTES + 1 });
    await expect(readZip(big)).rejects.toMatchObject({ name: 'ZipTooLargeError' });
  });

  it('rejects files that are not zips', async () => {
    await expect(readZip(new File(['not a zip'], 'x.zip'))).rejects.toBeInstanceOf(Error);
  });
});

describe('fixZipName', () => {
  const asLatin1 = (bytes: number[]) => String.fromCharCode(...bytes);

  it('decodes CP949 names from zips made without the UTF-8 flag', () => {
    // "문서.md" in CP949.
    expect(fixZipName(asLatin1([0xb9, 0xae, 0xbc, 0xad, 0x2e, 0x6d, 0x64]))).toBe('문서.md');
  });

  it('decodes UTF-8 bytes read as Latin-1', () => {
    expect(fixZipName(asLatin1([...new TextEncoder().encode('문서.md')]))).toBe('문서.md');
  });

  it('leaves ASCII and already-decoded names alone', () => {
    expect(fixZipName('docs/a.md')).toBe('docs/a.md');
    expect(fixZipName('문서/a.md')).toBe('문서/a.md');
  });
});
