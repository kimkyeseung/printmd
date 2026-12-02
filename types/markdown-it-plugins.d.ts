declare module 'markdown-it-mark' {
  import type { PluginSimple } from 'markdown-it';

  const markPlugin: PluginSimple;
  export default markPlugin;
}

declare module 'markdown-it-deflist' {
  import type { PluginSimple } from 'markdown-it';

  const deflistPlugin: PluginSimple;
  export default deflistPlugin;
}
