# printmd for VS Code

Open the Markdown file you are editing in [printmd](https://printmd.app) to style it and export a PDF.

편집 중인 마크다운 파일을 [printmd](https://printmd.app)에서 열어 스타일을 입히고 PDF로 내보냅니다. (한국어 안내는 아래에 있습니다.)

## Usage

Run **Open in printmd** from any of these:

- the button in the editor title bar while a Markdown file is open,
- the right-click menu on a `.md` file in the Explorer,
- the Command Palette (`printmd: Open in printmd`).

The current text — including unsaved changes — opens in a new printmd tab in your browser. Nothing is uploaded: the document travels inside the link (`?doc=`, gzip + base64url) and is decoded by the page.

- **Large documents.** If the encoded document is longer than 8,000 characters, it is copied to the clipboard instead and printmd opens on its start page. Paste it there.
- **Local images.** Images that point at files on your disk (`![](./shot.png)`) are not sent. Use image URLs, or add the images in printmd. A notice tells you when a document has them.

## Settings

| Setting | Default | |
|---|---|---|
| `printmd.url` | `https://printmd.app` | Where documents open. Set `http://localhost:3000` to use a local dev server of the web app. |

## Install from a .vsix

```sh
cd vscode-extension
npm install
npm run package          # → printmd-vscode-<version>.vsix
code --install-extension printmd-vscode-0.1.0.vsix
```

Or in VS Code: Extensions view → `…` → **Install from VSIX…**.

## Development

```sh
npm run build      # type-check + bundle with esbuild → dist/extension.js
npm run watch      # rebuild on change
npm test           # unit tests (vitest)
```

Open this folder in VS Code and press <kbd>F5</kbd> to start an Extension Development Host with the extension loaded.

The encoder (`src/documentUrl.ts`) produces exactly what the web app's `encodeDocumentToUrl` (`lib/share/documentUrl.ts`) produces; the tests compare the two and decode the result with the app's own `decodeDocumentFromUrl`.

---

## 사용법 (한국어)

다음 중 한 곳에서 **printmd에서 열기**를 실행합니다.

- 마크다운 파일을 열었을 때 편집기 제목 표시줄의 버튼
- 탐색기에서 `.md` 파일을 우클릭한 메뉴
- 명령 팔레트(`printmd: printmd에서 열기`)

저장하지 않은 내용까지 포함한 현재 문서가 브라우저의 printmd 새 탭으로 열립니다. 문서는 서버에 올라가지 않고 링크(`?doc=`) 안에 담겨 전달됩니다.

- **큰 문서:** 인코딩한 길이가 8,000자를 넘으면 문서를 클립보드에 복사하고 printmd 첫 화면을 엽니다. 거기에 붙여넣으세요.
- **로컬 이미지:** 내 컴퓨터의 파일을 가리키는 이미지(`![](./shot.png)`)는 전달되지 않습니다. 이미지 URL을 쓰거나 printmd에서 이미지를 추가하세요. 이런 이미지가 있으면 안내 메시지가 뜹니다.

**설정:** `printmd.url`(기본값 `https://printmd.app`)을 `http://localhost:3000`으로 바꾸면 로컬 개발 서버에서 열립니다.

**설치:** 위의 `npm run package`로 만든 `.vsix`를 `code --install-extension <파일>` 또는 확장 보기의 `…` → **VSIX에서 설치…**로 설치합니다.
