// 走 core 不走 `@/i18n`：这一份跟 `subtitleSpec.ts` 同一条链路（`electron/cli/vv.ts` 会顺着 import 摸过来），
// 而 `tsconfig.electron.json` 的 lib 只有 ES2023（没有 DOM），index 那一层要摸 document 与 localStorage
import { t, type MessageKey } from '../i18n/core'

/** 语种码 → 界面上那三个字的键。`value` 是送引擎的码，一个都不动；键前缀取 `lang.`，见 `src/i18n/tables/spec.ts`。 */
const ASR_LANGUAGES: { value: string; key: MessageKey }[] = [
  { value: 'zh', key: 'lang.zh' },
  { value: 'en', key: 'lang.en' },
  { value: 'ja', key: 'lang.ja' },
  { value: 'ko', key: 'lang.ko' },
  { value: 'th', key: 'lang.th' },
  { value: 'vi', key: 'lang.vi' },
  { value: 'id', key: 'lang.id' },
  { value: 'fr', key: 'lang.fr' },
  { value: 'de', key: 'lang.de' },
  { value: 'es', key: 'lang.es' },
  { value: 'ru', key: 'lang.ru' },
  { value: 'ar', key: 'lang.ar' },
]

/**
 * 转写语言清单
 * value 就是 Whisper 的语言码：本地引擎（faster-whisper）和云端
 * （OpenAI /audio/transcriptions 的 language 字段）都直接吃这套码，中间不做映射。
 *
 * 只列实测能出字幕的语种，并且不给「自动检测」：自动检测对带口音、夹杂外语的素材经常选错
 * 语种，错了会整段输出成翻译文本，那种结果比错字更难被发现。
 */
export const ASR_LANGUAGE_OPTIONS: { value: string; label: string }[] = ASR_LANGUAGES.map((item) => ({
  value: item.value,
  // label 用 getter 而不是在这里直接 t()：模块顶层算一次就把话术冻在加载那一刻，切完语言这一列不会跟着变
  get label() {
    return t(item.key)
  },
}))

/**
 * 本地校对靠的是「常见误听表 + 中文词库」，两者只对中文成立。
 * 留空按中文处理：老用户的 settings.json 里没有这个字段，默认就是中文。
 */
export function hasLocalProofreadRules(language: string | null | undefined): boolean {
  return !language || language === 'zh'
}

export function languageLabel(language: string | null | undefined): string {
  if (!language) return t('lang.zh')
  return ASR_LANGUAGE_OPTIONS.find((opt) => opt.value === language)?.label ?? language
}
