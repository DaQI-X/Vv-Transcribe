/**
 * 「检查更新」那一站给的是哪些地址（#378 之后的 D 片第①项）
 *
 * 这一条测的不是版本号比较，是**点下去落在哪儿**：首推官网（那一页按出口选源，境内给镜像），
 * GitHub 发布页留成第二入口。这个分工以前没有——原先只回一个 GitHub 的 html_url，
 * 境内用户点就是一个下载不动的链接；而失败态那条路本来就有测（guard 的兜底形状），
 * 这里只补「失败时两个入口也都在」。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ipcMain, type IpcMainInvokeEvent } from 'electron'
import { setActiveLocale } from '../src/i18n/core'
import { registerUpdateHandlers } from '../electron/main/ipc/updateHandlers'

vi.mock('../electron/main/services/logger', () => ({
  logger: {
    error: vi.fn(),
    warn: vi.fn(),
    info: vi.fn(),
    debug: vi.fn(),
    serviceError: vi.fn(),
  },
}))

type Wrapper = (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown>
let registered: Map<string, Wrapper>

beforeEach(() => {
  registered = new Map()
  vi.spyOn(ipcMain, 'handle').mockImplementation(((channel: string, fn: Wrapper) => {
    registered.set(channel, fn)
  }) as never)
})

const event = {} as IpcMainInvokeEvent

// 语言是模块级状态，不还原会把同一文件里后面的用例带到英文那份上
afterEach(() => setActiveLocale('zh'))

// 测试桩里的 app.getVersion() 是 1.0.8-test，所以 v9.9.9 一定算「有新版本」
async function checkUpdate(fetchImpl: () => Promise<Response>) {
  vi.spyOn(globalThis, 'fetch').mockImplementation(fetchImpl as never)
  registerUpdateHandlers()
  return (await registered.get('app:checkUpdate')!(event)) as {
    hasUpdate: boolean
    downloadUrl: string
    releaseUrl: string
    error: string | null
  }
}

describe('app:checkUpdate 的下载入口', () => {
  it('问到新版本时：首推官网下载段，GitHub 发布页作为第二入口一起回', async () => {
    const res = await checkUpdate(async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v9.9.9',
          html_url: 'https://github.com/DaQI-X/Vv-Transcribe/releases/tag/v9.9.9',
        }),
      } as unknown as Response
    })
    expect(res.hasUpdate).toBe(true)
    expect(res.error).toBeNull()
    expect(res.downloadUrl).toBe('https://vvscribe.com/#download')
    // 发布页用的是 API 回的那条 tag 直链，不是 releases/latest——用户点开的就是新版本那一页
    expect(res.releaseUrl).toBe('https://github.com/DaQI-X/Vv-Transcribe/releases/tag/v9.9.9')
  })

  it('GitHub 没回 html_url 时发布页兜到 releases/latest，官网那条不受影响', async () => {
    const res = await checkUpdate(async () => {
      return { ok: true, status: 200, json: async () => ({ tag_name: 'v9.9.9' }) } as unknown as Response
    })
    expect(res.downloadUrl).toBe('https://vvscribe.com/#download')
    expect(res.releaseUrl).toBe('https://github.com/DaQI-X/Vv-Transcribe/releases/latest')
  })

  it('连不上发布服务器时不reject，两个入口照样带着（失败不能演成「已是最新版」）', async () => {
    const res = await checkUpdate(async () => {
      throw new Error('socket hang up')
    })
    expect(res.hasUpdate).toBe(false)
    expect(res.error).toBeTruthy()
    expect(res.downloadUrl).toBe('https://vvscribe.com/#download')
    expect(res.releaseUrl).toBe('https://github.com/DaQI-X/Vv-Transcribe/releases/latest')
  })

  it('界面语言是英文时落到 /en/，跟卡片上的文字同源', async () => {
    setActiveLocale('en')
    const res = await checkUpdate(async () => {
      return {
        ok: true,
        status: 200,
        json: async () => ({ tag_name: 'v9.9.9', html_url: 'https://github.com/x/y/releases/tag/v9.9.9' }),
      } as unknown as Response
    })
    expect(res.downloadUrl).toBe('https://vvscribe.com/en/#download')
    expect(res.releaseUrl).toBe('https://github.com/x/y/releases/tag/v9.9.9')
  })
})
