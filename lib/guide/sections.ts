import type { Locale } from '@/lib/i18n/config';

/** One syntax section on /[locale]/guide. `id` is the anchor and stays the same in every locale. */
export interface GuideSection {
  id: string;
  /** Label in the table of contents. */
  toc: string;
  title: string;
  description: string;
  syntax: string;
}

const CODE_SAMPLE = (inline: string, block: string) => `${inline}: \`const x = 1;\`

${block}:
\`\`\`javascript
function hello() {
  console.log("Hello, World!");
}
\`\`\`

\`\`\`python
def hello():
    print("Hello, World!")
\`\`\``;

const RULES = `---
***
___`;

export const GUIDE_SECTIONS: Record<Locale, GuideSection[]> = {
  ko: [
    {
      id: 'headings',
      toc: '제목',
      title: '제목 (Headings)',
      description: '# 기호로 제목을 만들 수 있습니다. 1~6단계까지 지원합니다.',
      syntax: `# 제목 1
## 제목 2
### 제목 3
#### 제목 4
##### 제목 5
###### 제목 6`,
    },
    {
      id: 'emphasis',
      toc: '강조',
      title: '강조 (Emphasis)',
      description: '텍스트를 굵게, 기울임, 취소선으로 표시할 수 있습니다.',
      syntax: `**굵은 텍스트** 또는 __굵은 텍스트__
*기울임 텍스트* 또는 _기울임 텍스트_
~~취소선 텍스트~~
***굵은 기울임***`,
    },
    {
      id: 'lists',
      toc: '목록',
      title: '목록 (Lists)',
      description: '순서 없는 목록과 순서 있는 목록을 만들 수 있습니다.',
      syntax: `순서 없는 목록:
- 항목 1
- 항목 2
  - 중첩 항목
  - 중첩 항목
- 항목 3

순서 있는 목록:
1. 첫 번째
2. 두 번째
3. 세 번째`,
    },
    {
      id: 'links',
      toc: '링크',
      title: '링크 (Links)',
      description: '텍스트에 링크를 추가할 수 있습니다.',
      syntax: `[링크 텍스트](https://example.com)
[제목 있는 링크](https://example.com "링크 제목")

URL 자동 링크:
https://example.com`,
    },
    {
      id: 'images',
      toc: '이미지',
      title: '이미지 (Images)',
      description: '이미지를 삽입할 수 있습니다.',
      syntax: `![대체 텍스트](이미지URL)
![대체 텍스트](이미지URL "이미지 제목")`,
    },
    {
      id: 'code',
      toc: '코드',
      title: '코드 (Code)',
      description: '인라인 코드와 코드 블록을 작성할 수 있습니다.',
      syntax: CODE_SAMPLE('인라인 코드', '코드 블록'),
    },
    {
      id: 'blockquotes',
      toc: '인용문',
      title: '인용문 (Blockquotes)',
      description: '> 기호로 인용문을 만들 수 있습니다.',
      syntax: `> 이것은 인용문입니다.
>
> 여러 줄도 가능합니다.

> 중첩 인용문
>> 더 깊은 인용문`,
    },
    {
      id: 'tables',
      toc: '테이블',
      title: '테이블 (Tables)',
      description: '파이프(|)와 하이픈(-)으로 테이블을 만들 수 있습니다.',
      syntax: `| 제목 1 | 제목 2 | 제목 3 |
|--------|--------|--------|
| 셀 1   | 셀 2   | 셀 3   |
| 셀 4   | 셀 5   | 셀 6   |

정렬:
| 왼쪽 | 가운데 | 오른쪽 |
|:-----|:------:|-------:|
| L    |   C    |      R |`,
    },
    {
      id: 'horizontal-rules',
      toc: '수평선',
      title: '수평선 (Horizontal Rules)',
      description: '세 개 이상의 하이픈, 별표, 밑줄로 수평선을 만들 수 있습니다.',
      syntax: RULES,
    },
    {
      id: "alerts",
      toc: "알림",
      title: "알림 (GitHub Alerts)",
      description: "인용문 첫 줄에 [!NOTE], [!TIP], [!IMPORTANT], [!WARNING], [!CAUTION]을 적으면 아이콘과 색이 들어간 알림 상자가 됩니다. GitHub README에서 쓰는 문법과 같습니다.",
      syntax: "> [!NOTE]\n> 참고할 내용\n\n> [!WARNING] 제목도 붙일 수 있습니다\n> 주의할 내용",
    },
    {
      id: "extended-formatting",
      toc: "형광펜·첨자",
      title: "형광펜·아래첨자·위첨자·이모지",
      description: "Obsidian, Typora, Pandoc에서 쓰는 확장 서식입니다. 첨자 안에는 공백을 넣지 않습니다.",
      syntax: "==형광펜==\nH~2~O (아래첨자)\nx^2^ (위첨자)\n:rocket: :smile: (이모지)\n<kbd>Ctrl</kbd> + <kbd>P</kbd> (키 표시)",
    },
    {
      id: "footnotes",
      toc: "각주",
      title: "각주 (Footnotes)",
      description: "본문에 [^이름]을 달고 아무 곳에나 [^이름]: 내용을 적으면, 각주가 번호와 함께 문서 끝에 모입니다.",
      syntax: "마크다운은 2004년에 만들어졌습니다[^1].\n\n[^1]: John Gruber가 처음 발표했습니다.",
    },
    {
      id: "math",
      toc: "수식",
      title: "수식 (LaTeX)",
      description: "$ 한 쌍으로 문장 안 수식을, $$ 한 쌍이나 math 코드블럭으로 블록 수식을 씁니다. GitHub, Obsidian과 같은 LaTeX 문법입니다. 달러 기호 자체는 \\$로 씁니다.",
      syntax: "문장 안 수식 $E = mc^2$\n\n$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$",
    },
    {
      id: "mermaid",
      toc: "다이어그램",
      title: "다이어그램 (Mermaid)",
      description: "mermaid 코드블럭에 순서도, 시퀀스 다이어그램, 간트 차트 등을 글로 적으면 그림으로 그려집니다.",
      syntax: "```mermaid\nflowchart LR\n  A[작성] --> B[검토] --> C[배포]\n```",
    },
    {
      id: "containers",
      toc: "::: 블록",
      title: "::: 블록과 접는 블록",
      description: "Docusaurus, VitePress처럼 ::: 로 감싸 알림 상자(tip, info, warning, danger)나 접었다 펴는 블록(details)을 만듭니다.",
      syntax: ":::tip 팁 제목\n팁 내용\n:::\n\n:::details 자세히 보기\n펼치면 보이는 내용\n:::",
    },
    {
      id: "definition-lists",
      toc: "정의 목록",
      title: "정의 목록 (Definition Lists)",
      description: "용어 다음 줄에 : 로 시작하는 설명을 적으면 용어와 설명이 짝지어진 목록이 됩니다.",
      syntax: "마크다운\n: 글을 서식 있는 문서로 바꾸는 간단한 문법\n\nPDF\n: 어디서나 같은 모습으로 보이는 문서 형식",
    },
    {
      id: "toc",
      toc: "목차",
      title: "목차와 제목 링크",
      description: "[TOC] 한 줄을 쓰면 제목 목차가 생깁니다. 제목마다 GitHub와 같은 주소가 붙어 문서 안의 제목으로 링크할 수 있습니다.",
      syntax: "[TOC]\n\n## 설치 방법\n\n[설치 방법으로 이동](#설치-방법)",
    },
  ],
  en: [
    {
      id: 'headings',
      toc: 'Headings',
      title: 'Headings',
      description: 'Start a line with # to make a heading. Six levels are supported.',
      syntax: `# Heading 1
## Heading 2
### Heading 3
#### Heading 4
##### Heading 5
###### Heading 6`,
    },
    {
      id: 'emphasis',
      toc: 'Emphasis',
      title: 'Emphasis',
      description: 'Make text bold, italic or struck through.',
      syntax: `**bold text** or __bold text__
*italic text* or _italic text_
~~strikethrough~~
***bold and italic***`,
    },
    {
      id: 'lists',
      toc: 'Lists',
      title: 'Lists',
      description: 'Write bulleted and numbered lists.',
      syntax: `Bulleted list:
- Item 1
- Item 2
  - Nested item
  - Nested item
- Item 3

Numbered list:
1. First
2. Second
3. Third`,
    },
    {
      id: 'links',
      toc: 'Links',
      title: 'Links',
      description: 'Turn text into a link.',
      syntax: `[link text](https://example.com)
[link with a title](https://example.com "Link title")

Automatic URL links:
https://example.com`,
    },
    {
      id: 'images',
      toc: 'Images',
      title: 'Images',
      description: 'Insert an image.',
      syntax: `![alt text](image-url)
![alt text](image-url "Image title")`,
    },
    {
      id: 'code',
      toc: 'Code',
      title: 'Code',
      description: 'Write inline code and code blocks.',
      syntax: CODE_SAMPLE('Inline code', 'Code block'),
    },
    {
      id: 'blockquotes',
      toc: 'Blockquotes',
      title: 'Blockquotes',
      description: 'Start a line with > to quote it.',
      syntax: `> This is a quote.
>
> It can span several lines.

> Nested quote
>> A deeper quote`,
    },
    {
      id: 'tables',
      toc: 'Tables',
      title: 'Tables',
      description: 'Build tables with pipes (|) and hyphens (-).',
      syntax: `| Header 1 | Header 2 | Header 3 |
|----------|----------|----------|
| Cell 1   | Cell 2   | Cell 3   |
| Cell 4   | Cell 5   | Cell 6   |

Alignment:
| Left | Center | Right |
|:-----|:------:|------:|
| L    |   C    |     R |`,
    },
    {
      id: 'horizontal-rules',
      toc: 'Horizontal rules',
      title: 'Horizontal Rules',
      description: 'Three or more hyphens, asterisks or underscores make a horizontal rule.',
      syntax: RULES,
    },
    {
      id: "alerts",
      toc: "Alerts",
      title: "Alerts (GitHub Alerts)",
      description: "Start a blockquote with [!NOTE], [!TIP], [!IMPORTANT], [!WARNING] or [!CAUTION] to make an alert box with an icon and color, the same syntax as in GitHub READMEs.",
      syntax: "> [!NOTE]\n> Something worth knowing\n\n> [!WARNING] You can add a title\n> Something to be careful about",
    },
    {
      id: "extended-formatting",
      toc: "Highlight & more",
      title: "Highlight, Subscript, Superscript and Emoji",
      description: "Extended formatting from Obsidian, Typora and Pandoc. Subscript and superscript can’t contain spaces.",
      syntax: "==highlighted text==\nH~2~O (subscript)\nx^2^ (superscript)\n:rocket: :smile: (emoji)\n<kbd>Ctrl</kbd> + <kbd>P</kbd> (keys)",
    },
    {
      id: "footnotes",
      toc: "Footnotes",
      title: "Footnotes",
      description: "Put [^name] in the text and [^name]: text anywhere in the document; footnotes are numbered and gathered at the end.",
      syntax: "Markdown was created in 2004[^1].\n\n[^1]: First published by John Gruber.",
    },
    {
      id: "math",
      toc: "Math",
      title: "Math (LaTeX)",
      description: "Wrap inline math in single $ signs and block math in $$ or a math code block, the same LaTeX syntax as GitHub and Obsidian. Write a literal dollar sign as \\$.",
      syntax: "Inline math $E = mc^2$\n\n$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$",
    },
    {
      id: "mermaid",
      toc: "Diagrams",
      title: "Diagrams (Mermaid)",
      description: "Describe flowcharts, sequence diagrams, Gantt charts and more in a mermaid code block, and they are drawn as pictures.",
      syntax: "```mermaid\nflowchart LR\n  A[Write] --> B[Review] --> C[Publish]\n```",
    },
    {
      id: "containers",
      toc: "::: blocks",
      title: "::: Blocks and Collapsible Blocks",
      description: "As in Docusaurus and VitePress, wrap content in ::: to make an alert box (tip, info, warning, danger) or a collapsible block (details).",
      syntax: ":::tip Tip title\nTip text\n:::\n\n:::details Show more\nContent shown when opened\n:::",
    },
    {
      id: "definition-lists",
      toc: "Definition lists",
      title: "Definition Lists",
      description: "Write a term, then a line starting with : for its definition.",
      syntax: "Markdown\n: A simple syntax that turns text into formatted documents\n\nPDF\n: A document format that looks the same everywhere",
    },
    {
      id: "toc",
      toc: "Table of contents",
      title: "Table of Contents and Heading Links",
      description: "A line with just [TOC] becomes a table of contents. Each heading gets the same anchor as on GitHub, so you can link to it.",
      syntax: "[TOC]\n\n## Installation\n\n[Go to Installation](#installation)",
    },
  ],
  zh: [
    {
      id: 'headings',
      toc: '标题',
      title: '标题（Headings）',
      description: '在行首加上 # 即可创建标题，支持 1 到 6 级。',
      syntax: `# 标题 1
## 标题 2
### 标题 3
#### 标题 4
##### 标题 5
###### 标题 6`,
    },
    {
      id: 'emphasis',
      toc: '强调',
      title: '强调（Emphasis）',
      description: '可以把文字设为粗体、斜体或删除线。',
      syntax: `**粗体文字** 或 __粗体文字__
*斜体文字* 或 _斜体文字_
~~删除线文字~~
***粗斜体***`,
    },
    {
      id: 'lists',
      toc: '列表',
      title: '列表（Lists）',
      description: '可以创建无序列表和有序列表。',
      syntax: `无序列表：
- 项目 1
- 项目 2
  - 嵌套项目
  - 嵌套项目
- 项目 3

有序列表：
1. 第一项
2. 第二项
3. 第三项`,
    },
    {
      id: 'links',
      toc: '链接',
      title: '链接（Links）',
      description: '可以给文字加上链接。',
      syntax: `[链接文字](https://example.com)
[带标题的链接](https://example.com "链接标题")

自动识别网址：
https://example.com`,
    },
    {
      id: 'images',
      toc: '图片',
      title: '图片（Images）',
      description: '可以插入图片。',
      syntax: `![替代文字](图片URL)
![替代文字](图片URL "图片标题")`,
    },
    {
      id: 'code',
      toc: '代码',
      title: '代码（Code）',
      description: '可以写行内代码和代码块。',
      syntax: CODE_SAMPLE('行内代码', '代码块'),
    },
    {
      id: 'blockquotes',
      toc: '引用',
      title: '引用（Blockquotes）',
      description: '在行首加上 > 即可创建引用。',
      syntax: `> 这是一段引用。
>
> 也可以写多行。

> 嵌套引用
>> 更深一层的引用`,
    },
    {
      id: 'tables',
      toc: '表格',
      title: '表格（Tables）',
      description: '用竖线（|）和连字符（-）创建表格。',
      syntax: `| 标题 1 | 标题 2 | 标题 3 |
|--------|--------|--------|
| 单元格 1 | 单元格 2 | 单元格 3 |
| 单元格 4 | 单元格 5 | 单元格 6 |

对齐：
| 左对齐 | 居中 | 右对齐 |
|:-------|:----:|-------:|
| L      |  C   |      R |`,
    },
    {
      id: 'horizontal-rules',
      toc: '分隔线',
      title: '分隔线（Horizontal Rules）',
      description: '连续三个或以上的连字符、星号或下划线可以创建分隔线。',
      syntax: RULES,
    },
    {
      id: "alerts",
      toc: "提示框",
      title: "提示框（GitHub Alerts）",
      description: "在引用的第一行写上 [!NOTE]、[!TIP]、[!IMPORTANT]、[!WARNING]、[!CAUTION]，就会生成带图标和颜色的提示框，与 GitHub README 的语法相同。",
      syntax: "> [!NOTE]\n> 需要了解的内容\n\n> [!WARNING] 也可以加标题\n> 需要注意的内容",
    },
    {
      id: "extended-formatting",
      toc: "高亮与上下标",
      title: "高亮、下标、上标和表情",
      description: "来自 Obsidian、Typora、Pandoc 的扩展格式。上下标中不能包含空格。",
      syntax: "==高亮文字==\nH~2~O（下标）\nx^2^（上标）\n:rocket: :smile:（表情）\n<kbd>Ctrl</kbd> + <kbd>P</kbd>（按键）",
    },
    {
      id: "footnotes",
      toc: "脚注",
      title: "脚注（Footnotes）",
      description: "在正文中写 [^名称]，并在任意位置写 [^名称]: 内容，脚注会编号并集中显示在文档末尾。",
      syntax: "Markdown 诞生于 2004 年[^1]。\n\n[^1]: 由 John Gruber 首次发布。",
    },
    {
      id: "math",
      toc: "公式",
      title: "公式（LaTeX）",
      description: "用一对 $ 写行内公式，用一对 $$ 或 math 代码块写块公式，与 GitHub、Obsidian 的 LaTeX 语法相同。美元符号本身写作 \\$。",
      syntax: "行内公式 $E = mc^2$\n\n$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$",
    },
    {
      id: "mermaid",
      toc: "图表",
      title: "图表（Mermaid）",
      description: "在 mermaid 代码块中用文字描述流程图、时序图、甘特图等，即可绘制成图形。",
      syntax: "```mermaid\nflowchart LR\n  A[编写] --> B[审阅] --> C[发布]\n```",
    },
    {
      id: "containers",
      toc: "::: 块",
      title: "::: 块和折叠块",
      description: "和 Docusaurus、VitePress 一样，用 ::: 包裹内容即可生成提示框（tip、info、warning、danger）或折叠块（details）。",
      syntax: ":::tip 技巧标题\n技巧内容\n:::\n\n:::details 查看详情\n展开后显示的内容\n:::",
    },
    {
      id: "definition-lists",
      toc: "定义列表",
      title: "定义列表（Definition Lists）",
      description: "先写术语，在下一行以 : 开头写出说明。",
      syntax: "Markdown\n: 把文字变成格式化文档的简单语法\n\nPDF\n: 在任何地方看起来都一样的文档格式",
    },
    {
      id: "toc",
      toc: "目录",
      title: "目录和标题链接",
      description: "单独一行写 [TOC] 就会生成标题目录。每个标题都有与 GitHub 相同的锚点，可以链接到文档内的标题。",
      syntax: "[TOC]\n\n## 安装方法\n\n[跳转到安装方法](#安装方法)",
    },
  ],
  ja: [
    {
      id: 'headings',
      toc: '見出し',
      title: '見出し（Headings）',
      description: '行頭に # を付けると見出しになります。1〜6 レベルまで使えます。',
      syntax: `# 見出し 1
## 見出し 2
### 見出し 3
#### 見出し 4
##### 見出し 5
###### 見出し 6`,
    },
    {
      id: 'emphasis',
      toc: '強調',
      title: '強調（Emphasis）',
      description: '文字を太字、斜体、取り消し線にできます。',
      syntax: `**太字のテキスト** または __太字のテキスト__
*斜体のテキスト* または _斜体のテキスト_
~~取り消し線のテキスト~~
***太字の斜体***`,
    },
    {
      id: 'lists',
      toc: 'リスト',
      title: 'リスト（Lists）',
      description: '箇条書きと番号付きリストを作れます。',
      syntax: `箇条書き：
- 項目 1
- 項目 2
  - 入れ子の項目
  - 入れ子の項目
- 項目 3

番号付きリスト：
1. 1 つ目
2. 2 つ目
3. 3 つ目`,
    },
    {
      id: 'links',
      toc: 'リンク',
      title: 'リンク（Links）',
      description: '文字にリンクを付けられます。',
      syntax: `[リンクテキスト](https://example.com)
[タイトル付きリンク](https://example.com "リンクのタイトル")

URL の自動リンク：
https://example.com`,
    },
    {
      id: 'images',
      toc: '画像',
      title: '画像（Images）',
      description: '画像を挿入できます。',
      syntax: `![代替テキスト](画像URL)
![代替テキスト](画像URL "画像のタイトル")`,
    },
    {
      id: 'code',
      toc: 'コード',
      title: 'コード（Code）',
      description: 'インラインコードとコードブロックを書けます。',
      syntax: CODE_SAMPLE('インラインコード', 'コードブロック'),
    },
    {
      id: 'blockquotes',
      toc: '引用',
      title: '引用（Blockquotes）',
      description: '行頭に > を付けると引用になります。',
      syntax: `> これは引用です。
>
> 複数行にもできます。

> 入れ子の引用
>> さらに深い引用`,
    },
    {
      id: 'tables',
      toc: '表',
      title: '表（Tables）',
      description: 'パイプ（|）とハイフン（-）で表を作れます。',
      syntax: `| 見出し 1 | 見出し 2 | 見出し 3 |
|----------|----------|----------|
| セル 1   | セル 2   | セル 3   |
| セル 4   | セル 5   | セル 6   |

揃え：
| 左揃え | 中央 | 右揃え |
|:-------|:----:|-------:|
| L      |  C   |      R |`,
    },
    {
      id: 'horizontal-rules',
      toc: '区切り線',
      title: '区切り線（Horizontal Rules）',
      description: 'ハイフン、アスタリスク、アンダースコアを 3 つ以上並べると区切り線になります。',
      syntax: RULES,
    },
    {
      id: "alerts",
      toc: "アラート",
      title: "アラート（GitHub Alerts）",
      description: "引用の 1 行目に [!NOTE]・[!TIP]・[!IMPORTANT]・[!WARNING]・[!CAUTION] を書くと、アイコンと色の付いたアラートになります。GitHub の README と同じ記法です。",
      syntax: "> [!NOTE]\n> 知っておきたい内容\n\n> [!WARNING] タイトルも付けられます\n> 注意すべき内容",
    },
    {
      id: "extended-formatting",
      toc: "ハイライト・添え字",
      title: "ハイライト・下付き・上付き文字・絵文字",
      description: "Obsidian、Typora、Pandoc の拡張書式です。添え字の中に空白は入れられません。",
      syntax: "==ハイライト==\nH~2~O（下付き）\nx^2^（上付き）\n:rocket: :smile:（絵文字）\n<kbd>Ctrl</kbd> + <kbd>P</kbd>（キー表示）",
    },
    {
      id: "footnotes",
      toc: "脚注",
      title: "脚注（Footnotes）",
      description: "本文に [^名前] を書き、どこかに [^名前]: 内容 を書くと、脚注が番号付きで文書の最後にまとまります。",
      syntax: "Markdown は 2004 年に作られました[^1]。\n\n[^1]: John Gruber が最初に公開しました。",
    },
    {
      id: "math",
      toc: "数式",
      title: "数式（LaTeX）",
      description: "$ で囲むと文中の数式、$$ や math コードブロックで囲むとブロックの数式になります。GitHub や Obsidian と同じ LaTeX 記法です。ドル記号そのものは \\$ と書きます。",
      syntax: "文中の数式 $E = mc^2$\n\n$$\n\\int_0^1 x^2\\,dx = \\frac{1}{3}\n$$",
    },
    {
      id: "mermaid",
      toc: "図",
      title: "図（Mermaid）",
      description: "mermaid コードブロックにフローチャート、シーケンス図、ガントチャートなどを文字で書くと、図として描かれます。",
      syntax: "```mermaid\nflowchart LR\n  A[執筆] --> B[レビュー] --> C[公開]\n```",
    },
    {
      id: "containers",
      toc: "::: ブロック",
      title: "::: ブロックと折りたたみブロック",
      description: "Docusaurus や VitePress と同じく、::: で囲むとアラート（tip・info・warning・danger）や折りたたみブロック（details）になります。",
      syntax: ":::tip ヒントのタイトル\nヒントの内容\n:::\n\n:::details 詳しく見る\n開くと表示される内容\n:::",
    },
    {
      id: "definition-lists",
      toc: "定義リスト",
      title: "定義リスト（Definition Lists）",
      description: "用語を書き、次の行に : で始まる説明を書きます。",
      syntax: "Markdown\n: 文章を書式付きの文書にする簡単な記法\n\nPDF\n: どこでも同じ見た目になる文書形式",
    },
    {
      id: "toc",
      toc: "目次",
      title: "目次と見出しリンク",
      description: "[TOC] だけの行を書くと見出しの目次になります。見出しごとに GitHub と同じアンカーが付くので、文書内の見出しにリンクできます。",
      syntax: "[TOC]\n\n## インストール方法\n\n[インストール方法へ移動](#インストール方法)",
    },
  ],
};
