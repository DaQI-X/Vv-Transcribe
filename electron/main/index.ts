/**
 * Electron 主进程入口
 * 负责创建应用窗口、注册 IPC 处理器、设置应用图标和名称
 * 应用启动时自动拉起 Python ASR 服务，退出时优雅关闭
 */
import { app, BrowserWindow, Menu, nativeImage, powerSaveBlocker } from 'electron'
import { join } from 'node:path'
import { registerAllHandlers } from './ipc'
import { ipcHandle } from './ipc/guard'
import { startASRService, stopASRService, getASRServiceStatus } from './services/asrServiceManager'
import { startAgentFacade, stopAgentFacade } from './services/agentFacade'
import { stopLocalTtsEngine } from './services/localTtsEngine'
import { initDictionary } from './services/dictionaryService'
import { logger } from './services/logger'
import { releaseAllMediaSessions, sweepStaleMediaTempDirs } from './services/urlDownloader'
import { installCrashWatch, watchWindowGone } from './services/crashWatch'
// 相对路径：electron 的构建入口没有 `@` 别名，tsconfig.electron.json 的 lib 也无 DOM（见 ipc/guard.ts 同款注释）。
// 开屏页与错误页读的就是这里这几句，所以要在这生成的一站按界面语言取（#256）。
import { t } from '../../src/i18n/core'

// 忽略 EPIPE 错误（stdout 管道断开，常见于开发服务器重启）
process.on('SIGPIPE', () => {})
process.stdout.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EPIPE') return
  throw err
})
process.stderr.on('error', (err: NodeJS.ErrnoException) => {
  if (err.code === 'EPIPE') return
  throw err
})

// 防止系统息屏（音频转写应用需要长时间运行）
let powerSaveBlockerId: number | null = null
const preventSleep = () => {
  if (powerSaveBlockerId === null) {
    try {
      powerSaveBlockerId = powerSaveBlocker.start('prevent-display-sleep')
      logger.info('App', 'Display sleep prevention enabled', { id: powerSaveBlockerId })
    } catch (err) {
      logger.warn('App', 'Failed to enable sleep prevention', err)
    }
  }
}

const MAIN_DIR = import.meta.dirname

const ICON_PATH = join(MAIN_DIR, '../../src/assets/mac/logo_1024.png')
const APP_NAME = 'Vv Transcribe'

let mainWindow: BrowserWindow | null = null
let isQuitting = false
/** 本进程是否已建过窗口。macOS 关窗不退出应用，从 Dock 重开窗口不是冷启动，不该重放开屏动画 */
let hasLaunchedWindow = false

// 崩溃兜底要在其余初始化之前装好：app.whenReady() 里那几条链路（拉起 ASR、读词典）
// 恰恰是最可能出一句没接住的异步失败的，而那时窗口已经建完、用户已经在等结果了
installCrashWatch(() => mainWindow)

/** 服务初始化状态 */
let serviceReady = false
let serviceError: string | null = null
/** 两项前置服务各自完成的时间差很远（ASR 要等子进程就绪，词典要读大文件），分开上报才能给开屏页写阶段文案 */
let asrTaskDone = false
let dictionaryTaskDone = false

/**
 * 引擎状态一律现读 asrServiceManager，不在这里缓存布尔值：
 * 应用内「重启本地引擎」跑的是同一个 startASRService，缓存的那份会一直停在开屏那次的结果。
 */
function asrFailureReason(): string | null {
  if (!asrTaskDone) return t('main.misc.asrStillStarting')
  const status = getASRServiceStatus()
  return status.ready
    ? null
    : (status.error || t('main.misc.asrNotStarted'))
}

/** 查询服务就绪状态 */
ipcHandle(
  'app:getServiceReady',
  () => ({
    ready: serviceReady,
    error: serviceError,
    asrDone: asrTaskDone && getASRServiceStatus().ready,
    asrError: asrFailureReason(),
    dictionaryDone: dictionaryTaskDone,
  }),
  // 开屏页本来就读 result.error 并把这一轮判成失败，所以失败值不用改界面：把原因递过去就行
  (message) => ({
    ready: false,
    error: t('main.misc.readStateFail', { message }),
    asrDone: false,
    asrError: message,
    dictionaryDone: false,
  })
)

/** 接收前端日志并写入日志文件 */
ipcHandle(
  'app:log',
  (_event, entry: unknown) => {
    if (!entry || typeof entry !== 'object') return
    const { level = 'INFO', module = 'Renderer', message = '', data } = entry as {
      level?: string
      module?: string
      message?: string
      data?: unknown
    }
    if (level === 'ERROR') {
      logger.error(module, message, data)
    } else if (level === 'WARN') {
      logger.warn(module, message, data)
    } else if (level === 'DEBUG') {
      logger.debug(module, message, data)
    } else {
      logger.info(module, message, data)
    }
  },
  // 渲染进程这条是 fire-and-forget（void api.log(...)）：原先写盘失败就是一个没人接的 rejection。
  // 界面拿到失败也做不了什么——「日志写不进去」这件事 guard 已经落进主进程日志了，所以回 undefined
  () => undefined
)

/** 创建主窗口，配置 preload 和安全策略 */
function createWindow() {
  // 冷启动只能由主进程判定：渲染层的 beforeunload 在「关窗但没退出应用」时也会触发
  const coldStart = !hasLaunchedWindow
  hasLaunchedWindow = true
  logger.info('App', 'Window launch', { coldStart })

  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    // 结果页是「播放器 480px 固定列 + 编辑列」两栏，编辑列表头一行的自然宽度约 608px，
    // 窗口 1100 时编辑列 556、内容区 508，按钮组换到第二行且不挤压
    minWidth: 1100,
    minHeight: 700,
    title: '',
    titleBarStyle: 'hiddenInset',
    icon: nativeImage.createFromPath(ICON_PATH),
    webPreferences: {
      preload: join(MAIN_DIR, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      webSecurity: false,
    },
  })

  // 早于第一次 load 挂上，否则首屏就加载不出来时这条链路没人看
  watchWindowGone(mainWindow)

  if (process.env.VITE_DEV_SERVER_URL) {
    const devUrl = new URL(process.env.VITE_DEV_SERVER_URL)
    devUrl.searchParams.set('cold', coldStart ? '1' : '0')
    mainWindow.loadURL(devUrl.toString())
    mainWindow.webContents.openDevTools()
  } else {
    mainWindow.loadFile(join(MAIN_DIR, '../../dist/index.html'), {
      query: { cold: coldStart ? '1' : '0' },
    })
  }

  mainWindow.on('closed', () => {
    mainWindow = null
  })
}

app.whenReady().then(async () => {
  logger.info('App', 'Application starting...')
  const dockIcon = nativeImage.createFromPath(ICON_PATH)
  app.dock?.setIcon(dockIcon)
  app.setName(APP_NAME)

  // Windows / Linux 撤掉 Electron 的默认应用菜单：那条 File/Edit/View/Window 是界面自己那 40px
  // 头部之外的第二套导航，而它带的 Ctrl+R / Ctrl+Shift+I 对使用者没有意义（开发态的 devtools 由
  // createWindow 里的 openDevTools() 当场开，不靠这条菜单）。输入框的 Ctrl+C/V/X/Z 由 Chromium
  // 自己处理，不挂在菜单上，所以撤了不影响编辑。macOS 保留：Cmd+Q 那套系统约定住在菜单里，
  // 而那边本来就没有可见的菜单条。
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)

  // 启用防息屏
  preventSleep()

  registerAllHandlers()
  createWindow()
  logger.info('App', 'Main window created')

  // 会话目录只活在内存里：上次进程被强杀/崩溃，那些 transcribe-* 目录（媒体 + 浏览器 cookies）没人删。
  // 后台扫一遍清掉一天前的，不阻塞开屏；新会话的目录 mtime 是当下，不会被自己扫掉。
  sweepStaleMediaTempDirs()
    .then((n) => {
      if (n > 0) logger.info('App', 'Swept stale media temp dirs', { removed: n })
    })
    .catch((e) => logger.warn('App', 'Media temp sweep failed', e?.message))

  // 异步初始化前置服务（词典 + ASR），完成后标记就绪
  logger.info('App', 'Initializing services...')
  const asrTask = startASRService()
    .catch((e) => {
      logger.warn('App', 'ASR service failed', e?.message)
    })
    .finally(() => {
      asrTaskDone = true
    })
  const dictionaryTask = initDictionary().finally(() => {
    dictionaryTaskDone = true
  })
  // agent 门面（#376）：默认关，所以绝大多数运行里这一步只做一件事——把 settings 根上那个
  // 开关读出来，然后什么都不做（不开端口、不留凭据文件）。开着的分支要等 settings 起来才有意义。
  // 它挂了不并入 serviceError：门面是可选入口，把「没起来」报成「应用没准备好」会让开屏页撒谎，
  // 而那才是这条链路上真正没人要的副作用。
  const facadeTask = startAgentFacade()
    .then((result) => {
      logger.info('App', result.listening ? 'Agent facade up' : 'Agent facade off', {
        reason: result.reason,
      })
    })
    .catch((e) => logger.warn('App', 'Agent facade failed to start', e?.message))
  Promise.all([asrTask, dictionaryTask, facadeTask])
    .then(() => {
      serviceReady = true
      logger.info('App', 'Services initialization completed', { ready: serviceReady, asrError: asrFailureReason() })
    })
    .catch((e) => {
      serviceError = e?.message || t('main.misc.initFail')
      logger.error('App', 'Service initialization failed', serviceError)
    })

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

/**
 * 退出链路的时限。
 *
 * `e.preventDefault()` 之后整条链全靠最后那句 `app.exit()` 收尾，所以链上任何一步挂住就等于
 * 「应用关不掉」：用户只能强杀，而强杀留下的孤儿进程（占着 8000/8010）正是这条链路本来在防的事。
 * 现场是引擎那两家的 `stop*()` 只在子进程的 `exit` 事件上 resolve —— SIGKILL 发出去了、
 * 事件却因为进程已是残尸而再也不来，那个 await 就永远落地不了。
 *
 * 两层闸：
 * - 单步 `QUIT_STEP_MS` 取 20 秒，因为一步自己**跑完**的最坏算术就接近这个数
 *   （SIGTERM 宽限 5 秒 + `ensureTreeGone` 6 轮 ×（300ms 间隔 + 探针 2 秒）≈ 18.8 秒）。
 *   低于它会把正在正常收尾的引擎掐掉，那正好制造我们要避免的孤儿。
 * - 整链 `QUIT_CHAIN_MS` 取 45 秒（四步各自的上限之和没意义，那等于允许每一步都拖满），
 *   到点直接 exit：宁可留一个孤儿给下次启动的端口回收兜（#129），也不留一个关不掉的窗口。
 */
const QUIT_STEP_MS = 20_000
const QUIT_CHAIN_MS = 45_000

/** 跑一步收尾：既不抛、也不许挂住，并把结果落进日志（事后要能看出是哪一步没跑完） */
async function settleQuitStep(label: string, run: () => Promise<unknown>): Promise<void> {
  const started = Date.now()
  const outcome = await Promise.race([
    run().then(
      () => 'done' as const,
      (err) => {
        logger.warn('App', 'Quit step failed', { label, error: err instanceof Error ? err.message : String(err) })
        return 'error' as const
      }
    ),
    new Promise<'timeout'>((resolve) => setTimeout(() => resolve('timeout'), QUIT_STEP_MS)),
  ])
  logger.info('App', 'Quit step settled', { label, outcome, ms: Date.now() - started })
}

app.on('before-quit', async (e) => {
  if (isQuitting) return
  isQuitting = true
  logger.info('App', 'Application quitting...')
  e.preventDefault()
  // 门面先收：它是「别的进程能不能连进来」那一道，退出流程一开始就该关掉，
  // 顺手把那份每次运行随机的 token 从磁盘上删掉（留着会出现旧 token 配上被别人占走的端口）
  const chain = (async () => {
    await settleQuitStep('agent-facade', stopAgentFacade)
    // 链接转写的那份临时媒体是播放器一路在用的，只能等到这里才没人用；被强杀时走不到这步，
    // 由下次启动的 sweepStaleMediaTempDirs 兜底
    await settleQuitStep('media-sessions', releaseAllMediaSessions)
    await settleQuitStep('asr-service', stopASRService)
    // 本地配音引擎是懒启动的：没配音过就从没存在过，这一步是空操作；配过的话它占着 370–878MB，
    // 必须连进程组一起收掉，否则下次启动只能靠端口回收兜住
    await settleQuitStep('local-tts-engine', stopLocalTtsEngine)
  })()
  // settleQuitStep 自己不抛，所以这里不需要给 chain 挂 rejection
  const raced = await Promise.race([
    chain.then(() => 'done' as const),
    new Promise<'deadline'>((resolve) => setTimeout(() => resolve('deadline'), QUIT_CHAIN_MS)),
  ])
  if (raced === 'deadline') {
    logger.warn('App', 'Quit chain hit its deadline, exiting with steps unfinished', { ms: QUIT_CHAIN_MS })
  }
  app.exit()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
