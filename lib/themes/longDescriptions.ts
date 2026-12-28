import type { Locale } from '@/lib/i18n/config';
import type { ThemePreset } from '@/types/style';

const THEME_LONG_DESC_EN: Record<ThemePreset, string> = {
  default: 'A clean, versatile theme with a white background and dark text. Perfect for general-purpose documents, README files, and everyday Markdown.',
  dark: 'A modern dark theme with light text on a dark background. Ideal for developers, late-night reading, and presentations with a sleek look.',
  document: 'A formal document style using serif fonts and generous margins. Great for official reports, letters, and professional documentation.',
  blog: 'Optimized for readability with large fonts and wide line spacing. Perfect for blog posts, articles, and long-form content.',
  minimal: 'Stripped-down styling with minimal decoration. Designed for print-first output and distraction-free reading.',
  sepia: 'A warm, vintage-inspired theme with earthy tones. Evokes the feel of aged paper and classic books.',
  ocean: 'A deep blue theme inspired by the ocean depths. Cool cyan accents create a calm, immersive reading experience.',
  forest: 'A natural green theme that is easy on the eyes. Earthy greens and soft backgrounds create a refreshing feel.',
  sunset: 'A warm purple theme inspired by twilight skies. Orange accents on deep purple create a dramatic atmosphere.',
  newspaper: 'Classic newspaper typography with serif fonts and traditional layout. Double-rule borders add authentic print character.',
  academic: 'Designed for scholarly papers and research documents. Clean serif typography with structured, formal layout.',
  notebook: 'A casual notebook style with dashed borders and relaxed spacing. Feels like handwritten notes on lined paper.',
  terminal: 'A developer-focused theme with monospace fonts and green-on-black terminal aesthetics. Code-first design.',
  elegant: 'A sophisticated theme with gold accents and serif typography. Premium feel for special documents and invitations.',
  pastel: 'A soft, gentle theme with pastel lavender and pink tones. Friendly and approachable for creative content.',
  celadon: 'Laid out like a printed report: the title sits on a celadon cover block, each section opens under a thin rule, and tables use horizontal lines only. Suited to reports, proposals and essays.',
};

const THEME_LONG_DESC_KO: Record<ThemePreset, string> = {
  default: '깔끔한 흰 배경에 검정 텍스트의 범용 테마입니다. 일반 문서, README 파일, 일상적인 마크다운에 적합합니다.',
  dark: '어두운 배경에 밝은 텍스트의 모던 다크 테마입니다. 개발자, 야간 독서, 세련된 프레젠테이션에 이상적입니다.',
  document: '세리프 폰트와 넉넉한 여백의 공식 문서 스타일입니다. 공식 보고서, 서한, 전문 문서에 적합합니다.',
  blog: '큰 글꼴과 넓은 행간으로 가독성을 최적화한 테마입니다. 블로그 글, 기사, 장문 콘텐츠에 적합합니다.',
  minimal: '최소한의 장식으로 인쇄 최적화된 스타일입니다. 방해 없는 깔끔한 읽기 경험을 제공합니다.',
  sepia: '따뜻한 톤의 빈티지 감성 테마입니다. 오래된 종이와 고전 도서의 느낌을 재현합니다.',
  ocean: '깊은 바다에서 영감 받은 블루 테마입니다. 시원한 시안 포인트로 차분한 독서 경험을 제공합니다.',
  forest: '눈이 편안한 자연 초록 테마입니다. 부드러운 녹색 톤으로 상쾌한 느낌을 줍니다.',
  sunset: '황혼의 하늘에서 영감 받은 보라빛 테마입니다. 깊은 보라 위 오렌지 포인트가 드라마틱한 분위기를 연출합니다.',
  newspaper: '세리프 활자와 전통 레이아웃의 클래식 신문 스타일입니다. 이중 테두리가 정통 인쇄 느낌을 더합니다.',
  academic: '학술 논문과 연구 문서에 최적화된 테마입니다. 깔끔한 세리프 타이포그래피와 정돈된 레이아웃을 제공합니다.',
  notebook: '점선 테두리와 여유로운 간격의 캐주얼 노트 스타일입니다. 줄 노트에 필기한 듯한 느낌을 줍니다.',
  terminal: '모노스페이스 폰트와 초록색 터미널 미학의 개발자 테마입니다. 코드 중심 디자인입니다.',
  elegant: '골드 포인트와 세리프 타이포그래피의 고급 테마입니다. 특별한 문서와 초대장에 어울리는 프리미엄 느낌입니다.',
  pastel: '파스텔 라벤더와 핑크 톤의 부드러운 테마입니다. 창의적인 콘텐츠에 친근하고 따뜻한 인상을 줍니다.',
  celadon: '인쇄된 보고서처럼 구성한 테마입니다. 제목은 청자색 표지 면에 놓이고, 장마다 얇은 선으로 시작하며, 표에는 가로선만 씁니다. 보고서, 제안서, 에세이에 적합합니다.',
};

const THEME_LONG_DESC_ZH: Record<ThemePreset, string> = {
  default: '白色背景配深色文字的简洁通用主题。适合一般文档、README 文件和日常 Markdown。',
  dark: '深色背景配浅色文字的现代深色主题。适合开发者、夜间阅读和风格利落的演示。',
  document: '使用衬线字体和宽松页边距的正式文档风格。适合正式报告、信函和专业文档。',
  blog: '用较大字号和宽松行距优化可读性的主题。适合博客文章、专栏和长篇内容。',
  minimal: '装饰极少、为打印优化的样式。带来干净、不受干扰的阅读体验。',
  sepia: '暖色调的复古主题，重现旧纸张和经典书籍的质感。',
  ocean: '灵感来自深海的蓝色主题。清爽的青色点缀带来平静、沉浸的阅读体验。',
  forest: '看着舒服的自然绿色主题。柔和的绿色调带来清新的感觉。',
  sunset: '灵感来自暮色天空的紫色主题。深紫底色上的橙色点缀营造出戏剧化的氛围。',
  newspaper: '衬线字体和传统版式的经典报纸风格。双线边框更添正宗的印刷质感。',
  academic: '为学术论文和研究文档设计的主题。干净的衬线排版和规整的版式。',
  notebook: '虚线边框、间距宽松的休闲笔记本风格，就像写在横格本上的笔记。',
  terminal: '等宽字体、黑底绿字终端风格的开发者主题，以代码为中心的设计。',
  elegant: '金色点缀和衬线排版的高级主题。适合特别的文档和邀请函。',
  pastel: '粉彩薰衣草和粉色调的柔和主题。为创意内容带来亲切温暖的印象。',
  celadon: '像印刷报告一样排版的主题。标题置于青瓷色封面色块上，每一章以细线开头，表格只用横线。适合报告、提案和随笔。',
};

const THEME_LONG_DESC_JA: Record<ThemePreset, string> = {
  default: '白い背景に濃い文字の、すっきりした汎用テーマです。一般的な文書、README ファイル、普段の Markdown に向いています。',
  dark: '暗い背景に明るい文字のモダンなダークテーマです。開発者、夜の読書、洗練されたプレゼンテーションにぴったりです。',
  document: '明朝系フォントとゆったりした余白を使った、フォーマルな文書スタイルです。公式な報告書、書簡、ビジネス文書に向いています。',
  blog: '大きめの文字と広い行間で読みやすさを高めたテーマです。ブログ記事、コラム、長文のコンテンツに向いています。',
  minimal: '装飾を最小限に抑えた、印刷向けのスタイルです。気が散らない、すっきりとした読み心地です。',
  sepia: '暖かみのあるヴィンテージ調のテーマです。古い紙や古典的な本の雰囲気を再現します。',
  ocean: '深い海から着想を得たブルーのテーマです。涼しげなシアンのアクセントで、落ち着いて読めます。',
  forest: '目にやさしい自然なグリーンのテーマです。やわらかな緑のトーンで、さわやかな印象になります。',
  sunset: '夕暮れの空から着想を得た紫のテーマです。深い紫にオレンジのアクセントが映え、ドラマチックな雰囲気を演出します。',
  newspaper: '明朝系の書体と伝統的なレイアウトによる、クラシックな新聞スタイルです。二重線の罫線が本格的な印刷物らしさを添えます。',
  academic: '学術論文や研究文書のためのテーマです。すっきりした明朝系の文字組みと、整ったレイアウトが特長です。',
  notebook: '点線の枠とゆとりのある間隔の、カジュアルなノート風スタイルです。罫線ノートに手書きしたような雰囲気です。',
  terminal: '等幅フォントと黒地に緑のターミナル風デザインの、開発者向けテーマです。コード中心のデザインです。',
  elegant: 'ゴールドのアクセントと明朝系の文字組みによる上品なテーマです。特別な文書や招待状にふさわしい高級感があります。',
  pastel: 'パステルのラベンダーとピンクを使った、やわらかなテーマです。クリエイティブなコンテンツに親しみやすい印象を与えます。',
  celadon: '印刷された報告書のように組んだテーマです。タイトルは青磁色の表紙ブロックに置かれ、各章は細い線で始まり、表は横線だけで構成されます。報告書、提案書、エッセイに向いています。',
};

/** One or two sentences on each theme, for the preset pages. */
export const THEME_LONG_DESC: Record<Locale, Record<ThemePreset, string>> = {
  en: THEME_LONG_DESC_EN,
  ko: THEME_LONG_DESC_KO,
  zh: THEME_LONG_DESC_ZH,
  ja: THEME_LONG_DESC_JA,
};
