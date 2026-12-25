export type MessageKey =
  | 'extName'
  | 'extDescription'
  | 'outlineTitle'
  | 'expandOutline'
  | 'collapseOutline'
  | 'outlineSections'
  | 'emptyMessage'
  | 'panelCreateError';

const FALLBACKS: Record<MessageKey, string> = {
  extName: 'wks-outline-chrome',
  extDescription: '自动梳理网页文章标题，并快速跳转到对应位置。',
  outlineTitle: '文章大纲',
  expandOutline: '展开大纲',
  collapseOutline: '收起大纲',
  outlineSections: '文章章节',
  emptyMessage: '当前页面没有可用的标题',
  panelCreateError: '无法创建文章大纲面板',
};

export function t(key: MessageKey): string {
  try {
    const message = browser.i18n.getMessage(key);
    if (message) return message;
  } catch {
    // 测试环境或 i18n 不可用时回退到中文默认文案。
  }
  return FALLBACKS[key];
}
