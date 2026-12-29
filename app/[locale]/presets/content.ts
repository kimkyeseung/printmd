import type { Locale } from '@/lib/i18n/config';

interface PresetsContent {
  /** Page title, without the brand. */
  metaTitle: string;
  metaDescription: string;
  heading: string;
  subtitle: string;
  galleryHeading: string;
  sample: { heading: string; body: string; bold: string; items: [string, string]; code: string; link: string };
  howToHeading: string;
  steps: { name: string; text: string }[];
  elementsHeading: string;
  elementsIntro: string;
  elements: { name: string; text: string }[];
  tableLink: string;
  colorLink: string;
  faqHeading: string;
  faqs: { q: string; a: string }[];
}

/*
 * Kept out of the dictionaries: the style panel bundles those whole, and none
 * of this is shown in the app.
 */
export const PRESETS_CONTENT: Record<Locale, PresetsContent> = {
  en: {
    metaTitle: 'Markdown Styles - 16 Themes to Preview',
    metaDescription:
      'Compare 16 Markdown styles side by side, from clean and minimal to report, newspaper and dark. Change fonts, colors and spacing without writing CSS, then save as PDF.',
    heading: '16 Markdown Styles',
    subtitle: 'Pick a theme for your Markdown, adjust it without writing CSS, and save it as a PDF.',
    galleryHeading: 'Preview the themes',
    sample: {
      heading: 'Heading 1',
      body: 'The same Markdown in another style, with',
      bold: 'bold text',
      items: ['List item one', 'List item two'],
      code: 'inline code',
      link: 'Link example',
    },
    howToHeading: 'How to style Markdown',
    steps: [
      { name: 'Open your Markdown', text: 'Paste text into printmd or drop in a .md file. The preview appears right away.' },
      { name: 'Pick a theme', text: 'Choose one of the 16 presets in the style panel. The whole document changes at once.' },
      { name: 'Adjust each element', text: 'Change the font, colors and spacing of headings, body text, tables, quotes and code blocks.' },
      { name: 'Save as PDF or print', text: 'The PDF keeps the style you see in the preview.' },
    ],
    elementsHeading: 'What you can style',
    elementsIntro: 'A theme is only the starting point. These are the parts people change most often.',
    elements: [
      { name: 'Headings and body text', text: 'Font, size, color, line height and spacing, set separately for H1 to H6 and the body.' },
      { name: 'Tables', text: 'Header color, borders, striped rows and cell spacing.' },
      { name: 'Quotes', text: 'Background, border, text color and inner spacing.' },
      { name: 'Code blocks', text: 'Syntax highlighting theme, background and how long lines fit.' },
    ],
    tableLink: 'Compare table styles',
    colorLink: 'Color customization guide',
    faqHeading: 'Frequently asked questions',
    faqs: [
      { q: 'Can I style Markdown without CSS?', a: 'Yes. Markdown itself carries no design, so styling normally means writing CSS. In printmd you pick a theme and set fonts, colors and spacing in the style panel instead.' },
      { q: 'Can I use my own CSS file?', a: 'No, printmd does not load CSS files. You can style each element in the style panel and save the result as a custom preset to use again.' },
      { q: 'Does the style carry over to the PDF?', a: 'Yes. Fonts, colors, tables and code highlighting come out as in the preview. You can also leave out background colors when printing.' },
    ],
  },
  ko: {
    metaTitle: '마크다운 스타일 16가지 - 테마 미리보기',
    metaDescription:
      '마크다운 스타일 16가지를 한눈에 비교해 보세요. 깔끔한 기본형부터 보고서, 신문, 다크 테마까지 고르고, CSS 없이 글꼴과 색, 여백을 바꿔 PDF로 저장할 수 있습니다.',
    heading: '마크다운 스타일 16가지',
    subtitle: '마크다운에 어울리는 테마를 고르고, CSS 없이 원하는 대로 꾸며 PDF로 저장하세요.',
    galleryHeading: '테마 미리보기',
    sample: {
      heading: '제목 1',
      body: '같은 마크다운도 스타일에 따라 달라집니다.',
      bold: '굵은 글씨',
      items: ['첫 번째 항목', '두 번째 항목'],
      code: '인라인 코드',
      link: '링크 예시',
    },
    howToHeading: '마크다운 스타일 바꾸는 방법',
    steps: [
      { name: '마크다운 열기', text: 'printmd에 글을 붙여 넣거나 .md 파일을 끌어다 놓으면 바로 미리보기가 나타납니다.' },
      { name: '테마 고르기', text: '스타일 패널에서 16가지 프리셋 중 하나를 고르면 문서 전체가 한 번에 바뀝니다.' },
      { name: '요소별로 다듬기', text: '제목, 본문, 표, 인용문, 코드블럭의 글꼴과 색, 여백을 원하는 대로 바꿉니다.' },
      { name: 'PDF로 저장하거나 인쇄하기', text: '미리보기에서 본 스타일 그대로 PDF에 담깁니다.' },
    ],
    elementsHeading: '스타일을 바꿀 수 있는 요소',
    elementsIntro: '테마는 출발점입니다. 몇 군데만 손봐도 나만의 스타일리쉬한 마크다운 문서가 됩니다.',
    elements: [
      { name: '제목과 본문', text: '글꼴, 크기, 색, 행간, 여백을 H1부터 H6, 본문까지 따로 정할 수 있습니다.' },
      { name: '표', text: '머리글 색, 테두리, 줄무늬, 칸 간격을 바꿀 수 있습니다.' },
      { name: '인용문', text: '배경, 테두리, 글자색, 안쪽 간격을 바꿀 수 있습니다.' },
      { name: '코드블럭', text: '구문 강조 테마와 배경, 긴 줄을 보여주는 방식을 고를 수 있습니다.' },
    ],
    tableLink: '마크다운 표 스타일 비교',
    colorLink: '마크다운 색상 바꾸기',
    faqHeading: '자주 묻는 질문',
    faqs: [
      { q: 'CSS를 몰라도 마크다운 스타일을 바꿀 수 있나요?', a: '네. 마크다운에는 디자인 정보가 없어서 보통은 CSS를 직접 작성해야 합니다. printmd에서는 CSS 대신 테마를 고르고 스타일 패널에서 글꼴, 색, 여백을 조절하면 됩니다.' },
      { q: '직접 만든 마크다운 CSS 파일을 적용할 수 있나요?', a: '아니요. printmd는 CSS 파일을 불러오지 않습니다. 대신 스타일 패널에서 요소별로 꾸민 뒤 커스텀 프리셋으로 저장해 다시 쓸 수 있습니다.' },
      { q: '바꾼 스타일이 PDF에도 그대로 나오나요?', a: '네. 글꼴, 색, 표, 코드 강조가 미리보기와 같게 나옵니다. 인쇄할 때 배경색만 빼는 것도 가능합니다.' },
    ],
  },
  zh: {
    metaTitle: 'Markdown 样式 - 16 种主题预览',
    metaDescription:
      '一次对比 16 种 Markdown 样式，从简洁的默认主题到报告、报纸和深色主题。无需编写 CSS，即可调整字体、颜色和间距，并保存为 PDF。',
    heading: '16 种 Markdown 样式',
    subtitle: '为你的 Markdown 选择合适的主题，不写 CSS 也能随意调整，并保存为 PDF。',
    galleryHeading: '主题预览',
    sample: {
      heading: '一级标题',
      body: '同样的 Markdown，换个样式就不一样。',
      bold: '粗体文字',
      items: ['第一项', '第二项'],
      code: '行内代码',
      link: '链接示例',
    },
    howToHeading: '如何更改 Markdown 样式',
    steps: [
      { name: '打开 Markdown', text: '把文字粘贴到 printmd，或拖入 .md 文件，预览会立即显示。' },
      { name: '选择主题', text: '在样式面板中从 16 种预设里选一个，整个文档会一起改变。' },
      { name: '调整各个元素', text: '按需更改标题、正文、表格、引用和代码块的字体、颜色和间距。' },
      { name: '保存为 PDF 或打印', text: 'PDF 会保留你在预览中看到的样式。' },
    ],
    elementsHeading: '可以调整的元素',
    elementsIntro: '主题只是起点，下面是最常调整的部分。',
    elements: [
      { name: '标题和正文', text: '可以分别设置 H1 到 H6 和正文的字体、字号、颜色、行高和间距。' },
      { name: '表格', text: '可以更改表头颜色、边框、斑马纹和单元格间距。' },
      { name: '引用', text: '可以更改背景、边框、文字颜色和内边距。' },
      { name: '代码块', text: '可以选择语法高亮主题、背景以及长行的显示方式。' },
    ],
    tableLink: '对比 Markdown 表格样式',
    colorLink: 'Markdown 颜色自定义指南',
    faqHeading: '常见问题',
    faqs: [
      { q: '不懂 CSS 也能更改 Markdown 样式吗？', a: '可以。Markdown 本身不包含设计信息，通常需要自己编写 CSS。在 printmd 中，只需选择主题，再到样式面板调整字体、颜色和间距。' },
      { q: '可以使用自己的 CSS 文件吗？', a: '不可以，printmd 不会读取 CSS 文件。你可以在样式面板中逐个调整元素，并保存为自定义预设，方便再次使用。' },
      { q: '更改后的样式会保留在 PDF 中吗？', a: '会。字体、颜色、表格和代码高亮都与预览一致。打印时也可以选择不包含背景色。' },
    ],
  },
  ja: {
    metaTitle: 'Markdown スタイル 16 種 - テーマをプレビュー',
    metaDescription:
      '16 種類の Markdown スタイルを見比べられます。シンプルなものからレポート、新聞、ダークテーマまで。CSS を書かずにフォント、色、余白を変えて PDF に保存できます。',
    heading: 'Markdown スタイル 16 種',
    subtitle: 'Markdown に合うテーマを選び、CSS を書かずに好みに整えて PDF に保存しましょう。',
    galleryHeading: 'テーマのプレビュー',
    sample: {
      heading: '見出し 1',
      body: '同じ Markdown でも、スタイルで印象が変わります。',
      bold: '太字',
      items: ['1 つ目の項目', '2 つ目の項目'],
      code: 'インラインコード',
      link: 'リンクの例',
    },
    howToHeading: 'Markdown のスタイルを変える方法',
    steps: [
      { name: 'Markdown を開く', text: 'printmd に文章を貼り付けるか .md ファイルをドロップすると、すぐにプレビューが表示されます。' },
      { name: 'テーマを選ぶ', text: 'スタイルパネルで 16 のプリセットから 1 つ選ぶと、文書全体が一度に変わります。' },
      { name: '要素ごとに整える', text: '見出し、本文、表、引用、コードブロックのフォント、色、余白を好みに合わせて変えます。' },
      { name: 'PDF に保存、または印刷する', text: 'プレビューで見たスタイルのまま PDF になります。' },
    ],
    elementsHeading: 'スタイルを変えられる要素',
    elementsIntro: 'テーマは出発点です。よく調整されるのは次の部分です。',
    elements: [
      { name: '見出しと本文', text: 'フォント、サイズ、色、行間、余白を H1 から H6、本文まで個別に設定できます。' },
      { name: '表', text: '見出しの色、罫線、縞模様、セルの余白を変えられます。' },
      { name: '引用', text: '背景、枠線、文字色、内側の余白を変えられます。' },
      { name: 'コードブロック', text: 'シンタックスハイライトのテーマ、背景、長い行の表示方法を選べます。' },
    ],
    tableLink: 'Markdown の表スタイルを比べる',
    colorLink: 'カラーのカスタマイズガイド',
    faqHeading: 'よくある質問',
    faqs: [
      { q: 'CSS を知らなくても Markdown のスタイルを変えられますか？', a: 'はい。Markdown にはデザインの情報がないため、通常は CSS を書く必要があります。printmd ではテーマを選び、スタイルパネルでフォント、色、余白を調整するだけです。' },
      { q: '自分の CSS ファイルを使えますか？', a: 'いいえ。printmd は CSS ファイルを読み込みません。スタイルパネルで要素ごとに整え、カスタムプリセットとして保存すれば繰り返し使えます。' },
      { q: '変更したスタイルは PDF にも反映されますか？', a: 'はい。フォント、色、表、コードのハイライトがプレビューと同じように出力されます。印刷時に背景色を省くこともできます。' },
    ],
  },
};
