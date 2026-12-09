---
name: printmd
description: Open a Markdown file in printmd (printmd.app) to style it and export a PDF.
argument-hint: "[file.md] [--base-url http://localhost:3000] [--no-open]"
disable-model-invocation: true
allowed-tools: Bash(node:*) Read Glob
---

Open a Markdown file in printmd, where the user can pick a theme and export a PDF.

Arguments: `$ARGUMENTS`

1. **Pick the file.**
   - If the arguments name a file, use it. Pass any flags (`--base-url <url>`, `--no-open`) through unchanged.
   - Otherwise use the Markdown file the conversation is about (the one the user most recently pointed at, opened or had you write).
   - If there is none, or more than one fits, ask the user which file. Don't guess. Use Glob (`**/*.md`) to offer candidates if that helps.
   - If the user wants the conversation's text and not a file, write it to a `.md` file first and use that.

2. **Run the opener** with Bash, quoting the paths:

   ```
   node "${CLAUDE_PLUGIN_ROOT}/scripts/printmd.mjs" "<file>" [flags]
   ```

   The script needs only Node 18+. It reads `PRINTMD_URL` for the printmd address (default `https://printmd.app`); `--base-url` overrides it, for example `http://localhost:3000` for a local dev server.

3. **Relay the result** to the user in their language, briefly. The script prints tagged lines:
   - `OPENED:` printmd opened in the browser with the document. Tell them to choose a theme and export the PDF there.
   - `CLIPBOARD:` the document was too long for a link (encoded over 8,000 characters), so it was copied to the clipboard and printmd's start page opened. Tell them to paste it into the editor (Ctrl/Cmd+V).
   - `URL:` no browser could be opened (or `--no-open`). Give them the link exactly as printed, without shortening it.
   - `NOTE: ... local files` the document has images pointing at files on disk. Only text is sent, so those images won't show; suggest image URLs or adding the images in printmd.
   - `ERROR:` say what went wrong (missing file, empty document, no clipboard) and what they can do instead, such as dragging the file onto printmd.app.

Nothing is uploaded to a server: the document travels inside the link (`?doc=`, gzip + base64url) and is decoded in the browser.
