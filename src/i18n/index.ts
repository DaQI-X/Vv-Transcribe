/**
 * 界面文案的运行时（#256）——渲染层这一侧
 *
 * 字典与取值在 `./core`（无 DOM，主进程也能引），这一层只加渲染层特有的三件事：
 * zustand 订阅（换语言时重画）、`localStorage` 冷启动镜像、`<html lang>`。
 *
 * 两条口径别改：
 * 1. **`t()` 是模块级函数，不是 hook。** 崩溃卡片是类组件、store 里的 toast 话术在 React 之外。
 *    组件要「换语言后重画」才用 `useI18n()`，它只负责订阅。
 * 2. **中文是底账，英文是可缺层的覆盖。** 还没重写不会编译失败，但界面会中英混排——这是设计内的中间态。
 */
import { create } from 'zustand'
import {
  getActiveLocale,
  normalizeLocale,
  onLocaleChange,
  setActiveLocale,
  t,
  type Locale,
} from './core'

// core 那一层是主进程共用的，这里整层转出去：调用方只管 `@/i18n`，不必知道分了两级
export {
  DEFAULT_LOCALE,
  LOCALES,
  fill,
  getActiveLocale,
  normalizeLocale,
  onLocaleChange,
  resolveMessage,
  sentenceGap,
  setActiveLocale,
  splitMessage,
  t,
} from './core'
export type { Locale, MessageKey, MessagePart, MessageVars } from './core'

/**
 * 渲染层自己留的一份镜像。真相在磁盘 `settings.json` 的 `uiLanguage`（主进程读同一份），
 * 这里只是**冷启动那一次的读数**：首帧之前必须知道用哪种语言，而 `settings:get` 是一次异步 IPC。
 * 不等它就是一份中文闪一下再跳英文——和 `<html data-platform>` 在首帧前落值是同一个理由（见 main.tsx）。
 */
const LOCALE_MIRROR_KEY = 'vv_ui_language'

type LocaleState = {
  locale: Locale
  /** 只改内存与镜像；落盘由调用方那一次「保存设置」带上去（设置页口径：点保存才生效） */
  setLocale: (locale: Locale) => void
}

function readMirror(): Locale | null {
  // vitest 跑在 node 环境、主进程也引 core，那里没有 window/localStorage
  if (typeof localStorage === 'undefined') return null
  return normalizeLocale(localStorage.getItem(LOCALE_MIRROR_KEY))
}

function writeMirror(locale: Locale) {
  if (typeof localStorage === 'undefined') return
  localStorage.setItem(LOCALE_MIRROR_KEY, locale)
}

/** 语言写进 DOM：读屏与字体回退都按 `lang` 走，不写就等于换语言没换到位 */
function writeDocumentLang(locale: Locale) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
}

export const useLocaleStore = create<LocaleState>(() => ({
  locale: getActiveLocale(),
  setLocale: (locale) => {
    setActiveLocale(locale)
  },
}))

/**
 * 渲染层是 core 的订阅者：语言一变就补上「界面这一侧才有的那三件事」——写镜像、写 `<html lang>`、
 * 让订阅了 store 的组件重画。放在这里而不是 setLocale 里，是因为还有第二条入口（磁盘读回来的
 * `settings:get` 与主进程保存后的推送），两条都各自补一遍就会漏一条。
 */
onLocaleChange((locale) => {
  writeMirror(locale)
  writeDocumentLang(locale)
  useLocaleStore.setState({ locale })
})

/**
 * 首帧之前调一次（`main.tsx` 模块作用域）。镜像读不到就留默认档，等磁盘那次读回来再对齐。
 */
export function initLocaleFromMirror(): Locale {
  const mirrored = readMirror()
  if (mirrored) setActiveLocale(mirrored)
  return getActiveLocale()
}

/**
 * 磁盘读回来的 `uiLanguage` 与当前不一致时以磁盘为准（换机器、或手改过 `settings.json`）。
 * 认不出的值不改状态：当前那一份至少还是上一次真的生效过的语言。
 */
export function syncLocaleFromSettings(value: unknown): boolean {
  return setActiveLocale(value)
}

/** 组件里用：换语言时要让这一片重画，所以订阅 store，而不是直接拿模块级的 `t` */
export function useI18n() {
  const locale = useLocaleStore((s) => s.locale)
  return { locale, t }
}
