import { useEffect, useMemo, useState } from 'react';
import {
  findLocalImageIdsInHtml,
  loadLocalImageUrl,
  cachedLocalImageUrl,
  resolveLocalImagesInHtml,
} from '@/lib/images/localImages';

/**
 * Rendered (sanitized) HTML with images stored in this browser filled in.
 * Images not loaded yet render without a src at first; once they load, the
 * hook returns the HTML again with them in place.
 */
export function useLocalImageHtml(html: string): string {
  const ids = useMemo(() => findLocalImageIdsInHtml(html), [html]);
  // Bumped when images finish loading so the HTML is resolved again.
  const [loaded, setLoaded] = useState(0);

  useEffect(() => {
    const missing = ids.filter((id) => !cachedLocalImageUrl(id));
    if (missing.length === 0) return;
    let cancelled = false;
    void Promise.all(missing.map(loadLocalImageUrl)).then((urls) => {
      if (!cancelled && urls.some(Boolean)) setLoaded((n) => n + 1);
    });
    return () => {
      cancelled = true;
    };
  }, [ids]);

  // `loaded` re-runs this when the cache gains URLs.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => (ids.length ? resolveLocalImagesInHtml(html) : html), [html, ids, loaded]);
}
