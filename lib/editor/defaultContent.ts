import type { Locale } from '@/lib/i18n/config';

/**
 * The sample document a first-time visitor sees in the editor. It doubles as a
 * tour of what printmd renders, so when a user-visible Markdown feature lands
 * (a new syntax, a new styleable element) show it here in every locale.
 *
 * It is also the first document of the welcome folder (lib/welcome) and
 * links to the others there by name, as `[Styling](<Styling.md>)`.
 *
 * Template literals: escape backticks as \` and never write a `${` sequence.
 */
export const DEFAULT_CONTENT: Record<Locale, string> = {
  ko: `---
title: printmd 둘러보기
description: printmd에서 쓸 수 있는 마크다운 문법 예시
tags: [마크다운, PDF, 예시]
---

# printmd

**마크다운을 가장 예쁜 PDF로 만드는 가장 쉬운 방법.**

무료, 회원가입 없이, 브라우저에서 바로. 이 문서는 printmd에서 쓸 수 있는 문법을 한눈에 보여주는 예시입니다. 마음껏 고치고 지워 보세요. 기능별 안내는 문서 사이드바의 **printmd 시작하기** 폴더에 더 있습니다.

> [!TIP]
> 맨 위 \`---\` 사이에 적은 내용은 **문서 정보** 카드로 표시됩니다. 블로그 글이나 프롬프트 문서의 제목·태그 같은 정보를 적어 두기 좋습니다.

## 주요 기능

- **실시간 미리보기** — 편집하면서 결과를 바로 확인
- **15가지 프리셋** — 클릭 한 번으로 문서 분위기 전환
- **요소별 스타일 편집** — 제목, 본문, 표, 코드블럭, 알림까지 글꼴·색상·여백을 세밀하게
- **더블클릭으로 원문 찾기** — 미리보기를 더블클릭하면 편집기의 그 위치로 이동
- **PDF 저장·인쇄** — 글자를 선택하고 검색할 수 있는 PDF
- **공유 링크** — 문서와 스타일을 링크 하나로 전달
- **파일 열기** — \`.md\` 파일, 폴더째 끌어다 놓기, 한글(HWP·HWPX) 파일까지
- **버전 기록과 비교** — 중요한 순간을 버전으로 남기고, 바뀐 부분만 나란히 비교
- **문서끼리 링크** — 미리보기에서 링크를 누르면 다른 문서가 탭으로 열림

## 시작하기

1. 마크다운을 직접 쓰거나 파일을 끌어다 놓으세요
2. 미리보기에서 결과를 실시간으로 확인하세요
3. **스타일** 패널에서 프리셋을 고르고 원하는 대로 꾸미세요
4. **PDF로 저장**하거나 바로 **인쇄**하세요

## 기능별 안내

**printmd 시작하기** 폴더의 문서에서 기능을 하나씩 자세히 소개합니다. 링크를 누르면 그 문서가 탭으로 열립니다.

- [문서 쓰기와 편집](<문서 쓰기와 편집.md>) — 보기 모드, 이미지 넣기, 찾기·바꾸기, 다른 문서로 링크 걸기
- [스타일 꾸미기](<스타일 꾸미기.md>) — 프리셋, 요소별 스타일, 색상과 폰트
- [PDF 저장과 인쇄](<PDF 저장과 인쇄.md>) — 용지와 여백, 머리글·바닥글, 쪽 나누기
- [문서 정리와 버전 기록](<문서 정리와 버전 기록.md>) — 저장과 폴더, 버전 기록, 문서 비교
- [열기·내보내기·공유](<열기·내보내기·공유.md>) — 파일·폴더·한글 문서 열기, 내려받기, 공유 링크
- [단축키 모음](<단축키 모음.md>) — 자주 쓰는 키보드 단축키

## 알림

GitHub와 같은 문법으로 눈에 띄는 안내 상자를 만들 수 있습니다. 인용문(\`>\`) 첫 줄에 종류를 적으면 됩니다.

\`\`\`markdown
> [!NOTE]
> 알아 두면 좋은 내용
\`\`\`

> [!NOTE]
> 참고할 만한 정보를 적습니다. 훑어 읽을 때도 놓치지 않게 해 줍니다.

> [!TIP]
> 더 잘 쓰는 방법이나 요령을 알려 줍니다.

> [!IMPORTANT]
> 목표를 이루기 위해 꼭 알아야 하는 내용입니다.

> [!WARNING]
> 문제가 생기지 않도록 바로 주의해야 하는 내용입니다.

> [!CAUTION]
> 되돌릴 수 없거나 위험할 수 있는 작업을 알립니다.

> [!NOTE] 제목도 달 수 있어요
> \`[!NOTE]\` 뒤에 글을 쓰면 굵은 제목이 됩니다. 스타일 패널의 **알림** 요소에서 배경·테두리·여백을 바꿔 보세요.

## 텍스트 서식

마크다운은 다양한 **텍스트 서식**을 지원합니다:

- **굵게** — 강조하고 싶은 텍스트
- *기울임* — 부드러운 강조
- ~~취소선~~ — 삭제된 내용 표시
- \`인라인 코드\` — 코드나 명령어를 본문 안에 표시
- **굵게 + *기울임*** — 조합도 가능합니다
- H~2~O, E = mc^2^ — 아래첨자·위첨자도 쓸 수 있습니다

링크도 간단합니다: [printmd 홈페이지](https://printmd.app). 주소만 적어도 링크가 됩니다: https://printmd.app

## 할 일 목록

미리보기에서 체크박스를 클릭하면 마크다운도 함께 바뀝니다.

- [x] 마크다운 에디터 열기
- [x] 프리셋 고르기
- [ ] 알림 상자 꾸며 보기
- [ ] PDF로 저장하기

## 코드블럭

언어를 적으면 문법 강조가 적용됩니다. 색은 스타일 패널 **코드블럭**의 코드 테마에서 바꿀 수 있습니다.

\`\`\`javascript
// printmd에서 코드블럭을 테스트해 보세요
function greet(name) {
  return 'Hello, ' + name + '! Welcome to printmd.';
}

console.log(greet('World'));
\`\`\`

\`\`\`python
# Python도 지원합니다
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fibonacci(10)))
\`\`\`

\`\`\`bash
# 터미널 명령어
npm install && npm run build
\`\`\`

## 테이블

열마다 왼쪽·가운데·오른쪽 정렬을 정할 수 있습니다.

| 기능 | 설명 | 단축키 |
|:-----|:-----|:------:|
| 저장 | 문서 저장 | \`Ctrl/⌘ + S\` |
| 인쇄 | PDF 저장 및 인쇄 | \`Ctrl/⌘ + P\` |
| 스타일 | 스타일 패널 열기·닫기 | \`Ctrl/⌘ + Shift + S\` |
| 새 탭 | 새 문서 탭 | \`Alt + N\` |
| 전체 화면 | 미리보기 전체 화면 | \`F11\` |

단축키 전체는 [단축키 모음](<단축키 모음.md>)에 있습니다.

| 프리셋 | 어울리는 문서 | 추천도 |
|--------|---------------|-------:|
| Document | 보고서, 기획서 | ★★★ |
| Academic | 논문, 과제 | ★★☆ |
| Notebook | 메모, 회의록 | ★★☆ |

## 목록

- 마크다운 문법
  - 블록 요소
    - 제목 (h1~h6)
    - 문단, 인용문, 알림
    - 코드블럭, 테이블
  - 인라인 요소
    - 굵게, 기울임, 취소선
    - 링크, 이미지, 인라인 코드

1. 문서 쓰기
   1. 마크다운으로 내용 작성
   2. 미리보기로 확인
2. 꾸미기
   1. 프리셋 고르기
   2. 필요하면 요소별 스타일 조정
3. 내보내기
   1. PDF로 저장
   2. 또는 공유 링크 복사

## 제목 단계

### h3 세 번째 단계 제목

#### h4 네 번째 단계 제목

##### h5 다섯 번째 단계 제목

###### h6 여섯 번째 단계 제목

## 인용문

> 마크다운을 쓰세요. 원하는 스타일대로 printmd가 꾸며드립니다.

> 미리보기에서 아무 곳이나 더블클릭하면 편집기가 그 부분의 마크다운으로 이동합니다.
>
> > 미리보기만 볼 때는 그 블록을 그 자리에서 고칩니다. \`Ctrl/⌘ + Enter\`로 확정, \`Escape\`로 취소하세요.

## 이미지

마크다운 문법과 HTML 태그 모두 지원합니다. 내 컴퓨터의 사진은 편집기에 끌어다 놓거나 붙여 넣으면 들어갑니다.

![노트북 옆에 앉은 주황 고양이](/welcome/cat.jpg)

*사진: [Daniil Komov](https://unsplash.com/@dkomow) / [Unsplash](https://unsplash.com/photos/yyiF1GV5QZk)*

HTML 태그로 쓰면 \`width\`로 크기를 정할 수 있습니다:

<img src="/welcome/cat.jpg" width="200" alt="작게 줄인 고양이">

## 더 많은 문법

GitHub, Obsidian, Typora, Docusaurus에서 쓰는 확장 문법도 그대로 쓸 수 있습니다.

- ==형광펜==으로 강조하고, :rocket: 처럼 이모지 이름을 적으면 그림 문자가 됩니다
- 단축키는 <kbd>Ctrl</kbd> + <kbd>P</kbd>처럼 키 모양으로 보여 줍니다
- 문장 끝에 각주를 달 수 있습니다[^1]
- \`[TOC]\` 한 줄을 쓰면 그 자리에 제목 목차가 생깁니다

수식은 $E = mc^2$처럼 문장 안에, 또는 블록으로 씁니다.

$$
\\int_0^1 x^2\\,dx = \\frac{1}{3}
$$

\`\`\`mermaid
flowchart LR
  A[마크다운 작성] --> B[스타일 고르기] --> C[PDF로 저장]
\`\`\`

:::tip ::: 블록
Docusaurus·VitePress처럼 \`:::tip\`, \`:::warning\`, \`:::danger\`로도 알림 상자를 만들 수 있습니다.
:::

:::details 정의 목록과 접는 블록
printmd
: 마크다운을 보기 좋은 PDF로 만들어 주는 편집기

\`:::details 제목\`으로 감싸면 이렇게 접었다 펼 수 있습니다. 인쇄할 때는 펼친 채로 나옵니다.
:::

[^1]: 각주는 문서 맨 끝에 모아서 보여 줍니다.

---

## 슬라이드처럼 보기

\`---\` 구분선으로 나눈 부분은 슬라이드 모드에서 한 장씩 넘겨 볼 수 있습니다. 발표 자료도 마크다운 하나로 준비해 보세요.

*지금 바로 마크다운을 붙여넣거나 파일을 끌어다 놓아 시작하세요.* 다음 문서: [문서 쓰기와 편집](<문서 쓰기와 편집.md>) →
`,
  en: `---
title: A tour of printmd
description: Examples of the Markdown you can use in printmd
tags: [markdown, pdf, example]
---

# printmd

**The easiest way to turn Markdown into beautifully styled PDFs.**

Free. No signup. Right in your browser. This document shows the Markdown printmd understands at a glance. Edit it, break it, delete it. More guides, one feature at a time, are in the **Welcome to printmd** folder in the document sidebar.

> [!TIP]
> What you write between the \`---\` lines at the very top shows up as a **document info** card. It's a handy place for the title and tags of a blog post or a prompt.

## Key Features

- **Live preview** — See the result as you type
- **15 presets** — Change the whole look with one click
- **Per-element styling** — Fine-tune fonts, colors and spacing for headings, body text, tables, code blocks and alerts
- **Jump to source** — Double-click the preview to go to that spot in the editor
- **PDF and print** — PDFs whose text you can select and search
- **Share links** — Send a document and its styles as one link
- **Open files** — \`.md\` files, whole folders by drag and drop, even Hangul (HWP/HWPX) files
- **Version history and compare** — Keep important moments as versions and see side by side what changed
- **Links between documents** — Click a link in the preview to open another document in a tab

## Getting Started

1. Type Markdown or drop a file in
2. Watch the preview update as you write
3. Pick a preset in the **Style** panel and make it yours
4. **Save as PDF** or **print** right away

## Guides by Feature

The documents in the **Welcome to printmd** folder cover one feature each. Click a link to open it in a tab.

- [Writing and editing](<Writing and editing.md>) — View modes, images, find and replace, linking documents
- [Styling](<Styling.md>) — Presets, per-element styles, colors and fonts
- [PDF and printing](<PDF and printing.md>) — Paper and margins, headers and footers, page breaks
- [Organizing and version history](<Organizing and version history.md>) — Saving and folders, version history, comparing
- [Open, export and share](<Open, export and share.md>) — Opening files, folders and Hangul documents, downloads, share links
- [Keyboard shortcuts](<Keyboard shortcuts.md>) — The shortcuts worth knowing

## Alerts

Make notices that stand out, with the same syntax as GitHub. Put the kind on the first line of a blockquote (\`>\`).

\`\`\`markdown
> [!NOTE]
> Something worth knowing
\`\`\`

> [!NOTE]
> Useful information that readers should notice, even when skimming.

> [!TIP]
> Advice for doing things better or more easily.

> [!IMPORTANT]
> Key information readers need to reach their goal.

> [!WARNING]
> Something that needs attention right away to avoid problems.

> [!CAUTION]
> The possible risks or irreversible results of an action.

> [!NOTE] You can add a title
> Text after \`[!NOTE]\` becomes a bold title. Try changing the background, border and spacing under the **Alert** element in the Style panel.

## Text Formatting

Markdown supports plenty of **text formatting**:

- **Bold** — Emphasize important text
- *Italic* — Subtle emphasis
- ~~Strikethrough~~ — Mark removed content
- \`Inline code\` — Show code or commands within a sentence
- **Bold + *italic*** — Combine them freely
- H~2~O, E = mc^2^ — Subscript and superscript

Links are simple too: [printmd homepage](https://printmd.app). A bare address becomes a link as well: https://printmd.app

## Task List

Click a checkbox in the preview and the Markdown changes with it.

- [x] Open the Markdown editor
- [x] Pick a preset
- [ ] Style the alert boxes
- [ ] Save as PDF

## Code Blocks

Name the language to get syntax highlighting. Change the colors with the code theme under **Code Block** in the Style panel.

\`\`\`javascript
// Try a code block in printmd
function greet(name) {
  return 'Hello, ' + name + '! Welcome to printmd.';
}

console.log(greet('World'));
\`\`\`

\`\`\`python
# Python works too
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fibonacci(10)))
\`\`\`

\`\`\`bash
# Terminal commands
npm install && npm run build
\`\`\`

## Tables

Align each column left, center or right.

| Action | What it does | Shortcut |
|:-------|:-------------|:--------:|
| Save | Save the document | \`Ctrl/⌘ + S\` |
| Print | Save as PDF or print | \`Ctrl/⌘ + P\` |
| Style | Open or close the Style panel | \`Ctrl/⌘ + Shift + S\` |
| New tab | Open a new document tab | \`Alt + N\` |
| Full screen | Full-screen preview | \`F11\` |

All the shortcuts are in [Keyboard shortcuts](<Keyboard shortcuts.md>).

| Preset | Good for | Rating |
|--------|----------|-------:|
| Document | Reports, proposals | ★★★ |
| Academic | Papers, assignments | ★★☆ |
| Notebook | Notes, meeting minutes | ★★☆ |

## Lists

- Markdown syntax
  - Block elements
    - Headings (h1–h6)
    - Paragraphs, blockquotes, alerts
    - Code blocks, tables
  - Inline elements
    - Bold, italic, strikethrough
    - Links, images, inline code

1. Write
   1. Draft the content in Markdown
   2. Check the preview
2. Style
   1. Pick a preset
   2. Adjust individual elements if needed
3. Export
   1. Save as PDF
   2. Or copy a share link

## Heading Levels

### h3 Third-Level Heading

#### h4 Fourth-Level Heading

##### h5 Fifth-Level Heading

###### h6 Sixth-Level Heading

## Blockquotes

> Write Markdown. Let printmd handle the styling.

> Double-click anywhere in the preview and the editor jumps to that Markdown.
>
> > With only the preview showing, you edit the block right there. Press \`Ctrl/⌘ + Enter\` to confirm, \`Escape\` to cancel.

## Images

Both Markdown syntax and HTML tags work. Drop or paste a picture from your computer into the editor to add it.

![A ginger cat sitting next to a laptop](/welcome/cat.jpg)

*Photo by [Daniil Komov](https://unsplash.com/@dkomow) on [Unsplash](https://unsplash.com/photos/yyiF1GV5QZk)*

With an HTML tag, \`width\` sets the size:

<img src="/welcome/cat.jpg" width="200" alt="The same cat, smaller">

## More Syntax

Extensions from GitHub, Obsidian, Typora and Docusaurus work as they are.

- ==Highlight== text, and write an emoji name like :rocket: to get the emoji
- Show shortcuts as keys: <kbd>Ctrl</kbd> + <kbd>P</kbd>
- Add footnotes to any sentence[^1]
- A line with just \`[TOC]\` becomes a table of contents

Write math inline like $E = mc^2$, or as a block:

$$
\\int_0^1 x^2\\,dx = \\frac{1}{3}
$$

\`\`\`mermaid
flowchart LR
  A[Write Markdown] --> B[Pick a style] --> C[Save as PDF]
\`\`\`

:::tip ::: blocks
As in Docusaurus and VitePress, \`:::tip\`, \`:::warning\` and \`:::danger\` make alert boxes too.
:::

:::details Definition lists and collapsible blocks
printmd
: An editor that turns Markdown into good-looking PDFs

Wrap content in \`:::details Title\` to fold it away. It prints unfolded.
:::

[^1]: Footnotes are gathered at the end of the document.

---

## View It as Slides

Each part separated by a \`---\` line becomes a slide in slide mode. Prepare a talk from a single Markdown file.

*Paste your Markdown or drop a file in to get started.* Next: [Writing and editing](<Writing and editing.md>) →
`,
  zh: `---
title: printmd 导览
description: printmd 支持的 Markdown 语法示例
tags: [Markdown, PDF, 示例]
---

# printmd

**把 Markdown 变成精美 PDF 的最简单方法。**

免费、无需注册、在浏览器中直接使用。本文档一次展示 printmd 支持的语法，可以随意修改或删除。按功能分类的介绍在文档侧边栏的**欢迎使用 printmd** 文件夹中。

> [!TIP]
> 写在最上方两行 \`---\` 之间的内容会显示为**文档信息**卡片，适合记录博客文章或提示词文档的标题、标签等信息。

## 主要功能

- **实时预览** — 边写边看结果
- **15 种预设** — 一键切换文档风格
- **按元素编辑样式** — 精细调整标题、正文、表格、代码块和提示框的字体、颜色与间距
- **双击定位源码** — 在预览中双击，编辑器即跳到对应位置
- **PDF 保存与打印** — 生成可选择、可搜索文字的 PDF
- **分享链接** — 用一个链接发送文档和样式
- **打开文件** — 支持 \`.md\` 文件、拖入整个文件夹，甚至韩文（HWP·HWPX）文件
- **版本记录与比较** — 把重要时刻保留为版本，并排查看改动
- **文档之间的链接** — 在预览中点击链接，即可在标签页中打开其他文档

## 快速开始

1. 直接输入 Markdown 或拖入文件
2. 在预览中实时查看结果
3. 在**样式**面板中选择预设并按需调整
4. **保存为 PDF** 或直接**打印**

## 功能指南

**欢迎使用 printmd** 文件夹中的文档逐一详细介绍各项功能。点击链接即可在标签页中打开。

- [写作与编辑](<写作与编辑.md>) — 视图模式、插入图片、查找与替换、链接到其他文档
- [设置样式](<设置样式.md>) — 预设、按元素设置样式、颜色与字体
- [PDF 与打印](<PDF 与打印.md>) — 纸张与页边距、页眉页脚、分页
- [文档管理与版本记录](<文档管理与版本记录.md>) — 保存与文件夹、版本记录、比较文档
- [打开、导出与分享](<打开、导出与分享.md>) — 打开文件、文件夹和韩文文档、下载、分享链接
- [快捷键](<快捷键.md>) — 常用的键盘快捷键

## 提示框

使用与 GitHub 相同的语法制作醒目的提示框。只需在引用（\`>\`）的第一行写上类型。

\`\`\`markdown
> [!NOTE]
> 值得了解的内容
\`\`\`

> [!NOTE]
> 用于补充说明，即使快速浏览也不容易错过。

> [!TIP]
> 介绍更好用的方法或小技巧。

> [!IMPORTANT]
> 达成目标必须了解的关键信息。

> [!WARNING]
> 需要立即注意、以免出现问题的内容。

> [!CAUTION]
> 提醒某项操作可能有风险或无法撤销。

> [!NOTE] 也可以加标题
> 在 \`[!NOTE]\` 后面写的文字会成为粗体标题。试着在样式面板的**提示框**元素中修改背景、边框和间距。

## 文本格式

Markdown 支持多种**文本格式**：

- **粗体** — 强调重要内容
- *斜体* — 柔和的强调
- ~~删除线~~ — 标记已删除的内容
- \`行内代码\` — 在正文中显示代码或命令
- **粗体 + *斜体*** — 可以自由组合
- H~2~O、E = mc^2^ — 下标和上标

链接也很简单：[printmd 主页](https://printmd.app)。只写网址也会自动变成链接：https://printmd.app

## 待办列表

在预览中点击复选框，Markdown 也会同步更新。

- [x] 打开 Markdown 编辑器
- [x] 选择预设
- [ ] 美化提示框
- [ ] 保存为 PDF

## 代码块

写上语言名称即可启用语法高亮。颜色可以在样式面板**代码块**的代码主题中更改。

\`\`\`javascript
// 在 printmd 中试试代码块
function greet(name) {
  return 'Hello, ' + name + '! Welcome to printmd.';
}

console.log(greet('World'));
\`\`\`

\`\`\`python
# 也支持 Python
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fibonacci(10)))
\`\`\`

\`\`\`bash
# 终端命令
npm install && npm run build
\`\`\`

## 表格

每一列都可以设置左对齐、居中或右对齐。

| 操作 | 说明 | 快捷键 |
|:-----|:-----|:------:|
| 保存 | 保存文档 | \`Ctrl/⌘ + S\` |
| 打印 | 保存为 PDF 或打印 | \`Ctrl/⌘ + P\` |
| 样式 | 打开或关闭样式面板 | \`Ctrl/⌘ + Shift + S\` |
| 新标签页 | 新建文档标签页 | \`Alt + N\` |
| 全屏 | 全屏预览 | \`F11\` |

全部快捷键请见[快捷键](<快捷键.md>)。

| 预设 | 适合的文档 | 推荐度 |
|------|------------|-------:|
| Document | 报告、方案 | ★★★ |
| Academic | 论文、作业 | ★★☆ |
| Notebook | 笔记、会议记录 | ★★☆ |

## 列表

- Markdown 语法
  - 块级元素
    - 标题（h1–h6）
    - 段落、引用、提示框
    - 代码块、表格
  - 行内元素
    - 粗体、斜体、删除线
    - 链接、图片、行内代码

1. 撰写
   1. 用 Markdown 写内容
   2. 在预览中确认
2. 美化
   1. 选择预设
   2. 按需调整各元素样式
3. 导出
   1. 保存为 PDF
   2. 或复制分享链接

## 标题层级

### h3 三级标题

#### h4 四级标题

##### h5 五级标题

###### h6 六级标题

## 引用

> 只管写 Markdown，样式交给 printmd。

> 在预览中任意位置双击，编辑器就会跳到对应的 Markdown。
>
> > 只显示预览时，可以直接在原处修改该块。按 \`Ctrl/⌘ + Enter\` 确认，按 \`Escape\` 取消。

## 图片

Markdown 语法和 HTML 标签都支持。把电脑中的图片拖入或粘贴到编辑器即可插入。

![坐在笔记本电脑旁边的橘猫](/welcome/cat.jpg)

*图片：[Daniil Komov](https://unsplash.com/@dkomow) / [Unsplash](https://unsplash.com/photos/yyiF1GV5QZk)*

用 HTML 标签时，可以用 \`width\` 设置尺寸：

<img src="/welcome/cat.jpg" width="200" alt="缩小后的橘猫">

## 更多语法

GitHub、Obsidian、Typora、Docusaurus 的扩展语法也可以直接使用。

- 用 ==高亮== 标记重点，写 :rocket: 这样的表情名称即可显示表情
- 快捷键可以显示成按键样式：<kbd>Ctrl</kbd> + <kbd>P</kbd>
- 句末可以添加脚注[^1]
- 单独一行写 \`[TOC]\` 就会生成标题目录

公式可以像 $E = mc^2$ 这样写在句中，也可以写成块：

$$
\\int_0^1 x^2\\,dx = \\frac{1}{3}
$$

\`\`\`mermaid
flowchart LR
  A[编写 Markdown] --> B[选择样式] --> C[保存为 PDF]
\`\`\`

:::tip ::: 块
和 Docusaurus、VitePress 一样，\`:::tip\`、\`:::warning\`、\`:::danger\` 也能生成提示框。
:::

:::details 定义列表和折叠块
printmd
: 把 Markdown 变成美观 PDF 的编辑器

用 \`:::details 标题\` 包起来即可折叠。打印时会展开显示。
:::

[^1]: 脚注会集中显示在文档末尾。

---

## 以幻灯片查看

用 \`---\` 分隔线隔开的每一部分，在幻灯片模式中都会成为一页。一个 Markdown 文件就能准备演示文稿。

*现在就粘贴 Markdown 或拖入文件开始吧。* 下一篇：[写作与编辑](<写作与编辑.md>) →
`,
  ja: `---
title: printmd ツアー
description: printmd で使える Markdown 記法の例
tags: [Markdown, PDF, サンプル]
---

# printmd

**Markdown をきれいな PDF にするいちばん簡単な方法。**

無料、登録不要、ブラウザですぐに使えます。この文書は printmd で使える記法をひと目で見せるサンプルです。自由に書き換えたり消したりしてみてください。機能ごとの案内は、文書サイドバーの **printmd へようこそ** フォルダーにあります。

> [!TIP]
> 先頭の \`---\` で囲んだ部分は**文書情報**カードとして表示されます。ブログ記事やプロンプト文書のタイトル・タグなどを書いておくのに便利です。

## 主な機能

- **リアルタイムプレビュー** — 書きながら結果をすぐ確認
- **15 種類のプリセット** — ワンクリックで雰囲気を切り替え
- **要素ごとのスタイル編集** — 見出し、本文、表、コードブロック、アラートのフォント・色・余白を細かく調整
- **ダブルクリックで原文へ** — プレビューをダブルクリックするとエディタのその位置へ移動
- **PDF 保存・印刷** — 文字を選択・検索できる PDF
- **共有リンク** — 文書とスタイルをリンクひとつで送信
- **ファイルを開く** — \`.md\` ファイル、フォルダごとのドラッグ＆ドロップ、韓国語の HWP・HWPX ファイルにも対応
- **バージョン履歴と比較** — 大事な時点をバージョンとして残し、変わった部分を並べて比較
- **文書どうしのリンク** — プレビューでリンクを押すと、ほかの文書がタブで開く

## はじめかた

1. Markdown を直接書くか、ファイルをドラッグ＆ドロップします
2. プレビューで結果をリアルタイムに確認します
3. **スタイル**パネルでプリセットを選び、好みに整えます
4. **PDF で保存**するか、そのまま**印刷**します

## 機能ごとの案内

**printmd へようこそ** フォルダーの文書で、機能を 1 つずつ詳しく紹介しています。リンクを押すとその文書がタブで開きます。

- [書く・編集する](<書く・編集する.md>) — 表示モード、画像の挿入、検索と置換、ほかの文書へのリンク
- [スタイルを整える](<スタイルを整える.md>) — プリセット、要素ごとのスタイル、カラーとフォント
- [PDF 保存と印刷](<PDF 保存と印刷.md>) — 用紙と余白、ヘッダー・フッター、改ページ
- [文書の整理とバージョン履歴](<文書の整理とバージョン履歴.md>) — 保存とフォルダー、バージョン履歴、文書の比較
- [開く・書き出す・共有する](<開く・書き出す・共有する.md>) — ファイル・フォルダー・韓国語文書を開く、ダウンロード、共有リンク
- [ショートカット一覧](<ショートカット一覧.md>) — よく使うキーボードショートカット

## アラート

GitHub と同じ記法で目立つ案内ボックスを作れます。引用（\`>\`）の 1 行目に種類を書くだけです。

\`\`\`markdown
> [!NOTE]
> 知っておくと役立つこと
\`\`\`

> [!NOTE]
> 参考になる情報です。流し読みでも見落としにくくなります。

> [!TIP]
> もっと上手に使うためのコツを伝えます。

> [!IMPORTANT]
> 目的を達成するために必ず知っておくべき内容です。

> [!WARNING]
> 問題を避けるため、すぐに注意が必要な内容です。

> [!CAUTION]
> 元に戻せない、または危険な操作であることを知らせます。

> [!NOTE] タイトルも付けられます
> \`[!NOTE]\` の後に書いた文字が太字のタイトルになります。スタイルパネルの**アラート**要素で背景・枠線・余白を変えてみてください。

## テキストの書式

Markdown はさまざまな**テキスト書式**に対応しています：

- **太字** — 強調したいテキスト
- *斜体* — やわらかな強調
- ~~取り消し線~~ — 削除した内容を示す
- \`インラインコード\` — 本文中にコードやコマンドを表示
- **太字 + *斜体*** — 組み合わせも可能
- H~2~O、E = mc^2^ — 下付き・上付き文字も書けます

リンクも簡単です：[printmd ホームページ](https://printmd.app)。URL だけ書いてもリンクになります：https://printmd.app

## ToDo リスト

プレビューでチェックボックスをクリックすると、Markdown も一緒に変わります。

- [x] Markdown エディターを開く
- [x] プリセットを選ぶ
- [ ] アラートボックスを整える
- [ ] PDF で保存する

## コードブロック

言語名を書くとシンタックスハイライトが付きます。色はスタイルパネルの**コードブロック**にあるコードテーマで変えられます。

\`\`\`javascript
// printmd でコードブロックを試してみましょう
function greet(name) {
  return 'Hello, ' + name + '! Welcome to printmd.';
}

console.log(greet('World'));
\`\`\`

\`\`\`python
# Python にも対応しています
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fibonacci(10)))
\`\`\`

\`\`\`bash
# ターミナルのコマンド
npm install && npm run build
\`\`\`

## 表

列ごとに左寄せ・中央・右寄せを指定できます。

| 操作 | 説明 | ショートカット |
|:-----|:-----|:--------------:|
| 保存 | 文書を保存 | \`Ctrl/⌘ + S\` |
| 印刷 | PDF で保存・印刷 | \`Ctrl/⌘ + P\` |
| スタイル | スタイルパネルの開閉 | \`Ctrl/⌘ + Shift + S\` |
| 新しいタブ | 新しい文書タブ | \`Alt + N\` |
| 全画面 | プレビューを全画面表示 | \`F11\` |

ショートカットの一覧は[ショートカット一覧](<ショートカット一覧.md>)にあります。

| プリセット | 向いている文書 | おすすめ度 |
|------------|----------------|-----------:|
| Document | 報告書、企画書 | ★★★ |
| Academic | 論文、課題 | ★★☆ |
| Notebook | メモ、議事録 | ★★☆ |

## リスト

- Markdown の記法
  - ブロック要素
    - 見出し（h1〜h6）
    - 段落、引用、アラート
    - コードブロック、表
  - インライン要素
    - 太字、斜体、取り消し線
    - リンク、画像、インラインコード

1. 書く
   1. Markdown で内容を書く
   2. プレビューで確認する
2. 整える
   1. プリセットを選ぶ
   2. 必要なら要素ごとにスタイルを調整する
3. 書き出す
   1. PDF で保存する
   2. または共有リンクをコピーする

## 見出しのレベル

### h3 第 3 レベルの見出し

#### h4 第 4 レベルの見出し

##### h5 第 5 レベルの見出し

###### h6 第 6 レベルの見出し

## 引用

> Markdown を書くだけ。スタイルは printmd におまかせ。

> プレビューのどこかをダブルクリックすると、エディタがその部分の Markdown へ移動します。
>
> > プレビューだけを表示しているときは、そのブロックをその場で直せます。\`Ctrl/⌘ + Enter\` で確定、\`Escape\` でキャンセルします。

## 画像

Markdown 記法と HTML タグの両方に対応しています。パソコンの写真は、エディターにドラッグ＆ドロップするか貼り付けると入ります。

![ノートパソコンの横に座る茶トラの猫](/welcome/cat.jpg)

*写真：[Daniil Komov](https://unsplash.com/@dkomow) / [Unsplash](https://unsplash.com/photos/yyiF1GV5QZk)*

HTML タグで書くと \`width\` で大きさを決められます：

<img src="/welcome/cat.jpg" width="200" alt="小さくした猫">

## そのほかの記法

GitHub・Obsidian・Typora・Docusaurus の拡張記法もそのまま使えます。

- ==ハイライト== で強調し、:rocket: のように絵文字名を書くと絵文字になります
- ショートカットは <kbd>Ctrl</kbd> + <kbd>P</kbd> のようにキーの形で表示できます
- 文末に脚注を付けられます[^1]
- \`[TOC]\` だけの行を書くと、その場所に目次ができます

数式は $E = mc^2$ のように文中に、またはブロックで書けます。

$$
\\int_0^1 x^2\\,dx = \\frac{1}{3}
$$

\`\`\`mermaid
flowchart LR
  A[Markdown を書く] --> B[スタイルを選ぶ] --> C[PDF で保存]
\`\`\`

:::tip ::: ブロック
Docusaurus や VitePress と同じく \`:::tip\`・\`:::warning\`・\`:::danger\` でもアラートを作れます。
:::

:::details 定義リストと折りたたみブロック
printmd
: Markdown を見やすい PDF にするエディター

\`:::details タイトル\` で囲むと折りたためます。印刷時は開いた状態で出力されます。
:::

[^1]: 脚注は文書の最後にまとめて表示されます。

---

## スライドとして見る

\`---\` の区切り線で分けた部分は、スライドモードで 1 枚ずつめくって見られます。発表資料も Markdown ひとつで準備できます。

*さっそく Markdown を貼り付けるか、ファイルをドラッグ＆ドロップして始めましょう。* 次へ：[書く・編集する](<書く・編集する.md>) →
`,
};
