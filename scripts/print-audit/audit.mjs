/**
 * Audit printmd's paged print output (the Export PDF preview and what gets
 * printed) for one document under several print settings: content lost
 * between pages, things cut at a page boundary or running off the side,
 * blank pages, headings left at a page foot, page break markers, diagram
 * arrowheads and in-document links. Then prints each setting to PDF the way
 * the browser does and screenshots every sheet.
 *
 *   npm run dev                       # in another terminal
 *   node scripts/print-audit/audit.mjs [--doc scripts/print-audit/doc.md] [--out <dir>] [--configs a4,a3]
 *
 * Writes <out>/<config>/printed.pdf, page-NN.png and report.json, and prints a
 * summary: a setting with nothing listed under it passed. Uses a fresh
 * browser profile and the system Microsoft Edge. What it checked last time and
 * what is still left: docs/print-audit.md.
 */
import { chromium } from '@playwright/test';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const docPath = args.doc ?? path.join('scripts', 'print-audit', 'doc.md');
const outDir = args.out ?? path.join(os.tmpdir(), 'printmd-print-audit');
const only = args.configs;
const BASE = args.base ?? 'http://localhost:3000';

const hf = (enabled) => ({
  header: { enabled, left: '{title}', center: '', right: '{date}' },
  footer: { enabled, left: '', center: '{page} / {pages}', right: '' },
});
const CONFIGS = {
  a4: { paperSize: 'A4', orientation: 'portrait', margins: { top: 20, right: 20, bottom: 20, left: 20 }, includeBackground: true, ...hf(false) },
  a4hf: { paperSize: 'A4', orientation: 'portrait', margins: { top: 20, right: 20, bottom: 20, left: 20 }, includeBackground: true, ...hf(true) },
  letterLandscape: { paperSize: 'Letter', orientation: 'landscape', margins: { top: 15, right: 15, bottom: 15, left: 15 }, includeBackground: true, ...hf(false) },
  a3: { paperSize: 'A3', orientation: 'portrait', margins: { top: 30, right: 30, bottom: 30, left: 30 }, includeBackground: true, ...hf(false) },
  a4narrow: { paperSize: 'A4', orientation: 'portrait', margins: { top: 5, right: 5, bottom: 5, left: 5 }, includeBackground: true, ...hf(true) },
  a4wide: { paperSize: 'A4', orientation: 'portrait', margins: { top: 40, right: 40, bottom: 40, left: 40 }, includeBackground: false, ...hf(true) },
};

const names = only ? only.split(',') : Object.keys(CONFIGS);
const markdown = await readFile(docPath, 'utf8');
const browser = await chromium.launch({ channel: 'msedge' });
const summary = {};
try {
  for (const name of names) {
    const settings = CONFIGS[name];
    const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, locale: 'ko-KR' });
    await context.addInitScript((s) => {
      localStorage.setItem('printmd-extension-banner-dismissed', '1');
      localStorage.setItem('printmd-print', JSON.stringify({ state: { settings: s }, version: 1 }));
    }, settings);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    await page.goto(`${BASE}/ko`, { waitUntil: 'networkidle' });
    await page.locator('.cm-content').click();
    await page.keyboard.press('Control+a');
    await page.evaluate((t) => document.execCommand('insertText', false, t), markdown);
    await page.waitForTimeout(500);
    const started = Date.now();
    await page.getByRole('button', { name: 'PDF 저장', exact: true }).click();
    await page.waitForFunction(() => {
      const frame = document.querySelector('.paged-preview iframe');
      return frame && frame.style.opacity === '1' && frame.contentDocument?.querySelector('.print-page');
    }, null, { timeout: 60000 });
    const renderMs = Date.now() - started;

    const html = await page.evaluate(
      () => document.querySelector('.paged-preview iframe').contentDocument.documentElement.outerHTML
    );
    const report = await page.evaluate(auditInFrame);
    report.renderMs = renderMs;
    report.errors = errors;

    // Print the paged document as the browser would, and screenshot the sheets.
    const dir = path.join(outDir, name);
    await mkdir(dir, { recursive: true });
    const printPage = await context.newPage();
    await printPage.goto(`${BASE}/ko/changelog`);
    await printPage.setContent(`<!DOCTYPE html>${html}`, { waitUntil: 'load' });
    await printPage.emulateMedia({ media: 'print' });
    const pdf = await printPage.pdf({ preferCSSPageSize: true, printBackground: true });
    await writeFile(path.join(dir, 'printed.pdf'), pdf);
    const counts = [...pdf.toString('latin1').matchAll(/\/Type\s*\/Pages\b[\s\S]{0,200}?\/Count\s+(\d+)/g)].map((m) => +m[1]);
    report.pdfPages = counts.length ? Math.max(...counts) : null;
    const sheets = printPage.locator('.print-page');
    const n = await sheets.count();
    for (let i = 0; i < n; i++) await sheets.nth(i).screenshot({ path: path.join(dir, `page-${String(i + 1).padStart(2, '0')}.png`) });
    await writeFile(path.join(dir, 'report.json'), JSON.stringify(report, null, 2));
    summary[name] = report;
    await context.close();
  }
} finally {
  await browser.close();
}
await writeFile(path.join(outDir, 'summary.json'), JSON.stringify(summary, null, 2));
console.log(`Output: ${outDir}`);
for (const [name, r] of Object.entries(summary)) {
  console.log(`\n== ${name}: ${r.sheets} sheets, pdf ${r.pdfPages} pages, ${r.renderMs}ms`);
  for (const key of ['lost', 'cut', 'overflow', 'clipped', 'blank', 'orphanHeadings', 'pageBreakMarkers', 'markers', 'links', 'copies', 'missing', 'errors']) {
    const v = r[key];
    if (Array.isArray(v) ? v.length : v) console.log(`  ${key}:`, JSON.stringify(v).slice(0, 900));
  }
}

/** Runs in the app page: inspects the preview iframe. */
function auditInFrame() {
  const doc = document.querySelector('.paged-preview iframe').contentDocument;
  const root = doc.querySelector('.print-root');
  const sheets = [...doc.querySelectorAll('.print-page')];

  root.style.display = '';
  const top = root.getBoundingClientRect().top;

  // Each sheet's window onto the measured document. A window's copy may hold
  // only some blocks: find its first block in the root to place the window.
  const rootBlocks = [...root.querySelector('.preview-content').children];
  const print = (el) => `${el.tagName}|${el.getAttribute('data-line')}|${el.textContent.slice(0, 120)}`;
  const rootPrints = rootBlocks.map(print);
  let from = 0;
  const windows = sheets.map((sheet) => {
    const slices = [...sheet.querySelectorAll(':scope > .print-page-content > .print-slice')];
    const own = slices[slices.length - 1];
    const firstCopy = own.querySelector('.preview-content').firstElementChild;
    let j = rootPrints.indexOf(print(firstCopy), from);
    if (j < 0) j = rootPrints.indexOf(print(firstCopy));
    from = Math.max(0, j);
    const start = rootBlocks[j].getBoundingClientRect().top - top - (firstCopy.getBoundingClientRect().top - own.getBoundingClientRect().top);
    return {
      start,
      end: start + parseFloat(own.style.height),
      repeatedHeader: slices.length > 1,
      copied: own.querySelector('.preview-content').children.length,
      nodes: own.getElementsByTagName('*').length,
    };
  });
  const cs = getComputedStyle(root);
  const box = root.getBoundingClientRect();
  const contentLeft = box.left + root.clientLeft + parseFloat(cs.paddingLeft);
  const contentRight = box.left + root.clientLeft + root.clientWidth - parseFloat(cs.paddingRight);
  const contentHeight = root.scrollHeight;
  const content = root.querySelector('.preview-content');
  const describe = (el) => {
    const text = (el.textContent || el.getAttribute('alt') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    return `${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.split(' ')[0] : ''} "${text}"`;
  };

  // Things that can only be drawn whole: lines of text and atomic elements.
  const zones = [];
  const walker = doc.createTreeWalker(content, NodeFilter.SHOW_TEXT);
  const range = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!/\S/.test(node.nodeValue)) continue;
    if (node.parentElement.closest('svg, math')) continue;
    range.selectNodeContents(node);
    for (const r of range.getClientRects()) {
      if (r.height > 0) zones.push({ top: r.top - top, bottom: r.bottom - top, what: `text "${node.nodeValue.trim().slice(0, 40)}"` });
    }
  }
  content.querySelectorAll('img, svg, math, hr, tr').forEach((el) => {
    if (el.parentElement.closest('svg, math')) return;
    const r = el.getBoundingClientRect();
    if (r.height > 0) zones.push({ top: r.top - top, bottom: r.bottom - top, what: describe(el), tag: el.tagName });
  });

  const room = sheets.length ? parseFloat(getComputedStyle(sheets[0].querySelector('.print-page-content')).height) : 0;

  const lost = [];
  for (let i = 0; i < windows.length; i++) {
    const next = windows[i + 1];
    // A gap between two windows loses something only if anything is drawn there.
    if (next && next.start > windows[i].end + 1 && zones.some((z) => z.bottom > windows[i].end + 1 && z.top < next.start - 1)) {
      lost.push({ page: i + 1, from: Math.round(windows[i].end), to: Math.round(next.start) });
    }
    if (next && next.start < windows[i].end - 2) lost.push({ page: i + 1, duplicated: Math.round(windows[i].end - next.start) });
  }
  const last = windows[windows.length - 1];
  if (last && last.end < contentHeight - 1) {
    // Only a loss if something visible sits past the last window.
    const after = zones.filter((z) => z.top >= last.end - 1);
    if (after.length) lost.push({ afterLastPage: after.slice(0, 3).map((z) => z.what) });
  }

  const cut = [];
  for (let i = 1; i < windows.length; i++) {
    const b = windows[i].start;
    for (const z of zones) {
      if (z.top < b - 1 && z.bottom > b + 1) cut.push({ page: i, what: z.what, height: Math.round(z.bottom - z.top), tallerThanPage: z.bottom - z.top > room });
    }
  }

  // Off the right edge of the content area, or clipped inside a scroll box.
  const overflow = [];
  const clipped = [];
  const reported = new Set();
  content.querySelectorAll('*').forEach((el) => {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') return;
    // The invisible copy of a long \left…\right group that sizes its brackets
    // (lib/markdown/mathWrap.ts) is clipped to zero width: nothing is drawn.
    if (el.closest('.katex-strut')) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0) return;
    for (let a = el.parentElement; a; a = a.parentElement) if (reported.has(a)) return;
    const st = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 1 && /(auto|scroll|hidden)/.test(st.overflowX) && el.clientWidth > 0) {
      clipped.push({ what: describe(el), by: el.scrollWidth - el.clientWidth });
      reported.add(el);
    } else if (r.right > contentRight + 1 || r.left < contentLeft - 1) {
      overflow.push({ what: describe(el), right: Math.round(r.right - contentRight), left: Math.round(contentLeft - r.left) });
      reported.add(el);
    }
  });

  const blank = windows
    .map((w, i) => ({ i, has: zones.some((z) => z.bottom > w.start + 1 && z.top < w.end - 1) }))
    .filter((p) => !p.has)
    .map((p) => p.i + 1);

  // A heading as the last thing on a page, its content on the next.
  const orphanHeadings = [];
  content.querySelectorAll('h1, h2, h3, h4, h5, h6').forEach((h) => {
    const r = h.getBoundingClientRect();
    const hTop = r.top - top;
    const w = windows.findIndex((x) => hTop >= x.start - 1 && hTop < x.end);
    if (w < 0 || !windows[w + 1]) return;
    const next = h.nextElementSibling;
    if (!next) return;
    const nTop = next.getBoundingClientRect().top - top;
    if (r.bottom - top <= windows[w].end + 1 && nTop >= windows[w + 1].start - 1) orphanHeadings.push({ page: w + 1, heading: h.textContent.trim().slice(0, 40) });
  });

  // Page break markers: a paragraph labelled "PAGEBREAK-<name> 뒤" follows a
  // marker and should open a page.
  const pageBreakMarkers = [];
  const labelled = [...content.querySelectorAll('p')]
    .map((el) => [el, el.textContent.match(/PAGEBREAK-[\w-]+ 뒤/)?.[0]])
    .filter(([, label]) => label);
  for (const [p, label] of labelled) {
    const pTop = p.getBoundingClientRect().top - top;
    const w = windows.findIndex((x) => pTop + 1 >= x.start && pTop + 1 < x.end);
    const first = zones.filter((z) => z.bottom > windows[w].start + 1).sort((a, b) => a.top - b.top)[0];
    const opensPage = first && first.top >= pTop - 1 && first.top < p.getBoundingClientRect().bottom - top;
    if (!opensPage) pageBreakMarkers.push({ label, page: w + 1, opensPage });
  }

  // SVG references (Mermaid arrowheads) and in-document links: the first
  // element with an id wins, and the measured root is hidden.
  root.style.display = 'none';
  const markers = [];
  const pagesEl = sheets[0]?.parentElement;
  pagesEl?.querySelectorAll('[marker-end], [marker-start]').forEach((el) => {
    const ref = (el.getAttribute('marker-end') || el.getAttribute('marker-start')).match(/#([^)]+)\)/)?.[1];
    if (!ref) return;
    const target = doc.getElementById(ref);
    if (!target) markers.push({ ref, missing: true });
    else if (root.contains(target)) markers.push({ ref, inHiddenRoot: true });
  });
  const links = [];
  pagesEl?.querySelectorAll('a[href^="#"]').forEach((a) => {
    const id = decodeURIComponent(a.getAttribute('href').slice(1));
    if (!id) return;
    const target = doc.getElementById(id);
    if (!target) links.push({ href: id, missing: true });
    else if (root.contains(target)) links.push({ href: id, inHiddenRoot: true });
    else {
      const pane = target.closest('.print-slice');
      const r = target.getBoundingClientRect();
      const pr = pane.getBoundingClientRect();
      if (r.top < pr.top - 1 || r.top >= pr.bottom) links.push({ href: id, notOnItsPage: true });
    }
  });

  const text = pagesEl ? pagesEl.textContent : '';
  const missing = ['END-OF-DOCUMENT', '접혀 있던 내용', '첫 번째 각주', '참고 알림 상자', '정의입니다'].filter((t) => !text.includes(t) && !doc.body.innerHTML.includes(t));

  return {
    sheets: sheets.length,
    room: Math.round(room),
    contentHeight,
    lost,
    cut: cut.slice(0, 30),
    overflow: overflow.slice(0, 20),
    clipped: clipped.slice(0, 20),
    blank,
    orphanHeadings,
    pageBreakMarkers,
    markers: [...new Map(markers.map((m) => [m.ref, m])).values()].slice(0, 10),
    links: { total: pagesEl ? pagesEl.querySelectorAll('a[href^="#"]').length : 0, broken: links.length, sample: links.slice(0, 5) },
    copies: { blocks: rootBlocks.length, perPage: windows.map((w) => w.copied), nodes: windows.reduce((n, w) => n + w.nodes, 0) },
    missing,
  };
}
