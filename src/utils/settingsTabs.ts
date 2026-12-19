/**
 * 设置弹窗那五条 Tab 的唯一一张表（#256 顺手收的重复）
 *
 * 收之前它住两个地方：`SettingsModal` 的 `TAB_TITLES`（弹窗顶上那个标题）和
 * `pages/Transcription` 的 `SETTINGS_MENU`（header 那颗齿轮的下拉项）。同一批名字写两遍，
 * 改一处就出现「菜单里写『外观』、打开后标题写『主题』」——文案分叉最容易被看见的那一种。
 *
 * 这里只存**键名**不存句子（见 `src/i18n/zh.ts`）：模块作用域拼成字符串就会把语言冻在 import 那一刻。
 */
import type { MessageKey } from '../i18n/zh'

export interface SettingsTabItem {
  key: string
  labelKey: MessageKey
}

export const SETTINGS_TABS: readonly SettingsTabItem[] = [
  { key: 'asr', labelKey: 'settings.tab.asr' },
  { key: 'ai', labelKey: 'settings.tab.ai' },
  { key: 'tts', labelKey: 'settings.tab.tts' },
  { key: 'theme', labelKey: 'settings.tab.theme' },
  { key: 'about', labelKey: 'settings.tab.about' },
]

/** 弹窗顶上那个标题用。认不出的 key 回 null——宁可标题空着，也不把「关于」那一页报成「转写配置」 */
export function settingsTabTitleKey(tab: string): MessageKey | null {
  return SETTINGS_TABS.find((item) => item.key === tab)?.labelKey ?? null
}
