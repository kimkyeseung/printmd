/**
 * Make a long test document for the print audit: doc.md's body, without its
 * inline images, repeated 8 times (about 120 A4 pages).
 *
 *   node scripts/print-audit/make-long.mjs [--out <file>]
 */
import { readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const out = args.out ?? path.join(os.tmpdir(), 'printmd-print-audit-long.md');

const doc = (await readFile(path.join('scripts', 'print-audit', 'doc.md'), 'utf8')).replace(/\r\n/g, '\n');
// Keep the front matter once; the body has --- rules of its own.
const end = doc.indexOf('\n---\n', 4) + 5;
const plain = doc.slice(end).replace(/!\[[^\]]*\]\(data:[^)]*\)/g, '');
await writeFile(out, doc.slice(0, end) + plain.repeat(8));
console.log(out);
