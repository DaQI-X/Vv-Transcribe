/**
 * Electron API 类型声明
 * 定义 preload 暴露给渲染进程的所有接口类型
 */
export interface FileMetadata {
  path: string
  name: string
  size: number
  extension: string
  type: 'audio' | 'video'
  /** 扩展名是否在支持的清单里（拖拽进来的文件没经过选择框，得由主进程判） */
  supported: boolean
  lastModified: number
}

export interface ExtractAudioResult {
  success: boolean
  wavPath?: string
  tempDir?: string
  duration?: number
  error?: string
}

/** 一档可下载的清晰度。height=null 表示「站点给到的最高清晰度」 */
export interface MediaQualityOption {
  height: number | null
  label: string
  /** 站点自报的估算体积；取不到是 null，界面要显示「大小未知」而不是编一个数 */
  approxBytes: number | null
  /** 1=站点给带音轨的整片；2=视频轨与音频轨分开下再合并（进度会走两遍） */
  streams: number
}

export interface MediaInfo {
  title: string
  durationSeconds: number | null
  uploader: string | null
  isLive: boolean
  audioApproxBytes: number | null
  /** 空数组＝这条链接只有音频，没有可下载的画面 */
  videoOptions: MediaQualityOption[]
}

export interface ResolveMediaResult {
  success: boolean
  /** 后续下载/另存为/释放都要带上它：会话独占一个临时目录 */
  sessionId?: string
  info?: MediaInfo
  error?: string
  systemSettingsHint?: boolean
}

export interface MediaDownloadResult {
  success: boolean
  filePath?: string
  fileSizeBytes?: number
  canceled?: boolean
  error?: string
  systemSettingsHint?: boolean
}

export interface MediaProgress {
  sessionId: string
  kind: 'audio' | 'video'
  stage: 'downloading' | 'merging' | 'converting'
  streamIndex: number
  streamCount: number
  percent: number | null
  /** yt-dlp 原样吐出的字符串（"1.23MiB/s" / "00:09"），不做二次换算 */
  speed: string | null
  eta: string | null
}

/** 转写段落：本地逐段推流时挂在进度事件上，云端整份返回时挂在 asr:start 的返回值上 */
export interface TranscribedSegment {
  startTime: number
  endTime: number
  text: string
  confidence?: number
}

export interface VoiceSegment {
  /** 段落 id，主进程只用来回指失败清单，不透明 */
  id: string
  /** 秒，浮点（与 src/types/transcription.ts 同一单位） */
  startTime: number
  endTime: number
  text: string
  /**
   * 段级音色：空/不传＝用这一次任务那一个（`VoiceCallOptions.voice`，再往下才是设置里那一个）。
   * 主进程在合成前逐段判形状，判不过只废这一段（见 ttsService.synthesizeSegments）。
   */
  voice?: string
}

/** 单次调用的可覆盖参数：配音页选音色/倍速时用，只作用于这一次任务，不写回 settings.json */
export interface VoiceCallOptions {
  /** 空串＝不覆盖：有保存过的音色就用那个，没有就干脆不把这一项发给接口（有的模型不收音色） */
  voice?: string
  /** 本地档跑哪一档模型（VITS / Kokoro）；主进程按白名单收口，空串＝用设置里保存的那一档 */
  localEngine?: string
  /** OpenAI 标准 speed 的取值范围 0.25–4.0；不填按 1，主进程会夹边界 */
  speed?: number
  /** 「这次用哪套配音配置」：#222 第②步的方案 id，空/不传＝该档当前默认方案 */
  profileId?: string
  /**
   * 历史记录（#247）里这一行叫什么。主进程只收到段落正文，分不清这份稿子是手打的还是
   * 从哪份素材转出来的，所以名字由界面报。纯展示：不进路径、不进目录名、不参与任何取值。
   */
  sourceName?: string
}

export interface VoiceProgress {
  jobId: string
  stage: 'synthesizing' | 'reused' | 'skipped' | 'failed' | 'assembling' | 'done'
  /** 1 起算的真实段号；0＝已发起、第一段还在接口那边（让界面早点拿到 jobId 好放「取消」）；assembling/done 时等于总数 */
  index: number
  total: number
  segmentId?: string
  /** 失败原因，或「空段落，未调用接口」 */
  note?: string
}

export interface VoiceTrack {
  filePath: string
  bytes: number
  /** 配音轨总时长（ffprobe 实测，秒） */
  duration: number
  /** 因为「配音比字幕槽位长」被往后推的段数——整条可能比原片长，必须如实报 */
  pushedCount: number
  /** 接口时长没读出来、只能按字幕槽位估算的段数 */
  estimatedCount: number
  /** 原时间轴最后一段的结束点，用来跟 duration 对照 */
  originalEnd: number
}

/**
 * 本地配音引擎的状态快照。查状态本身不会把引擎拉起来（本地档是懒启动的），
 * 所以打开设置页不会凭空吃掉一次解包和几百 MB 内存。
 * mode/configuredEngine 来自已保存的设置；requestedEngine 是界面当前问的那个，
 * 设置表单里刚换、还没点保存时两者会不一样——组件在不在场按 requestedEngine 判。
 */
export interface LocalTtsStatus {
  ready: boolean
  /** 未就绪时可直接展示给用户的原因（人话，含「该下载组件」和「端口被占」这两类） */
  error: string | null
  /** 按需组件在场情况：配音页的首次下载引导按这两位决定文案 */
  binaryPresent: boolean
  modelPresent: boolean
  /** 端口上那个进程绑定的引擎；没起来时是 null */
  engine: string | null
  /** 真的加载进内存的引擎；模型是惰性的，这一位为 null 不代表用不了 */
  engineLoaded: string | null
  /** 这一档有几个音色（本地音色下拉按它列编号，界面从 1 数起、存的是 0-based sid）；没核实过的档位是 0 */
  speakers: number
  sampleRate: number
  port: number
  mode: 'cloud' | 'local'
  configuredEngine: string
  requestedEngine: string
  /**
   * 引擎二进制在本版清单里有没有这一条（主进程的会话缓存，不联网）。
   * false＝这一版没有它的下载包，界面不能说「去按需组件下载它」；null＝还没读过清单。
   */
  binaryInManifest: boolean | null
}

/**
 * 按需组件（本地配音引擎二进制、配音模型）在磁盘与清单两边的状态。
 * 「没检查过清单」和「清单里没有本机这一条」是两回事，所以远端那三位都可以是 null。
 */
export interface ComponentState {
  id: string
  title: string
  /** binary=一个可执行文件，archive=解压成一个目录 */
  kind: 'binary' | 'archive'
  /** tts=本地字幕配音那三行，asr=本地转写的两档权重（界面按这一位分组，#440） */
  purpose: 'tts' | 'asr'
  /** 这一项是干什么用的，界面直接印出来 */
  hint: string
  installed: boolean
  /** 磁盘实际占用（目录已展开求和），没装是 0 */
  bytes: number
  /** installed.json 记的版本；手工放进组件目录的那份没有记录，为 null */
  localVersion: string | null
  remoteVersion: string | null
  /** 清单声明的下载体积（压缩包本身）；还没查清单时为 null */
  remoteBytes: number | null
  /** install=没装，update=版本不同，repair=装了但没版本记录，none=与清单一致 */
  action: 'install' | 'update' | 'repair' | 'none'
  inManifest: boolean | null
}

/** download=拉字节，extract=解包（archive 才有），verify=比对指纹 */
export type ComponentPhase = 'download' | 'extract' | 'verify'

export interface ComponentProgress {
  id: string
  phase: ComponentPhase
  done: number
  /** 这一阶段的分母；未知时为 0，界面按「不显示百分比」处理，不给假百分比 */
  total: number
  /** 逐文件取上游那条才给（如「第 3/17 个文件」），单件下载时为空 */
  step?: string
}

export interface ComponentResult {
  ok: boolean
  error: string | null
  state?: ComponentState
  /** 失败特征像「系统拦住了写入/执行」，界面据此给「打开隐私设置」按钮 */
  systemSettingsHint?: boolean
  /** 用户自己按的「取消下载」，不是故障：界面据此走中性提示 */
  canceled?: boolean
  /** 这一行的货其实住在组件目录之外（那一棵树），调用方自己决定要不要接着清 */
  outsideOnly?: boolean
}

export interface ComponentCheckResult {
  ok: boolean
  error: string | null
  components: ComponentState[]
}

/** 本机数据与缓存（#416）：与 electron/main/services/localDataAudit.ts 的同名类型对齐 */
export type LocalDataGroup = 'cache' | 'component' | 'personal'

export interface LocalDataItem {
  id: string
  group: LocalDataGroup
  label: string
  detail: string
  /** 打开弹窗时默认勾不勾：只有纯派生物默认勾 */
  defaultOn: boolean
  bytes: number
  files: number | null
  /** 这一项体积读不出来时给的原因；非空时那个 0 不许被读成「没占地方」 */
  error: string | null
}

export interface LocalDataAudit {
  items: LocalDataItem[]
  /** 默认勾上的那几项合计 */
  cacheBytes: number
  totalBytes: number
  error: string | null
}

export interface LocalDataClearResult {
  ok: boolean
  freed: number
  cleared: string[]
  failed: { id: string; error: string }[]
  /** 不算故障、但用户应当知道的那一句 */
  note: string | null
  error: string | null
}

/**
 * component:list 的返回。`[]` 在这几行界面里等于「还没装」，
 * 而磁盘读不出来时真实情况是「读不出来」，所以这条自己带一个 error 槽。
 */
export interface ComponentListResult {
  components: ComponentState[]
  error: string | null
}

/**
 * 一次作业各自用了哪条方案（#222 的方案档）。三个都可空：空＝那一档当时没有「当前使用」，
 * 而视频下载那条链路一个设置 getter 都不读，那一整列都是 null——所以它不是必填。
 */
export interface HistoryProfiles {
  asr: string | null
  ai: string | null
  tts: string | null
}

/** 转写：提取的音频在完成点就被 cleanupTemp 删了，这一类没有产物可留，只能留稿子正文 */
export interface TranscribeDetail {
  kind: 'transcribe'
  provider: string
  /** 本地档记的是真正交给引擎的那一档（不是设置里此刻的值），云端档记模型 id */
  model: string
  language: string
  segments: number
  /** 素材时长（秒）；ffprobe 没报出来是 null，不猜 */
  durationSec: number | null
  elapsedMs: number | null
}

/** 视频下载 */
export interface DownloadDetail {
  kind: 'download'
  /** yt-dlp 给的媒体种类（video/audio），跟记录自己的 kind 分开的两个名字 */
  mediaKind: string
  durationSec: number | null
  height: number | null
  sizeBytes: number
}

/** 配音：这一份记的是这次实际用的，不是设置里现在的 */
export interface VoiceDetail {
  kind: 'voice'
  engine: string
  model: string
  voice: string
  speed: number
  /** 成了的段数；界面把它跟 queueTotal 一起摆，「12/300 段」一眼看出是没配完 */
  clips: number
  /** 这批一共提交了多少段（含失败与被跳过的） */
  queueTotal: number
  trackBytes: number
  trackDuration: number
  /** 因为比字幕槽位长而被往后推的段数 */
  pushedCount: number
}

export type HistoryDetail = TranscribeDetail | DownloadDetail | VoiceDetail

/** 历史记录给界面的那一行。产物的路径不出主进程，这里只有「有没有」和「还在不在」 */
export interface HistoryItem {
  id: string
  at: string
  /** 给用户看的名：转写/下载是产物的文件名，配音是界面报上来的稿子来源名 */
  name: string
  kind: 'transcribe' | 'download' | 'voice'
  profiles: HistoryProfiles
  detail: HistoryDetail
  keptProduct: boolean
  keptDraft: boolean
  /** 原件此刻还在不在盘上——24 小时清扫跑过之后是 false，界面据此说「只能重跑」 */
  productAvailable: boolean
  /** 这一条留住的份实际占多少字节；没勾留住的是 0。界面累它去说「留住的东西一共占多少」 */
  keptBytes: number
}

/**
 * history:list 的返回。`items: null` 是「这本账现在读不出来」，`[]` 是「读过了，确实一条都没有」。
 * 界面必须分这两句说：把前者演成后者就是替用户记不起他跑过什么（#277 那个坑的门面版）。
 */
export interface HistoryListResult {
  items: HistoryItem[] | null
  error: string | null
}

/** keep / dropCopies / delete 三条共用的形状：成没成，加上没成时给用户看的那句话 */
export interface HistoryResult {
  ok: boolean
  error?: string
}

/**
 * 链接解析组件（yt-dlp）的本机探测结果，包一层信封。
 * 这一栏界面只显示「读到了什么」，探测本身要 spawn 一次组件进程，是会失败的：
 * 回 null 会让界面永远停在「读取中...」，回一份 source 齐全的快照是编造来源，
 * 所以失败时 info=null + error=原因，界面把版本栏停在真话上、同时把原因弹出来。
 */
export interface YtDlpLocalSnapshot {
  info: {
    version: string | null
    source: 'updated' | 'bundled' | 'system' | 'path'
    bytes: number | null
  } | null
  error: string | null
}

/**
 * 本地 Whisper 档位权重的落盘情况（#421），形状与 `asrModelUsage.ts` 的 `LocalModelUsage` 对齐。
 * 这里不重抄判式：占用是主进程按 HuggingFace 缓存解析软链量出来的（照着仓库目录那一层念能少报约 180 倍），
 * 单位也只在界面这一侧由 `utils/formatBytes` 换算一次。
 */
export interface LocalModelTierUsage {
  tier: 'base' | 'small'
  /** true＝这一档的权重已在本地，加载它不用再联网 */
  cached: boolean
  bytes: number
  /** 按指纹表这一档要下多少字节（#438）；表里没有这一档时为 null，界面就不报数 */
  downloadBytes: number | null
}

export interface LocalModelUsage {
  /** 顺序固定是 base、small；`error` 非空时这里是空数组，那两个数字都不许读 */
  tiers: LocalModelTierUsage[]
  /** 跨档位按权重真身去重后的合计，可能小于各档相加 */
  totalBytes: number
  error: string | null
}

export interface TTSSynthesizeResult {
  /** 取消与释放都按这个 id 找主进程自己的记录；一段都没成时为 null */
  jobId: string | null
  track: VoiceTrack | null
  clipCount: number
  /** 其中几段复用缓存里的旧音频、没调接口也没花钱（#362）；clipCount - reused 就是这一批真花了几段 */
  reused: number
  failures: Array<{ segmentId: string; index: number; error: string }>
  /** 空段落 id：没调接口、没花钱 */
  skipped: string[]
  canceled: boolean
  /** 连续失败熔断的原因；跟「用户自己点了取消」分开报 */
  abortedReason: string | null
  error: string | null
}

export interface ProbeAudioResult {
  success: boolean
  metadata?: {
    duration: number
    codec: string
    channels: number
    sampleRate: number
  }
  error?: string
}

/** 「测试连接 / 检查引擎状态」的结构化结论，由主进程生成中文文案 */
export interface TestOutcome {
  /** pass=可以直接干活；warn=能用但工作阶段会掉级；fail=干活一定失败 */
  level: 'pass' | 'warn' | 'fail'
  title: string
  message: string
}

export interface ConnectionTestValues {
  /** 转写用：local 时主进程改查本机引擎，不发任何网络请求 */
  provider?: string
  /**
   * 转写用：云端走哪一家（'' | 'openai' | 'minimax' | 'iflytek'）。
   * 界面必须带这一格：不带的话「当前使用」那条是别家、自检却按 OpenAI 兼容的端点去发，绿了也不作数。
   */
  vendor?: string
  /**
   * 讯飞转写用的另外两样凭据（1.1.2，#343）。AppID 是明文，界面直接把方案里那一份带过来；
   * APISecret 和 apiKey 一样**永远传空串**——密文不过 IPC，主进程按 profileId 回落到它保存的那一份。
   */
  appId?: string
  apiSecret?: string
  apiBase: string
  apiKey: string
  model: string
  /** 配音用：'cloud' | 'local'，本地档不发任何网络请求，改起引擎真合成一句 */
  engine?: string
  /** 配音用：本地档要用哪个引擎（sherpa-onnx-vits-zh-ll / kokoro-multi-lang-v1_1） */
  localEngine?: string
  /** 配音用：只有豆包收这一项（X-Api-Resource-Id，1.1.2 #342） */
  resourceId?: string
  /**
   * 配音用：云端＝服务商的音色名（可留空，留空＝请求里干脆不带这一项），本地＝sid 编号。
   * 只有模型是必填——音色从 1.1.0 起不再拦人，各家网关收不收这一项、收什么值都不一样。
   */
  voice?: string
}

/** 三档能力：转写 / 校对 / 字幕配音，各自有一套方案列表（#222） */
export type ProfileCapability = 'asr' | 'ai' | 'tts'

/** 一把 Key 在本机的状态；明文一律不进渲染进程，所以这里没有值只有状态 */
export type SecretStatus = 'none' | 'encrypted' | 'plaintext' | 'unreadable'

/**
 * 一条方案的脱敏形状。`values` 的键名用的是**界面上那套扁平名**（asrApiBase / ttsLocalEngine / …），
 * 和 getSettings 的脱敏视图同一套名字，所以表单可以直接把这一份
 * 覆盖到自己正在编辑的那一组上，渲染层不留第二份字段对照表。
 * 每一项都属于 `CAPABILITY_FIELDS` 里那一档：转写此刻是厂商 / 地址 / Key / 模型，讯飞那一档另加
 * AppID（明文，它是要发出去的参数）；模式、本地档位、转写语言是全局段，
 * 跟着 `settings:get` 那份视图走，不在任何一条方案里。
 * 密文（apiKey、以及讯飞那把 apiSecret）照旧不在 `values` 里——跨 IPC 只带状态位。
 */
export interface ProfileView {
  id: string
  name: string
  values: Record<string, string>
  keyStatus: SecretStatus
  /**
   * 这一条方案里除 apiKey 之外那几把密文的状态，键名是界面上那套扁平名（此刻只有转写档的
   * `asrApiSecret`，讯飞用的第二把凭据，1.1.2 #343）。
   * 单独一张表而不是把它塞进 `values`：`values` 里放的是**值**，密文没有值可给，
   * 只能给状态；而 `keyStatus` 已经是「apiKey 那一项」的专用位，三档都在读它，
   * 把它改成一张表等于让另外两档凭空多一层。
   * 没有第二把密文的那几档，这一项是空对象。
   */
  secretStatus: Record<string, SecretStatus>
}

/**
 * 新建一条方案的入参（与 electron/preload/index.ts 的同名接口对齐）。
 * 键名用界面上那套扁平名，值以界面此刻的输入为准；`fromProfileId` 只决定「没给的字段照谁复制」。
 */
export interface ProfileCreatePayload {
  name?: string
  /** 省略＝照该档当前那条复制；给 id＝照那条；空串＝一条全空白（连 Key 都不带） */
  fromProfileId?: string
  values?: Record<string, string>
  /** 建完设为当前使用；该档原本一条都没有时不用给，第一条自动是它 */
  setDefault?: boolean
}

/** 三档的方案列表 + 每档当前选哪条 + 上限；上限只在「新建」时拦，读到的条数可能比它多 */
export interface ProfilesView {
  profiles: Record<ProfileCapability, ProfileView[]>
  defaultProfileId: Record<ProfileCapability, string>
  maxProfiles: number
  storageProblem: string | null
}

/**
 * 增删改的回执：error 非 null 时这次没写进磁盘，界面不许报「已保存」；
 * profiles 照样回（可能是 null，那是连读都读不出来），因为它才是磁盘上此刻的真实样子。
 */
export interface ProfilesResult {
  profiles: ProfilesView | null
  error: string | null
}

export interface ElectronAPI {
  /** preload 里取的 `process.platform`（darwin / win32 / linux / …），窗口那侧的 hiddenInset 看的就是它 */
  platform: string
  getDroppedFilePath: (file: File) => string
  selectFile: () => Promise<string | null>
  getFileMetadata: (filePath: string) => Promise<FileMetadata | null>
  extractAudio: (filePath: string) => Promise<ExtractAudioResult>
  /** 清理临时目录：删不掉时主进程回错误而不抛，界面可以不管，但这一句得能被拿到 */
  cleanupTemp: (tempDir: string) => Promise<{ ok: boolean; error: string | null }>
  probeAudio: (filePath: string) => Promise<ProbeAudioResult>
  /** 解析链接：只拿标题/时长/清晰度，不落媒体。成功后返回 sessionId，后续步骤都靠它 */
  resolveMedia: (url: string) => Promise<ResolveMediaResult>
  /** 拿解析好的会话去下载。audio 的产物直接进转写；video 下完再走 saveMediaAs */
  downloadMedia: (
    sessionId: string,
    kind: 'audio' | 'video',
    height?: number | null
  ) => Promise<MediaDownloadResult>
  cancelMediaDownload: (sessionId: string) => Promise<{ success: boolean; error?: string }>
  /** 临时目录归会话管：不释放就等于把 cookies 和几十 MB 媒体留在 /tmp 里 */
  releaseMediaSession: (sessionId: string) => Promise<{ success: boolean; error?: string }>
  saveMediaAs: (
    sessionId: string
  ) => Promise<{ success: boolean; savedPath?: string; canceled?: boolean; error?: string }>
  /** 订阅下载进度，返回取消订阅的函数（与 onTranscriptionProgress 同一写法） */
  onMediaProgress: (callback: (data: MediaProgress) => void) => () => void
  selectTextFile: () => Promise<string | null>
  readTextFile: (filePath: string) => Promise<string | null>
  saveTextFile: (
    suggestedName: string,
    content: string
  ) => Promise<{ success: boolean; name?: string; canceled?: boolean; error?: string }>

  startTranscription: (
    filePath: string,
    options: unknown
  ) => Promise<{
    /** null＝任务根本没起来（连 jobId 都没生成），界面据此不要拿它去调取消 */
    jobId: string | null
    success: boolean
    provider?: 'local' | 'cloud'
    /** 云端不逐段推流，整份结果只在这里；本地已经流式填好时界面不再覆盖 */
    segments?: TranscribedSegment[]
    canceled?: boolean
    error?: string
  }>
  /** 取消这一步自己不会失败（找不到 jobId 算已跑完）；ok 只在主进程真的炸过时为 false */
  cancelTranscription: (jobId: string) => Promise<{ ok: boolean; error: string | null }>
  /** 应用内重启本地引擎。转写进行中会被拒绝；最长可能等 60 秒（首次要下载模型） */
  restartLocalEngine: () => Promise<{ ok: boolean; error: string | null }>
  /**
   * 停掉后台的本地转写引擎，不重开（#434）。按需组件里 Whisper 权重那两行动目录前必须先停——
   * 引擎开机常驻、转写完也不退。转写进行中主进程会拒绝，理由由它原话给出。
   * stopped=false 且 ok=true 表示按下这一刻本来就没在跑，界面那句该说「本来就没在跑」而不是「已停止」。
   */
  stopLocalEngine: () => Promise<{ ok: boolean; stopped: boolean; error: string | null }>
  /** 本地档位权重各占多少盘（只读磁盘，转写进行中也能问）；见 LocalModelUsage */
  getLocalModelUsage: () => Promise<LocalModelUsage>

  onTranscriptionProgress: (
    callback: (data: {
      jobId: string
      progress: number
      segment?: TranscribedSegment
      /** 引擎阶段性状态：首转取件（downloading_model）、装载（loading_model）、讯飞那类排队（waiting_order） */
      stage?: string
      /** 引擎自报的档位与权重体积，界面用它说清「这次要下载多大」；download/source 见 `ASRModelInfo` 的注释 */
      model?: { tier: string; weightsMb: number | null; source?: 'directory' | 'repo'; download?: { done: number; total: number } }
    }) => void
  ) => () => void

  correctText: (
    text: string,
    options: unknown
  ) => Promise<{ corrected: string; changes: string[]; error?: string }>
  /**
   * `profileId` 是「这次用哪套校对配置」，空或指不到人时按校对档当前默认那条走（#222 第②步留下的接缝，
   * 界面到第④步才长出选择器）。`startTranscription` / `correctText` 的 options 形同 `unknown`，
   * 所以只有这里这两条需要在类型上留位。
   */
  explainDifferences: (
    differences: Array<{ original: string; corrected: string; context: string }>,
    profileId?: string
  ) => Promise<Array<{ explanation: string; dictionaryHint?: string }>>
  analyzeReference: (referenceText: string, profileId?: string) => Promise<{
    issues: Array<{
      text: string
      suggestion?: string
      explanation: string
      dictionaryHint?: string
      refStart: number
      refEnd: number
    }>
    error: string | null
  }>

  /**
   * 本地校对：逐段返回改后的文本。
   * 空数组在这条通道里不等于「没发现需要纠正的内容」，所以带 error 槽——读盘失败时
   * 界面若按 `[]` 显示，说的是句谎（信封与 component:list、ytDlp:getLocal 同一个写法）。
   */
  proofreadLocal: (segments: Array<{ id: string; text: string }>) => Promise<{
    results: Array<{
      segmentId: string
      corrected: string
      changes: Array<{ before: string; after: string; reason: string; dictionaryHint?: string }>
    }>
    error: string | null
  }>
  proofreadExplain: (
    differences: Array<{ original: string; corrected: string; context: string }>
  ) => Promise<Array<{ explanation: string; dictionaryHint?: string }>>

  /**
   * 配音试听：合成一句，回本机文件路径 + 字节数 + 时长（秒）。
   * 时长的来源按档不同：云端档是 ffprobe 的容器估算（mp3 偏大，只够给「这句有多长」用），
   * 本地档是引擎自己数的采样数（准确）。
   * duration 为 0 是「时长没读出来」，不是「这条音频是空的」——产物本身已经落盘成功。
   * 失败一律走 error（人话原因），主进程不跨 IPC 抛。
   */
  previewVoice: (text: string, options?: VoiceCallOptions) => Promise<{
    clip: { filePath: string; bytes: number; duration: number } | null
    error: string | null
  }>
  /** 离开配音工作台时回收试听临时目录；漏调也会被启动清扫兜住 */
  releaseVoicePreview: () => Promise<{ ok: boolean; error?: string | null }>

  /**
   * 整批配音：逐段合成后由 ffmpeg 铺成一条对齐时间轴的音轨。
   * 分钟级耗时，段号走 onVoiceProgress 推回来，invoke 只给最后结果。
   * 串行调用、每段一次请求，花的是用户 Key 的钱，所以调用点必须先在界面上确认段数。
   */
  synthesizeVoice: (segments: VoiceSegment[], options?: VoiceCallOptions) => Promise<TTSSynthesizeResult>
  /**
   * 取消：正在飞出去的那次请求不打断，从下一段起不再调用；已成功的片段照常拼。
   * reason 是 'late' 时说明逐段循环已经跑完、现在只剩本地 ffmpeg 在拼轨——这一步没有可拦的东西，
   * 界面要据此把取消入口收起来，不能显示「正在取消…」。
   * error 非 null 时优先按它说话：那种情况下 reason 只是为了让分支有个落点，不代表这批真的不在了。
   */
  cancelVoiceJob: (jobId: string) => Promise<{
    success: boolean
    reason: 'stopped' | 'late' | 'gone'
    error?: string | null
  }>
  /** 成品另存为用户选的位置（走系统保存框，主进程写盘）；canceled 缺省＝这一步自己失败了 */
  saveVoiceTrack: (jobId: string) => Promise<{
    success: boolean
    canceled?: boolean
    name?: string
    error?: string | null
  }>
  /** 没另存就清空这批时回收整批中间产物（另存成功后同样回收） */
  releaseVoiceBatch: (jobId: string) => Promise<{ ok: boolean; error?: string | null }>
  onVoiceProgress: (callback: (data: VoiceProgress) => void) => () => void

  /**
   * 本地配音引擎状态快照（只读，不拉起引擎）；engine 传界面当前选中的那个引擎 id。
   * `profileId` 传的是「这一套配音方案」，第③步按方案显示就绪状态要用它；空＝按配音档当前默认那条读
   * （#222 第②步留下的接缝）。
   * null＝这一份快照没能读出来（不是「什么都缺」），界面按「还没读到本机组件状态」那一支说话，
   * 不许照着 false 的 binaryPresent 去说「引擎二进制没下载」。
   */
  getLocalVoiceStatus: (engine?: string, profileId?: string) => Promise<LocalTtsStatus | null>
  /**
   * 应用内重启本地配音引擎。引擎只取已保存的设置——设置页「点保存才生效」这条口径不在这儿破例。
   * 首次启动要解包，最长可能等两分钟。
   */
  restartLocalVoiceEngine: () => Promise<{ ok: boolean; error: string | null }>
  /**
   * 停掉后台的本地配音引擎。组件下载/删除前必须先停——那几个文件正被进程占着。
   * 有一批配音正在逐段合成时主进程会拒绝，因为这里停了剩下的段落会全失败。
   */
  stopLocalVoiceEngine: () => Promise<{ ok: boolean; stopped: boolean; error: string | null }>
  /**
   * 音色名单（1.1.2 #340）：配音页「音色」那一格输入时的候选，只有云端档里那家有列表接口的
   * 厂商（现在是 MiniMax）会给东西，其余三家与本地档一律 ok:false + error:null。
   * error 有值＝问了但没问到（Key 空、网络、对方回错误码），界面把它换成一行灰字：
   * 名单只是便利，取不到照旧手输，不弹红条、不拦配音。
   */
  listVoices: (profileId?: string) => Promise<{
    ok: boolean
    voices: Array<{ id: string; name: string; source: 'system' | 'clone' }>
    error: string | null
  }>
  /**
   * 选一段要拿去复刻的音频（1.1.2 #330）。面板的过滤器按「这一家收什么」给，
   * 不是转写那份音视频白名单。回 null＝用户按了取消，或当前这一家不支持复刻
   * （四家里只有 MiniMax 与百炼收，理由见主进程 `ttsVendor.VENDOR_VOICE_CLONE` 那段注释）。
   * `suggestedName` 是这一家规则下一定能过预检的一个名字（#349）：选完录音就填进「新音色 ID」
   * 那一格，用户想改再改——原本这一格要他自己想名字，而「想名字」是复刻里唯一一件对方没要求、
   * 我们却把负担挪给用户的事。
   */
  pickCloneAudio: (profileId?: string) => Promise<{ filePath: string; suggestedName: string } | null>
  /**
   * 用那段音频在这一家复刻一把音色。`voiceId` 是这一趟之后该填进「音色」那一格的值：
   * MiniMax 那一家它就是用户刚起的名字，百炼是对方拼出来的（形如 `cosyvoice-v2-myprefix-xxxx`），
   * 所以必须用回执里的这一个，不能拿界面上那一格当结论。
   * 失败时 `ok:false` + `error`（服务商原话照递，不包一层「请求失败」）。
   * `endpointOverride`（#346）只改这一趟打的地址，留空＝用配音方案那一格洗回根的那一份；不落盘。
   */
  cloneVoice: (args: {
    filePath: string
    name: string
    profileId?: string
    endpointOverride?: string
  }) => Promise<{
    ok: boolean
    voiceId: string
    error: string | null
  }>
  /**
   * 复刻这一趟真会打到的那几条地址（#346），按发出去的先后：MiniMax 两条（先上传换文件号、再复刻），
   * 百炼一条。判据与 `cloneVoice` 完全同构，所以这里念的就是待会儿真打的那几条；
   * 本地档与不支持复刻的两家回空数组。
   */
  cloneEndpoints: (args?: { profileId?: string; endpointOverride?: string }) => Promise<{ urls: string[] }>

  /**
   * 按需组件：只读磁盘在场情况与占用体积，不联网。打开「关于与更新」先吃这一份，
   * 要不要下载由用户点「检查」触发——直连 GitHub 时清单可能要十几秒。
   */
  listComponents: () => Promise<ComponentListResult>
  checkComponents: () => Promise<ComponentCheckResult>
  installComponent: (id: string) => Promise<ComponentResult>
  cancelComponentInstall: (id: string) => Promise<{ ok: boolean; error: string | null }>
  removeComponent: (id: string) => Promise<ComponentResult>
  /** 这几个文件现在能不能动；三种占用分开报，界面给的不一样（asrEngineRunning 管权重那两行，#434） */
  getComponentBusy: () => Promise<{ engineRunning: boolean; synthesizing: boolean; asrEngineRunning: boolean }>
  onComponentProgress: (callback: (data: ComponentProgress) => void) => () => void

  /** 本机数据与缓存（#416）：清单只读磁盘不联网；删除只认清单里那些 id，传别的整批拒绝 */
  getLocalDataInventory: () => Promise<LocalDataAudit>
  clearLocalData: (ids: string[]) => Promise<LocalDataClearResult>

  /** error 非 null 是「查不了」，与 found:false 的「词库里没有这个词」是两句话 */
  lookupWord: (word: string) => Promise<{ found: boolean; explanation?: string; error?: string | null }>
  /**
   * 查不到与查失败都可能是一张空表，所以失败时主进程在表上挂一个 error 键。
   * 查询词恰好叫 "error" 时这一位会混——这两条 lookup 现在没有界面调用点（释义走主进程本地校对直查），
   * 真要让界面用它们时先改成 { results, error } 信封。
   */
  lookupMultipleWords: (words: string[]) => Promise<Record<string, string> & { error?: string | null }>
  checkDictionaryUpdate: () => Promise<{
    hasUpdate: boolean
    latestCommit?: string
    currentVersion: string
    error: string | null
  }>
  downloadDictionaryUpdate: () => Promise<{ success: boolean; error?: string }>
  getDictionaryVersion: () => Promise<string>

  /**
   * 脱敏视图：三把 API Key 不回明文（值根本不过 IPC），只给状态。
   * 字段是 asrKeyStatus / aiKeyStatus / ttsKeyStatus（none / encrypted / plaintext / unreadable）
   * 与 keyEncryptionAvailable，见 SettingsModal 的 KeyStatus。
   * storageProblem 非 null 时说明这份配置不是从磁盘读出来的（解析失败或读不了），
   * 界面必须把这句话原样弹给用户——此时「密钥全是 none」是读失败，不是用户没填。
   * 整个返回值为 null 是更坏的一档：主进程连脱敏视图都没能给出来（收口后不抛错，见 ipc/guard.ts），
   * 界面同样不能按「全是 none」显示，得单独说一句。
   */
  getSettings: () => Promise<Record<string, unknown> | null>
  /**
   * tierRestart：本次保存改了本地档位时的引擎重启结果。档位是**全局段**那一份 `asrLocalModel`
   * （重写第①步起它不在任何一条方案里），所以比的是它换前换后，跟这次编辑的是哪条方案无关；
   * 只改凭据的保存动不到这个值，回 not-needed。
   * busy / failed 时 error 是必须展示给用户的原因——这两种情况下新档位其实还没生效。
   * saveError 非 null 时这次压根没写进磁盘，界面必须留在原状（不许清空 Key 输入框、不许报已保存）。
   * settings 为 null 是更坏的一档：连脱敏视图都没读出来，界面不许据此把密钥状态标成「全是 none」。
   * 密钥字段按「留空＝不改、null＝清除、非空＝替换」处理，返回值同样是脱敏视图。
   * agentApi 回的是「这次保存有没有切本机 agent 入口的开关」，不是端口也不是 token——
   * 那两样绝不跨 IPC（#376）；界面只按它决定多说一句「已打开／已关闭」。
   * agentNote 非 null 时开关切了但门面没按预期起来，这一句必须让用户看见（磁盘上那份已经是对的，
   * 所以它不借 saveError 那条路走）。
   */
  saveSettings: (settings: Record<string, unknown>) => Promise<{
    settings: Record<string, unknown> | null
    tierRestart: 'not-needed' | 'done' | 'busy' | 'failed'
    error: string | null
    saveError: string | null
    agentApi: 'unchanged' | 'on' | 'off'
    agentNote: string | null
  }>
  /**
   * `profileId`＝这一腿正在编辑哪一套方案。表单里 Key 留空时主进程要回落到已保存的那把，
   * 不带这个 id，回落拿到的就是「该档当前默认那条」的 Key——编辑另一套时测出来的
   * 结论属于别的配置，红和绿都骗人。省略＝按该档当前默认那条，与不选方案时同一口径。
   * 只带被测这一档的 id 是三档的回落口径对齐 getTTSConfig 的结果：配音的地址与 Key 留空时
   * 沿用**校对**那套，而真干活时那一步读的是校对的默认那条（getTTSConfig 只挑 tts 一条）。
   * 把三档 id 都发过去反而会出现「自检按 B 家网关绿了、点开始配音却走 A 家」。
   */
  testConnection: (
    kind: 'asr' | 'ai' | 'tts',
    values: ConnectionTestValues,
    profileId?: string
  ) => Promise<TestOutcome>

  /**
   * 三档各自的方案列表（脱敏，密钥只有状态）。
   * null＝连列表都没读出来，界面不许按「一条都没有」显示——那句话会把用户已有的方案说成不存在。
   */
  listProfiles: () => Promise<ProfilesView | null>
  /**
   * 新建一条方案的入参（#222 重写口径）。以前这条通道是三个位置参数，漏改一处调用不会崩、
   * 只会把值静默读错位，所以换成一个对象：主进程只认对象形状，其余（字符串、数组）一律当「没给」。
   */
  createProfile: (
    capability: ProfileCapability,
    input?: ProfileCreatePayload
  ) => Promise<ProfilesResult>
  renameProfile: (
    capability: ProfileCapability,
    profileId: string,
    name: string
  ) => Promise<ProfilesResult>
  /** 删到一条不剩是合法状态：这一档从此是「0 配置」，界面给的是「新建一套」 */
  deleteProfile: (capability: ProfileCapability, profileId: string) => Promise<ProfilesResult>
  /** 换该档当前用的方案，下一次转写/校对/配音取值就走这条，无需重启应用 */
  setDefaultProfile: (capability: ProfileCapability, profileId: string) => Promise<ProfilesResult>

  /**
   * 历史记录（#247）。界面只用 id 找记录：产物在盘上的位置一刻都没跨过这条边界，
   * 连「在文件夹里显示」也是主进程自己解路径。
   */
  listHistory: () => Promise<HistoryListResult>
  /**
   * 那一颗「留住」。第二个参数是这一刻渲染层手上那份稿子正文——记账时它从没落过盘，
   * 只有用户点这一勾才过桥一次（「全文按需」这句承诺的范围就在这一次）。
   * 留住一半也算 ok:false：产物原件被清扫收走时，`error` 是「只能重跑」那句，而稿子已经进盘了。
   */
  keepHistory: (id: string, draftText?: string) => Promise<HistoryResult>
  /** 反悔：只删那几份副本，记录本身留着 */
  dropHistoryCopies: (id: string) => Promise<HistoryResult>
  /** 删一条记录，连它留住的东西一起没 */
  deleteHistoryRecord: (id: string) => Promise<HistoryResult>
  /**
   * 在文件管理器里选中留住的副本。success 只代表「这一条确实有留住的副本、它此刻还在盘上」——
   * shell 那一步没有回执，界面不许把它当「用户已经看见文件夹了」。
   */
  revealHistoryFile: (id: string) => Promise<{ success: boolean; error: string | null }>

  getServiceReady: () => Promise<{
    ready: boolean
    error: string | null
    /** 引擎真的可用；启动流程跑完但失败时为 false */
    asrDone: boolean
    /** asrDone 为 false 时的可读原因，不会因此把开屏页判成致命错误 */
    asrError: string | null
    dictionaryDone: boolean
  }>

  getAppVersion: () => Promise<string>
  /** error 非 null 是「没问到新版本」，此时 latestVersion 是空串、hasUpdate 是 false——界面不许据此说「已是最新」 */
  checkAppUpdate: () => Promise<{
    currentVersion: string
    latestVersion: string
    hasUpdate: boolean
    downloadUrl: string
    /** 官网那页的版本号是发版时手工同步的，可能落后一版；GitHub 发布页作为第二入口留着 */
    releaseUrl: string
    error: string | null
  }>
  /** 本机当前生效的链接解析组件；见 YtDlpLocalSnapshot（version 为 null 是探不出来，不是「没装」） */
  getYtDlpLocal: () => Promise<YtDlpLocalSnapshot>
  checkYtDlpUpdate: () => Promise<{
    ok: boolean
    error: string | null
    local?: {
      version: string | null
      source: 'updated' | 'bundled' | 'system' | 'path'
      bytes: number | null
    }
    remote?: { version: string; bytes: number }
    hasUpdate?: boolean
  }>
  applyYtDlpUpdate: () => Promise<{
    success: boolean
    error?: string
    version?: string
    bytes?: number
    rolledBack?: boolean
    systemSettingsHint?: boolean
  }>
  /** 订阅下载进度，返回取消订阅的函数（与 onTranscriptionProgress 同一写法） */
  onYtDlpProgress: (callback: (data: { received: number; total: number }) => void) => () => void
  openExternal: (url: string) => Promise<{ success: boolean; error?: string }>
  openSystemSettings: () => Promise<{ success: boolean; error?: string }>
  contactDeveloper: () => Promise<{ success: boolean; email: string; error?: string }>
  /**
   * 一键导出诊断包（#358）。不接参数：包里装什么、隐掉什么都由主进程定，
   * 连「存到哪」都是原生面板问用户，渲染层没有插嘴的地方。
   * mailError 与 error 分两槽——包写出来了但邮件没起来时，那句话不能说成「导出失败」。
   */
  exportDiagnostics: () => Promise<{
    success: boolean
    canceled: boolean
    error: string | null
    name?: string
    bytes?: number
    email: string
    mailError: string | null
  }>

  openLogDirectory: () => Promise<{ success: boolean; error?: string }>
  openUserDataDirectory: () => Promise<{ success: boolean; error?: string }>

  /**
   * 订阅主进程崩溃兜底推来的一句话，返回取消订阅的函数（与 onVoiceProgress 同一写法）。
   * 只在渲染进程还活着时触发；界面本身没了，主进程改弹系统对话框。
   */
  onErrorNotice: (callback: (message: string) => void) => () => void

  toggleWindowMaximize: () => Promise<boolean>
  minimizeWindow: () => Promise<boolean>
  closeWindow: () => Promise<boolean>

  log: (entry: Record<string, unknown>) => Promise<void>
}

declare global {
  interface Window {
    electronAPI: ElectronAPI
  }
}
