/**
 * i18n 的**无 DOM 核心**（#256）
 *
 * 这一份只碰字典和模块级状态，不碰 `document`、`localStorage`、`zustand`——因为 `tsconfig.electron.json`
 * 的 `lib` 只有 ES2023，主进程引了带 DOM 的那层就直接编译失败。分成两层的真正理由是第②步：
 * **主进程回传的整句中文要在它生成的那一站就翻译**，而不是把键名跨过 IPC 递到渲染层再翻。
 * 渲染层用 `./index.ts`（它负责订阅重画、磁盘镜像、`<html lang>`），主进程与 CLI 用这一份。
 */
import { zh, type MessageKey } from './zh'
import { en } from './en'

export type Locale = 'zh' | 'en'

export const LOCALES: readonly Locale[] = ['zh', 'en']

/** 字典的缺档语言。界面文案以中文为底账，英文是可缺层的覆盖 */
export const DEFAULT_LOCALE: Locale = 'zh'

export type MessageVars = Record<string, string | number>

/** 认不出的值返回 null，让调用方决定留旧值还是落缺档——不要把 `fr` 悄悄当成中文 */
export function normalizeLocale(value: unknown): Locale | null {
  return value === 'zh' || value === 'en' ? value : null
}

/** 「{n}」这一类占位符。少传一个参数就原样留着，不填空串——空串在界面上看着像文案坏了 */
const TOKEN = /\{(\w+)\}/g

export function fill(text: string, vars?: MessageVars): string {
  if (!vars) return text
  return text.replace(TOKEN, (match, key: string) =>
    key in vars ? String(vars[key]) : match
  )
}

export interface MessagePart {
  /** 占位符的名字（`{count}` → `count`）；普通文字那段是 null */
  name: string | null
  /** 文字那段的原文；占位符那段是传进来的值，缺参时原样留 `{count}` */
  text: string
}

/**
 * 按占位符把一句话切开，给「数字要加粗」那类界面用：字典里存整句，强调跟着 `{name}` 走。
 *
 * 分成两段键（`voice.x.pre` + `voice.x.post`）也能保住加粗，但英文的语序会把那两段拼错位置
 * （中文「共 3 段」在英文里是「3 segments」），等于让每换一种语言就重排一次句子。
 * 这里不导出 `TOKEN` 本身：调用方拿到正则会各自 `.exec`，而它是带 `g` 的共享状态。
 */
export function splitMessage(text: string, vars?: MessageVars): MessagePart[] {
  const parts: MessagePart[] = []
  let last = 0
  for (const m of String(text).matchAll(new RegExp(TOKEN.source, 'g'))) {
    const at = m.index ?? 0
    if (at > last) parts.push({ name: null, text: text.slice(last, at) })
    const key = m[1]!
    parts.push({ name: key, text: vars && key in vars ? String(vars[key]) : m[0] })
    last = at + m[0].length
  }
  if (last < text.length) parts.push({ name: null, text: text.slice(last) })
  return parts
}

/**
 * 当前语言，**这一份是唯一的真相**。渲染层的 zustand、`localStorage` 镜像、`<html lang>` 都是
 * 它的订阅者与投影（见 `./index.ts`），主进程在 `settingsService` 读到/存到 `uiLanguage` 时写它。
 * 之所以不用 store 当真相：`Toast` 收裸字符串、别的 store 在 React 外拼话术、崩溃卡片是类组件，
 * 三条都要求 `t()` 能在 React 之外调用；而状态放两处一定会有人只写一处（分出来那一刻测试就抓到了）。
 */
let activeLocale: Locale = DEFAULT_LOCALE

type LocaleListener = (locale: Locale) => void
const listeners = new Set<LocaleListener>()

/** 订阅语言变化，返回退订。主进程不订阅：它只要在取值时读到对的语言 */
export function onLocaleChange(fn: LocaleListener): () => void {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export function getActiveLocale(): Locale {
  return activeLocale
}

/** 语言真的换了才回 true（调用方据此决定要不要重画、要不要重启引擎） */
export function setActiveLocale(value: unknown): boolean {
  const locale = normalizeLocale(value) ?? DEFAULT_LOCALE
  if (locale === activeLocale) return false
  activeLocale = locale
  for (const fn of listeners) fn(locale)
  return true
}

/**
 * 取值顺序 en → zh → 原样返回键名。最后那一步是给自己看的：界面上冒出 `settings.tab.xxx`
 * 就说明底账也缺这条，比静默显示空白更容易在自测时被抓到。
 */
export function resolveMessage(key: MessageKey, locale: Locale = activeLocale): string {
  return (locale === 'en' ? en[key] : undefined) ?? zh[key] ?? key
}

/** 取当前语言的那句话；`t('a.b', { name })` 的第二个参数按 `{name}` 插值 */
export function t(key: MessageKey, vars?: MessageVars): string {
  return fill(resolveMessage(key), vars)
}

/**
 * 两句拼在一起时的衔接符：中文句子之间不留白，英文必须留一个空格。
 *
 * 为什么不把空格写进字典值：尾部空格看不见，下一个编辑的人（或格式化工具）会顺手抹掉，
 * 英文就粘成 `shimmer).Leaving`（`voice.ts` 那条「段间空格在 JSX 里补」的口径同一个理由）。
 * 为什么不直接写 `{' '}`：那是给中文句子中间塞进一个多余空格。
 */
export function sentenceGap(): string {
  return activeLocale === 'zh' ? '' : ' '
}

export type { MessageKey } from './zh'
