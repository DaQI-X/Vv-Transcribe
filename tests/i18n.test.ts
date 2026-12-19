/**
 * 界面文案这一层的守门用例（#256 第①步）
 *
 * 三层各管一件事：
 * - 取值口径：中文是底账、英文是可缺的覆盖层、缺的键原样露出来。这三条一旦改反，
 *   界面上出现的是「半句空白」或「英文界面里混进没翻译的键名」，而这两种都不会有报错。
 * - 英文层不许夹中文：往 `en.ts` 里粘一句中文，测试环境（语言是 zh）照样过，切到英文才发现。
 * - 保存回填那份名单：`uiLanguage` 掉了出去，就是「在转写页改个档位，界面语言被悄悄抹回中文」。
 *   这一条只能钉源码形状——它是渲染层组件，纯函数单测跑不到（同 `localEngineAuth.test.ts` 里
 *   给 `asrEngineAuth` 写的那条判式，一个方向的反面案例）。
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  DEFAULT_LOCALE,
  resolveMessage,
  setActiveLocale,
  syncLocaleFromSettings,
  t,
  useLocaleStore,
  type MessageKey,
} from '../src/i18n'
import { getActiveLocale } from '../src/i18n/core'
import { zh } from '../src/i18n/zh'
import { en } from '../src/i18n/en'

const CJK = /[一-鿿]/
/** 底账的值类型是字面量联合（`as const`），按 string 索引要收成这张表来看 */
const ZH_TABLE = zh as unknown as Record<string, string>

beforeEach(() => {
  // 复位必须走 core：core 是唯一真相，store 只是它的投影。第①步那版直接 setState 复位，
  // 拆出 core 之后 t() 读不到它，用例立刻串到上一条用例留下的英文——下面「单一真相」那组就是钉这个的。
  setActiveLocale(DEFAULT_LOCALE)
})

describe('取值口径', () => {
  it('默认读中文底账', () => {
    expect(t('settings.tab.theme')).toBe('外观')
  })

  it('切到英文读到英文层，切回来还是那一份底账', () => {
    useLocaleStore.getState().setLocale('en')
    expect(t('settings.tab.theme')).toBe('Appearance')
    useLocaleStore.getState().setLocale('zh')
    expect(t('settings.tab.theme')).toBe('外观')
  })

  it('英文层缺一条时退回中文，不是空白', () => {
    // 不靠「现在还没翻完的那几条」来测：那几条会随第②步填掉，用例就变成看排期脸色。
    // 直接摘掉一条再放回，测的是取值顺序本身（en → zh → 键名）。
    const key = 'crash.title'
    const saved = en[key]
    delete en[key]
    try {
      useLocaleStore.getState().setLocale('en')
      expect(t(key)).toBe(zh[key])
    } finally {
      en[key] = saved
    }
    expect(t(key)).toBe('The interface hit an unexpected error')
  })

  it('英文层不许自造底账里没有的键', () => {
    const stray = Object.keys(en).filter((key) => !(key in zh))
    expect(stray).toEqual([])
  })

  it('底账里也没有的键原样返回键名（自测时看得见，不静默）', () => {
    expect(t('nope.not.a.key' as MessageKey)).toBe('nope.not.a.key')
  })

  it('插值按 {name} 取值，少传参数就原样留着那个占位符', () => {
    expect(t('crash.notice.openFailed', { reason: 'EPERM' })).toBe('打开失败：EPERM')
    expect(t('crash.notice.openFailed')).toBe('打开失败：{reason}')
    expect(t('crash.notice.openFailed', { other: 'x' })).toBe('打开失败：{reason}')
  })

  it('数字参数按字符串插进去', () => {
    expect(t('crash.notice.openFailed', { reason: 0 })).toBe('打开失败：0')
  })
})

describe('语言状态', () => {
  it('node 环境下没有 localStorage / document，读镜像与同步都不抛', () => {
    expect(typeof globalThis.localStorage).toBe('undefined')
    expect(syncLocaleFromSettings('en')).toBe(true)
    expect(useLocaleStore.getState().locale).toBe('en')
  })

  it('磁盘上认不出的值不改语言（镜像里那份至少是上一次真生效的）', () => {
    expect(syncLocaleFromSettings('fr')).toBe(false)
    expect(syncLocaleFromSettings(undefined)).toBe(false)
    expect(syncLocaleFromSettings(true)).toBe(false)
    expect(useLocaleStore.getState().locale).toBe(DEFAULT_LOCALE)
  })

  it('磁盘值与当前一致时回 false，调用方据此决定要不要重画', () => {
    expect(syncLocaleFromSettings('zh')).toBe(false)
  })
})

describe('单一真相', () => {
  it('setLocale 之后 store 与 core 说的是同一种语言（分开写两处迟早漂）', () => {
    useLocaleStore.getState().setLocale('en')
    expect(getActiveLocale()).toBe('en')
    expect(useLocaleStore.getState().locale).toBe('en')
  })

  it('只写 core 也能改到取值：主进程没有 store，它只会走这条路', () => {
    setActiveLocale('en')
    expect(t('settings.tab.theme')).toBe('Appearance')
    setActiveLocale('zh')
    expect(t('settings.tab.theme')).toBe('外观')
  })

  it('按指定语言取一次，不动当前状态（日志与 CLI 要固定语言时用这条）', () => {
    expect(resolveMessage('settings.tab.theme', 'en')).toBe('Appearance')
    expect(getActiveLocale()).toBe(DEFAULT_LOCALE)
  })
})

describe('core 那一层不许沾 DOM', () => {
  /**
   * `tsconfig.electron.json` 的 lib 只有 ES2023：往 core 里塞一句 `document.hidden` 或
   * `localStorage.setItem`，主进程引它就直接编译失败（今天是报错，明天就有人为了绕过它
   * 把 DOM 那段挪回 index，两份真相又回来了）。所以钉源码，不等编译器提醒。
   *
   * 分片表也一起钉：`core.ts` 顺着 `zh.ts` 会把 `tables/*` 全打进主进程与 CLI 的包，
   * 一张表只要 import 了带 DOM 的工具（`formatBytes` 那种），主进程就又编不过了。
   */
  it('src/i18n/core.ts 里没有 document / localStorage / zustand', async () => {
    const src = await readFile(join(process.cwd(), 'src/i18n/core.ts'), 'utf-8')
    const body = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '')
    for (const banned of ['document', 'localStorage', 'zustand', 'window.']) {
      expect(body, `core 里出现了 ${banned}，主进程就没法引它`).not.toContain(banned)
    }
  })

  it('tables 下每一片都是纯字面量，不 import 任何东西', async () => {
    const dir = join(process.cwd(), 'src/i18n/tables')
    const names = (await readdir(dir)).filter((n) => n.endsWith('.ts')).sort()
    expect(names.length, 'tables 目录空了？分片是被聚合进来的，少一片就等于字典少一块').toBeGreaterThan(0)
    for (const n of names) {
      const src = await readFile(join(dir, n), 'utf-8')
      const imports = src.split('\n').filter((l) => /^\s*import\s/.test(l))
      expect(imports, `${n} 里出现了 import，顺着 zh.ts 会把 DOM 带进主进程`).toEqual([])
    }
  })
})

describe('分片表之间不撞键名', () => {
  /**
   * `zh.ts` 是 `{ ...homeZh, ...mainZh, ..., 骨架那几十条 }` 这样聚起来的——**同名键后写的静默盖掉先写的**。
   * 并行铺开的时候这最容易中：SettingsModal 那一片用的是 `settings.` 前缀，和骨架里已有的
   * `settings.tab.*` 同一片命名空间；谁多打了一个名字，界面上就会出现「按 A 区的话显示在 B 区那格」，
   * 而且一个字都不报错。所以这里按两两交集算，不靠约定。
   */
  it('分片表与骨架互不重叠', async () => {
    const tables: Record<string, Record<string, string>> = {
      home: (await import('../src/i18n/tables/home')).homeZh as Record<string, string>,
      settings: (await import('../src/i18n/tables/settings')).settingsZh as Record<string, string>,
      settingsModal: (await import('../src/i18n/tables/settingsModal'))
        .settingsModalZh as Record<string, string>,
      spec: (await import('../src/i18n/tables/spec')).specZh as Record<string, string>,
      voice: (await import('../src/i18n/tables/voice')).voiceZh as Record<string, string>,
      main: (await import('../src/i18n/tables/main')).mainZh as Record<string, string>,
      mainAsr: (await import('../src/i18n/tables/mainAsr')).mainAsrZh as Record<string, string>,
      mainAi: (await import('../src/i18n/tables/mainAi')).mainAiZh as Record<string, string>,
      mainTts: (await import('../src/i18n/tables/mainTts')).mainTtsZh as Record<string, string>,
      mainDl: (await import('../src/i18n/tables/mainDl')).mainDlZh as Record<string, string>,
      mainMisc: (await import('../src/i18n/tables/mainMisc')).mainMiscZh as Record<string, string>,
    }
    const names = Object.keys(tables)
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) {
        const shared = Object.keys(tables[names[i]]).filter((k) => k in tables[names[j]])
        expect(shared, `${names[i]} 与 ${names[j]} 撞了同一个键名`).toEqual([])
      }
    }
    // 骨架（zh.ts 里直接写的那些）也不能和任何一片重名
    const inTables = new Set(names.flatMap((n) => Object.keys(tables[n])))
    const skeleton = Object.keys(zh).filter((k) => !inTables.has(k))
    for (const n of names) {
      const shared = Object.keys(tables[n]).filter((k) => skeleton.includes(k))
      expect(shared, `${n} 与 zh.ts 骨架撞了键名`).toEqual([])
    }
  })
})

describe('英文层', () => {
  it('不许夹中文（粘一句中文进 en.ts，中文环境跑得一切正常，切英文才露馅）', () => {
    const dirty = Object.entries(en)
      .filter(([, value]) => CJK.test(value ?? ''))
      .map(([key]) => key)
    // 语言名那一格是设计内的例外：英文界面上也写「中文」，见 en.ts 里那条注释
    expect(dirty.filter((key) => key !== 'settings.language.zh')).toEqual([])
  })

  it('每条英文都填满占位符，不能把 {reason} 漏成空', () => {
    for (const [key, value] of Object.entries(en)) {
      const want = (ZH_TABLE[key] ?? '').match(/\{\w+\}/g) ?? []
      const got = (value ?? '').match(/\{\w+\}/g) ?? []
      expect(got.sort(), `${key} 的占位符与中文底账不一致`).toEqual([...want].sort())
    }
  })
})

describe('保存回填名单', () => {
  it('uiLanguage 在 GLOBAL_VALUE_KEYS 里，且在界面上有格子', async () => {
    const src = await readFile(
      join(process.cwd(), 'src/components/settings/SettingsModal.tsx'),
      'utf-8'
    )
    const backfill = src.match(/const GLOBAL_VALUE_KEYS[^\n]*=\s*\[([\s\S]*?)\]/)?.[1] ?? ''
    expect(backfill, 'GLOBAL_VALUE_KEYS 那张名单不见了').toContain("'uiLanguage'")
    expect(backfill, 'asrEngineAuth 那条口径不能被动到').toContain("'asrEngineAuth'")
    expect(src).toContain("updateField('uiLanguage'")
  })
})
