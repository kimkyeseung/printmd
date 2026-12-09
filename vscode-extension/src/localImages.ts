/**
 * Finds images that point at local files (`![](./shot.png)`, `<img src="a.png">`).
 * Only the text travels to printmd, so those images won't show there.
 */

const REMOTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i; // http:, https:, data:, //cdn…

function stripCode(markdown: string): string {
  return markdown
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n {0,3}\1[^\n]*|$)/gm, '')
    .replace(/`[^`\n]*`/g, '');
}

function isLocal(target: string | undefined): boolean {
  if (!target) return false;
  const t = target.trim().replace(/^<|>$/g, '');
  return t.length > 0 && !t.startsWith('#') && !REMOTE.test(t);
}

export function hasLocalImages(markdown: string): boolean {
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
  const defs = new Map<string, string>();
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
