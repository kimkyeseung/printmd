/**
 * Capture the screenshots shown on the changelog page.
 *
 *   npm run dev                       # in another terminal
 *   node scripts/capture-changelog.mjs [--base http://localhost:3000] [--date 2026-11-23]
 *
 * Writes public/changelog/<date>/<locale>-<shot>.png for each locale, using the
 * scenes registered for that date in SCENES. Uses a
 * fresh browser profile, so your own documents and styles are untouched, and
 * the system Microsoft Edge (or Chrome with --browser chrome), so no
 * Playwright browser download is needed.
 */
import { chromium } from '@playwright/test';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const args = Object.fromEntries(
  process.argv.slice(2).reduce((acc, a, i, all) => (a.startsWith('--') ? [...acc, [a.slice(2), all[i + 1]]] : acc), []),
);
const BASE = args.base ?? 'http://localhost:3000';
const DATE = args.date ?? '2026-11-23';
const CHANNEL = args.browser === 'chrome' ? 'chrome' : 'msedge';
const OUT = path.join('public', 'changelog', DATE);

const SAMPLE = {
  ko: [
    '---',
    'name: code-review-prompt',
    'description: 변경된 코드를 읽고 버그·보안·성능 문제를 우선순위대로 정리하는 메타 프롬프트',
    'tags: [prompt, review]',
    'version: 1.2',
    '---',
    '',
    '## 사용 예시',
    '',
    '```ts',
    '// 리뷰할 파일을 모아 프롬프트를 만든다',
    'export async function buildPrompt(files: string[]): Promise<string> {',
    '  const sources = await Promise.all(files.map(read));',
    '  return `다음 코드를 리뷰해 주세요:\\n${sources.join("\\n")}`;',
    '}',
    '```',
    '',
  ].join('\n'),
  en: [
    '---',
    'name: code-review-prompt',
    'description: A meta prompt that reads changed code and lists bugs, security and performance issues by priority',
    'tags: [prompt, review]',
    'version: 1.2',
    '---',
    '',
    '## Usage',
    '',
    '```ts',
    '// Collect the files to review and build the prompt',
    'export async function buildPrompt(files: string[]): Promise<string> {',
    '  const sources = await Promise.all(files.map(read));',
    '  return `Please review this code:\\n${sources.join("\\n")}`;',
    '}',
    '```',
    '',
  ].join('\n'),
};

const LABELS = {
  ko: { style: '스타일 설정', frontmatter: '문서 정보', keys: '키' },
  en: { style: 'Style settings', frontmatter: 'Front Matter', keys: 'Keys' },
};

/** Union of element boxes, padded, as a screenshot clip. */
async function clipOf(page, selectors, pad = 16) {
  const boxes = [];
  for (const s of selectors) {
    const b = await page.locator(s).first().boundingBox();
    if (b) boxes.push(b);
  }
  const x = Math.min(...boxes.map((b) => b.x)) - pad;
  const y = Math.min(...boxes.map((b) => b.y)) - pad;
  const r = Math.max(...boxes.map((b) => b.x + b.width)) + pad;
  const btm = Math.max(...boxes.map((b) => b.y + b.height)) + pad;
  return { x: Math.max(0, x), y: Math.max(0, y), width: r - Math.max(0, x), height: btm - Math.max(0, y) };
}

async function capture20(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
  });
  const page = await context.newPage();
  // Ads are placeholders in dev, and Next shows a dev badge; keep both out of the shots.
  const hideAds = () => page.addStyleTag({ content: '[class*="728px"],[class*="160px"]{visibility:hidden!important} nextjs-portal{display:none!important}' });

  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  await hideAds();

  // Replace the sample document with ours.
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+A');
  await page.evaluate((text) => document.execCommand('insertText', false, text), SAMPLE[locale]);
  await page.locator('#view-tab-preview').click();
  await page.locator('.preview-content table.frontmatter').waitFor();

  const pre = page.locator('.preview-content pre').first();
  const shotArea = ['.preview-content table.frontmatter', '.preview-content pre'];

  // 1. Front matter card + highlighted code block with its hover toolbar.
  await pre.hover();
  await page.locator('.code-block-toolbar').waitFor();
  await page.screenshot({ path: path.join(OUT, `${locale}-code-and-frontmatter.png`), clip: await clipOf(page, shotArea, 24) });

  // 2. Same block in the Dracula theme, picked from the toolbar.
  await page.locator('.code-block-toolbar select').nth(1).selectOption('dracula');
  await pre.hover();
  await page.locator('.code-block-toolbar').waitFor();
  await page.screenshot({ path: path.join(OUT, `${locale}-code-theme.png`), clip: await clipOf(page, ['.preview-content pre'], 24) });
  await page.locator('.code-block-toolbar select').nth(1).selectOption('auto');

  // 3. Style panel: front matter keys and values as separate groups. A taller
  //    window so both groups fit.
  await page.setViewportSize({ width: 1280, height: 1180 });
  await page.mouse.move(5, 5);
  await page.getByRole('button', { name: LABELS[locale].style, exact: true }).click();
  const panel = page.locator('aside[aria-labelledby="style-panel-title"]:visible');
  await panel.getByRole('button', { name: LABELS[locale].frontmatter, exact: true }).click();
  // Put the 키 group at the top of the panel so 키 and 값 are both in view.
  await panel.getByRole('button', { name: LABELS[locale].keys, exact: true })
    .evaluate((el) => el.closest('.rounded-lg')?.scrollIntoView({ block: 'start' }));
  const panelBox = await page.locator('aside[aria-labelledby="style-panel-title"]:visible').boundingBox();
  // From the preview pane's left edge, so its "Preview" label isn't cut.
  const previewBox = await page.locator('.preview-container').boundingBox();
  const left = Math.max(0, previewBox.x);
  await page.screenshot({
    path: path.join(OUT, `${locale}-style-panel.png`),
    clip: { x: left, y: panelBox.y, width: panelBox.x + panelBox.width - left, height: panelBox.height },
  });

  await context.close();
}

const OUTLINE_SAMPLE = {
  ko: [
    '# 2026년 4분기 서비스 운영 보고서',
    '',
    '## 요약',
    '',
    '4분기에는 신규 가입이 늘고 장애 시간이 크게 줄었습니다. 아래에 지표, 주요 작업, 다음 분기 계획을 정리합니다.',
    '',
    '## 핵심 지표',
    '',
    '### 사용자',
    '',
    '월간 활성 사용자는 지난 분기보다 18% 늘었습니다. 재방문율도 꾸준히 올라 처음으로 40%를 넘었습니다.',
    '',
    '### 안정성',
    '',
    '가용성은 99.97%로 목표를 넘겼습니다. 장애는 두 건 있었고, 모두 30분 안에 복구했습니다.',
    '',
    '### 성능',
    '',
    '첫 화면 표시 시간은 평균 1.2초로 0.4초 줄었습니다. 이미지 압축과 캐시 정책 정리가 효과를 냈습니다.',
    '',
    '## 주요 작업',
    '',
    '### 결제 개편',
    '',
    '결제 단계를 다섯 단계에서 세 단계로 줄였습니다. 결제 이탈률은 9%포인트 내려갔습니다.',
    '',
    '### 검색 개선',
    '',
    '오타가 있어도 결과가 나오도록 검색을 바꿨습니다. 검색 후 클릭 비율이 눈에 띄게 올랐습니다.',
    '',
    '## 다음 분기 계획',
    '',
    '- 모바일 앱 알림 개편',
    '- 관리자 화면 권한 세분화',
    '- 데이터 백업 주기 단축',
    '',
    '## 부록',
    '',
    '세부 수치와 측정 방법은 별도 문서에 정리했습니다.',
    '',
  ].join('\n'),
  en: [
    '# Q4 2026 Service Operations Report',
    '',
    '## Summary',
    '',
    'Sign-ups grew this quarter and downtime dropped sharply. Below are the metrics, the main work, and the plan for next quarter.',
    '',
    '## Key metrics',
    '',
    '### Users',
    '',
    'Monthly active users rose 18% over last quarter. Returning visitors kept climbing and passed 40% for the first time.',
    '',
    '### Reliability',
    '',
    'Availability reached 99.97%, beating the target. There were two incidents, both resolved within 30 minutes.',
    '',
    '### Performance',
    '',
    'Time to first render averaged 1.2 seconds, 0.4 seconds faster. Image compression and a tidier cache policy paid off.',
    '',
    '## Main work',
    '',
    '### Checkout redesign',
    '',
    'Checkout went from five steps to three. Drop-off at checkout fell by 9 percentage points.',
    '',
    '### Better search',
    '',
    'Search now finds results despite typos. Click-through after searching rose noticeably.',
    '',
    '## Next quarter',
    '',
    '- Rework mobile app notifications',
    '- Finer-grained admin permissions',
    '- More frequent data backups',
    '',
    '## Appendix',
    '',
    'Detailed figures and how they were measured are in a separate document.',
    '',
  ].join('\n'),
};

const OUTLINE_LABEL = { ko: '목차', en: 'Outline' };

async function capture23(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 1680, height: 860 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
  });
  const page = await context.newPage();
  const hideAds = () => page.addStyleTag({ content: '[class*="728px"],[class*="160px"],[class*="90px"]{visibility:hidden!important} nextjs-portal{display:none!important}' });

  // 1. Preview outline: the floating card beside a report, mid-way through.
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  await hideAds();
  const editor = page.locator('.cm-content');
  await editor.click();
  await page.keyboard.press('Control+A');
  await page.evaluate((text) => document.execCommand('insertText', false, text), OUTLINE_SAMPLE[locale]);
  await page.locator('#view-tab-preview').click();
  const outlineButton = page.locator('button[aria-pressed]', { hasText: OUTLINE_LABEL[locale] });
  await outlineButton.click();
  const card = page.locator(`nav[aria-label="${OUTLINE_LABEL[locale]}"]`);
  await card.waitFor();
  // Scroll so a sub-section is current, then let the highlight settle.
  await page.evaluate(() => {
    const c = document.querySelector('.preview-container');
    const h = [...document.querySelectorAll('.preview-content h3')][2];
    c.scrollTop = h.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 16;
  });
  await page.waitForTimeout(400);
  await page.mouse.move(5, 5);
  const area = await page.locator('.preview-container').boundingBox();
  const toolbar = await outlineButton.boundingBox();
  const top = toolbar.y - 10;
  await page.screenshot({
    path: path.join(OUT, `${locale}-preview-outline.png`),
    clip: { x: area.x, y: top, width: area.width, height: Math.min(area.y + area.height, 700) - top },
  });

  // 2. Blog post: the table of contents that follows down the page.
  await page.goto(`${BASE}/${locale}/blog/markdown-basics`, { waitUntil: 'networkidle' });
  await hideAds();
  await page.evaluate(() => {
    const c = document.querySelector('.h-screen.overflow-y-auto');
    const h = [...document.querySelectorAll('article h2')][1];
    c.scrollTop = h.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 40;
  });
  await page.waitForTimeout(400);
  const row = await page.locator('main').first().boundingBox();
  const aside = await page.locator('aside nav').first().boundingBox();
  const x = row.x - 16;
  await page.screenshot({
    path: path.join(OUT, `${locale}-blog-toc.png`),
    clip: { x, y: 0, width: aside.x + aside.width + 24 - x, height: 640 },
  });

  await context.close();
}

async function capture1201(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1600 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '[class*="728px"],[class*="160px"],[class*="90px"]{visibility:hidden!important} nextjs-portal{display:none!important}' });

  // The sample document a fresh profile opens with shows every alert kind.
  await page.locator('#view-tab-preview').click();
  const alerts = page.locator('.preview-content .markdown-alert');
  await alerts.first().waitFor();
  // Alert 0 is the tip about front matter; 1–6 are the alerts section.
  // Scroll it below the sticky width ruler at the top of the preview.
  await alerts.nth(1).evaluate((el) => {
    el.scrollIntoView({ block: 'start' });
    el.closest('.preview-container')?.scrollBy(0, -120);
  });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  const first = await alerts.nth(1).boundingBox();
  const last = await alerts.nth(6).boundingBox();
  // The code block above sits 16px over the first alert; keep the top pad under that.
  const pad = 24;
  const top = 12;
  await page.screenshot({
    path: path.join(OUT, `${locale}-alerts.png`),
    clip: { x: first.x - pad, y: first.y - top, width: first.width + pad * 2, height: last.y + last.height - first.y + top + pad },
  });

  // 2. Inspect: with the style panel open, click the warning alert in the
  //    preview (selects 알림, opens its 경고 colours) and hover it for the
  //    box-model highlight.
  await page.setViewportSize({ width: 1280, height: 820 });
  await page.getByRole('button', { name: INSPECT_LABELS[locale].style, exact: true }).click();
  const panel = page.locator('aside[aria-labelledby="style-panel-title"]:visible');
  await panel.waitFor();
  const warning = page.locator('.preview-content .markdown-alert-warning:visible').first();
  await warning.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await warning.click();
  await panel.getByRole('button', { name: INSPECT_LABELS[locale].warning, exact: true })
    .evaluate((el) => el.closest('.rounded-lg')?.scrollIntoView({ block: 'center' }));
  await warning.hover();
  await page.locator('.inspect-overlay:visible').waitFor();
  await page.waitForTimeout(300);
  const previewBox = await page.locator('.preview-container:visible').boundingBox();
  const panelBox = await panel.boundingBox();
  await page.screenshot({
    path: path.join(OUT, `${locale}-inspect.png`),
    clip: {
      x: previewBox.x,
      y: panelBox.y,
      width: panelBox.x + panelBox.width - previewBox.x,
      height: Math.min(panelBox.height, 820 - panelBox.y),
    },
  });

  await context.close();
}

const INSPECT_LABELS = {
  ko: { style: '스타일 설정', warning: '경고 (WARNING)' },
  en: { style: 'Style settings', warning: 'Warning' },
};

// 2026-12-02: the sample document's "More syntax" section — highlight, emoji,
// keys, footnote ref, math, a Mermaid diagram, a ::: alert and an opened
// :::details block with a definition list.
async function capture1202(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 1800 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: '[class*="728px"],[class*="160px"],[class*="90px"]{visibility:hidden!important} nextjs-portal{display:none!important}' });

  await page.locator('#view-tab-preview').click();
  const heading = page.locator(`.preview-content h2#${MORE_SYNTAX_ID[locale]}`);
  await heading.waitFor();
  await page.locator('.preview-content .mermaid-diagram svg').waitFor();
  const details = page.locator('.preview-content details.markdown-details').first();
  await details.locator('summary').click();
  await heading.evaluate((el) => {
    el.scrollIntoView({ block: 'start' });
    el.closest('.preview-container')?.scrollBy(0, -120);
  });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  const first = await heading.boundingBox();
  const last = await details.boundingBox();
  const pad = 24;
  await page.screenshot({
    path: path.join(OUT, `${locale}-syntax.png`),
    clip: { x: first.x - pad, y: first.y - pad, width: first.width + pad * 2, height: last.y + last.height - first.y + pad * 2 },
  });

  await context.close();
}

const MORE_SYNTAX_ID = { ko: '더-많은-문법', en: 'more-syntax' };

/** A short weekly report: saved (v1), kept twice (v2 named, v3), then continued from v1 (v4). */
const REPORT = {
  ko: {
    name: '주간 보고',
    label: '1차 검토',
    lines: [
      '# 주간 보고',
      '',
      '## 이번 주 한 일',
      '',
      '- 로그인 화면 디자인 확정',
      '- 결제 모듈 연동 테스트',
      '- 고객 문의 12건 처리',
      '',
      '## 다음 주 할 일',
      '',
      '- 결제 모듈 배포',
      '- 알림 메일 문구 정리',
      '',
      '## 이슈',
      '',
      '- 결제 테스트 서버가 가끔 느립니다.',
      '',
      '## 참고',
      '',
      '- 회의록은 공유 폴더에 있습니다.',
      '- 다음 회의는 목요일 오후 2시입니다.',
    ],
    v2: [['12건', '15건'], ['결제 모듈 배포', '결제 모듈 운영 배포']],
    v3: [
      ['가끔 느립니다.', '가끔 느립니다.\n- 배포 전에 보안 점검이 필요합니다.'],
      ['목요일 오후 2시', '금요일 오전 10시'],
    ],
    v4: [['디자인 확정', '디자인 재검토']],
    working: [['문구 정리', '문구 정리\n- 디자인 리뷰 일정 잡기']],
  },
  en: {
    name: 'Weekly report',
    label: 'First review',
    lines: [
      '# Weekly report',
      '',
      '## Done this week',
      '',
      '- Finalized the sign-in screen design',
      '- Tested the payment integration',
      '- Answered 12 customer questions',
      '',
      '## Next week',
      '',
      '- Release the payment module',
      '- Tidy up the notification emails',
      '',
      '## Issues',
      '',
      '- The payment test server is sometimes slow.',
      '',
      '## Notes',
      '',
      '- Meeting notes are in the shared folder.',
      '- The next meeting is Thursday at 2 pm.',
    ],
    v2: [['12 customer', '15 customer'], ['the payment module', 'the payment module to production']],
    v3: [
      ['sometimes slow.', 'sometimes slow.\n- Needs a security review before release.'],
      ['Thursday at 2 pm', 'Friday at 10 am'],
    ],
    v4: [['Finalized the sign-in', 'Reopened the sign-in']],
    working: [['notification emails', 'notification emails\n- Schedule a design review']],
  },
};

const HISTORY_LABELS = {
  ko: { history: '버전 기록', more: '더 보기', checkout: '이 버전에서 이어 쓰기', pickTwo: '두 버전 골라 비교', compare: '선택한 두 버전 비교' },
  en: { history: 'Version history', more: 'More actions', checkout: 'Continue from this version', pickTwo: 'Pick two to compare', compare: 'Compare selected' },
};

/** The report's text after applying each step's replacements in turn. */
function reportText(locale, steps) {
  let text = REPORT[locale].lines.join('\n') + '\n';
  for (const step of steps) for (const [from, to] of REPORT[locale][step]) text = text.replace(from, to);
  return text;
}

// 2026-12-04: version history and comparison — the "keep as a new version?"
// card after saving, the history with a branch, and two versions compared.
async function capture1204(browser, locale) {
  // Narrower than the other scenes so whole-window shots stay readable at the
  // changelog's column width.
  const context = await browser.newContext({
    viewport: { width: 1024, height: 768 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  // The banner row is collapsed rather than left blank, since these shots show the whole window.
  await page.addStyleTag({
    content: 'div:has(> [class*="728px"]),nextjs-portal,[data-sonner-toaster]{display:none!important}',
  });
  const L = HISTORY_LABELS[locale];
  const prompt = page.getByTestId('save-version-prompt');
  const setText = async (text) => {
    await page.locator('.cm-content').click();
    await page.keyboard.press('Control+a');
    await page.evaluate((t) => document.execCommand('insertText', false, t), text);
  };
  // Save, then keep the new version from the card with a second Ctrl+S.
  const saveAndKeep = async (text) => {
    await setText(text);
    await page.keyboard.press('Control+s');
    await prompt.waitFor();
    await page.keyboard.press('Control+s');
    await prompt.waitFor({ state: 'detached' });
  };

  // The first save of a new document is v1.
  await setText(reportText(locale, []));
  await page.keyboard.press('Control+s');
  await page.locator('#document-name').fill(REPORT[locale].name);
  await page.locator('#document-name').press('Enter');
  await page.locator('#document-name').waitFor({ state: 'detached' });
  await page.waitForTimeout(500);

  // 1. Saving again asks, without covering the editor, whether to keep a version.
  await setText(reportText(locale, ['v2']));
  await page.keyboard.press('Control+s');
  await prompt.waitFor();
  await prompt.getByText('+2').waitFor();
  await prompt.getByRole('textbox').fill(REPORT[locale].label);
  await page.mouse.move(5, 5);
  // The top of the window, with the card over the document being edited.
  const promptBox = await prompt.boundingBox();
  await page.screenshot({
    path: path.join(OUT, `${locale}-save-prompt.png`),
    // Down past the preview's second heading, so it isn't cut through.
    clip: { x: 0, y: 0, width: 1024, height: promptBox.y + promptBox.height + 64 },
  });
  await prompt.getByRole('textbox').press('Enter');
  await prompt.waitFor({ state: 'detached' });

  await saveAndKeep(reportText(locale, ['v2', 'v3']));

  // Continue from v1, keep v4 there, and leave an edit unkept.
  await page.getByRole('button', { name: L.history, exact: true }).click();
  const panel = page.getByTestId('history-panel');
  const rows = panel.locator('li:has([data-version-row])');
  await rows.nth(2).waitFor();
  await rows.nth(2).getByRole('button', { name: L.more }).click();
  await page.getByRole('menuitem', { name: L.checkout }).click();
  await page.waitForTimeout(500);
  await saveAndKeep(reportText(locale, ['v4']));
  await setText(reportText(locale, ['v4', 'working']));
  await panel.getByTestId('working-state-row').getByText('+1').waitFor();

  // 2. The history: v4 continues from v1, v2 and v3 stay on the other branch.
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  const lastRow = await rows.last().boundingBox();
  await page.screenshot({
    path: path.join(OUT, `${locale}-history.png`),
    clip: { x: 0, y: 0, width: 1024, height: lastRow.y + lastRow.height + 16 },
  });

  // 3. v1 and v3 compared side by side, changed words marked.
  await panel.getByRole('button', { name: L.pickTwo }).click();
  await panel.getByRole('checkbox', { name: 'v1', exact: true }).check();
  await panel.getByRole('checkbox', { name: 'v3', exact: true }).check();
  await panel.getByRole('button', { name: L.compare }).click();
  const view = page.getByTestId('compare-view');
  await view.locator('.diff-row ins').first().waitFor();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  const viewBox = await view.boundingBox();
  const lastDiffRow = await view.locator('.diff-row').last().boundingBox();
  await page.screenshot({
    path: path.join(OUT, `${locale}-compare.png`),
    clip: { x: viewBox.x, y: viewBox.y, width: viewBox.width, height: lastDiffRow.y + lastDiffRow.height + 16 - viewBox.y },
  });

  await context.close();
}

/** Saved documents for the comparison picker: two weekly reports and two others. */
const PICK_DOCUMENTS = {
  ko: {
    current: '주간 보고 (12월 1주)',
    previous: '주간 보고 (11월 4주)',
    notes: '회의록 (12월 3일)',
    overview: '제품 소개서',
    notesText: '# 회의록\n\n- 결제 모듈 운영 배포 일정 확인\n- 디자인 리뷰는 다음 주에\n',
    overviewText: '# 제품 소개서\n\n마크다운으로 쓰고 PDF로 내보냅니다.\n',
  },
  en: {
    current: 'Weekly report (Dec, week 1)',
    previous: 'Weekly report (Nov, week 4)',
    notes: 'Meeting notes (Dec 3)',
    overview: 'Product overview',
    notesText: '# Meeting notes\n\n- Check the payment module release date\n- Design review next week\n',
    overviewText: '# Product overview\n\nWrite in Markdown and export to PDF.\n',
  },
};

const PICK_LABELS = {
  ko: { compare: '문서 비교…' },
  en: { compare: 'Compare documents…' },
};

// 2026-12-06: starting a comparison — the comparison tab lists what to compare
// with, and the sidebar picks a document with one click.
async function capture1206(browser, locale) {
  const context = await browser.newContext({
    // Taller than 12-04's scenes, so the sidebar's document list shows all four.
    viewport: { width: 1024, height: 900 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  const D = PICK_DOCUMENTS[locale];
  const hour = 60 * 60 * 1000;
  const now = Date.now();
  const documents = [
    { id: 'doc-current', name: D.current, content: reportText(locale, ['v2']), updatedAt: now - 2 * hour },
    { id: 'doc-notes', name: D.notes, content: D.notesText, updatedAt: now - 30 * hour },
    { id: 'doc-overview', name: D.overview, content: D.overviewText, updatedAt: now - 75 * hour },
    { id: 'doc-previous', name: D.previous, content: reportText(locale, []), updatedAt: now - 170 * hour },
  ].map((d) => ({ ...d, folderId: 'root', createdAt: d.updatedAt }));
  // The report and the meeting notes are open; clean tabs read their text from the documents.
  const tabs = [
    { id: 'tab-current', documentId: 'doc-current', title: D.current, content: '', isDirty: false },
    { id: 'tab-notes', documentId: 'doc-notes', title: D.notes, content: '', isDirty: false },
  ];
  await context.addInitScript(
    ({ documents, tabs }) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('printmd-extension-banner-dismissed', '1');
      localStorage.setItem('printmd-documents', JSON.stringify({ state: { documents, folders: [] }, version: 0 }));
      localStorage.setItem('printmd-tabs', JSON.stringify({ state: { tabs, activeTabId: 'tab-current' }, version: 0 }));
      localStorage.setItem('printmd-ui', JSON.stringify({ state: { isSidebarOpen: true, viewMode: 'split' }, version: 0 }));
    },
    { documents, tabs },
  );
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({
    content: 'div:has(> [class*="728px"]),nextjs-portal,[data-sonner-toaster]{display:none!important}',
  });

  // An edit not saved yet, so the report's saved text is offered too.
  const edited = `${reportText(locale, ['v2'])}${REPORT[locale].working[0][1].split('\n')[1]}\n`;
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.evaluate((t) => document.execCommand('insertText', false, t), edited);

  // Start from the sidebar: the comparison tab lists what to compare the report with.
  await page.getByRole('button', { name: PICK_LABELS[locale].compare, exact: true }).click();
  const picker = page.getByTestId('compare-picker');
  await picker.locator('li').last().waitFor();
  // Point at a document in the sidebar, as if about to click it. The mouse is
  // moved there directly: hover() would scroll the sidebar past its heading.
  const row = await page.locator('aside [data-tree-id="doc-doc-previous"]').boundingBox();
  await page.mouse.move(row.x + 60, row.y + row.height / 2);
  await page.waitForTimeout(300);
  const lastItem = await picker.locator('li').last().boundingBox();
  await page.screenshot({
    path: path.join(OUT, `${locale}-compare-picker.png`),
    clip: { x: 0, y: 0, width: 1024, height: lastItem.y + lastItem.height + 32 },
  });

  await context.close();
}

const SALES = {
  ko: {
    title: '3분기 지점별 매출',
    intro: '지점별 월 매출(단위: 만 원)과 담당자 의견을 정리했습니다. 표가 길어 여러 쪽에 걸쳐 인쇄됩니다.',
    head: '| 월 | 지점 | 매출 | 담당자 의견 |',
    months: ['7', '8', '9'],
    branches: ['강남', '판교', '신촌', '잠실', '분당', '일산', '수원', '인천', '대전', '대구', '부산', '광주'],
    notes: [
      '신규 고객 유입이 늘어 목표를 넘겼습니다.',
      '전월과 비슷합니다.',
      '리뉴얼 공사로 2주간 쉬었습니다.',
      '온라인 주문 비중이 커졌습니다.',
    ],
  },
  en: {
    title: 'Q3 sales by branch',
    intro: 'Monthly sales for each branch in thousands of dollars, with notes from the branch managers. The table runs over several pages.',
    head: '| Month | Branch | Sales | Manager notes |',
    months: ['Jul', 'Aug', 'Sep'],
    branches: ['Seattle', 'Portland', 'Denver', 'Austin', 'Chicago', 'Boston', 'Atlanta', 'Miami', 'Dallas', 'Phoenix', 'San Diego', 'Detroit'],
    notes: [
      'New customers pushed it past target.',
      'Flat on last month.',
      'Closed for two weeks for a store refit, so sales dipped. Expected to recover from October.',
      'Online orders took a bigger share.',
    ],
  },
};

function salesText(locale) {
  const S = SALES[locale];
  const rows = [];
  S.months.forEach((month, m) =>
    S.branches.forEach((branch, b) => {
      const i = m * S.branches.length + b;
      rows.push(`| ${month} | ${branch} | ${(3000 + ((i * 373) % 2000)).toLocaleString('en-US')} | ${S.notes[i % S.notes.length]} |`);
    }),
  );
  return [`# ${S.title}`, '', S.intro, '', S.head, '|---|---|---:|---|', ...rows, ''].join('\n');
}

const REPORT_1210 = {
  ko: {
    overview: [
      '이 보고서는 세 가지 입력 변수로 불량 여부를 예측하는 모델의 실험 결과를 정리합니다.',
      '데이터는 지난 6개월 동안 생산 라인 세 곳에서 모은 1만 2천 건입니다. 측정값이 비어 있는 120건은 제외했습니다.',
      '학습과 검증은 8:2로 나눴고, 같은 실험을 다섯 번 반복해 평균을 냈습니다.',
      '기존 규칙 기반 판정과 비교해 정확도와 재현율이 얼마나 달라지는지 봅니다.',
      '모델의 형태와 결과는 아래 2장과 3장에 있습니다.',
    ],
    model: '## 2. 모델',
    modelIntro: '예측값은 변수와 그 상호작용 항의 다항식으로 구합니다.',
    results: '## 3. 결과',
    head: '| 조건 | 정확도 | 재현율 |',
    rows: ['| 규칙 기반 | 0.82 | 0.61 |', '| 1차 항만 | 0.88 | 0.74 |', '| 상호작용 포함 | 0.93 | 0.86 |'],
    conclusion: '상호작용 항을 넣으면 재현율이 0.74에서 0.86으로 올라, 놓치는 불량이 크게 줄어듭니다.',
    next: [
      '## 4. 다음 단계',
      '다음 달에는 생산 라인 두 곳의 데이터를 더해 같은 실험을 반복합니다.',
      '규칙 기반 판정과 함께 2주 동안 시범 운영한 뒤 전환 여부를 정합니다.',
    ],
    target: '재현율이',
  },
  en: {
    overview: [
      'This report sums up experiments with a model that predicts defects from three input variables.',
      'The data is 12,000 records from three production lines over the last six months. The 120 records with missing measurements were left out.',
      'Training and validation were split 80/20, and each experiment was run five times and averaged.',
      'We compare accuracy and recall against the existing rule-based check.',
      'The model and the results are in sections 2 and 3 below.',
    ],
    model: '## 2. Model',
    modelIntro: 'The prediction is a polynomial in the variables and their interaction terms.',
    results: '## 3. Results',
    head: '| Setup | Accuracy | Recall |',
    rows: ['| Rule-based | 0.82 | 0.61 |', '| Linear terms only | 0.88 | 0.74 |', '| With interactions | 0.93 | 0.86 |'],
    conclusion: 'Adding the interaction terms lifts recall from 0.74 to 0.86, so far fewer defects slip through.',
    next: [
      '## 4. Next steps',
      'Next month we repeat the experiment with data from two more production lines.',
      'The model will run alongside the rule-based check for two weeks before we decide whether to switch.',
    ],
    target: 'recall',
  },
};

function report1210Text(locale) {
  const R = REPORT_1210[locale];
  return [
    locale === 'ko' ? '# 불량 예측 실험 보고서' : '# Defect prediction report',
    '',
    locale === 'ko' ? '## 1. 개요' : '## 1. Overview',
    '',
    ...R.overview.flatMap((p) => [p, '']),
    R.model,
    '',
    R.modelIntro,
    '',
    '$$',
    '\\hat{y} = \\beta_0 + \\beta_1 x_1 + \\beta_2 x_2 + \\beta_3 x_3 + \\beta_4 x_1 x_2 + \\beta_5 x_1 x_3 + \\beta_6 x_2 x_3 + \\beta_7 x_1^2 + \\beta_8 x_2^2 + \\beta_9 x_3^2 + \\varepsilon',
    '$$',
    '',
    R.results,
    '',
    R.head,
    '|---|---:|---:|',
    ...R.rows,
    '',
    R.conclusion,
    '',
    ...R.next.flatMap((p) => [p, '']),
  ].join('\n');
}

const PDF_LABELS = {
  ko: { exportPdf: 'PDF 저장' },
  en: { exportPdf: 'Export PDF' },
};

// 2026-12-10: PDF pages that break between table rows and repeat the header,
// and double-clicking the preview to jump to the source in the editor (with a
// long formula wrapping in the preview).
async function capture1210(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 820 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
    localStorage.setItem('printmd-ui', JSON.stringify({ state: { viewMode: 'split' }, version: 0 }));
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({
    content: 'div:has(> [class*="728px"]),aside[class*="160px"],nextjs-portal,[data-sonner-toaster]{display:none!important}',
  });

  const setDocument = async (text) => {
    await page.locator('.cm-content').click();
    await page.keyboard.press('ControlOrMeta+a');
    await page.evaluate((t) => document.execCommand('insertText', false, t), text);
  };

  // 1. The PDF preview where the table runs from page 1 onto page 2.
  await setDocument(salesText(locale));
  await page.getByRole('button', { name: PDF_LABELS[locale].exportPdf, exact: true }).click();
  await page.waitForFunction(() => {
    const frame = document.querySelector('.paged-preview iframe');
    return frame && frame.style.opacity === '1' && frame.contentDocument?.querySelectorAll('.print-page').length > 1;
  });
  // Bring the boundary between pages 1 and 2 to the middle of the preview,
  // and crop from the top of a row on page 1 to the bottom of a row on page
  // 2: a crop through a row would look like the very cut this fixes.
  const crop = await page.evaluate(() => {
    const frame = document.querySelector('.paged-preview iframe');
    const scroller = frame.closest('.overflow-auto');
    const scale = frame.getBoundingClientRect().height / frame.offsetHeight;
    const sheets = frame.contentDocument.querySelectorAll('.print-page');
    const pageTop = () => frame.getBoundingClientRect().top + sheets[1].offsetTop * scale;
    scroller.scrollTop += pageTop() - scroller.getBoundingClientRect().top - scroller.clientHeight / 2;
    // Rows shown on a sheet, in page coordinates.
    const rows = (sheet) => {
      const slice = sheet.querySelector('.print-page-content > .print-slice:last-child');
      const s = slice.getBoundingClientRect();
      return [...slice.querySelectorAll('tbody tr')]
        .map((tr) => tr.getBoundingClientRect())
        .filter((r) => r.bottom > s.top + 1 && r.top < s.bottom - 1);
    };
    const box = frame.getBoundingClientRect();
    const y = (inner) => box.top + inner * scale;
    // Only rows fully inside the scroller, which sits under the modal's header.
    const view = scroller.getBoundingClientRect();
    const before = rows(sheets[0]).slice(-4).find((r) => y(r.top) >= view.top + 4);
    const after = rows(sheets[1]).slice(0, 3).filter((r) => y(r.bottom) <= view.bottom - 4).at(-1);
    return { x: box.x, width: box.width, top: y(before.top), bottom: y(after.bottom) };
  });
  await page.mouse.move(5, 5);
  await page.waitForTimeout(300);
  await page.screenshot({
    path: path.join(OUT, `${locale}-pdf-table-pages.png`),
    clip: { x: crop.x - 24, y: crop.top - 1, width: crop.width + 48, height: crop.bottom - crop.top + 2 },
  });
  await page.locator('.print-preview-modal').getByRole('button').first().click();
  await page.locator('.paged-preview').waitFor({ state: 'detached' });

  // 2. Double-click a word in the preview: the editor jumps to it, selects it
  //    and flashes its line.
  await setDocument(report1210Text(locale));
  await page.locator('.cm-scroller').evaluate((el) => el.scrollTo(0, 0));
  const target = REPORT_1210[locale].target;
  const point = await page.evaluate((word) => {
    const article = document.querySelector('.preview-container .preview-content');
    // Start the view at section 2's heading just under the sticky width
    // ruler; the text above it is then fully hidden, not cut in half.
    const heading = [...article.querySelectorAll('h2')][1];
    const container = article.closest('.preview-container');
    const ruler = [...container.querySelectorAll('*')].find((el) => /^\d+px$/.test(el.textContent.trim()) && el.children.length === 0);
    const rulerBottom = ruler ? ruler.getBoundingClientRect().bottom : container.getBoundingClientRect().top;
    container.scrollTop += heading.getBoundingClientRect().top - rulerBottom - 24;
    // The conclusion: the last paragraph with the word (the overview has it too).
    const paragraph = [...article.querySelectorAll('p')].filter((p) => p.textContent.includes(word)).at(-1);
    const walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const at = node.nodeValue.indexOf(word);
      if (at === -1) continue;
      const range = document.createRange();
      range.setStart(node, at);
      range.setEnd(node, at + Math.min(word.length, 3));
      const r = range.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    }
    return null;
  }, target);
  await page.mouse.dblclick(point.x, point.y);
  await page.mouse.move(point.x + 60, point.y + 40);
  await page.waitForTimeout(150);
  await page.screenshot({
    path: path.join(OUT, `${locale}-jump-to-source.png`),
    clip: await clipOf(page, ['main'], 0),
  });

  await context.close();
}

/** A weekly report as saved, and as edited since: the preview comparison's sample. */
const REPORT_1218 = {
  ko: {
    name: '주간 보고 (12월 1주)',
    saved: [
      '# 주간 보고 (12월 1주)',
      '',
      '다음 회의는 **목요일 오후 2시**에 3층 회의실에서 합니다.',
      '',
      '## 이번 주 한 일',
      '',
      '- 로그인 화면 개선',
      '- 결제 오류 수정',
      '- [ ] 결제 모듈 운영 배포',
      '',
      '## 지표',
      '',
      '| 항목 | 이번 주 | 지난주 |',
      '| --- | ---: | ---: |',
      '| 신규 가입 | 128 | 97 |',
      '| 결제 오류 | 12 | 21 |',
      '',
      '지난주에 미룬 일은 다음 주로 넘깁니다.',
    ],
    edited: [
      '# 주간 보고 (12월 1주)',
      '',
      '다음 회의는 **금요일 오전 10시**에 3층 회의실에서 합니다.',
      '',
      '## 이번 주 한 일',
      '',
      '- 로그인 화면 개선 및 접근성 점검',
      '- 결제 오류 수정',
      '- [x] 결제 모듈 운영 배포',
      '- 버전 기록 기획',
      '',
      '## 지표',
      '',
      '| 항목 | 이번 주 | 지난주 |',
      '| --- | ---: | ---: |',
      '| 신규 가입 | 135 | 97 |',
      '| 결제 오류 | 12 | 21 |',
      '| 환불 요청 | 4 | 6 |',
      '',
      '> [!NOTE]',
      '> 다음 주에는 비교 화면 시안을 공유합니다.',
    ],
  },
  en: {
    name: 'Weekly report (Dec, week 1)',
    saved: [
      '# Weekly report (Dec, week 1)',
      '',
      'The next meeting is **Thursday at 2pm** in the third-floor meeting room.',
      '',
      '## Done this week',
      '',
      '- Improved the sign-in screen',
      '- Fixed payment errors',
      '- [ ] Release the payment module',
      '',
      '## Numbers',
      '',
      '| Item | This week | Last week |',
      '| --- | ---: | ---: |',
      '| New sign-ups | 128 | 97 |',
      '| Payment errors | 12 | 21 |',
      '',
      'Anything left over from last week moves to next week.',
    ],
    edited: [
      '# Weekly report (Dec, week 1)',
      '',
      'The next meeting is **Friday at 10am** in the third-floor meeting room.',
      '',
      '## Done this week',
      '',
      '- Improved the sign-in screen and checked accessibility',
      '- Fixed payment errors',
      '- [x] Release the payment module',
      '- Planned version history',
      '',
      '## Numbers',
      '',
      '| Item | This week | Last week |',
      '| --- | ---: | ---: |',
      '| New sign-ups | 135 | 97 |',
      '| Payment errors | 12 | 21 |',
      '| Refund requests | 4 | 6 |',
      '',
      '> [!NOTE]',
      '> Next week we share the first design of the comparison screen.',
    ],
  },
};

// 2026-12-24: the comparison's Preview view — the report as saved against its
// unsaved edits, changes marked on the rendered document.
async function capture1218(browser, locale) {
  const context = await browser.newContext({
    // Tall enough for the whole report: the comparison scrolls inside the window.
    viewport: { width: 1024, height: 1200 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  const R = REPORT_1218[locale];
  const now = Date.now();
  const documents = [
    {
      id: 'doc-report',
      name: R.name,
      content: R.saved.join('\n') + '\n',
      folderId: 'root',
      createdAt: now - 26 * 60 * 60 * 1000,
      updatedAt: now - 2 * 60 * 60 * 1000,
    },
  ];
  const tabs = [
    { id: 'tab-report', documentId: 'doc-report', title: R.name, content: R.edited.join('\n') + '\n', isDirty: true },
    {
      id: 'tab-compare',
      documentId: null,
      title: '',
      content: '',
      isDirty: false,
      compare: {
        left: { kind: 'document', documentId: 'doc-report' },
        right: { kind: 'working', tabId: 'tab-report', documentId: 'doc-report' },
        mode: 'rendered',
        options: { collapse: true, granularity: 'word', ignoreWhitespace: false },
      },
    },
  ];
  await context.addInitScript(
    ({ documents, tabs }) => {
      if (sessionStorage.getItem('seeded')) return;
      sessionStorage.setItem('seeded', '1');
      localStorage.setItem('printmd-extension-banner-dismissed', '1');
      localStorage.setItem('printmd-documents', JSON.stringify({ state: { documents, folders: [] }, version: 0 }));
      localStorage.setItem('printmd-tabs', JSON.stringify({ state: { tabs, activeTabId: 'tab-compare' }, version: 0 }));
      localStorage.setItem('printmd-ui', JSON.stringify({ state: { isSidebarOpen: false, viewMode: 'split' }, version: 0 }));
    },
    { documents, tabs },
  );
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({
    content: 'div:has(> [class*="728px"]),nextjs-portal,[data-sonner-toaster]{display:none!important}',
  });

  const view = page.getByTestId('compare-view');
  const article = view.locator('[data-testid="rendered-diff"] article');
  await article.locator('ins.diff-ins').first().waitFor();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  const viewBox = await view.boundingBox();
  const last = await article.locator(':scope > *').last().boundingBox();
  await page.screenshot({
    path: path.join(OUT, `${locale}-compare-preview.png`),
    clip: { x: viewBox.x, y: viewBox.y, width: viewBox.width, height: last.y + last.height + 32 - viewBox.y },
  });

  await context.close();
}

const CELADON = {
  ko: {
    style: '스타일 설정',
    tab: '프리셋',
    preset: /^청자/,
    lines: [
      '# 동네 서점 운영 보고서',
      '',
      '세 매장을 열두 달 동안 살펴본 기록입니다. **방문객이 늘어난 매장**은 머무를 이유를 하나씩 늘렸습니다.',
      '',
      '> 저녁을 보내러 왔다가 책을 들고 나갔다.',
      '',
      '## 매장별 결과',
      '',
      '| 매장 | 평균 체류 | 재방문율 |',
      '|---|---|---|',
      '| 연남점 | 48분 | 41% |',
      '| 망원점 | 37분 | 36% |',
      '| 성수점 | 52분 | 44% |',
      '',
    ],
  },
  en: {
    style: 'Style settings',
    tab: 'Preset',
    preset: /^Celadon/,
    lines: [
      '# Neighborhood bookshop report',
      '',
      'Notes from twelve months in three shops. **The shops that drew more visitors** kept adding reasons to stay.',
      '',
      '> They came to spend the evening and left with a book.',
      '',
      '## Results by shop',
      '',
      '| Shop | Average stay | Return rate |',
      '|---|---|---|',
      '| Riverside | 48 min | 41% |',
      '| Old Town | 37 min | 36% |',
      '| Station | 52 min | 44% |',
      '',
    ],
  },
};

// 2026-12-28: the Celadon preset, picked in the style panel.
async function capture1228(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 1100 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.cm-content').waitFor();
  await page.waitForTimeout(1000);
  await page.addStyleTag({
    content: 'div:has(> [class*="728px"]),nextjs-portal,[data-sonner-toaster]{display:none!important}',
  });

  const C = CELADON[locale];
  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.evaluate((t) => document.execCommand('insertText', false, t), C.lines.join('\n'));
  await page.getByRole('button', { name: C.style, exact: true }).click();
  const panel = page.getByRole('complementary', { name: C.style });
  await panel.getByRole('tab', { name: C.tab, exact: true }).click();
  const preset = panel.getByRole('button', { name: C.preset });
  await preset.click();
  await page.mouse.move(5, 5);
  await page.waitForTimeout(500);
  // The whole window, down to just below the table and the picked preset.
  const table = await page.locator('.preview-content table').last().boundingBox();
  const card = await preset.boundingBox();
  const bottom = Math.max(table.y + table.height, card.y + card.height) + 24;
  await page.screenshot({
    path: path.join(OUT, `${locale}-celadon-preset.png`),
    clip: { x: 0, y: 0, width: 1200, height: bottom },
  });

  await context.close();
}

const TABLE_TOOLBAR = {
  ko: { menu: '표 스타일', preset: '진한 머리글' },
  en: { menu: 'Table style', preset: 'Solid header' },
};

// 2026-12-28: the table toolbar with its style menu open.
async function capture1228Table(browser, locale) {
  const context = await browser.newContext({
    viewport: { width: 1200, height: 1000 },
    deviceScaleFactor: 2,
    colorScheme: 'light',
    locale: locale === 'ko' ? 'ko-KR' : 'en-US',
  });
  await context.addInitScript(() => {
    localStorage.setItem('printmd-extension-banner-dismissed', '1');
  });
  const page = await context.newPage();
  await page.goto(`${BASE}/${locale}`, { waitUntil: 'domcontentloaded' });
  await page.locator('.cm-content').waitFor();
  await page.waitForTimeout(1000);
  await page.addStyleTag({
    content: 'div:has(> [class*="728px"]),nextjs-portal,[data-sonner-toaster]{display:none!important}',
  });

  await page.locator('.cm-content').click();
  await page.keyboard.press('ControlOrMeta+a');
  await page.evaluate((t) => document.execCommand('insertText', false, t), CELADON[locale].lines.join('\n'));
  const table = page.locator('.preview-content table').last();
  await table.locator('td', { hasText: '41%' }).hover();
  const toolbar = page.locator('.table-toolbar');
  await toolbar.getByRole('button', { name: TABLE_TOOLBAR[locale].menu, exact: true }).click();
  await toolbar.getByRole('button', { name: TABLE_TOOLBAR[locale].preset, exact: true }).click();
  await page.waitForTimeout(500);
  // The preview pane, from its heading to just below the table.
  const pane = await page.locator('.preview-container').boundingBox();
  const box = await table.boundingBox();
  await page.screenshot({
    path: path.join(OUT, `${locale}-table-toolbar.png`),
    clip: { x: pane.x, y: pane.y, width: pane.width, height: box.y + box.height + 28 - pane.y },
  });

  await context.close();
}

const SCENES = {
  '2026-11-20': capture20,
  '2026-11-23': capture23,
  '2026-12-01': capture1201,
  '2026-12-02': capture1202,
  '2026-12-04': capture1204,
  '2026-12-06': capture1206,
  '2026-12-10': capture1210,
  '2026-12-24': capture1218,
  '2026-12-28': async (browser, locale) => {
    await capture1228(browser, locale);
    await capture1228Table(browser, locale);
  },
};
const capture = SCENES[DATE];
if (!capture) throw new Error(`No scenes for ${DATE}. Add them to SCENES.`);

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: CHANNEL });
try {
  for (const locale of ['ko', 'en']) {
    await capture(browser, locale);
    console.log(`captured ${locale}`);
  }
} finally {
  await browser.close();
}
