/**
 * GitHub page detector - identifies markdown files and README sections
 */

export interface GitHubPageInfo {
  type: 'markdown-file' | 'readme' | 'gist' | 'issue-pr' | 'none';
  url: string;
  rawUrl: string | null;
  fileName: string | null;
}

/**
 * Check if current page is a markdown file view
 */
function isMarkdownFileView(): boolean {
  const url = window.location.href;

  // Check URL pattern for blob view
  if (!url.includes('/blob/')) return false;

  // Check file extension
  const markdownExtensions = ['.md', '.markdown', '.mdown', '.mkd', '.mkdn'];
  return markdownExtensions.some((ext) => url.toLowerCase().endsWith(ext));
}

/**
 * Check if current page has a README section
 */
function isReadmePage(): boolean {
  const url = window.location.href;

  // Must be a repo root page (not /blob/, /tree/, /issues/, etc.)
  // Allow: /owner/repo or /owner/repo/ or /owner/repo?tab=readme
  const repoRootPattern = /^https:\/\/github\.com\/[^/]+\/[^/]+\/?(\?.*)?$/;
  const isRepoRoot = repoRootPattern.test(url) || url.includes('?tab=readme');

  if (!isRepoRoot) return false;

  // Check for README article element (new GitHub UI)
  const readmeArticle = document.querySelector('article[data-testid="readme"]');
  if (readmeArticle) return true;

  // Check for markdown-body article (current GitHub UI)
  const markdownArticle = document.querySelector('article.markdown-body');
  if (markdownArticle) return true;

  // Check for readme-toc anchor (older GitHub UI)
  const readmeAnchor = document.querySelector('#readme');
  if (readmeAnchor) return true;

  return false;
}

/**
 * Get raw URL for current markdown file
 */
function getRawUrl(): string | null {
  const url = window.location.href;

  // Convert blob URL to raw URL
  const match = url.match(/github\.com\/([^/]+)\/([^/]+)\/blob\/([^/]+)\/(.+)/);
  if (!match) return null;

  const [, owner, repo, branch, path] = match;
  return `https://raw.githubusercontent.com/${owner}/${repo}/${branch}/${path}`;
}

/**
 * Get raw URL for README
 *
 * The repo page links to the README it shows (`/owner/repo/blob/<branch>/README.md`),
 * which gives both the real branch and the real file name (readme.md, README.markdown…).
 * Without that link, fall back to `HEAD`, which raw.githubusercontent.com resolves
 * to the default branch: guessing `main` breaks repos whose default is anything else.
 */
function getReadmeRawUrl(): string | null {
  const match = window.location.href.match(/github\.com\/([^/]+)\/([^/?#]+)/);
  if (!match) return null;
  const [, owner, repo] = match;

  const prefix = `/${owner}/${repo}/blob/`.toLowerCase();
  for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href*="/blob/"]')) {
    const path = new URL(link.href, window.location.origin).pathname;
    if (!path.toLowerCase().startsWith(prefix)) continue;
    const rest = path.slice(prefix.length); // <branch>/README.md
    if (/^[^/]+\/readme(\.(md|markdown|mdown|mkd|mkdn))?$/i.test(rest)) {
      return `https://raw.githubusercontent.com/${owner}/${repo}/${rest}`;
    }
  }

  return `https://raw.githubusercontent.com/${owner}/${repo}/HEAD/README.md`;
}

/**
 * Get file name from URL
 */
function getFileName(): string | null {
  const url = window.location.href;
  const match = url.match(/\/([^/]+\.(?:md|markdown|mdown|mkd|mkdn))(?:\?|$)/i);
  return match ? match[1] : null;
}

/**
 * Check if current page is a GitHub Issue or Pull Request
 */
function isIssuePrPage(): boolean {
  const url = window.location.href;
  return /github\.com\/[^/]+\/[^/]+\/(issues|pull)\/\d+/.test(url);
}

/**
 * Get title for Issue/PR page
 */
function getIssuePrTitle(): string | null {
  const titleEl = document.querySelector<HTMLElement>('.gh-header-title .js-issue-title');
  return titleEl?.textContent?.trim() || document.title.split('·')[0]?.trim() || null;
}

/**
 * Check if current page is a GitHub Gist with markdown content
 */
function isGistPage(): boolean {
  return window.location.hostname === 'gist.github.com';
}

/**
 * Get raw URL for a Gist markdown file
 */
function getGistRawUrl(): string | null {
  // Look for the "Raw" button link in the Gist file header
  const rawLinks = document.querySelectorAll<HTMLAnchorElement>('a[href*="gist.githubusercontent.com"]');
  for (const link of rawLinks) {
    const href = link.href;
    const markdownExtensions = ['.md', '.markdown', '.mdown', '.mkd', '.mkdn'];
    if (markdownExtensions.some((ext) => href.toLowerCase().includes(ext))) {
      return href;
    }
  }

  // Fallback: any raw link from gist (first markdown file)
  const fileHeaders = document.querySelectorAll('.file-header');
  for (const header of fileHeaders) {
    const fileInfo = header.querySelector('.file-info a');
    const fileName = fileInfo?.textContent?.trim() || '';
    const markdownExtensions = ['.md', '.markdown', '.mdown', '.mkd', '.mkdn'];
    if (markdownExtensions.some((ext) => fileName.toLowerCase().endsWith(ext))) {
      const rawLink = header.querySelector<HTMLAnchorElement>('a[href*="/raw/"]');
      if (rawLink) return rawLink.href;
    }
  }

  return null;
}

/**
 * Get filename from a Gist page
 */
function getGistFileName(): string | null {
  const fileHeaders = document.querySelectorAll('.file-header');
  for (const header of fileHeaders) {
    const fileInfo = header.querySelector('.file-info a');
    const fileName = fileInfo?.textContent?.trim() || '';
    const markdownExtensions = ['.md', '.markdown', '.mdown', '.mkd', '.mkdn'];
    if (markdownExtensions.some((ext) => fileName.toLowerCase().endsWith(ext))) {
      return fileName;
    }
  }
  return null;
}

/**
 * Detect the type of GitHub page
 */
export function detectPage(): GitHubPageInfo {
  const url = window.location.href;

  if (isGistPage()) {
    const gistRawUrl = getGistRawUrl();
    if (gistRawUrl) {
      return {
        type: 'gist',
        url,
        rawUrl: gistRawUrl,
        fileName: getGistFileName(),
      };
    }
  }

  if (isIssuePrPage()) {
    return {
      type: 'issue-pr',
      url,
      rawUrl: null, // Issue/PR has no raw URL, content is extracted from DOM
      fileName: getIssuePrTitle(),
    };
  }

  if (isMarkdownFileView()) {
    return {
      type: 'markdown-file',
      url,
      rawUrl: getRawUrl(),
      fileName: getFileName(),
    };
  }

  if (isReadmePage()) {
    return {
      type: 'readme',
      url,
      rawUrl: getReadmeRawUrl(),
      fileName: 'README.md',
    };
  }

  return {
    type: 'none',
    url,
    rawUrl: null,
    fileName: null,
  };
}

/**
 * Find the best insertion point for the button
 */
export function findButtonInsertionPoint(): Element | null {
  const pageInfo = detectPage();

  if (pageInfo.type === 'markdown-file') {
    // For file view, look for the "Raw" button's parent container
    const rawButton = document.querySelector('a[data-testid="raw-button"]');
    if (rawButton?.parentElement) {
      return rawButton.parentElement;
    }

    // Fallback: look for button group in file header
    const buttonGroup = document.querySelector('.file-header .BtnGroup');
    if (buttonGroup) return buttonGroup;

    // Another fallback: file actions container
    const fileActions = document.querySelector('[data-view-component="true"].file-actions');
    if (fileActions) return fileActions;
  }

  if (pageInfo.type === 'issue-pr') {
    // For Issue/PR, look for the header actions area
    const headerActions = document.querySelector('.gh-header-actions');
    if (headerActions) return headerActions;

    // Fallback: issue header
    const header = document.querySelector('.gh-header-show');
    if (header) return header;
  }

  if (pageInfo.type === 'gist') {
    // For Gist, look for the file actions area
    const fileActions = document.querySelector('.file-header .file-actions');
    if (fileActions) return fileActions;

    // Fallback: first file header
    const fileHeader = document.querySelector('.file-header');
    if (fileHeader) return fileHeader;
  }

  if (pageInfo.type === 'readme') {
    // For README, look for the header (new GitHub UI)
    const markdownHeading = document.querySelector('article.markdown-body .markdown-heading');
    if (markdownHeading) {
      return markdownHeading;
    }

    // Look for the first h1 in markdown-body
    const h1Heading = document.querySelector('article.markdown-body h1');
    if (h1Heading?.parentElement) {
      return h1Heading.parentElement;
    }

    // Fallback: look for the header (old GitHub UI)
    const readmeHeader = document.querySelector('#readme h2');
    if (readmeHeader?.parentElement) {
      return readmeHeader.parentElement;
    }

    // Fallback: readme-toc header
    const readmeTocHeader = document.querySelector('.Box-header.d-flex');
    if (readmeTocHeader) return readmeTocHeader;
  }

  return null;
}
