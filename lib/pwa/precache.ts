/*
 * Which build files the service worker downloads ahead of use.
 *
 * Serwist's default is every file of the build, so a first visit to any page
 * downloaded the code of all pages and every Mermaid diagram type. Only the
 * editor (and the shell it needs) is precached; the rest is stored when it is
 * first used, by the /_next/static/ rule in app/sw.ts.
 */

const EDITOR_ENTRY = 'app/[locale]/page';

/** Entry points that must work offline without having been opened before. */
const OFFLINE_ENTRIES = [
  'main-app',
  'polyfills',
  'app/layout',
  'app/global-error',
  'app/[locale]/layout',
  'app/[locale]/error',
  EDITOR_ENTRY,
  'app/~offline/page',
];

/** Lazy imports too large to download before a document needs them. */
const ON_DEMAND_IMPORTS = new Set(['mermaid']);

/** The parts of webpack's ChunkGroup and Compilation used here. */
export interface ChunkGroupLike {
  getFiles(): string[];
  origins: { request?: string | null }[];
  childrenIterable: Iterable<ChunkGroupLike>;
}

export interface CompilationLike {
  entrypoints: ReadonlyMap<string, ChunkGroupLike>;
}

/** Files of the offline entries and everything they load lazily, bar ON_DEMAND_IMPORTS. */
export function collectOfflineFiles({ entrypoints }: CompilationLike): Set<string> {
  // A renamed route would otherwise silently drop the editor from the cache.
  if (!entrypoints.has(EDITOR_ENTRY)) {
    throw new Error(`Precache: the editor entry point ${EDITOR_ENTRY} was not found.`);
  }

  const files = new Set<string>();
  const seen = new Set<ChunkGroupLike>();
  const visit = (group: ChunkGroupLike) => {
    if (seen.has(group)) return;
    seen.add(group);
    for (const file of group.getFiles()) files.add(file);
    for (const child of group.childrenIterable) {
      const onDemand =
        child.origins.length > 0 &&
        child.origins.every(({ request }) => !!request && ON_DEMAND_IMPORTS.has(request));
      if (!onDemand) visit(child);
    }
  };

  for (const name of OFFLINE_ENTRIES) {
    const entry = entrypoints.get(name);
    if (entry) visit(entry);
  }
  return files;
}

/** Whether a precache candidate is kept. Files outside /_next/static/ always are. */
export function isOfflineAsset(url: string, offlineFiles: ReadonlySet<string>): boolean {
  const path = decodeURIComponent(url);
  if (!path.startsWith('/_next/static/')) return true;
  if (path.endsWith('.js')) return offlineFiles.has(path.slice('/_next/'.length));
  // next/font marks the subsets it preloads with ".p."; the others are for
  // scripts most readers never see.
  if (path.endsWith('.woff2')) return path.endsWith('.p.woff2');
  return true;
}
