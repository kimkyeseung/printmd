/**
 * Languages offered in the code block toolbar. Every value is registered with
 * highlight.js in ./hljs.ts. `''` is a fence without a language (plain text).
 */
export const CODE_LANGUAGES: { value: string; label: string }[] = [
  { value: 'javascript', label: 'JavaScript' },
  { value: 'typescript', label: 'TypeScript' },
  { value: 'jsx', label: 'JSX' },
  { value: 'tsx', label: 'TSX' },
  { value: 'html', label: 'HTML' },
  { value: 'css', label: 'CSS' },
  { value: 'json', label: 'JSON' },
  { value: 'yaml', label: 'YAML' },
  { value: 'markdown', label: 'Markdown' },
  { value: 'bash', label: 'Bash' },
  { value: 'sql', label: 'SQL' },
  { value: 'python', label: 'Python' },
  { value: 'java', label: 'Java' },
  { value: 'kotlin', label: 'Kotlin' },
  { value: 'swift', label: 'Swift' },
  { value: 'c', label: 'C' },
  { value: 'cpp', label: 'C++' },
  { value: 'csharp', label: 'C#' },
  { value: 'go', label: 'Go' },
  { value: 'rust', label: 'Rust' },
  { value: 'php', label: 'PHP' },
  { value: 'ruby', label: 'Ruby' },
  { value: 'xml', label: 'XML' },
  { value: 'diff', label: 'Diff' },
];

/** Short or alternate fence names mapped to the value used in the list. */
const ALIASES: Record<string, string> = {
  js: 'javascript', ts: 'typescript', py: 'python', sh: 'bash', shell: 'bash',
  yml: 'yaml', md: 'markdown', rb: 'ruby', kt: 'kotlin', cs: 'csharp',
  'c++': 'cpp', text: '', plaintext: '',
};

/** The list value matching a fence's language, e.g. `ts` → `typescript`. */
export function normalizeCodeLanguage(lang: string): string {
  const lower = lang.toLowerCase();
  return lower in ALIASES ? ALIASES[lower] : lower;
}

const FENCE_RE = /^(\s*)(`{3,}|~{3,})([^\s`~]*)(.*)$/;

/**
 * The word on a fence that makes a code block's long lines wrap, e.g.
 * "```js wrap", or "``` wrap" without a language. Without it they shrink to
 * fit the width instead. Other Markdown apps ignore it, or take a lone "wrap"
 * for an unknown language and show plain text.
 */
export const WRAP_FLAG = 'wrap';

const WRAP_WORD_RE = new RegExp(`(^|\\s)${WRAP_FLAG}(?=\\s|$)`, 'i');

/** A fence opening line in parts; a lone "wrap" is the flag, not a language. */
function parseFence(line: string) {
  const m = line.match(FENCE_RE);
  if (!m) return null;
  const [, indent, fence, lang, rest] = m;
  return lang.toLowerCase() === WRAP_FLAG
    ? { indent, fence, lang: '', rest: ` ${lang}${rest}` }
    : { indent, fence, lang, rest };
}

/** Whether a fence's info string ("js wrap") asks for wrapped lines. */
export function infoWraps(info: string): boolean {
  return WRAP_WORD_RE.test(info.trim());
}

/** The language written on a fence opening line, or null if it isn't one. */
export function readFenceLanguage(line: string): string | null {
  return parseFence(line)?.lang ?? null;
}

/** Whether a fence opening line asks for wrapped lines; null if it isn't one. */
export function readFenceWrap(line: string): boolean | null {
  const fence = parseFence(line);
  return fence ? infoWraps(fence.rest) : null;
}

/** Rewrite a fence opening line with a new language, keeping everything else. */
export function setFenceLanguage(line: string, lang: string): string {
  const fence = parseFence(line);
  if (!fence) return line;
  return `${fence.indent}${fence.fence}${lang}${fence.rest}`;
}

/** Add the wrap flag to a fence opening line, or take it off. */
export function setFenceWrap(line: string, wrap: boolean): string {
  const fence = parseFence(line);
  if (!fence) return line;
  const rest = fence.rest.replace(new RegExp(`\\s+${WRAP_FLAG}(?=\\s|$)`, 'gi'), '');
  return `${fence.indent}${fence.fence}${fence.lang}${rest}${wrap ? ` ${WRAP_FLAG}` : ''}`;
}
