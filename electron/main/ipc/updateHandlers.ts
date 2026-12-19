/**
 * 应用更新检查 IPC 处理器
 * 查询 GitHub Release 最新版本并与当前应用版本比较。
 * 不做自动下载/安装（应用未签名，electron-updater 不可用），只把人引去下载安装包：首推官网
 * （那一页按出口选源，境内给镜像），GitHub 发布页作为第二入口留着——两条都回给渲染层，别让界面自己拼 URL。
 *
 * 另一个通道组是 yt-dlp 组件的应用内更新（ytDlp:*）：那个是能真正装上的，
 * 因为它换的是 userData/bin 里的一份工具二进制，不是应用本体。信任模型见 services/ytDlpUpdate.ts。
 *
 * 注册统一走 guard.ts：这两组都有一条原先带 try/finally 却没有 catch 的路
 * （app:checkUpdate 的 fetch、checkYtDlpUpdate 里探测本机那一步），抛出去就是渲染层的一个 reject。
 * 收口之后它们改回值，所以两条通道的形状各多了一个 error 槽位——渲染层必须读它，
 * 否则「问不出新版本」会被显示成「当前已是最新版本」。
 */
import { app, dialog, shell } from 'electron'
import { stat, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import {
  buildDiagnosticsText,
  diagnosticsFileName,
  landsInSweepTarget,
} from '../services/diagnosticsService'
import {
  applyYtDlpUpdate,
  checkYtDlpUpdate,
  getLocalYtDlpInfo,
  type YtDlpLocalInfo,
  type YtDlpProgress,
} from '../services/ytDlpUpdate'
import { logger } from '../services/logger'
// 反馈邮件的正文与主题也是用户看得见的文字（#256）：主进程按界面语言拼，相对路径引 core（见 guard.ts 同款注释）。
import { getActiveLocale, t } from '../../../src/i18n/core'
import { failSuccessError, ipcHandle } from './guard'

const RELEASE_API = 'https://api.github.com/repos/DaQI-X/Vv-Transcribe/releases/latest'
const RELEASE_PAGE = 'https://github.com/DaQI-X/Vv-Transcribe/releases/latest'
// 点「去下载」首推官网。理由不是偏好，是可达性：官网那一页会先探出口再选源——境内给 hf-mirror，
// 境外给 GitHub（见 vv-transcribe-website/app/composables/useDownload.ts，那份注释里记的是境内直连
// GitHub 只有十几 KB/s、走镜像能跑到 2.5MB/s）。应用自己这一路只有 GitHub，把用户送到那儿，
// 等于让他点一个境内下载不动的链接。
//
// 新版本号仍只问 GitHub：官网那页的 appVersion 是发版时手工同步的（可能落后一版），拿它当权威
// 会把「已经发了但站没跟上」判成「已是最新」。所以下载一站给了官网之后，GitHub 的 html_url
// 降级成第二颗按钮留着，两个值都由这里回给渲染层——界面不许自己拼 URL。
//
// 语言跟界面走：站点是 prefix_except_default，英文那份在 /en/，中文在根路径（两个都线上核过有
// #download 那一段）。取的是主进程当前生效的界面语言，也就是点保存之后那份——
// 卡片上的文字本身也是按它渲染的，二者必须同源。
function siteDownloadUrl(): string {
  return getActiveLocale() === 'en'
    ? 'https://vvscribe.com/en/#download'
    : 'https://vvscribe.com/#download'
}

// 仅允许打开白名单域名，防止渲染进程传入任意 URL 造成开放跳转
export const ALLOWED_HOSTS = [
  'github.com',
  'www.github.com',
  'vvscribe.com',
  'www.vvscribe.com',
  'platform.minimax.cn',
  'help.aliyun.com',
  // 豆包的系统音色列表页（profileSpec 那张表挂出去的链接）。下面那道校验按精确 hostname 比，
  // 所以带不带 www 两种写法都要列——和上面 github 那两条同一个理由
  'www.volcengine.com',
  'volcengine.com',
]

/** 与官网 nuxt.config.ts 的 contactEmail 同一个地址 */
const CONTACT_EMAIL = 'hi@vvscribe.com'

export interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  hasUpdate: boolean
  downloadUrl: string
  /** GitHub 发布页：官网那页的版本号是发版时手工同步的，这一条是「版本号已经变了、官网还没跟上」时的兜底 */
  releaseUrl: string
  /** 问不出新版本时的原话；null＝这次真的问到了。界面必须读它，否则失败会被显示成「已是最新版」 */
  error: string | null
}

/**
 * ytDlp:getLocal 的返回值。探测本身要 spawn 一次组件进程，那条路是有可能抛的，
 * 而这一栏在界面上「还没读到」和「读失败了」长得一样（都停在「读取中...」）。
 * 所以失败不能回 null，也不能回一份 source 齐全的快照（那就是编造来源）——回一句 error，
 * 让界面既能把版本栏停在真话上，也能把原因弹出来。
 */
export interface YtDlpLocalSnapshot {
  info: YtDlpLocalInfo | null
  error: string | null
}

/**
 * `app:exportDiagnostics` 的返回值。四个槽各管一件事，界面必须分开说：
 * - `canceled`：用户自己点了取消，此时一个字都不该说（`tts:saveTrack` 同一条规矩）；
 * - `error`：包**没写出来**的原因（读盘炸了、选的位置在清扫靶子里）；
 * - `mailError`：包**已经写出来了**，只是邮件客户端没起来——这时候话要说成「文件在 ××，邮件没起」，
 *   说成「导出失败」会让人重做一遍已经成功的动作，而那个文件会留成两份。
 */
export interface DiagnosticsExportResult {
  success: boolean
  canceled: boolean
  error: string | null
  /** 写出去的那个文件名（只有 basename：绝对路径正是这个功能自己不许发出去的东西） */
  name?: string
  bytes?: number
  email: string
  mailError: string | null
}

/**
 * 同一封反馈邮件的 URL：收件人与主题两处共用，只有正文末段按「这次要附什么」不同。
 * 拼法原样沿用 #185 那一版，改的只是把「请把 .log 拖进邮件」这一句抽成参数——
 * 两条通道各拼一份的话，将来换收件人就会换漏一边。
 */
function feedbackMailto(bodyTail: string): string {
  const env = [
    t('main.misc.mailVersion', { version: app.getVersion() }),
    t('main.misc.mailSystem', {
      platform: process.platform,
      arch: process.arch,
      systemVersion: process.getSystemVersion(),
    }),
    bodyTail,
  ].join('\n')
  return (
    `mailto:${CONTACT_EMAIL}` +
    `?subject=${encodeURIComponent(t('main.misc.mailSubject', { version: app.getVersion() }))}` +
    `&body=${encodeURIComponent(t('main.misc.mailDescribe') + '\n\n\n' + env)}`
  )
}

/**
 * 起邮件客户端。回 null＝起来了；回一句原话＝没起来。
 * 收成一句是因为两条通道都得面对同一个事实：`openExternal('mailto:')` 在没装默认邮件应用的
 * 机器上未必抛（macOS 上它常常安静地成功），所以「返回成功」不等于「用户看见了写信窗口」，
 * 界面那句话说得留有余地。
 */
async function openFeedbackMail(bodyTail: string): Promise<string | null> {
  try {
    await shell.openExternal(feedbackMailto(bodyTail))
    return null
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.warn('Update', 'Feedback mailto did not open', message)
    return message
  }
}

/** 版本号约定只有三段（tag 形如 v1.3.0），所以比到 i=2 就够；真出现第四段会被整体忽略，不是「按 0 比」 */
function parseVersion(raw: string): number[] {
  return raw
    .replace(/^v/, '')
    .split('.')
    .map((n) => parseInt(n, 10) || 0)
}

function isNewer(latest: number[], current: number[]): boolean {
  for (let i = 0; i < 3; i++) {
    const l = latest[i] ?? 0
    const c = current[i] ?? 0
    if (l !== c) return l > c
  }
  return false
}

export function registerUpdateHandlers() {
  // app.getVersion() 读的是包内版本，是同步调用、实际不会抛；这里回 '' 只是 guard 要求的声明
  ipcHandle('app:getVersion', () => app.getVersion(), () => '')

  ipcHandle(
    'app:checkUpdate',
    async (): Promise<UpdateInfo> => {
      const currentVersion = app.getVersion()
      const controller = new AbortController()
      // 10 秒：这一问是「点了检查更新，界面上那颗转圈」，不是后台任务，所以给人等的上限要短。
      // 到点 abort 走下面 guard 的失败分支——hasUpdate=false 加一句原因，绝不长成「已是最新版」。
      const timer = setTimeout(() => controller.abort(), 10000)
      try {
        const response = await fetch(RELEASE_API, {
          signal: controller.signal,
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'vv-transcribe' },
        })
        if (!response.ok) {
          throw new Error(t('main.misc.githubStatus', { status: response.status }))
        }
        const data = (await response.json()) as { tag_name?: string; html_url?: string }
        const latestVersion = (data.tag_name || '').replace(/^v/, '')
        if (!latestVersion) {
          throw new Error(t('main.misc.noLatestVersion'))
        }
        return {
          currentVersion,
          latestVersion,
          hasUpdate: isNewer(parseVersion(latestVersion), parseVersion(currentVersion)),
          downloadUrl: siteDownloadUrl(),
          releaseUrl: data.html_url || RELEASE_PAGE,
          error: null,
        }
      } finally {
        clearTimeout(timer)
      }
    },
    // 「问不出新版本」绝不能长成「当前已是最新版本」：hasUpdate 必须是 false，同时把原因带上
    (message) => ({
      currentVersion: app.getVersion(),
      latestVersion: '',
      hasUpdate: false,
      downloadUrl: siteDownloadUrl(),
      releaseUrl: RELEASE_PAGE,
      error: message,
    })
  )

  /**
   * 链接解析组件（yt-dlp）：本机当前生效的那一份是什么版本、从哪一档来的。
   * 这里会 spawn 一次 --version（内置二进制第一次跑要解包，一两秒），所以只在打开「关于与更新」时调。
   */
  ipcHandle(
    'ytDlp:getLocal',
    async (): Promise<YtDlpLocalSnapshot> => ({ info: await getLocalYtDlpInfo(), error: null }),
    (message) => ({ info: null, error: message })
  )

  // YtDlpCheckResult 本来就有 error 槽位，失败值直接填它，界面那侧一行都不用改
  ipcHandle('ytDlp:check', () => checkYtDlpUpdate(), (message) => ({ ok: false, error: message }))

  /**
   * 真的把新版拉下来并装上。37MB 的下载在慢网里要跑几分钟，
   * 进度按字节走 asr:progress 的同一种写法推给界面，否则按钮看着像卡死。
   */
  ipcHandle(
    'ytDlp:apply',
    async (event) => {
      const onProgress = (p: YtDlpProgress) => {
        if (!event.sender.isDestroyed()) event.sender.send('ytDlp:progress', p)
      }
      return applyYtDlpUpdate(onProgress)
    },
    failSuccessError
  )

  ipcHandle(
    'app:openExternal',
    async (_event, url: string) => {
      let parsed: URL
      try {
        parsed = new URL(url)
      } catch {
        return { success: false, error: t('main.misc.badUrl') }
      }
      if (parsed.protocol !== 'https:' || !ALLOWED_HOSTS.includes(parsed.hostname)) {
        return { success: false, error: t('main.misc.linkNotAllowed') }
      }
      await shell.openExternal(parsed.toString())
      return { success: true }
    },
    failSuccessError
  )

  /**
   * 直达系统「隐私与安全性」面板，用于包内二进制被拦下执行（macOS「App 管理」/Gatekeeper）时一键跳转。
   * URL 写死、不接任何入参，故不存在被渲染进程注入任意 scheme 的风险。
   * 「App 管理」子页 Apple 没有稳定的深链 scheme，开总面板让用户点进去最可靠；非 macOS 交回界面按文案处理。
   */
  ipcHandle(
    'app:openSystemSettings',
    async () => {
      if (process.platform !== 'darwin') {
        return { success: false, error: t('main.misc.openPrivacyManual') }
      }
      await shell.openExternal('x-apple.systempreferences:com.apple.preference.security')
      return { success: true }
    },
    failSuccessError
  )

  /**
   * 反馈通道。关于页一直写着「把日志文件发给开发者」，却没给任何收件地址，指令是条死路。
   * 不走 app:openExternal：那里只放行 https + 白名单域名，mailto 会被判「不允许打开该链接」。
   * 与 app:openSystemSettings 同一种写法——URL 在主进程拼死、不接渲染进程入参，
   * 免得渲染层被注入成任意收件人。
   */
  ipcHandle(
    'app:contactDeveloper',
    async () => {
      // 这一条留着教用户自己去日志文件夹拖 .log：导出诊断包只能带上它生成的那一个文件，
      // 而有的现场（比如「昨天还好好的」）要看的正是轮转出去的那几份旧档
      const mailError = await openFeedbackMail(
        t('main.misc.mailLogTail')
      )
      if (mailError) return { success: false, email: CONTACT_EMAIL, error: mailError }
      return { success: true, email: CONTACT_EMAIL }
    },
    // email 也要带上：界面拿它做「复制收件人」，那是打不开邮件客户端时唯一的出路
    (message) => ({ success: false, email: CONTACT_EMAIL, error: message })
  )

  /**
   * 一键导出诊断包（#358）。
   * 缺的那一步其实只有一个：`mailto` 带不了附件，而「打开日志文件夹 → 找到 .log → 拖进邮件」
   * 多数人做不到，回来的反馈就只剩「转写不准」这种没法定位的描述。
   * 这条通道把包写到**用户当场选的位置**，全程没有一次网络请求——所以「素材不出本机」
   * 那句话一个字都不用改（包里有什么、隐了什么，见 services/diagnosticsService.ts 头上）。
   */
  ipcHandle(
    'app:exportDiagnostics',
    async (): Promise<DiagnosticsExportResult> => {
      // 先拼文本再弹保存框：读盘炸了的时候不该让用户对着一扇已经打开的原生面板等一句「生成失败」
      const text = await buildDiagnosticsText()
      const result = await dialog.showSaveDialog({
        defaultPath: diagnosticsFileName(new Date()),
        filters: [{ name: t('main.misc.diagFilter'), extensions: ['txt'] }],
      })
      if (result.canceled || !result.filePath) {
        logger.userAction('Diagnostics export cancelled')
        return { success: false, canceled: true, error: null, email: CONTACT_EMAIL, mailError: null }
      }
      // 落进 transcribe- 那一层等于把包交给那个 24 小时后把它删掉的清扫机制（理由见 userDataStore 头上）
      if (landsInSweepTarget(result.filePath)) {
        return {
          success: false,
          canceled: false,
          error: t('main.misc.diagInSweepDir'),
          email: CONTACT_EMAIL,
          mailError: null,
        }
      }

      await writeFile(result.filePath, text, 'utf-8')
      const saved = await stat(result.filePath)
      const savedName = basename(result.filePath)
      logger.userAction('Diagnostics package exported', { name: savedName, sizeBytes: saved.size })
      // 正文只报文件名，不报路径：绝对正是这个功能自己不许写出去的东西，邮件正文不该开口子
      const mailError = await openFeedbackMail(
        t('main.misc.mailDiagTail', { name: savedName })
      )
      return {
        success: true,
        canceled: false,
        error: null,
        name: savedName,
        bytes: saved.size,
        email: CONTACT_EMAIL,
        mailError,
      }
    },
    // canceled 显式给 false 而不是缺着：界面那条「用户自己取消了就一个字别说」的分支要有东西可读
    (message) => ({
      success: false,
      canceled: false,
      error: message,
      email: CONTACT_EMAIL,
      mailError: null,
    })
  )
}
