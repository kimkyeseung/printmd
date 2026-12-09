# printmd for Claude Code

Open a Markdown file in [printmd](https://printmd.app) from Claude Code to style it and export a PDF.

Claude Code에서 마크다운 파일을 [printmd](https://printmd.app)로 열어 스타일을 입히고 PDF로 내보냅니다. (한국어 안내는 아래에 있습니다.)

## Install

In Claude Code:

```
/plugin marketplace add kimkyeseung/printmd
/plugin install printmd@printmd
```

Or from a terminal: `claude plugin marketplace add kimkyeseung/printmd` and `claude plugin install printmd@printmd`.

Requires [Node.js](https://nodejs.org) 18 or later on your `PATH`. The plugin has no other dependencies.

## Usage

```
/printmd notes.md
/printmd                      # the Markdown file the conversation is about
/printmd notes.md --no-open   # just print the link
```

If another plugin also has a `printmd` command, use the full name `/printmd:printmd`.

You can also just ask — "make a PDF of this README", "print this report nicely" — and Claude prepares the Markdown file and opens it in printmd (the `markdown-to-pdf` skill).

What happens:

- The document opens in a new printmd tab in your browser. Choose a theme and export the PDF there.
- **Nothing is uploaded.** The document travels inside the link (`?doc=`, gzip + base64url) and is decoded by the page.
- **Large documents.** If the encoded document is longer than 8,000 characters, it is copied to the clipboard instead and printmd opens on its start page. Paste it there.
- **No browser** (SSH, containers): the link is printed so you can open it yourself.
- **Local images.** Images that point at files on your disk (`![](./shot.png)`) are not sent. Use image URLs, or add the images in printmd. Claude tells you when a document has them.

## Local printmd (development)

Point the plugin at a local dev server of the web app with an environment variable — for example in `~/.claude/settings.json`:

```json
{ "env": { "PRINTMD_URL": "http://localhost:3000" } }
```

or per call: `/printmd notes.md --base-url http://localhost:3000`.

## How it works

`scripts/printmd.mjs` is a dependency-free Node script:

```sh
node claude-plugin/scripts/printmd.mjs notes.md [--base-url <url>] [--no-open]
cat notes.md | node claude-plugin/scripts/printmd.mjs -
```

It prints tagged lines (`OPENED:`, `CLIPBOARD:`, `URL:`, `NOTE:`, `ERROR:`) that Claude relays. Browsers open with `open` (macOS), `rundll32 url.dll` (Windows) or `xdg-open`/`wslview` (Linux); the clipboard uses `pbcopy`, `clip.exe`, or `wl-copy`/`xclip`/`xsel`.

The encoder produces exactly what the web app's `encodeDocumentToUrl` (`lib/share/documentUrl.ts`) produces. The tests compare the two and decode the result with the app's own `decodeDocumentFromUrl`:

```sh
node --test claude-plugin/test/printmd.test.mjs   # Node 22.18+ (loads the app's .ts directly)
claude plugin validate .                          # marketplace + plugin manifests
```

To try a local checkout: `claude plugin marketplace add <path-to-repo>` then `claude plugin install printmd@printmd`. After editing the plugin, run `/plugin marketplace update printmd` (or reinstall) and restart Claude Code.

---

## 한국어 안내

### 설치

Claude Code에서:

```
/plugin marketplace add kimkyeseung/printmd
/plugin install printmd@printmd
```

Node.js 18 이상이 필요합니다.

### 사용법

- `/printmd 파일.md` — 파일을 printmd로 엽니다. 파일을 빼면 대화에서 다루던 마크다운 파일을 씁니다. (다른 플러그인과 이름이 겹치면 `/printmd:printmd`)
- "이 README를 PDF로 만들어줘"처럼 말로 부탁해도 됩니다. Claude가 마크다운 파일을 준비한 뒤 printmd를 엽니다.
- 문서는 서버에 올라가지 않고 링크(`?doc=`) 안에 담겨 브라우저에서 풀립니다.
- 인코딩 결과가 8,000자를 넘으면 클립보드에 복사하고 printmd 첫 화면을 엽니다. 편집기에 붙여 넣으세요.
- 브라우저를 열 수 없으면 링크만 보여 줍니다. `--no-open`으로 링크만 받을 수도 있습니다.
- 내 컴퓨터의 이미지 파일(`![](./shot.png)`)은 전달되지 않습니다. 이미지 URL을 쓰거나 printmd에서 이미지를 추가하세요.
- 로컬 개발 서버를 쓰려면 `PRINTMD_URL=http://localhost:3000` 환경 변수(예: `~/.claude/settings.json`의 `env`)나 `--base-url http://localhost:3000`을 지정합니다.
