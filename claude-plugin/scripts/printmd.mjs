#!/usr/bin/env node
/**
 * Open a Markdown file in printmd (https://printmd.app).
 *
 *   node printmd.mjs <file.md | -> [--base-url <url>] [--no-open]
 *
 * The document travels inside the link (`?doc=`, gzip + base64url), the same
 * encoding the web app's `encodeDocumentToUrl` (lib/share/documentUrl.ts)
 * produces. Documents whose encoding is longer than 8000 characters are
 * copied to the clipboard instead and printmd opens on its start page.
 *
 * Base URL: --base-url, else $PRINTMD_URL, else https://printmd.app.
 * No dependencies — Node 18+ only.
 */
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';

/** Same limit as the web app. A test keeps the two in step. */
export const MAX_URL_ENCODED_LENGTH = 8000;

export const DEFAULT_BASE_URL = 'https://printmd.app';

/**
 * Gzip + base64url, byte for byte what the web app's encoder produces
 * (CompressionStream('gzip') is zlib with the same defaults).
 */
export function encodeDocument(content) {
  return gzipSync(Buffer.from(content, 'utf8')).toString('base64url');
}

/** `https://printmd.app/` → `https://printmd.app`; blank → the default. */
export function normalizeBaseUrl(raw) {
  const trimmed = (raw ?? '').trim().replace(/\/+$/, '');
  return trimmed || DEFAULT_BASE_URL;
}

/**
 * Decide how a document reaches printmd:
 * - `{ kind: 'empty' }` — nothing to send;
 * - `{ kind: 'url', url }` — the whole document fits in `?doc=`;
 * - `{ kind: 'clipboard', url, content }` — too long: copy, open the start page.
 */
export function planOpen(content, baseUrl, encode = encodeDocument) {
  if (content.trim().length === 0) return { kind: 'empty' };

  const base = normalizeBaseUrl(baseUrl);
  const encoded = encode(content);
  if (encoded.length > MAX_URL_ENCODED_LENGTH) {
    return { kind: 'clipboard', url: `${base}/`, content };
  }
  return { kind: 'url', url: `${base}/?doc=${encoded}` };
}

// ── Local images ─────────────────────────────────────────────────────────────
// Only the text travels, so images pointing at files on disk won't show.

const REMOTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i; // http:, https:, data:, //cdn…

function stripCode(markdown) {
  return markdown
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n {0,3}\1[^\n]*|$)/gm, '')
    .replace(/`[^`\n]*`/g, '');
}

function isLocal(target) {
  if (!target) return false;
  const t = target.trim().replace(/^<|>$/g, '');
  return t.length > 0 && !t.startsWith('#') && !REMOTE.test(t);
}

export function hasLocalImages(markdown) {
  const text = stripCode(markdown);

  // ![alt](target "title")
  for (const m of text.matchAll(/!\[[^\]]*\]\(\s*(<[^>]*>|[^)\s]+)/g)) {
    if (isLocal(m[1])) return true;
  }

  // <img src="target">
  for (const m of text.matchAll(/<img\b[^>]*?\bsrc\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    if (isLocal(m[1] ?? m[2] ?? m[3])) return true;
  }

  // ![alt][ref] / ![ref][] / ![ref] with [ref]: target
  const defs = new Map();
  for (const m of text.matchAll(/^ {0,3}\[([^\]]+)\]:\s*(<[^>]*>|\S+)/gm)) {
    defs.set(m[1].trim().toLowerCase(), m[2]);
  }
  if (defs.size > 0) {
    for (const m of text.matchAll(/!\[([^\]]*)\](?:\[([^\]]*)\])?(?!\()/g)) {
      const label = (m[2] || m[1]).trim().toLowerCase();
      if (isLocal(defs.get(label))) return true;
    }
  }

  return false;
}

// ── Arguments ────────────────────────────────────────────────────────────────

export function parseArgs(argv, env = process.env) {
  const opts = { file: undefined, baseUrl: env.PRINTMD_URL, open: true, help: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--no-open') opts.open = false;
    else if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--base-url' || arg === '--url') opts.baseUrl = argv[++i];
    else if (arg.startsWith('--base-url=')) opts.baseUrl = arg.slice('--base-url='.length);
    else if (arg.startsWith('--url=')) opts.baseUrl = arg.slice('--url='.length);
    else if (opts.file === undefined) opts.file = arg;
    else throw new Error(`Unexpected argument: ${arg}`);
  }
  opts.baseUrl = normalizeBaseUrl(opts.baseUrl);
  return opts;
}

// ── Side effects: browser and clipboard ──────────────────────────────────────

function run(command, args, input) {
  return new Promise((done) => {
    let child;
    try {
      child = spawn(command, args, {
        stdio: [input === undefined ? 'ignore' : 'pipe', 'ignore', 'ignore'],
        windowsHide: true,
      });
    } catch {
      done(false);
      return;
    }
    child.on('error', () => done(false));
    child.on('close', (code) => done(code === 0));
    if (input !== undefined) {
      child.stdin.on('error', () => {});
      child.stdin.end(input);
    }
  });
}

async function firstThatWorks(candidates, input) {
  for (const [command, args] of candidates) {
    if (await run(command, args, input)) return true;
  }
  return false;
}

/** Open `url` in the default browser. Resolves false if nothing could. */
export function openInBrowser(url, platform = process.platform) {
  if (platform === 'win32') {
    // rundll32 avoids cmd.exe's 8191-character command-line limit.
    return firstThatWorks([['rundll32.exe', ['url.dll,FileProtocolHandler', url]]]);
  }
  if (platform === 'darwin') return firstThatWorks([['open', [url]]]);
  return firstThatWorks([
    ['xdg-open', [url]],
    ['wslview', [url]],
  ]);
}

/** Copy `text` to the clipboard. Resolves false if nothing could. */
export function copyToClipboard(text, platform = process.platform) {
  if (platform === 'win32') {
    // clip.exe takes UTF-16LE as Unicode (UTF-8 input would be mangled, and a
    // BOM would be kept as a stray character). It needs no PowerShell, which
    // some machines block by policy.
    return firstThatWorks([['clip.exe', []]], Buffer.from(text, 'utf16le'));
  }
  if (platform === 'darwin') return firstThatWorks([['pbcopy', []]], text);
  return firstThatWorks(
    [
      ['wl-copy', []],
      ['xclip', ['-selection', 'clipboard']],
      ['xsel', ['--clipboard', '--input']],
    ],
    text,
  );
}

// ── CLI ──────────────────────────────────────────────────────────────────────

const USAGE = `Usage: node printmd.mjs <file.md | -> [--base-url <url>] [--no-open]

Opens a Markdown file in printmd to style it and export a PDF.
  -                 read the document from stdin
  --base-url <url>  printmd address (default: $PRINTMD_URL or ${DEFAULT_BASE_URL})
  --no-open         print the link instead of opening a browser`;

function readInput(file) {
  if (file === '-') return readFileSync(0, 'utf8');
  return readFileSync(resolve(file), 'utf8');
}

/**
 * Runs the command and returns its exit code. Output lines start with a tag
 * (OPENED, URL, CLIPBOARD, NOTE, ERROR) so whoever relays them can tell them apart.
 */
export async function main(argv, { log = console.log, error = console.error, env = process.env, deps } = {}) {
  const io = { openInBrowser, copyToClipboard, readInput, ...deps };

  let opts;
  try {
    opts = parseArgs(argv, env);
  } catch (e) {
    error(`ERROR: ${e.message}\n\n${USAGE}`);
    return 2;
  }
  if (opts.help) {
    log(USAGE);
    return 0;
  }
  if (!opts.file) {
    error(`ERROR: No file given.\n\n${USAGE}`);
    return 2;
  }

  let content;
  try {
    content = io.readInput(opts.file);
  } catch (e) {
    error(`ERROR: Cannot read ${opts.file}: ${e.message}`);
    return 1;
  }
  // A UTF-8 BOM would show up as a stray character in the editor.
  if (content.charCodeAt(0) === 0xfeff) content = content.slice(1);

  const plan = planOpen(content, opts.baseUrl);
  if (plan.kind === 'empty') {
    error(`ERROR: ${opts.file} is empty; nothing to open.`);
    return 1;
  }

  if (plan.kind === 'clipboard') {
    const copied = await io.copyToClipboard(plan.content);
    if (!copied) {
      error(
        'ERROR: The document is too large for a link and the clipboard is not available. ' +
          `Open ${plan.url} and paste or drop the file there instead.`,
      );
      return 1;
    }
    log('CLIPBOARD: The document is too large for a link, so it was copied to the clipboard. Paste it into printmd (Ctrl/Cmd+V).');
  }

  const opened = opts.open && (await io.openInBrowser(plan.url));
  if (opened) {
    // The full ?doc= link is long; print it only when someone has to open it by hand.
    log(`OPENED: ${plan.kind === 'url' ? `${opts.baseUrl}/?doc=… (document in the link)` : plan.url}`);
  } else {
    if (opts.open) log('NOTE: Could not open a browser. Open this link yourself:');
    log(`URL: ${plan.url}`);
  }

  if (hasLocalImages(content)) {
    log('NOTE: The document has images that point at local files. Only the text is sent, so they will not show in printmd. Use image URLs, or add the images in printmd.');
  }
  return 0;
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isEntry) {
  main(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
