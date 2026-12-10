/**
 * Time the Export PDF preview for one document and count what it builds:
 * sheets, elements in the preview frame and the size of its HTML.
 *
 *   npm run dev                       # in another terminal
 *   node scripts/print-audit/perf.mjs [--doc scripts/print-audit/doc.md]
 */
import { chromium } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const docPath = args.doc ?? path.join('scripts', 'print-audit', 'doc.md');
const markdown = await readFile(docPath, 'utf8');
const browser = await chromium.launch({ channel: 'msedge' });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR' });
  await context.addInitScript(() => localStorage.setItem('printmd-extension-banner-dismissed', '1'));
  const page = await context.newPage();
  await page.goto('http://localhost:3000/ko', { waitUntil: 'networkidle' });
  await page.locator('.cm-content').click();
  await page.keyboard.press('Control+a');
  await page.evaluate((t) => document.execCommand('insertText', false, t), markdown);
  await page.waitForTimeout(1500);
  const t0 = Date.now();
  await page.getByRole('button', { name: 'PDF 저장', exact: true }).click();
  await page.waitForFunction(() => document.querySelector('.paged-preview iframe')?.style.opacity === '1', null, { timeout: 300000 });
  const ms = Date.now() - t0;
  const info = await page.evaluate(() => {
    const doc = document.querySelector('.paged-preview iframe').contentDocument;
    return {
      sheets: doc.querySelectorAll('.print-page').length,
      nodes: doc.getElementsByTagName('*').length,
      rootNodes: doc.querySelector('.print-root').getElementsByTagName('*').length,
      htmlMB: +(doc.documentElement.outerHTML.length / 1e6).toFixed(1),
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null,
    };
  });
  console.log(JSON.stringify({ ms, ...info }));
} finally {
  await browser.close();
}
