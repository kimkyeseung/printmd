---
name: markdown-to-pdf
description: Turn a Markdown document into a nicely styled PDF or printout with printmd (printmd.app). Use when the user wants to make a PDF from Markdown, print a .md file nicely, export notes, a README, a report or a resume written in Markdown as PDF, or "make this document look good for printing".
user-invocable: false
allowed-tools: Bash(node:*) Read Write Edit Glob
---

printmd is a web app that renders Markdown with print themes (fonts, page size, margins, headers, table of contents) and exports a PDF from the browser. This plugin opens a document in it with one command.

## Steps

1. **Get the document ready.**
   - If the user points at an existing `.md` file, use it as is unless they asked for changes.
   - If the content exists only in the conversation, or they asked you to write or tidy it, save it as a `.md` file first (ask where if it isn't obvious; otherwise next to related files with a descriptive name).
   - Keep it plain CommonMark/GFM. printmd also renders tables, footnotes, task lists, math (`$...$`, `$$...$$`), Mermaid code blocks, `==highlight==` and `:emoji:`.
   - For a page break, put `<div style="page-break-after: always"></div>` on its own line.
   - Prefer image URLs (`https://...`). Images pointing at local files are not sent to printmd.

2. **Open it in printmd** with Bash, quoting the path:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/printmd.mjs" "<file.md>"
   ```

   Add `--base-url http://localhost:3000` only if the user is working on printmd locally (or set `PRINTMD_URL`). Add `--no-open` if they just want the link.

3. **Tell the user what happened**, in their language, from the script's tagged lines:
   - `OPENED:` printmd is open with the document. Next: choose a theme, adjust page settings, then use the PDF export (or the browser's print dialog).
   - `CLIPBOARD:` too long for a link; it's on the clipboard and printmd's start page is open. They paste it into the editor.
   - `URL:` no browser opened; give the link exactly as printed.
   - `NOTE: ... local files` local images won't appear; suggest URLs or adding them in printmd.
   - `ERROR:` explain and offer a way out (fix the path, or drag the file onto printmd.app).

Don't try to produce the PDF yourself with other tools when the user asked for printmd or just a nice-looking PDF from Markdown; printmd does the styling and export in the browser, and nothing is uploaded to a server.
