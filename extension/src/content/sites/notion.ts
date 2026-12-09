/**
 * Notion page detector: workspace pages (app.notion.com, www.notion.so) and
 * published ones (*.notion.site).
 */

import type { PageInfo, SiteDetector } from '../types';
import { titleHeading } from '../../utils/handoff';
import { notionContentToHtml } from './notion-html';

const CONTENT = '.notion-page-content';

/** Hosts this detector serves; keep in step with manifest.json. */
export function isNotionHost(hostname: string): boolean {
  return (
    hostname === 'notion.so' ||
    hostname === 'www.notion.so' ||
    hostname === 'app.notion.com' ||
    hostname.endsWith('.notion.site')
  );
}

/**
 * The page title is the <h1> outside the page body; the sidebar's page list
 * comes first in the DOM, so skip it.
 */
function getPageTitle(): string | null {
  const heading = Array.from(document.querySelectorAll('h1')).find(
    (h1) => !h1.closest(`${CONTENT}, .notion-sidebar`)
  );
  const title = heading?.textContent?.trim();
  if (title) return title;
  return document.title.replace(/\s*\|\s*Notion\s*$/, '').trim() || null;
}

export function createNotionDetector(): SiteDetector {
  return {
    detectPage(): PageInfo {
      const url = window.location.href;
      const content = document.querySelector(CONTENT);
      const body = content ? notionContentToHtml(content) : '';
      const title = getPageTitle();

      if (!body && !title) {
        return { type: 'none', site: 'notion', url, rawUrl: null, fileName: null };
      }
      return {
        type: 'document',
        site: 'notion',
        url,
        rawUrl: null,
        fileName: title,
        htmlContent: titleHeading(title ?? '') + body,
      };
    },

    // Notion re-renders its own UI constantly and would drop a button placed
    // inside it, so the button floats over the page instead.
    findButtonInsertionPoint(): Element | null {
      return document.querySelector(CONTENT) ? document.body : null;
    },

    getSignificantSelectors(): string[] {
      return [CONTENT];
    },
  };
}
