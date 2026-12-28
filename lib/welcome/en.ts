import type { WelcomeContent } from './index';

/*
 * Template literals: escape backticks as \` and never write a `${` sequence.
 * Links between these documents use the names below; see ./index.ts.
 */
export const WELCOME_EN: WelcomeContent = {
  folder: 'Welcome to printmd',
  tour: 'A tour of printmd',
  documents: [
    {
      name: 'Writing and editing',
      content: `# Writing and editing

Type Markdown in the editor on the left and the preview on the right follows along. Here is everything that helps you write and revise.

## View modes

The view mode buttons at the top change the layout.

| Mode | What you see |
|:-----|:-------------|
| Editor | The editor alone |
| Split | Editor and preview side by side (default) |
| Preview | The result alone |

Drag the divider in the middle to share the width between the editor and the preview. The theme button at the top switches between light and dark.

## Toolbar

The toolbar above the editor adds bold, italic, headings, links, images, code, lists, quotes and rules. Select some text first to format just that. Bold and italic also have <kbd>Ctrl/⌘</kbd> + <kbd>B</kbd> and <kbd>Ctrl/⌘</kbd> + <kbd>I</kbd>.

## Fixing things from the preview

- **Double-click** the preview and the editor jumps to that Markdown.
- With only the preview showing, a double-click edits the block in place. \`Ctrl/⌘ + Enter\` confirms, \`Esc\` cancels.
- Click a task list checkbox and the Markdown's \`[ ]\` becomes \`[x]\`.

## Adding images

- Pick a photo from your computer with the toolbar's **Image** button, drop it on the editor, or paste a copied image.
- Images you add are kept in this browser; the document holds only a short address like \`printmd-image:…\`.
- For an image on the web, write its address: \`![description](https://…)\`.

![A ginger cat sitting next to a laptop](/welcome/cat.jpg)

*Photo by [Daniil Komov](https://unsplash.com/@dkomow) on [Unsplash](https://unsplash.com/photos/yyiF1GV5QZk)*

> [!NOTE]
> Images kept in this browser don't travel with a share link. To send them too, [download the Markdown](<Open, export and share.md#downloading>): you get a zip with the images inside.

## Pasting with formatting

Copy an answer from ChatGPT, Claude or Gemini, or part of a web page, and paste it: headings, lists, tables, code blocks and math come in as Markdown. Handy for turning writing from elsewhere into a PDF.

## Find and replace

- Inside the editor, \`Ctrl/⌘ + F\` finds and replaces in this document.
- Outside the editor, \`Ctrl/⌘ + F\` searches **every saved document** and open tab at once. Click a result to go there.

## Outline and preview width

The **Outline** button above the preview shows the document's headings and where you are; click one to go to it. **Print width** sets the preview to the width of the page's text, so lines break where they will on paper. You can also drag the ruler above the preview to set the width yourself.

## Code block toolbar

Hover over a code block in the preview to bring up its toolbar. Change the language and code theme, copy the code, and choose per block whether long lines wrap or shrink to fit.

## Table toolbar

Hover over a table in the preview to bring up its toolbar. Pick a table style such as Grid, Lines or Report, and change the header color, striped rows and cell spacing on the spot. It applies to every table in the document.

## Quote toolbar

Hover over a quote in the preview to bring up its toolbar. Pick a style such as Side bar, Box, Lines or Large serif, and change the color, background and inner spacing on the spot. It applies to every quote in the document.

The **Edit style** button on the code block, table and quote toolbars opens the style panel on that element for finer adjustments.

## Linking to other documents

Saved documents link to each other by name. Click such a link in the preview and that document opens in a tab.

\`\`\`markdown
[Styling](<Styling.md>)
[About page breaks](<PDF and printing.md#page-breaks>)
[A document in another folder](<../Meetings/December.md>)
\`\`\`

- When a name has spaces, wrap the address in \`< >\`.
- The \`.md\` at the end is optional.
- Add \`#\` and a heading to go straight to that heading. Write the heading in lower case with \`-\` for spaces.
- Links between documents in a folder you imported keep working too.

The documents in this folder are linked the same way. Try [page breaks in PDF and printing](<PDF and printing.md#page-breaks>).

## Presenting as slides

Each part separated by a \`---\` line becomes a slide. Press **Slides** at the top, move with \`←\` \`→\` or the space bar, and leave with \`Esc\`.

---

← [A tour of printmd](<A tour of printmd.md>) · Next: [Styling](<Styling.md>) →
`,
    },
    {
      name: 'Styling',
      content: `# Styling

The same Markdown can look like a report, a blog post or a handout depending on its style. Open the style panel with the **Style** button at the top or \`Ctrl/⌘ + Shift + S\`.

## Presets

Pick one of 16 themes on the **Preset** tab to change the look of the whole document at once.

| Preset | Good for |
|:-------|:---------|
| Default · Minimal | Anything, and printing |
| Document · Academic · Celadon | Reports, papers, assignments |
| Blog · Notebook | Articles, notes, meeting minutes |
| Newspaper · Elegant | Newsletters, notices |
| Dark · Terminal | Developer docs, code-heavy writing |
| Sepia · Ocean · Forest · Sunset · Pastel | Personal documents with a mood |

Once a style is just right, **Save Current Style** keeps it as your own preset, which you can also export to a file and import again.

## Styling each element

On the **Edit** tab, pick the page, headings (H1–H6), body text, lists, tasks, quotes, alerts, tables, code blocks, inline code, images or document info, and change their font, size, weight, colors, spacing and borders.

> [!TIP]
> With the style panel open, click an element in the preview to open its settings. Hovering shows the element's spacing and size.

## Colors and fonts

- **Color** tab: change color roles such as text, background, links and code background, and keep colors you use often as custom colors.
- **Font** tab: choose a built-in font or upload your own (.woff, .woff2, .ttf, .otf). Uploaded fonts go into the PDF too.

## Code themes

Code blocks are colored with the GitHub, One, Monokai, Dracula, Nord or Solarized theme. Pick one under the **Code Block** element, or per block from the toolbar that appears when you hover over a code block in the preview.

## Undo and sharing

- **Undo** and **Redo** in the style panel step through style changes. **Reset All** goes back to the start.
- The style panel's **Share** button copies a link to the current style. Whoever opens it gets the same style.

---

← Previous: [Writing and editing](<Writing and editing.md>) · Next: [PDF and printing](<PDF and printing.md>) →
`,
    },
    {
      name: 'PDF and printing',
      content: `# PDF and printing

printmd makes PDFs with your browser's own printing, so the text in them can be selected, copied and searched, and stays sharp when you zoom in.

## Saving a PDF

1. Press the **Export PDF** button at the top, or \`Ctrl/⌘ + P\`.
2. Check how the pages break in the print preview and set the paper and margins.
3. Press **Print / Save PDF**, then choose **Save as PDF** as the destination in the browser's print dialog.

The **Print** button at the top skips the preview and opens the print dialog with the current paper and margins.

## Paper and margins

| Setting | Choices |
|:--------|:--------|
| Paper size | A4, Letter, A3 |
| Orientation | Portrait, landscape |
| Margins | Top, bottom, left, right (mm) |
| Include background | Print the preset's background color too |

## Headers and footers

Turn on a header or footer to put text in its left, center and right slots. These placeholders are filled in:

| Placeholder | Becomes |
|:------------|:--------|
| \`{title}\` | The document title |
| \`{date}\` | Today's date |
| \`{page}\` | The page number |
| \`{pages}\` | The number of pages |

For example, \`{page} / {pages}\` in the middle of the footer prints as \`3 / 10\`.

## Page breaks

To start a new page at a certain spot, put a page break marker there on a line of its own.

\`\`\`markdown
<!-- pagebreak -->
\`\`\`

Pandoc's \`\\newpage\` works too. The marker doesn't show in the preview; it only affects the PDF and printing.

## Clean pages

- Table rows, pictures and lines of code that cross a page edge move to the next page instead of being cut.
- When a table continues on the next page, its header row is repeated at the top.
- Tables and code blocks wider than the paper shrink to fit.
- Collapsible blocks (\`:::details\`) print unfolded.

> [!TIP]
> Turn on **Print width** above the preview and lines break on screen where they will on paper, so you can judge the result before printing.

---

← Previous: [Styling](<Styling.md>) · Next: [Organizing and version history](<Organizing and version history.md>) →
`,
    },
    {
      name: 'Organizing and version history',
      content: `# Organizing and version history

Everything you write in printmd is kept **in this browser**. Nothing goes to a server, so there's no account to make, but your documents don't show up on other devices or browsers.

## Saving

- Press \`Ctrl/⌘ + S\` or the **Save** button at the top. The first time, choose a folder and a name.
- **Save as…** in the save options makes a copy.
- Unsaved changes put a red dot on the tab and in the sidebar. A reload keeps what you were writing.

## Document sidebar and tabs

Open the document sidebar with the button on the left. **Welcome to printmd**, where you are now, is a folder in it.

- Create folders, and drag documents and folders to reorder them or move them into another folder.
- Double-click a name to rename it.
- Click a document to open it in a tab. \`Alt + N\` opens a new tab.

> [!NOTE]
> A folder must be empty before it can be deleted. When you no longer need this guide, delete its documents first, then the folder.

## Search every document

Press \`Ctrl/⌘ + F\` outside the editor, or the search button in the sidebar, to search all saved documents and open tabs at once. You can narrow the scope to **This document**.

## Version history

Keep important moments as versions, and you can look back at them or continue from one at any time.

1. After you edit and save, printmd asks "Keep this as a new version too?" You can name it, say "First review".
2. Open the **Version history** panel with \`Ctrl + Alt + Shift + H\` (\`⌘⌥⇧H\` on a Mac).
3. Pick a version to read it, compare it with now, or press **Continue from this version**.

Continuing from an older version doesn't delete the ones after it; they stay on a branch of their own.

## Comparing documents

Put two documents, or two versions of one, side by side and see only what changed: removed lines in red, added lines in green, changed words in bold. Hover over a document in the sidebar and press **Compare with another document**, or use a compare button in the version history panel.

## Backing up

Clearing your browser data clears your documents too. Now and then, [download important ones as Markdown](<Open, export and share.md#downloading>).

---

← Previous: [PDF and printing](<PDF and printing.md>) · Next: [Open, export and share](<Open, export and share.md>) →
`,
    },
    {
      name: 'Open, export and share',
      content: `# Open, export and share

## Opening files

Choose a file or folder from the **Open** menu at the top, or drop it on the page.

| Format | Opens as |
|:-------|:---------|
| \`.md\` \`.markdown\` \`.txt\` | A new tab |
| \`.hwp\` \`.hwpx\` (Hangul) | Markdown, in a new tab |
| \`.json\` (printmd file) | The document with its styles |
| \`.zip\` | Its documents in the sidebar, folders and all |
| A folder | The same folders in the sidebar |

Images used by the documents in a folder or zip come along, and links between the documents keep working. Everything is converted in your browser; files aren't uploaded anywhere.

## Downloading

Choose a format from the **Download** menu at the top.

- **Markdown (.md)**: a file any editor can open. If the document has images kept in this browser, you get a zip with the images inside.
- **With styles (.json)**: a printmd file with the document and its current styles. Open it in printmd to get both back.

## Share links

The **Share** button at the top copies a link that contains the whole document. Whoever opens it sees the same document, no account needed. The document lives in the link itself, so nothing is stored on a server. For documents too long for a link, download a file and send that.

To share just the style, use the style panel's Share button. (See [Styling](<Styling.md#undo-and-sharing>).)

## From other tools to printmd

- **Chrome extension**: open a GitHub README, Gist, issue or PR, a Notion page or a Confluence page in printmd with one button.
- **VS Code extension**: open the Markdown file you're editing in printmd and make a PDF.
- **Claude Code plugin**: open a file in printmd with the \`/printmd notes.md\` command, or just ask for a PDF.

## Offline and installing

Once opened, printmd keeps working without an internet connection. Install it from your browser (Add to Home Screen) to run it in a window of its own, like an app.

---

← Previous: [Organizing and version history](<Organizing and version history.md>) · Next: [Keyboard shortcuts](<Keyboard shortcuts.md>) →
`,
    },
    {
      name: 'Keyboard shortcuts',
      content: `# Keyboard shortcuts

On a Mac, press \`⌘\` (Command) instead of \`Ctrl\`.

## Documents

| Action | Shortcut |
|:-------|:--------:|
| Save | \`Ctrl/⌘ + S\` |
| Export PDF (print preview) | \`Ctrl/⌘ + P\` |
| New tab | \`Alt + N\` |
| Version history panel | \`Ctrl + Alt + Shift + H\` (Mac \`⌘⌥⇧H\`) |
| Search every document (outside the editor) | \`Ctrl/⌘ + F\` |

## Editor

| Action | Shortcut |
|:-------|:--------:|
| Bold | \`Ctrl/⌘ + B\` |
| Italic | \`Ctrl/⌘ + I\` |
| Find and replace in this document | \`Ctrl/⌘ + F\` |
| Undo / Redo | \`Ctrl/⌘ + Z\` / \`Ctrl/⌘ + Shift + Z\` |

## Preview

| Action | Shortcut |
|:-------|:--------:|
| Jump to the source in the editor | Double-click |
| Confirm / cancel an in-place edit | \`Ctrl/⌘ + Enter\` / \`Esc\` |

## Screen

| Action | Shortcut |
|:-------|:--------:|
| Open or close the style panel | \`Ctrl/⌘ + Shift + S\` |
| Full screen | \`F11\` or \`Ctrl/⌘ + Shift + F\` |
| Next or previous slide | \`←\` \`→\` or space |
| Close a dialog, leave slides | \`Esc\` |

---

← Previous: [Open, export and share](<Open, export and share.md>) · Back to the start: [A tour of printmd](<A tour of printmd.md>)
`,
    },
  ],
};
