import { useCallback, useEffect, useRef } from 'react';
import { useParams } from 'next/navigation';
import { toast } from 'sonner';
import { useAppStrings } from '@/lib/i18n/appStrings';
import { defaultLocale, isLocale, type Locale } from '@/lib/i18n/config';
import { tabDisplayTitle } from '@/lib/editor/tabTitle';
import { useEditorStore, useDocumentsStore, useTabsStore, useStyleStore, openNewDocumentTab } from '@/stores';
import { downloadFile } from '@/lib/file';
import { serializeDocumentFile, DOCUMENT_FILE_EXTENSION } from '@/lib/share/documentFile';
import { useFileOpener } from './useFileOpener';

const DEFAULT_CONTENT: Record<Locale, string> = {
  ko: `# printmd

**마크다운을 가장 예쁜 PDF로 만드는 가장 쉬운 방법.**

무료, 회원가입 없이, 브라우저에서 바로.

---

## 주요 기능

- **실시간 미리보기** — 편집하면서 결과를 바로 확인
- **15가지 테마 프리셋** — 클릭 한 번으로 분위기 전환
- **커스텀 스타일링** — 폰트, 색상, 여백까지 세밀하게 조절
- **인라인 편집** — 미리보기에서 더블클릭으로 바로 수정
- **PDF 출력** — 완성된 문서를 그대로 PDF로 저장

## 시작하기

1. 마크다운을 직접 작성하거나 파일을 드래그하세요
2. 오른쪽 미리보기에서 결과를 실시간으로 확인하세요
3. 원하는 스타일대로 꾸미세요
4. **PDF로 저장**하거나 바로 **인쇄**하세요

## 텍스트 서식

마크다운은 다양한 **텍스트 서식**을 지원합니다:

- **굵게** — 강조하고 싶은 텍스트
- *기울임* — 부드러운 강조
- ~~취소선~~ — 삭제된 내용 표시
- \`인라인 코드\` — 코드나 명령어를 본문 안에 표시
- **굵게 + *기울임*** — 조합도 가능합니다

링크도 간단합니다: [printmd 홈페이지](https://printmd.app)

## 체크리스트

- [x] 마크다운 에디터 열기
- [x] 테마 선택하기
- [ ] 커스텀 스타일 적용하기
- [ ] PDF로 내보내기

## 코드 블록

\`\`\`javascript
// printmd에서 코드 블록을 테스트해 보세요
function greet(name) {
  return \\\`Hello, \\\${name}! Welcome to printmd.\\\`;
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

## 테이블

| 기능 | 설명 | 단축키 |
|------|------|--------|
| 에디터 | CodeMirror 6 기반 마크다운 편집기 | — |
| 미리보기 | 실시간 렌더링 + 인라인 편집 | 더블클릭 |
| 테마 | 15가지 프리셋 + 커스텀 스타일 | — |
| 저장 | 문서 저장 | \`Ctrl/⌘ + S\` |
| 출력 | PDF 저장 및 인쇄 | \`Ctrl/⌘ + P\` |

## 중첩 리스트

- 마크다운 문법
  - 블록 요소
    - 제목 (h1~h6)
    - 문단
    - 인용문
    - 코드 블록
  - 인라인 요소
    - 굵게, 기울임
    - 링크, 이미지
    - 인라인 코드

### 순서 있는 중첩 리스트

1. 문서 작성
   1. 마크다운 문법으로 내용 작성
   2. 실시간 미리보기로 확인
2. 스타일 적용
   1. 테마 프리셋 선택
   2. 필요시 커스텀 스타일 조정
3. 출력
   1. PDF로 저장
   2. 또는 바로 인쇄

### 제목 단계

아래는 h3 \~ h6 제목의 예시입니다:

#### h4 네 번째 단계 제목

##### h5 다섯 번째 단계 제목

###### h6 여섯 번째 단계 제목

## 인용문

> 마크다운을 쓰세요. 원하는 스타일대로 printmd가 꾸며드립니다.

> **팁:** 미리보기에서 아무 블록이나 더블클릭하면
> 해당 블록의 마크다운을 바로 수정할 수 있습니다.
> 수정 후 \`Ctrl/⌘ + Enter\`로 확정, \`Escape\`로 취소하세요.

## 이미지

마크다운 문법과 HTML 태그 모두 지원합니다:

![Markdown Logo](https://upload.wikimedia.org/wikipedia/commons/4/48/Markdown-mark.svg)

<img src="https://upload.wikimedia.org/wikipedia/commons/4/48/Markdown-mark.svg" width="100" alt="크기 조절 예시">

---

*지금 바로 마크다운을 붙여넣거나 파일을 드래그해서 시작하세요.*
`,
  en: `# printmd

**The easiest way to turn Markdown into beautifully styled PDFs.**

Free. No signup. Right in your browser.

---

## Key Features

- **Live Preview** — See changes as you type
- **15 Theme Presets** — Switch styles with a single click
- **Custom Styling** — Fine-tune fonts, colors, spacing, and more
- **Inline Editing** — Double-click any block in the preview to edit
- **PDF Export** — Save your polished document as a PDF

## Getting Started

1. Write Markdown directly or drag and drop a file
2. Check the live preview on the right
3. Pick a theme to style your document
4. **Save as PDF** or **print** directly

## Text Formatting

Markdown supports a variety of **text formatting** options:

- **Bold** — Emphasize important text
- *Italic* — Subtle emphasis
- ~~Strikethrough~~ — Mark deleted content
- \`Inline code\` — Display code or commands within text
- **Bold + *italic*** — Combine them freely

Links are simple too: [printmd homepage](https://printmd.app)

## Checklist

- [x] Open the Markdown editor
- [x] Choose a theme
- [ ] Apply custom styles
- [ ] Export to PDF

## Code Blocks

\`\`\`javascript
// Try a code block in printmd
function greet(name) {
  return \\\`Hello, \\\${name}! Welcome to printmd.\\\`;
}

console.log(greet('World'));
\`\`\`

\`\`\`python
# Python is supported too
def fibonacci(n):
    a, b = 0, 1
    for _ in range(n):
        yield a
        a, b = b, a + b

print(list(fibonacci(10)))
\`\`\`

## Table

| Feature | Description | Shortcut |
|---------|-------------|----------|
| Editor | CodeMirror 6 markdown editor | — |
| Preview | Live rendering + inline editing | Double-click |
| Themes | 15 presets + custom styling | — |
| Save | Save document | \`Ctrl/⌘ + S\` |
| Export | PDF save and print | \`Ctrl/⌘ + P\` |

## Nested Lists

- Markdown syntax
  - Block elements
    - Headings (h1–h6)
    - Paragraphs
    - Blockquotes
    - Code blocks
  - Inline elements
    - Bold, italic
    - Links, images
    - Inline code

### Ordered Nested List

1. Write your document
   1. Author content in Markdown
   2. Check the live preview
2. Apply styles
   1. Choose a theme preset
   2. Adjust custom styles if needed
3. Export
   1. Save as PDF
   2. Or print directly

### Heading Levels

Below are examples of h3 through h6 headings:

#### h4 Fourth-Level Heading

##### h5 Fifth-Level Heading

###### h6 Sixth-Level Heading

## Blockquotes

> Write Markdown. Let printmd handle the styling.

> **Tip:** Double-click any block in the preview
> to edit its Markdown source inline.
> Press \`Ctrl/⌘ + Enter\` to confirm, \`Escape\` to cancel.

## Image

Both Markdown syntax and HTML tags are supported:

![Markdown Logo](https://upload.wikimedia.org/wikipedia/commons/4/48/Markdown-mark.svg)

<img src="https://upload.wikimedia.org/wikipedia/commons/4/48/Markdown-mark.svg" width="100" alt="Resized example">

---

*Paste your Markdown or drag a file to get started.*
`,
  zh: `# printmd

**把 Markdown 变成精美 PDF 的最简单方式。**

免费、无需注册，直接在浏览器中使用。

---

## 主要功能

- **实时预览** — 边写边看效果
- **15 种可自定义预设** — 一键切换样式
- **自定义样式** — 细调字体、颜色、间距等
- **就地编辑** — 在预览中双击任意段落即可编辑
- **导出 PDF** — 把排好版的文档保存为 PDF

## 快速上手

1. 直接写 Markdown，或拖入文件
2. 在右侧查看实时预览
3. 选一个主题来排版文档
4. **保存为 PDF** 或直接**打印**

## 文字格式

Markdown 支持多种**文字格式**：

- **粗体** — 强调重要内容
- *斜体* — 轻微强调
- ~~删除线~~ — 标记删除的内容
- \`行内代码\` — 在文字中显示代码或命令
- **粗体 + *斜体*** — 可以自由组合

链接也很简单：[printmd 主页](https://printmd.app)

## 待办清单

- [x] 打开 Markdown 编辑器
- [x] 选择主题
- [ ] 应用自定义样式
- [ ] 导出 PDF

## 代码块

\`\`\`javascript
// 在 printmd 中试试代码块
function greet(name) {
  return \`你好，\${name}！欢迎使用 printmd。\`;
}

console.log(greet('世界'));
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

## 表格

| 功能 | 说明 | 快捷键 |
|------|------|--------|
| 编辑器 | CodeMirror 6 Markdown 编辑器 | — |
| 预览 | 实时渲染 + 就地编辑 | 双击 |
| 主题 | 15 种预设 + 自定义样式 | — |
| 保存 | 保存文档 | \`Ctrl/⌘ + S\` |
| 导出 | 保存 PDF 与打印 | \`Ctrl/⌘ + P\` |

## 嵌套列表

- Markdown 语法
  - 块级元素
    - 标题（h1–h6）
    - 段落
    - 引用
    - 代码块
  - 行内元素
    - 粗体、斜体
    - 链接、图片
    - 行内代码

### 有序嵌套列表

1. 撰写文档
   1. 用 Markdown 写内容
   2. 查看实时预览
2. 应用样式
   1. 选择主题预设
   2. 按需调整自定义样式
3. 导出
   1. 保存为 PDF
   2. 或直接打印

### 标题层级

下面是 h3 到 h6 标题的示例：

#### h4 四级标题

##### h5 五级标题

###### h6 六级标题

## 引用

> 你只管写 Markdown，排版交给 printmd。

> **提示：** 在预览中双击任意段落，
> 就能直接编辑它的 Markdown 源码。
> 按 \`Ctrl/⌘ + Enter\` 确认，按 \`Escape\` 取消。

## 图片

![Markdown 标志](https://upload.wikimedia.org/wikipedia/commons/4/48/Markdown-mark.svg)

---

*粘贴 Markdown 或拖入文件即可开始。*`,
  ja: `# printmd

**Markdown をきれいな PDF にするいちばん簡単な方法。**

無料・登録不要・ブラウザだけで使えます。

---

## 主な機能

- **リアルタイムプレビュー** — 入力しながら仕上がりを確認
- **カスタマイズできる 15 のプリセット** — ワンクリックでスタイルを切り替え
- **自由なスタイル調整** — フォント、色、余白などを細かく設定
- **その場で編集** — プレビューのブロックをダブルクリックして編集
- **PDF 出力** — 仕上げた文書を PDF として保存

## はじめかた

1. Markdown を直接書くか、ファイルをドラッグ＆ドロップ
2. 右側のリアルタイムプレビューを確認
3. テーマを選んで文書を整える
4. **PDF として保存**するか、そのまま**印刷**

## 文字の書式

Markdown ではさまざまな**文字の書式**が使えます：

- **太字** — 大事なところを強調
- *斜体* — さりげない強調
- ~~取り消し線~~ — 削除した内容を示す
- \`インラインコード\` — 文中にコードやコマンドを表示
- **太字 + *斜体*** — 自由に組み合わせ可能

リンクも簡単です：[printmd ホームページ](https://printmd.app)

## チェックリスト

- [x] Markdown エディタを開く
- [x] テーマを選ぶ
- [ ] カスタムスタイルを適用する
- [ ] PDF に書き出す

## コードブロック

\`\`\`javascript
// printmd でコードブロックを試してみましょう
function greet(name) {
  return \`こんにちは、\${name}さん！printmd へようこそ。\`;
}

console.log(greet('世界'));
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

## 表

| 機能 | 説明 | ショートカット |
|------|------|----------------|
| エディタ | CodeMirror 6 の Markdown エディタ | — |
| プレビュー | リアルタイム表示 + その場で編集 | ダブルクリック |
| テーマ | 15 のプリセット + カスタムスタイル | — |
| 保存 | 文書を保存 | \`Ctrl/⌘ + S\` |
| 出力 | PDF 保存と印刷 | \`Ctrl/⌘ + P\` |

## 入れ子のリスト

- Markdown の構文
  - ブロック要素
    - 見出し（h1–h6）
    - 段落
    - 引用
    - コードブロック
  - インライン要素
    - 太字、斜体
    - リンク、画像
    - インラインコード

### 番号付きの入れ子リスト

1. 文書を書く
   1. Markdown で内容を書く
   2. リアルタイムプレビューを確認する
2. スタイルを当てる
   1. テーマプリセットを選ぶ
   2. 必要ならカスタムスタイルを調整する
3. 書き出す
   1. PDF として保存する
   2. またはそのまま印刷する

### 見出しのレベル

h3 から h6 までの見出しの例です：

#### h4 第 4 レベルの見出し

##### h5 第 5 レベルの見出し

###### h6 第 6 レベルの見出し

## 引用

> Markdown を書くだけ。見た目は printmd におまかせ。

> **ヒント：** プレビューのブロックをダブルクリックすると、
> その Markdown ソースをその場で編集できます。
> \`Ctrl/⌘ + Enter\` で確定、\`Escape\` でキャンセル。

## 画像

![Markdown ロゴ](https://upload.wikimedia.org/wikipedia/commons/4/48/Markdown-mark.svg)

---

*Markdown を貼り付けるか、ファイルをドラッグして始めましょう。*`,
};

export function useEditorOrchestrator() {
  const params = useParams();
  const locale: Locale = isLocale(params?.locale) ? params.locale : defaultLocale;
  const initRef = useRef(false);
  const text = useAppStrings();
  const { openFile } = useFileOpener();

  const sourceUrl = useEditorStore((state) => state.sourceUrl);
  const updateDocument = useDocumentsStore((state) => state.updateDocument);
  const getDocument = useDocumentsStore((state) => state.getDocument);

  const tabs = useTabsStore((state) => state.tabs);
  const activeTabId = useTabsStore((state) => state.activeTabId);
  const addTab = useTabsStore((state) => state.addTab);
  const updateTabContent = useTabsStore((state) => state.updateTabContent);
  const markTabSaved = useTabsStore((state) => state.markTabSaved);
  const getActiveTab = useTabsStore((state) => state.getActiveTab);

  const activeTab = getActiveTab();
  const content = activeTab?.content ?? '';
  const currentDocumentId = activeTab?.documentId ?? null;

  const displayContent = content;

  // Initialize: ensure at least one tab exists and restore persisted tabs' content
  useEffect(() => {
    if (initRef.current) return;
    initRef.current = true;

    const state = useTabsStore.getState();

    if (state.tabs.length === 0) {
      // No tabs — check for legacy localStorage content, or create default tab
      const searchParams = new URLSearchParams(window.location.search);
      if (!searchParams.get('src')) {
        const saved = localStorage.getItem('printmd-content');
        const defaultContent = saved || DEFAULT_CONTENT[locale];
        addTab({ content: defaultContent, title: 'Untitled' });
        // Clean up legacy storage
        localStorage.removeItem('printmd-content');
      } else {
        addTab();
      }
    } else {
      // Document tabs persist only unsaved edits; the saved content lives in
      // the documents store. Drafts without a document are restored as-is.
      const { tabs: persistedTabs } = state;
      for (const tab of persistedTabs) {
        if (tab.documentId) {
          const doc = getDocument(tab.documentId);
          if (doc) {
            state.restoreTabFromDocument(tab.id, doc.content);
          }
        }
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleContentChange = useCallback((newContent: string) => {
    if (!activeTabId) return;
    updateTabContent(activeTabId, newContent);
  }, [activeTabId, updateTabContent]);

  const handleSave = useCallback(() => {
    if (!activeTab) return false;
    if (activeTab.documentId) {
      updateDocument(activeTab.documentId, displayContent);
      markTabSaved(activeTab.id);
      toast.success(text.toast.saved);
      return true;
    }
    return false; // Need Save As dialog
  }, [activeTab, displayContent, updateDocument, markTabSaved, text]);

  const handleSaveComplete = useCallback((id: string) => {
    if (!activeTabId) return;
    const doc = getDocument(id);
    markTabSaved(activeTabId, id, doc?.name);
    toast.success(text.toast.saved);
  }, [activeTabId, markTabSaved, getDocument, text]);

  const handleLoadFromDialog = useCallback((id: string, loadedContent: string) => {
    // Check if this document is already open in a tab
    const state = useTabsStore.getState();
    const existingTab = state.tabs.find((t) => t.documentId === id);
    if (existingTab) {
      useTabsStore.getState().setActiveTab(existingTab.id);
      toast.success(text.toast.documentLoaded);
      return;
    }
    const doc = getDocument(id);
    addTab({ documentId: id, content: loadedContent, title: doc?.name ?? 'Untitled' });
    toast.success(text.toast.documentLoaded);
  }, [addTab, getDocument, text]);

  const handleFileChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void openFile(file);
    e.target.value = '';
  }, [openFile]);

  const handleDownloadMd = useCallback(() => {
    const title = (activeTab && tabDisplayTitle(activeTab)) || 'document';
    downloadFile(title + '.md', displayContent, 'text/markdown');
  }, [displayContent, activeTab]);

  /** The document with the current styles, as a printmd file. */
  const handleDownloadPrintmdFile = useCallback(() => {
    const title = (activeTab && tabDisplayTitle(activeTab)) || 'document';
    const { globalStyles, listStyles, headingStyles, elementStyles } = useStyleStore.getState();
    const data = serializeDocumentFile({
      title,
      content: displayContent,
      styles: { globalStyles, listStyles, headingStyles, elementStyles },
    });
    downloadFile(title + DOCUMENT_FILE_EXTENSION, data, 'application/json');
  }, [displayContent, activeTab]);

  const handleNewTab = useCallback(() => {
    openNewDocumentTab();
  }, []);

  return {
    locale,
    content,
    displayContent,
    sourceUrl,
    currentDocumentId,
    activeTabId,
    tabs,
    handleContentChange,
    handleSave,
    handleSaveComplete,
    handleLoadFromDialog,
    handleFileChange,
    handleDownloadMd,
    handleDownloadPrintmdFile,
    handleNewTab,
  };
}
