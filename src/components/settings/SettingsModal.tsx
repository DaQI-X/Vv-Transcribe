/**
 * 设置弹窗组件
 * 提供五个 Tab：
 * - 转写配置（asr）：转写模式（本地/云端）、本地档位、转写语言这三项是本机的全局值；
 *   选「云端优先」才露出「云端转写方案」那一列
 * - 校对配置（ai）：一列「云端校对方案」加本地词典版本与更新——这一档没有全局字段，
 *   服务商／地址／Key／模型四项全在方案里
 * - 配音配置（tts）：先选「云端接口 / 本地配音」这一档（全局字段），本地档给的是「本地模型」一个下拉，
 *   云端档给的是「云端配音方案」那一列（厂商／地址／Key／配音模型四项，1.1.1 多了厂商）——
 *   音色两档都不在这一页，它是「这一批要听哪一个」，入口只有配音页那一格
 * - 主题（theme）、关于与更新（about：版本、按需组件下载）
 * 设置通过 IPC 持久化到 userData/settings.json
 *
 * 保存分两处：三档的凭据都在「新建API接入／编辑API接入」那个弹窗里点「保存」当场写盘，
 * 面板上那几个全局字段（转写的模式、档位、语言，配音的引擎与本地模型——换本地模型时
 * 连磁盘上那份默认音色编号一起归回第一个）
 * 仍只在右下角「保存设置」时落盘，且保存后不关窗，方便紧接着点「测试连接」；
 * 校对一档一个全局字段都没有，所以那一页不给这颗按钮——点它只会报一句「设置已保存」，
 * 而盘上什么都没变。有未保存修改时关闭会先二次确认，切 Tab 不重新拉取磁盘值，避免静默丢掉刚填的内容。
 *
 * 三把 API Key 与其他字段不同：主进程只回状态不回值，所以弹窗里那一格不回显、留空＝不修改、
 * 清除要走「清除已保存的 Key」按钮（跟着弹窗那次保存生效）。
 *
 * 三档的方案列表用的是同一个组件（`ProfileList` + `ProfileDialog`，字段表在 `utils/profileSpec`）：
 * 只有新建 / 编辑 / 删除三颗按钮，「当前使用」是弹窗里那颗勾选，跟着那一次「保存」一起落盘。
 * 「当前使用」与「弹窗正在改的那一套」是两件事——编辑一套没在用的配置不影响正在跑的活。
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import {
  X,
  Sun,
  Moon,
  FolderOpen,
  Plug,
  RotateCcw,
  CircleCheck,
  CircleX,
  TriangleAlert,
  Mail,
  Copy,
  FileDown,
  BookOpen,
} from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import {
  DEFAULT_LOCALE,
  sentenceGap,
  t,
  useI18n,
  useLocaleStore,
  type Locale,
  type MessageKey,
} from '@/i18n'
import { getElectronAPI } from '@/hooks/useElectronAPI'
import { useThemeStore } from '@/stores/useThemeStore'
import { useSettingsModalStore } from '@/stores/useSettingsModalStore'
import { useVoiceStudioStore } from '@/stores/useVoiceStudioStore'
import { useProfileStore } from '@/stores/useProfileStore'
import { ASR_LANGUAGE_OPTIONS } from '@/utils/asrLanguage'
import {
  LOCAL_TTS_DEFAULT_ENGINE,
  LOCAL_TTS_ENGINE_OPTIONS,
  binaryManifestTag,
  engineBinaryRowName,
  hasInAppDownload,
  localTtsEngineCaveat,
  localTtsEngineLabel,
  missingBinaryHint,
  missingModelHint,
  modelPresenceTag,
} from '@/utils/localTtsEngines'
import { ComponentsSection } from '@/components/settings/ComponentsSection'
import { LocalDataSection } from '@/components/settings/LocalDataSection'
import { ProfileList } from '@/components/settings/ProfileList'
import {
  ProfileDialog,
  type DraftSecret,
  type ProfileDraft,
} from '@/components/settings/ProfileDialog'
import {
  PROFILE_CAP_SPEC,
  asrVendorIsAsync,
  asrVendorLabel,
  asrVendorLanguageApplies,
  fieldsOf,
  profileRowTitle,
  savedSecretLabels,
  secretFieldsOf,
  secretLabelOf,
  secretStatusOf,
  titleKeyOf,
  ttsVendorLabel,
  ttsVendorNeedsVoice,
  ttsVendorOf,
  ttsVendorProbeVoice,
  ttsVoiceExample,
} from '@/utils/profileSpec'
import type {
  ProfileCapability,
  ProfileView,
  ProfilesResult,
  ProfilesView,
} from '@/types/settingsProfile'
import { openUserDataDirectory } from '@/utils/userData'
import { settingsTabTitleKey } from '@/utils/settingsTabs'
import { formatBytes } from '@/utils/formatBytes'

/**
 * 面板上那几个全局字段（=主进程 GLOBAL_FLAT_KEYS 那一层）。
 * 第⑧步之后三档的凭据全部住进方案，面板不再持有它们：`getSettings` 那份脱敏视图里的
 * 厂商／地址／Key／模型不是「表单里还没保存的值」，而是「当前使用那一条的读数」，
 * 要显示要改动都从 `profiles` 那一份走，弹窗保存之后也不往这里回填。
 */
interface SettingsValues {
  asrProvider: string
  asrLocalModel: string
  asrLanguage: string
  /**
   * 本地转写引擎那道访问校验（1.1.3 #353）：`require` | `off`。**界面上没有这一格**——它不改转写结果、
   * 也不多发包，用户没有可决定的东西；要调的人手改 `settings.json` 里那一行（生效条件见 README
   * 「本机引擎的访问边界」）。这一项之外，那串凭证本身由主进程每次应用运行随机生成，不落盘也不跨 IPC（同 API Key 那条规矩）。
   */
  asrEngineAuth: string
  /**
   * 本机 agent 入口（#376 的门面 + #375 的 `vv` 命令行）开不开。`on` | `off`，默认关。
   * 1.2.1 #385 起这一格进界面了——它决定的是**一种用法**（让本机另一个进程／AI 客户端来调这个应用），
   * 不是某个技术参数，所以「没有可决定内容的开关不进界面」那条不适用：不放出来，普通用户永远不知道
   * 还可以这样用。这一格只随「包里带了这个客户端」的平台出现：mac 的 `bin/vv` 与 Windows 的
   * `bin/vv.cmd`（#378）；Linux 两支都不交付，所以那里没有格子。点「保存设置」当场起停，不用重启（`settings:save` 在主进程侧拉齐）。
   * 端口与 token 不在这一份里、也绝不进渲染层：界面只负责开关本身。
   */
  agentApi: string
  /**
   * 配音走哪一档，以及本地档用哪一款模型（连同它下面的默认音色编号）。
   * 云端档的四项凭据（厂商／地址／Key／配音模型）不在这里：它们属于某一条方案，见 `PROFILE_CAP_SPEC.tts`。
   * 厂商这一格 1.1.1 起才进方案——它决定这次发的请求长什么样，所以跟地址一样是「这一套是哪家」的一部分，
   * 不是本机偏好；磁盘上没这一项的老方案按 OpenAI 兼容显示，也按 OpenAI 兼容发请求。
   * 音色两档都不再给输入格——1.1.0 起它是「这一批听哪一个」，入口只有配音页那一格；
   * `ttsLocalVoice` 留在这一份里是因为它还是磁盘上的默认值，换本地模型时跟着归回第一个。
   */
  ttsEngine: string
  /** 本地档的引擎 id（白名单在主进程 localTtsEngine；空＝主进程按默认档处理） */
  ttsLocalEngine: string
  /** 本地档的默认音色编号（0-based sid，界面上写「音色 1…」）；条数主进程先按钉死的模型表给，引擎加载后由实报值覆盖 */
  ttsLocalVoice: string
  /**
   * 界面语言（#256）：`'zh'` | `'en'`，磁盘上的真相就在 `settings.json` 这一格。
   * 只改应用自己的文字，不改转写／校对／配音输出的语种（那是 `asrLanguage` 和三档方案的事）。
   * 读不出值或值认不出时按中文渲染，见 `src/i18n` 的 `syncLocaleFromSettings`。
   */
  uiLanguage: string
}

/** 与主进程 connectionTestService 的 TestOutcome 对应 */
interface TestOutcome {
  level: 'pass' | 'warn' | 'fail'
  title: string
  message: string
}

const DEFAULT_VALUES: SettingsValues = {
  asrProvider: 'local',
  asrLocalModel: 'base',
  asrLanguage: 'zh',
  asrEngineAuth: 'require',
  agentApi: 'off',
  ttsEngine: 'cloud',
  ttsLocalEngine: '',
  ttsLocalVoice: '',
  uiLanguage: DEFAULT_LOCALE,
}

/**
 * 全局段那几个字段：表单开合时按这份名单从脱敏视图里回填（保存发的是整份 `values`，见 handleSave）。
 * 它比屏幕上摊开的那几格多几项：`ttsLocalVoice` 在 1.1.0 之后没有对应的格子（音色是「这一批听哪一个」，
 * 入口只剩配音页），但换本地模型时仍要把它归回第一个——磁盘上那份默认编号得跟着档位走，配音页起手读的就是它。
 * `asrEngineAuth` 也没有格子（#353：这一项不值得让用户做一次决定）。`agentApi` 从 #385 起有格子，
 * 但只在带 `vv` 客户端的平台出现（`hasAgentEntry` 判 darwin 与 win32；Linux 仍在打包目标里，
 * 只是 electron-builder.cjs 那两个 extraResources 分支不给它，所以它在 Linux 上退回「没有格子那一项」）。
 * 没有格子的键**照样都得留在这份名单里**：保存发的是整份 `values`，没回填的键会带着 `DEFAULT_VALUES`
 * 那个值一起发出去，于是每一次界面保存都会把磁盘上排查时手改进去的那个 `off` 抹掉——那是「配了但没生效」的
 * 反面，改了却不留。`agentApi` 被这样抹掉的代价更大一点：没有那一格的平台上，磁盘手改的 `on` 会被一次无关的保存
 * 盖回 `off`，于是那台机器上的门面永远起不来，而这件事没有任何人会来报告。
 */
const GLOBAL_VALUE_KEYS: (keyof SettingsValues)[] = [
  'asrProvider',
  'asrLocalModel',
  'asrLanguage',
  'asrEngineAuth',
  'agentApi',
  'ttsEngine',
  'ttsLocalEngine',
  'ttsLocalVoice',
  // 这一格只在「外观」那页出现，但必须在这份名单里：在别的 Tab 点保存时，`values` 发的是整份，
  // 没回填的键会带着默认值一起出去——那等于「在转写页改个档位，把界面语言悄悄改回中文」
  'uiLanguage',
]

/** 本机 agent 入口那一格的两条选择。值只有这两个，别的（手改拼错的）主进程一律当关 */
const AGENT_API_OPTIONS: { value: string; labelKey: MessageKey }[] = [
  { value: 'off', labelKey: 'settings.agent.off' },
  { value: 'on', labelKey: 'settings.agent.on' },
]

/**
 * 本地引擎的 Whisper 档位。数字与错字样本都是本机实测（10 核 M 系、105.59 秒中文素材，每档预热 1 次后计时 3 次）：
 * base 单发 9.1–16.5 秒（折合转一分钟约 5–9 秒）；small 26.6–30.3 秒（约 15–17 秒），
 * 按中位数 small 是 base 的 2.83 倍。文本上 base 把「英雄觉醒在即」听成「英雄绝性在急」
 * （20 秒切片那次是「英雄决性在急」），small 两处都听对——改意思的同音错字就是把档位交给用户的理由。
 *
 * 这里**不写权重体积**（早先那两位「138MB／461MB」是引擎自己按 `model.bin` 的 MiB 数的，与界面那把尺不同）：
 * 提示语要的数由 `asr:localModelUsage` 带下来，与「按需组件」那两行同源，见 `localModelTierHint`。
 */
const LOCAL_MODEL_OPTIONS: { value: string; labelKey: MessageKey }[] = [
  { value: 'base', labelKey: 'settings.asr.tierFastOption' },
  { value: 'small', labelKey: 'settings.asr.tierSmallOption' },
]

/** 跨 IPC 的权重占用形状，与 electron/preload/index.d.ts 的同名类型对齐（渲染层自己声明是本仓惯例） */
interface LocalModelUsage {
  tiers: { tier: string; cached: boolean; bytes: number; downloadBytes: number | null }[]
  totalBytes: number
  error: string | null
}

/** 占用那一行叫档位用的是听感名字，不重抄下拉里那句「（base 档）」：一行里出现两套名字读起来像两张表拼的 */
const LOCAL_MODEL_USAGE_NAMES: Record<string, MessageKey> = {
  base: 'settings.asr.tierFastName',
  small: 'settings.asr.tierSmallName',
}

/**
 * 把主进程那次测量念成一句话。三种「没有数」分开说：还没读到、读不出来、确实没下过。
 * 前两种要是念成第三种，用户会以为本机从没本地转写过，接着去删一个里面真有东西的目录。
 */
function describeLocalModelUsage(usage: LocalModelUsage | null): string {
  if (!usage) return t('settings.asr.usageReading')
  if (usage.error) return t('settings.asr.usageError', { error: usage.error })
  if (!usage.tiers.some((row) => row.cached)) return t('settings.asr.usageNone')
  const parts = usage.tiers.map((row) => {
    const nameKey = LOCAL_MODEL_USAGE_NAMES[row.tier]
    const name = nameKey ? t(nameKey) : row.tier
    return row.cached
      ? t('settings.asr.usageCached', { name, bytes: formatBytes(row.bytes) })
      : t('settings.asr.usageMissing', { name })
  })
  const tierSum = usage.tiers.reduce((sum, row) => sum + row.bytes, 0)
  // 合计比两档相加小，只可能是两档共用同一枚权重（真身只有一个）。不说明这句就像个算错的数
  const sharedNote = usage.totalBytes < tierSum ? t('settings.asr.usageShared') : ''
  return t('settings.asr.usageTotal', {
    parts: parts.join(' · '),
    bytes: formatBytes(usage.totalBytes),
    shared: sharedNote,
  })
}

/**
 * 档位下拉下面那句选择依据（#438）：体积只能取自 `asr:localModelUsage` 带下来的那份表内字节数。
 * 原先这里手抄了「约 138MB／461MB」，而同屏的组件行报的是 147.9MB／486.2MB——同一份东西两个数，
 * 用户会挑一个不信。表里没这一档、或那次测量还没回来时，这一句整段不提体积，而不是退回抄来的数。
 */
function localModelTierHint(tier: string, usage: LocalModelUsage | null): string {
  const bytes = usage?.tiers.find((row) => row.tier === tier)?.downloadBytes ?? null
  const size = bytes ? t('settings.asr.sizeApprox', { bytes: formatBytes(bytes) }) : ''
  return tier === 'small'
    ? t('settings.asr.tierHintSmall', {
        cost: size ? t('settings.asr.tierCostDownload', { size }) : '',
      })
    : t('settings.asr.tierHintFast', {
        weight: size ? t('settings.asr.tierWeightSize', { size }) : '',
      })
}

/** 只是给关于页显示和「复制」用；真正拼 mailto 的是主进程 app:contactDeveloper，改地址要同步改那边 */
const CONTACT_EMAIL = 'hi@vvscribe.com'

/** 使用文档在官网（vvscribe.com/docs），应用里不抄一份内容——抄了就会和线上那份过期不一致 */
const DOCS_URL = 'https://vvscribe.com/docs'
/** 锚点跟的是官网文档页那一节的 id（docs.vue 里 sections 表第 10 项），那边改 id 这里要跟着改 */
const DOCS_CLI_URL = `${DOCS_URL}#cli`

/** Tab 标题读的是 `utils/settingsTabs` 那一份（与 header 齿轮下拉同源），语言在渲染时取 */

interface UpdateInfo {
  currentVersion: string
  latestVersion: string
  hasUpdate: boolean
  downloadUrl: string
  /** GitHub 发布页：官网页面上的版本号是发版时手工同步的，可能落后一版，这条是兜底入口 */
  releaseUrl: string
  /** 问不出新版本时的原话；null＝这次真的问到了。不读它就会把「查不到」演成「已是最新版」 */
  error: string | null
}

/** 链接解析组件（yt-dlp）的本机状态；version 为 null 是「那个二进制跑不起来或读不出版本」，不是「没装」 */
interface YtDlpLocal {
  version: string | null
  source: 'updated' | 'bundled' | 'system' | 'path'
  bytes: number | null
}

/** 探测要 spawn 一次组件进程，这条路是会失败的，所以快照包了一层信封（见 ipc/updateHandlers.ts） */
interface YtDlpLocalSnapshot {
  info: YtDlpLocal | null
  error: string | null
}

interface YtDlpCheckResult {
  ok: boolean
  error: string | null
  local?: YtDlpLocal
  remote?: { version: string; bytes: number }
  hasUpdate?: boolean
}

const YTDLP_SOURCE_LABEL: Record<YtDlpLocal['source'], MessageKey> = {
  updated: 'settings.ytdlp.sourceUpdated',
  bundled: 'settings.ytdlp.sourceBundled',
  system: 'settings.ytdlp.sourceSystem',
  path: 'settings.ytdlp.sourcePath',
}

interface SettingsModalProps {
  tab: string | null
  onClose: () => void
}

const RESULT_ICON = { pass: CircleCheck, warn: TriangleAlert, fail: CircleX } as const

function TestResultView({ result }: { result: TestOutcome }) {
  const Icon = RESULT_ICON[result.level]
  const boxRef = useRef<HTMLDivElement>(null)

  // 「配置自检」在弹窗最底部，结论卡片渲染时往往在滚动区之外，看不到等于白测
  useEffect(() => {
    boxRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [])

  return (
    <div ref={boxRef} className={`settings-test-result settings-test-result--${result.level}`}>
      <Icon size={14} className="settings-test-result__icon" />
      <div>
        <div className="settings-test-result__title">{result.title}</div>
        <div className="settings-test-result__message">{result.message}</div>
      </div>
    </div>
  )
}

/** 界面语言那两枚选择（#256）。语言名两边都写原生名，不译成「Chinese」——找不到自己那一项比不译更糟 */
const LANGUAGE_OPTIONS: { value: Locale; labelKey: MessageKey }[] = [
  { value: 'zh', labelKey: 'settings.language.zh' },
  { value: 'en', labelKey: 'settings.language.en' },
]

function ThemeSettings({
  theme,
  onChange,
  language,
  onLanguageChange,
}: {
  theme: string
  onChange: (theme: string) => void
  language: Locale
  onLanguageChange: (language: Locale) => void
}) {
  const { t } = useI18n()
  return (
    <>
      <div className="settings-form-group">
        <label className="settings-form-label">{t('settings.theme.mode')}</label>
        <div className="theme-selector">
          <button
            className={`theme-option ${theme === 'light' ? 'theme-option--active' : ''}`}
            onClick={() => onChange('light')}
          >
            <Sun size={20} />
            <span>{t('settings.theme.light')}</span>
          </button>
          <button
            className={`theme-option ${theme === 'dark' ? 'theme-option--active' : ''}`}
            onClick={() => onChange('dark')}
          >
            <Moon size={20} />
            <span>{t('settings.theme.dark')}</span>
          </button>
        </div>
        <span className="settings-form-hint">{t('settings.theme.hint')}</span>
      </div>
      <div className="settings-form-group">
        <label className="settings-form-label">{t('settings.language.label')}</label>
        <div className="theme-selector">
          {LANGUAGE_OPTIONS.map((option) => (
            <button
              key={option.value}
              className={`theme-option ${language === option.value ? 'theme-option--active' : ''}`}
              onClick={() => onLanguageChange(option.value)}
            >
              <span>{t(option.labelKey)}</span>
            </button>
          ))}
        </div>
        <span className="settings-form-hint">{t('settings.language.hint')}</span>
      </div>
    </>
  )
}

export function SettingsModal({ tab, onClose }: SettingsModalProps) {
  const [values, setValues] = useState<SettingsValues>(DEFAULT_VALUES)
  /** 最近一次「磁盘上的值」快照，用来判断有没有未保存的修改 */
  const [snapshot, setSnapshot] = useState(() => JSON.stringify(DEFAULT_VALUES))
  const [hydrated, setHydrated] = useState(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)
  const [saving, setSaving] = useState(false)
  const [dictVersion, setDictVersion] = useState('')
  const [dictUpdating, setDictUpdating] = useState(false)
  const [themeValue, setThemeValue] = useState<string>('light')
  const [appVersion, setAppVersion] = useState('')
  const [checking, setChecking] = useState(false)
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null)
  const [testingKind, setTestingKind] = useState<'asr' | 'ai' | 'tts' | null>(null)
  const [testResults, setTestResults] = useState<{
    asr?: TestOutcome
    ai?: TestOutcome
    tts?: TestOutcome
  }>({})
  /** 这台机器能不能用系统密钥库：只有这一件是面板级的，三把 Key 的状态各自挂在列表那一行上 */
  const [encryptable, setEncryptable] = useState(true)
  /**
   * 三档的方案列表。null＝这次连列表都没读出来——`ProfileList` 会说明「读不出来」并收起三个动作，
   * 不许按「用户一套都没建过」渲染（磁盘上那几条并没有消失）。
   */
  const [profiles, setProfiles] = useState<ProfilesView | null>(null)
  /** 一次方案增删改在路上：连点会把两次结构改动叠在同一份配置上，第二次读到的还是第一次之前的磁盘 */
  const [profileBusy, setProfileBusy] = useState(false)
  /**
   * 「新建API接入／编辑API接入」弹窗里那份草稿（三档共用，同一时刻只开一个），null＝弹窗收着。
   *
   * 草稿**不进 `values`**：那几格由弹窗自己那颗「保存」当场写盘，右下角「保存设置」碰不到它们。
   * 共用一份表单就会出现两种错账——用户在弹窗里存好了，外面那句「有改动没保存」还挂着；
   * 点「取消」要收回那几格，只能整份重拍 snapshot，把全局段里刚改还没存的那几处一起算成已保存
   * （静默丢改动）。
   */
  const [profileDraft, setProfileDraft] = useState<ProfileDraft | null>(null)
  /** 弹窗那颗「保存」在路上：连点会先建两条同样的方案，编辑那半也会把同一份补丁写两遍 */
  const [draftSaving, setDraftSaving] = useState(false)
  /**
   * 磁盘上「当前使用」那一条方案（按档问，没有就是 null）。
   * 面板上的「测试连接」测的是它：凭据住在弹窗里，弹窗收着的时候屏幕上根本没有别的凭据可读，
   * 而真转写／校对／配音取值的也是这一条——测别的套等于给用户一张救不了命的合格证。
   */
  const currentRow = (cap: ProfileCapability): ProfileView | null =>
    profiles?.profiles[cap].find(
      (profile) => profile.id === (profiles?.defaultProfileId[cap] ?? '')
    ) ?? null
  /**
   * 自检按不动时那句「为什么」，三档共用同一个判断。
   *
   * 「列表没读出来」和「一条都没建」「建了但没选谁在干活」是三件事：前一句的出路是重开窗口，
   * 后两句的出路是点这一栏里某一行。混着说会让人去翻一个屏幕上根本没有的行。
   */
  const testBlockedHint = (cap: ProfileCapability): string =>
    !profiles
      ? t('settings.test.blockedListMissing')
      : profiles.profiles[cap].length === 0
        ? t('settings.test.blockedNoProfile')
        : t('settings.test.blockedNoCurrent')
  const [restarting, setRestarting] = useState(false)
  const [restartingVoice, setRestartingVoice] = useState(false)
  /**
   * 本地 Whisper 权重各占多少盘（#421）。null＝这一页还没读到；`error` 非空时那一句直接把原因念出来，
   * 不回落成「还没下载」——缓存那一层读不出来（权限、外接卷没挂）跟真的一颗权重都没有，是两件事。
   */
  const [localModelUsage, setLocalModelUsage] = useState<LocalModelUsage | null>(null)
  /** 重启过引擎就再量一遍：首启那一次下载正是「重启」期间发生的，不重读那一行会一直停在「未下载」 */
  const [modelUsageTick, setModelUsageTick] = useState(0)
  const [ytDlpLocal, setYtDlpLocal] = useState<YtDlpLocalSnapshot | null>(null)
  const [ytDlpRemote, setYtDlpRemote] = useState<YtDlpCheckResult['remote'] | null>(null)
  const [ytDlpHasUpdate, setYtDlpHasUpdate] = useState(false)
  const [ytDlpChecking, setYtDlpChecking] = useState(false)
  const [ytDlpApplying, setYtDlpApplying] = useState(false)
  const [ytDlpProgress, setYtDlpProgress] = useState<{ received: number; total: number } | null>(
    null
  )
  /**
   * 「按需组件」那一栏的重读开关（#416）。「本机数据与缓存」把组件那一项清完之后，
   * 上面那五行还停在删除前的状态——不重挂一次就等于在屏幕上继续报「已安装」。
   * 换 key 是最省事的那条路：那一栏本来就是挂载时自己读盘（无 props），重挂等于重新对账。
   */
  const [componentsKey, setComponentsKey] = useState(0)
  /** 导出诊断包（#358）在跑的那一会儿：中间要弹一次原生保存面板，重复点会叠出第二扇 */
  const [diagnosticsBusy, setDiagnosticsBusy] = useState(false)
  const api = getElectronAPI()
  /**
   * 平台读的是 preload 带出来的那一份，不嗅 userAgent（同一类误判在开屏页上已经赔过一次）。
   * 「本机 agent 入口」那一格按「这个包的里有没有客户端」出现：mac 随包发 `bin/vv`，
   * Windows 随包发 `bin/vv.cmd`（#378，都在 electron-builder.cjs 的 extraResources 里按平台分支）；
   * Linux 两支都没有，在那里摆这一格就是许一个装不出来的承诺。
   */
  const hasAgentEntry = api?.platform === 'darwin' || api?.platform === 'win32'
  const { theme, setTheme } = useThemeStore()
  /** 弹窗里的静态文案全走这份账（#256）：订阅语言，点保存换语言时这一片会重画 */
  const { t } = useI18n()
  const tabTitleKey = settingsTabTitleKey(tab ?? '')

  // 主题只在点保存后才落到 store，所以「改了没存」拿 store 当前值和表单值比。
  // 弹窗里那份草稿不参与：它由自己那颗「保存」当场写盘，右下角碰不到——关设置窗口丢掉的
  // 是一份本来就没落盘的东西，不是「还没保存的配置」
  /**
   * 外观页上有两样东西，归属不同：主题在 store 里（没点保存不算），界面语言在 `values` 里
   * （跟着那次「保存设置」落盘）。所以这一页的脏判断要把两边都算上——只比主题的话，
   * 换了语言没保存就关窗，那句「有未保存的修改」不会出现，改动静默丢掉。
   */
  const valuesDirty = JSON.stringify(values) !== snapshot
  const isDirty = tab === 'theme' ? themeValue !== theme || valuesDirty : valuesDirty

  /**
   * 这次保存会不会重启本地引擎。档位变了必重启，而重启要等 PyInstaller 起进程 + /health 应答
   * （本机实测从点保存到出提示约 9 秒），按钮不说清这 9 秒在干什么，看着就像界面卡死。
   */
  const restartsEngine = (() => {
    try {
      return JSON.parse(snapshot).asrLocalModel !== values.asrLocalModel
    } catch {
      return false
    }
  })()

  /** 改过哪一组就作废那一组的测试结论：留着上一次填法测出来的绿色会误导 */
  const invalidateTest = (kind: 'asr' | 'ai' | 'tts') => {
    setTestResults((prev) => (prev[kind] === undefined ? prev : { ...prev, [kind]: undefined }))
  }

  /**
   * 面板上只剩两组全局字段（转写的模式／档位／语言，配音的引擎／本地模型），
   * 校对一档一个都没有，所以前缀只需要分这两家。
   */
  const updateField = (field: keyof SettingsValues, value: string) => {
    setValues((prev) => ({ ...prev, [field]: value }))
    invalidateTest(field.startsWith('tts') ? 'tts' : 'asr')
  }

  /**
   * 列表读回来之后要刷的两样：列表本身，和三个页面上那条「方案」下拉。
   * 密文那几格的状态不在这里对齐——它们跟着列表里那一行（`profile.keyStatus` / `secretStatus`），
   * 弹窗开给哪一条就显那一条的，面板上从此没有「正在编辑的那条」这个概念了。
   */
  const applyProfiles = (view: ProfilesView) => {
    setProfiles(view)
    // 同一份列表还要推给三个页面的那条下拉（转写首页 / 校对着 / 字幕配音）：
    // 在设置里新建或删掉一套之后，回去的那一页不能还拿着开设置时读到的旧清单。
    useProfileStore.getState().applyView(view)
  }

  /**
   * 配音那一档的方案刚落盘，替配音页补读一次设置。
   * 那页抬头「配音引擎：云端接口 · 模型 X」、云端那一格下拉里显示的行名、以及音色格的 placeholder
   * 读的是主进程按「当前使用」那条方案解析出来的 `ttsModel` 与根上的 `ttsVoice`，
   * 而弹窗与删除只把**方案列表**推回了界面。
   * 不补这一次就出现「盘上已改成 tts-2、回配音页还写着 tts-1」——同一个动作在两个地方两种话。
   * 和 `handleSave` 里那句是同一个道理：那处改的是全局段档位，这处改的是方案里的凭据。
   */
  const refreshVoicePage = (cap: ProfileCapability) => {
    if (cap === 'tts') void useVoiceStudioStore.getState().loadConfig()
  }

  /**
   * 结构改动（弹窗那次「保存」与列表的「删除」）共用的走法：读 {profiles, error} 信封、
   * 把磁盘此刻的样子落回界面、失败一律 toast。回 null＝这次没写进磁盘，
   * 调用方靠它决定弹窗留不留、气泡确认框收不收起——没成功就关掉，用户刚填的那几个字就丢了。
   */
  const runProfileAction = async (
    run: () => Promise<ProfilesResult>
  ): Promise<ProfilesView | null> => {
    if (!api || profileBusy) return null
    setProfileBusy(true)
    try {
      const result = await run()
      if (result?.profiles) applyProfiles(result.profiles)
      if (result?.error) {
        toast.error(result.error, 9000)
        return null
      }
      // error 为 null 却没有列表，只剩「IPC 传输本身挂了」这一种：同样算没改成，别报成功
      if (!result?.profiles) {
        toast.error(t('settings.toast.opUnconfirmed'), 9000)
        return null
      }
      return result.profiles
    } catch {
      toast.error(t('settings.toast.opUnconfirmed'), 9000)
      return null
    } finally {
      setProfileBusy(false)
    }
  }

  /**
   * 弹窗草稿里那几格密文的起手状态。
   *
   * 新建一律 `none`：密钥从不过 IPC，而且新的一条还没拿到任何密钥，挂着「已保存」那个标记
   * 说的就是别的那一套。编辑照磁盘上这一条的读数（`secretStatusOf` 认得「这是第几把」，
   * 讯飞那档有两把）——它决定格子里那句灰字说「留空＝不改」还是「这一套还没有 Key」。
   */
  const draftSecretsOf = (cap: ProfileCapability, profile?: ProfileView) => {
    const secrets: Record<string, DraftSecret> = {}
    for (const key of secretFieldsOf(cap)) {
      secrets[key] = {
        value: '',
        status: profile ? secretStatusOf(cap, profile, key) : 'none',
        cleared: false,
      }
    }
    return secrets
  }

  /**
   * 「新建API接入」＝弹出那几格（#222 重写第⑥步做在转写上，第⑧步三档共用）。这一步**一个字节都不写磁盘**。
   *
   * 以前这颗按钮当场就建一条，用户点完才第一次看见输入框：想改就得改一条已经存在的方案，
   * 点错了还多出一条没人要的。
   * 地址与模型从「列表上此刻在用的那一条」抄过来作起手——同一家网关换个模型是最常见的第二次配置，
   * 不用重打一遍地址；这一档没有「当前使用」那条时抄列表第一条（行上就写着它，抄得不算突然）。
   * 密文那几格不跟着抄：密钥属于那一家，悄悄搬到另一套里，下一次干活按谁计价就没人说得清了。
   */
  const openNewDialog = (cap: ProfileCapability) => {
    const source = currentRow(cap) ?? profiles?.profiles[cap][0]
    setProfileDraft({
      capability: cap,
      mode: 'new',
      profileId: '',
      fields: fieldsOf(cap, source?.values ?? {}),
      secrets: draftSecretsOf(cap),
      // 这一档现在没有「当前使用」那一条（一条都没建过，或上一条刚被删掉）时，建出来这套默认就该勾上，
      // 否则用户还得再进去翻一次开关才能开工；本来就有在用的那条时不顶掉它
      isCurrent: !(profiles?.defaultProfileId[cap] ?? ''),
    })
    invalidateTest(cap)
  }

  /** 某一行的「编辑」＝为那一条开弹窗：草稿照磁盘上这一条的字段起手，密文一样不回显 */
  const openEditDialog = (cap: ProfileCapability, profileId: string) => {
    const profile = profiles?.profiles[cap].find((item) => item.id === profileId)
    // 方案不在列表里＝列表刚被别处改掉，不能拿旧数据开一份要写盘的草稿
    if (!profile) {
      toast.error(t('settings.toast.rowGone'), 9000)
      return
    }
    setProfileDraft({
      capability: cap,
      mode: 'edit',
      profileId: profile.id,
      fields: fieldsOf(cap, profile.values),
      secrets: draftSecretsOf(cap, profile),
      isCurrent: profile.id === (profiles?.defaultProfileId[cap] ?? ''),
    })
    invalidateTest(cap)
  }

  /**
   * 弹窗的「取消」／右上角 X／Esc：草稿整个丢掉。
   * 磁盘没动、`values` 也没动——那几格从没进过表单，所以不存在「要收回哪几个字」的问题，
   * 更不用重拍 snapshot（把全局段里还没保存的改动一起洗成「已保存」的那种错账就是这么来的）。
   */
  const closeDialog = () => setProfileDraft(null)

  /**
   * 档位下拉（转写模式／配音引擎）除了改值，还要把这一档的弹窗一起收掉：
   * 方案列表只在走云端时出现，留着一份看不见的新建草稿，切回云端时它当着用户的面重新弹出来——
   * 那已经不是他要填的东西了。
   */
  const closeDraftOf = (cap: ProfileCapability) => {
    setProfileDraft((prev) => (prev && prev.capability === cap ? null : prev))
  }

  const handleAsrProviderChange = (provider: string) => {
    updateField('asrProvider', provider)
    if (provider !== 'cloud') closeDraftOf('asr')
  }

  const handleTtsEngineChange = (engine: string) => {
    updateField('ttsEngine', engine)
    if (engine !== 'cloud') closeDraftOf('tts')
  }

  /** 弹窗里改一格（服务商那格连带填的地址／模型由 `ProfileDialog` 按字段表发） */
  const setDraftField = (key: string, value: string) =>
    setProfileDraft((prev) => (prev ? { ...prev, fields: { ...prev.fields, [key]: value } } : prev))

  /** 在某一格密文框里打字＝要替换这一把，之前对**这一格**点的「清除」作废（另一格不动） */
  const setDraftSecret = (key: string, value: string) =>
    setProfileDraft((prev) => {
      if (!prev) return prev
      const current = prev.secrets[key] ?? { value: '', status: 'none', cleared: false }
      return {
        ...prev,
        secrets: { ...prev.secrets, [key]: { ...current, value, cleared: value ? false : current.cleared } },
      }
    })

  const clearDraftSecret = (key: string) =>
    setProfileDraft((prev) => {
      if (!prev) return prev
      const current = prev.secrets[key] ?? { value: '', status: 'none', cleared: false }
      return { ...prev, secrets: { ...prev.secrets, [key]: { ...current, value: '', cleared: true } } }
    })

  const setDraftCurrent = (isCurrent: boolean) =>
    setProfileDraft((prev) => (prev ? { ...prev, isCurrent } : prev))

  /**
   * 弹窗底部那颗「保存」：**当场写盘**（用户拍板的口径，第⑥步）。
   *
   * 新建走 `createProfile`，`fromProfileId: ''` 是主进程那侧「一条全空白」的暗号——凭据全部以弹窗里
   * 那几格为准，一家网关的 API Key 不会跟着搬过来（密钥属于那一家，悄悄复制到另一套里，
   * 下一次干活按谁计价就没人说得清了）。编辑走 `settings:save`，补丁里只带这一档那几格和指针，
   * 全局段与另两档一个字节都不动：界面没有「改一条已有方案」的专用通道，凭据的写入本来就是 save 那条路。
   */
  const commitDialog = async () => {
    if (!api || !profileDraft || profileBusy || draftSaving) return
    const draft = profileDraft
    const cap = draft.capability
    const spec = PROFILE_CAP_SPEC[cap]
    // 密文那几格各按各的三态走（留空＝不改、点了「清除」＝抹掉、有字＝替换），
    // 所以先把这一档有哪几把、每把此刻是什么状态摊平，下面新建与编辑两条路都读它
    const secretKeys = secretFieldsOf(cap)
    const typed: Record<string, string> = {}
    const cleared: string[] = []
    for (const key of secretKeys) {
      const value = (draft.secrets[key]?.value ?? '').trim()
      if (value) typed[key] = value
      else if (draft.secrets[key]?.cleared) cleared.push(key)
    }
    const label = (keys: string[]) => keys.map((key) => secretLabelOf(cap, key)).join(t('ui.join.dun'))
    setDraftSaving(true)
    try {
      if (draft.mode === 'new') {
        const before = new Set((profiles?.profiles[cap] ?? []).map((profile) => profile.id))
        const wasEmpty = before.size === 0
        const view = await runProfileAction(() =>
          api.createProfile(cap, {
            fromProfileId: '',
            // 没填的那几把发空串：主进程那侧「空＝这一条不带这把密文」，与 1.1.1 只有一把时同口径
            values: { ...draft.fields, ...Object.fromEntries(secretKeys.map((key) => [key, typed[key] ?? ''])) },
            setDefault: draft.isCurrent,
          })
        )
        if (!view) return
        refreshVoicePage(cap)
        const created = view.profiles[cap].find((profile) => !before.has(profile.id))
        if (!created) {
          toast.error(t('settings.toast.createUnconfirmed'), 12000)
          return
        }
        // 念的是磁盘上真存了哪几把（`savedSecretLabels` 按状态筛），不是「用户填了几格」：
        // 密钥库不可用时那把其实是以明文落的，说「存好了」也不算错，但一律说「API Key」
        // 对只存了 APISecret 的那一条就是错话
        const savedLabels = savedSecretLabels(cap, created)
        const createdKeyNote = savedLabels.length
          ? t('settings.toast.keysSaved', { keys: savedLabels.join(t('ui.join.dun')) })
          : ''
        const createdTitle = profileRowTitle(cap, created)
        const currentNote =
          created.id === view.defaultProfileId[cap]
            ? t('settings.toast.nowCurrent', { activity: spec.activity })
            : t('settings.toast.keepPrevious')
        toast.success(
          wasEmpty
            ? t('settings.toast.createdWhenEmpty', {
                listLabel: spec.listLabel,
                row: createdTitle,
                keyNote: createdKeyNote,
              })
            : t('settings.toast.created', {
                row: createdTitle,
                keyNote: createdKeyNote,
                currentNote,
              }),
          6000
        )
        closeDialog()
        return
      }

      const onDisk = profiles?.defaultProfileId[cap] ?? ''
      const patch: Record<string, unknown> = {
        profileIds: { [cap]: draft.profileId },
        ...draft.fields,
      }
      // 密文那几格三态：留空＝不改（整个键不发）、点了「清除」＝null、有字＝替换
      for (const [key, value] of Object.entries(typed)) patch[key] = value
      for (const key of cleared) patch[key] = null
      // 指针只在用户真翻过那颗勾选时才发：没翻过就不带这个键，主进程那边「缺席＝不挪」。
      // 照当前值发下去，用户只是进来改个模型名，出去之后这一档却被拦下说「没有当前使用的方案」
      const pointerChanged = draft.isCurrent !== (draft.profileId === onDisk)
      if (pointerChanged)
        patch.defaultProfileIds = { [cap]: draft.isCurrent ? draft.profileId : '' }
      const result = await api.saveSettings(patch)
      // 没写进磁盘就到此为止：弹窗留着、里面那几个字留着，用户修好磁盘空间或权限可以直接再点一次
      if (result?.saveError) {
        toast.error(result.saveError, 15000, {
          label: t('settings.action.openDataDir'),
          onClick: handleOpenUserDataDirectory,
        })
        return
      }
      const fresh = await api.listProfiles().catch(() => null)
      const row = fresh?.profiles[cap].find((profile) => profile.id === draft.profileId)
      if (fresh) applyProfiles(fresh)
      refreshVoicePage(cap)
      const typedKeys = Object.keys(typed)
      const keyNote =
        (typedKeys.length ? t('settings.toast.newKeys', { keys: label(typedKeys) }) : '') +
        (cleared.length ? t('settings.toast.clearedKeys', { keys: label(cleared) }) : '')
      const pointerNote = pointerChanged
        ? draft.isCurrent
          ? t('settings.toast.pointerOn', { activity: spec.activity })
          : t('settings.toast.pointerOff', { activity: spec.activity })
        : ''
      const staleNote = fresh
        ? ''
        : t('settings.toast.listStale')
      // 这一句要说的是列表上那一行显示的东西：行标题是模型名优先（讯飞那档没有模型格，改取 AppID），
      // 方案名建那条时按当时的标题落定、之后不跟着改（弹窗里没有改名格），照 `name` 念就成了
      // 「已存好「whisper-large-v3」」、而行上写着刚改的模型名——用户会以为存错了地方。
      // 列表这次没刷新出来（`row` 为空）时只能念弹窗里那几格，所以取哪一格也得按同一张表问
      const rowTitle = profileRowTitle(
        cap,
        row,
        draft.fields[titleKeyOf(cap, draft.fields)] || t('settings.profile.unnamed')
      )
      toast.success(
        t('settings.toast.savedProfile', { row: rowTitle, keyNote, pointerNote, staleNote }),
        6000
      )
      closeDialog()
    } catch {
      toast.error(t('settings.toast.saveUnconfirmed'), 9000)
    } finally {
      setDraftSaving(false)
    }
  }

  const handleDeleteProfile = async (
    cap: ProfileCapability,
    profileId: string
  ): Promise<boolean> => {
    if (!api) return false
    const deleted = profiles?.profiles[cap].find((profile) => profile.id === profileId)
    const deletedName = profileRowTitle(cap, deleted, t('settings.profile.unnamed'))
    // 「含它保存的 API Key」要说得有条件：这一套没填过密文时（自建网关、或只填了地址的草稿），
    // 括号里那句就是凭空多出来的恐吓，用户会以为删掉了一把还在别处用的密钥。
    // 存了哪几把按磁盘上的状态念（讯飞那档可能是两把），一律说「API Key」对只有 APISecret 的那条是错话
    const savedLabels = savedSecretLabels(cap, deleted)
    const keyTail = savedLabels.length
      ? t('settings.toast.keysIncluded', { keys: savedLabels.join(t('ui.join.dun')) })
      : ''
    const view = await runProfileAction(() => api.deleteProfile(cap, profileId))
    if (!view) return false
    refreshVoicePage(cap)
    const spec = PROFILE_CAP_SPEC[cap]
    // 面板上没有表单了（凭据住进弹窗），所以这里要说的是「谁还在干活」，
    // 而不是「正在编辑哪一套」——这时屏幕上根本没有正在编辑的东西。
    // 删到一条不剩说在最前：这一档指针为空时走的是「没有当前使用」那一句，
    // 照那个顺序说就成了「列表照旧」——而列表刚刚空了
    let tail: string
    if (view.profiles[cap].length === 0)
      tail = t('settings.toast.deletedLast', { activity: spec.activity })
    else {
      const current = view.profiles[cap].find(
        (profile) => profile.id === view.defaultProfileId[cap]
      )
      tail = current
        ? t('settings.toast.deletedKeepsCurrent', { row: profileRowTitle(cap, current) })
        : t('settings.toast.deletedNoCurrent', { activity: spec.activity })
    }
    toast.success(t('settings.toast.deleted', { row: deletedName, keyTail, tail }), 6000)
    return true
  }

  const loadDictVersion = useCallback(async () => {
    if (!api) return
    try {
      const version = await api.getDictionaryVersion()
      setDictVersion(version)
    } catch {
      /* ignore */
    }
  }, [api])

  // 表单值只在窗口打开后拉一次磁盘值；切 Tab 再拉会把用户刚填没存的内容静默冲掉
  useEffect(() => {
    if (!tab) {
      setHydrated(false)
      setConfirmDiscard(false)
      setTestResults({})
      // 关窗就把方案列表一起收掉：下次打开要按磁盘上那一刻的样子重新认一遍有哪几条，
      // 留着旧列表会让弹窗的「保存」带着一条已经不存在的 id 去写盘
      setProfiles(null)
      // 弹窗里那份草稿也一起收掉：窗口开着的时候还没落盘的东西不该跨开关窗活下来，
      // 否则下一次打开先跳出一句「有未保存的修改」，而用户根本不记得它
      setProfileDraft(null)
      return
    }
    if (hydrated || !api) return
    ;(async () => {
      let loaded: SettingsValues = DEFAULT_VALUES
      let settingsRead = false
      try {
        const saved = await api.getSettings()
        settingsRead = saved !== null
        if (saved === null) {
          // 读失败现在回 null（IPC 收口后不再 reject，见 ipc/guard.ts）。表单会落满默认值，
          // 用户看着像「磁盘上本来就是这些」，顺手点保存就把真那份盖掉了——这句必须在他动手前说
          toast.error(t('settings.toast.settingsReadFailed'), 15000, {
            label: t('settings.action.openDataDir'),
            onClick: () => void openUserDataDirectory(),
          })
        } else if (Object.keys(saved).length > 0) {
          // 只挑全局段那几格（GLOBAL_VALUE_KEYS 那份名单）。脱敏视图里还带着各档「当前使用」
          // 那条投影出来的凭据（地址／模型／服务商），那些住在列表那一行上、要改走弹窗，
          // 整份盖进表单就成了「屏幕上看不见、却跟着保存发出去」的值
          const picked: Partial<SettingsValues> = {}
          for (const key of GLOBAL_VALUE_KEYS) {
            const value = saved[key]
            if (typeof value === 'string') picked[key] = value
          }
          loaded = { ...DEFAULT_VALUES, ...picked }
          setEncryptable(saved.keyEncryptionAvailable !== false)
        }
      } catch {
        loaded = DEFAULT_VALUES
      }
      setValues(loaded)
      setSnapshot(JSON.stringify(loaded))
      setHydrated(true)
      // 列表和表单值是两次独立的读：getSettings 成功而列表读失败时，字段是真的、只是看不见别的方案。
      // 两边套在同一个 try 里，一次 listProfiles 抖动会把已经读到的字段打回默认值，那才是真丢数据
      let view: ProfilesView | null = null
      try {
        view = await api.listProfiles()
      } catch {
        view = null
      }
      if (view) {
        // 走 applyProfiles 而不是只 setProfiles：开设置这一次读也是「磁盘此刻的样子」，
        // 三个页面那条下拉得跟它一起对齐，否则在别处改过方案（或上一次 CRUD 的回执没回来）时，
        // 回到页面上看到的还是开设置之前那份清单。
        applyProfiles(view)
      } else if (settingsRead) {
        toast.error(t('settings.toast.profilesReadFailed'), 15000)
      }
    })()
  }, [tab, api, hydrated])

  useEffect(() => {
    if (!tab || !api) return
    if (tab === 'ai') loadDictVersion()
    if (tab === 'theme') setThemeValue(useThemeStore.getState().theme)
    if (tab === 'about') {
      setUpdateInfo(null)
      setYtDlpRemote(null)
      setYtDlpHasUpdate(false)
      ;(async () => {
        try {
          setAppVersion(await api.getAppVersion())
        } catch {
          /* ignore */
        }
      })()
      // 这一栏要 spawn 一次组件进程（内置那份第一次跑要解包，本机实测一两秒），
      // 所以只在打开关于页时读一次，不进轮询、不在别的 Tab 触发
      setYtDlpLocal(null)
      ;(async () => {
        try {
          const snapshot = await api.getYtDlpLocal()
          setYtDlpLocal(snapshot)
          // 版本栏只会说「读不出来」，原因（多半是那份二进制被系统拦住执行）得靠 toast 才看得到
          if (snapshot.error)
            toast.error(t('settings.ytdlp.readFailed', { error: snapshot.error }), 10000)
        } catch (err) {
          setYtDlpLocal({
            info: null,
            error: err instanceof Error ? err.message : String(err),
          })
        }
      })()
    }
  }, [tab, api, loadDictVersion])

  /** 保存后保持窗口打开：用户下一步往往就是点「测试连接」，关窗等于逼他重开 */
  const handleSave = async () => {
    if (!api) return
    setSaving(true)
    try {
      // 这次保存只写全局段那几格。三档的凭据都住在「新建API接入／编辑API接入」那个弹窗里，
      // 由它自己那颗「保存」当场写盘（#222 重写第⑥⑦⑧步）。跟着带上凭据键有一个真会撞的坑：
      // 某一档一条方案都没有时，主进程把「补丁带着凭据却没有方案」当成「你要存却没先建」，
      // 整次保存被拦下——本机 CDP 实测过：删掉最后一条方案后只改「转写语言」点保存，
      // 盘上 asrLanguage 停在 zh，而用户从头到尾没碰过凭据那几格。没有归宿的字段就不发。
      const result = await api.saveSettings({ ...values })
      // 没写进磁盘就到此为止。后面那几步——更新快照、报「设置已保存」——
      // 全都建立在「存下了」之上；少弹这一句却多报一句成功，就是当着用户的面撒谎。
      // 界面上填的内容原样留着，用户修好磁盘空间或权限后可以直接再点一次。
      if (result?.saveError) {
        toast.error(result.saveError, 15000, {
          label: t('settings.action.openDataDir'),
          onClick: handleOpenUserDataDirectory,
        })
        return
      }
      setSnapshot(JSON.stringify(values))
      // 这台机器能不能加密，以刚写盘那次的回话为准（前一次不可用、这一次又活了的情况真实存在）
      if (result?.settings) setEncryptable(result.settings.keyEncryptionAvailable !== false)
      if (tab === 'theme') setTheme(themeValue as 'light' | 'dark')
      // 界面语言跟着这一次保存生效（口径同主题：点保存才动界面）。磁盘那份是上面 `saveSettings` 写的，
      // 这里只把内存与镜像对齐——换完立刻看见，不用重开弹窗。在别的 Tab 保存时这一句是空转：
      // `values.uiLanguage` 是从磁盘回填的那一份，跟当前语言本来就一致。
      const nextLocale: Locale = values.uiLanguage === 'en' ? 'en' : 'zh'
      if (useLocaleStore.getState().locale !== nextLocale) {
        useLocaleStore.getState().setLocale(nextLocale)
      }
      // 配音页抬头的档位只在「进页」时读一次设置（useVoiceStudioStore.setTab → loadConfig），
      // 就地保存不重读就会继续显示刚换掉的那一档，看着像没保存上。这里替用户补读一次。
      if (tab === 'tts') void useVoiceStudioStore.getState().loadConfig()
      // 换档位要重启引擎（离线标志只能在启动时定），没重启成功就等于新档位还没吃到，必须说
      if (result?.error) {
        toast.error(result.error, 9000)
      } else if (result?.tierRestart === 'done') {
        toast.success(t('settings.toast.savedRestarted'))
      } else {
        toast.success(t('settings.toast.saved'))
      }
      // 门面这件事单独一条，不并进上面那句：一句里塞两件事就会漏一种（既换档位又切开关那一次，
      // 谁被吞掉都不显眼）。agentNote 那条是「磁盘上存对了、门面没起来」，必须盖过成功那句——
      // 用户下一步就是去终端敲 vv，红着报错比一句含糊的「已保存」有用。
      if (result?.agentApi === 'on') {
        if (result.agentNote) toast.error(result.agentNote, 12000)
        else toast.success(t('settings.toast.agentOn'), 8000)
      } else if (result?.agentApi === 'off') {
        toast.success(t('settings.toast.agentOff'), 8000)
      }
    } catch {
      toast.error(t('settings.toast.saveFailed'))
    } finally {
      setSaving(false)
    }
  }

  const requestClose = () => {
    if (isDirty) {
      setConfirmDiscard(true)
      return
    }
    onClose()
  }

  // 连点守卫只能放 ref：state 在同一次渲染里读不到刚 set 的值，快速点三下会放行三次
  const testingRef = useRef(false)
  const restartingRef = useRef(false)
  const restartingVoiceRef = useRef(false)

  /** 表单里选的配音引擎档位（还没点保存也算）——本地档和云端档要问的不是同一套字段 */
  const ttsLocal = values.ttsEngine === 'local'
  /** 界面当前问的那一档：用户在下拉里换了但没保存，也要按新档去查状态、给建议 */
  const selectedTtsEngine = values.ttsLocalEngine || LOCAL_TTS_DEFAULT_ENGINE
  /** 这一档「用得起来才知道的坑」，空串＝没有 */
  const selectedTtsCaveat = localTtsEngineCaveat(selectedTtsEngine)
  /**
   * 本地档的状态快照（问一次不拉起引擎）：下拉里每一行都得标得出「这一档的模型还没下载」，
   * 所以两档一起问，而不是只问当前选中的那档。null＝还没读到，界面上不许把它当「都不缺」渲染。
   * speakers 只认当前选中那一档的数——VITS 与 Kokoro 的音色数不同，拿别的档的数列编号等于骗人。
   */
  const [localVoiceState, setLocalVoiceState] = useState<{
    speakers: number
    binaryPresent: boolean
    /** 本版清单里有没有引擎这一条：null＝还没读过清单，false＝这一版没有它的下载包 */
    binaryInManifest: boolean | null
    modelPresent: Record<string, boolean>
  } | null>(null)
  /** 测连接、重启跑完引擎就活了，音色数能按 /health 实报的数校正一遍；不留神这里会一直停在档位表那份 */
  const [voiceStateTick, setVoiceStateTick] = useState(0)

  useEffect(() => {
    if (tab !== 'tts' || !api || !ttsLocal) return
    let cancelled = false
    const ids = LOCAL_TTS_ENGINE_OPTIONS.map((option) => option.value)
    void Promise.all(ids.map((id) => api.getLocalVoiceStatus(id).catch(() => null))).then(
      (statuses) => {
        if (cancelled) return
        const modelPresent: Record<string, boolean> = {}
        statuses.forEach((status) => {
          if (status) modelPresent[status.requestedEngine] = status.modelPresent
        })
        // 按主进程回的 requestedEngine 认领那一份：设置里存着白名单外的旧 id 时它会换回默认档，
        // 这边跟着换，否则下拉标的是默认档、提示讲的是用户选的那一档，两句话对不上。
        const current =
          statuses.find((status) => status?.requestedEngine === selectedTtsEngine) ??
          statuses.find((status) => status?.requestedEngine === LOCAL_TTS_DEFAULT_ENGINE) ??
          null
        if (!current) {
          setLocalVoiceState(null)
          return
        }
        setLocalVoiceState({
          speakers: current.speakers,
          binaryPresent: current.binaryPresent,
          binaryInManifest: current.binaryInManifest,
          modelPresent,
        })
      }
    )
    return () => {
      cancelled = true
    }
  }, [tab, api, ttsLocal, selectedTtsEngine, voiceStateTick])

  /**
   * 本地权重的占用只在「转写配置」这一页、且转写模式不是云端时才量（#421）：云端模式下那一行根本不出现，
   * 而这一趟要把缓存目录逐条 realpath + stat 走一遍，没有读者就不该读。
   * 换档位不用重读（两档是同一趟一起量的），换模式要——那一行刚从「不出现」变成「出现」。
   */
  useEffect(() => {
    if (tab !== 'asr' || !api || values.asrProvider === 'cloud') return
    let cancelled = false
    void api.getLocalModelUsage().then((res) => {
      if (cancelled) return
      setLocalModelUsage(res)
    })
    return () => {
      cancelled = true
    }
  }, [tab, api, values.asrProvider, modelUsageTick])

  const handleTestConnection = async (kind: 'asr' | 'ai' | 'tts') => {
    if (!api || testingRef.current) return
    testingRef.current = true
    setTestingKind(kind)
    try {
      // 三档同一口径（#222 重写第⑥⑧步）：凭据住在弹窗里，面板上这次测的是**磁盘上「当前使用」那一条**。
      // 不能拿弹窗里那几个字——它收着时屏幕上根本没有那份内容，开着时那是还没落盘的草稿；
      // 而真转写／校对／配音取值的也正是这一条，按别的套绿了等于给用户一张救不了命的合格证。
      const fields = currentRow(kind)?.values ?? {}
      const payload =
        kind === 'asr'
          ? {
              // 这一格是「云端还是本地」那档，不是厂商——厂商另走 vendor，理由同配音那一腿：
              // 不带的话「当前使用」那条是 MiniMax、自检却按 OpenAI 兼容的端点发，绿了也不作数
              provider: values.asrProvider,
              vendor: fields.asrVendor ?? '',
              apiBase: fields.asrApiBase ?? '',
              apiKey: '',
              model: fields.asrModel ?? '',
              // 讯飞那一档多两样（1.1.2，#343）：AppID 是要发出去的参数，走明文格照读；
              // APISecret 只用来算签名，明文从不过 IPC，所以这里恒发空串，
              // 主进程按下面那个 profileId 回落到磁盘上已存的那一把（与 apiKey 同一口径）
              appId: fields.asrAppId ?? '',
              apiSecret: '',
            }
          : kind === 'tts'
            ? {
                // 档位与本地引擎取表单当前值：主进程那边「测的就是你刚选的那个组合」，
                // 读已保存设置会测到另一档上去（表单没保存时尤其明显）
                engine: values.ttsEngine,
                localEngine: values.ttsLocalEngine,
                // 厂商也带过去：同一家地址可以长得不一样，请求体更不一样。不带的话
                // 「当前使用」那一条是 MiniMax、自检却按 OpenAI 兼容的端点去发，绿了也不作数
                provider: fields.ttsProvider ?? '',
                apiBase: fields.ttsApiBase ?? '',
                apiKey: '',
                model: fields.ttsModel ?? '',
                // 同上：只有豆包收这一项（X-Api-Resource-Id），它和配音页那格的音色必须同版才对得上
                resourceId: fields.ttsResourceId ?? '',
                // 本地档的编号跟着表单走（换引擎时上面那个下拉会归回第一个）；云端档这一页压根没有
                // 音色格（1.1.0 起它不在方案里），所以这里只能传空串：收空音色的家由主进程回落到
                // 设置里那一份全局值，不收的家按 ttsVendorProbeVoice 补一个实测能用的系统音色
                // （绝不回落全局那一份——那多半是别家的名字，塞过去等于替用户绕过硬校验）
                voice: ttsLocal ? values.ttsLocalVoice : '',
              }
            : { apiBase: fields.aiApiBase ?? '', apiKey: '', model: fields.aiModel ?? '' }
      // Key 一律留空（密钥从不过 IPC），主进程那边按这条 id 回落到它保存的那把；
      // 配音这一腿再往回落一次——地址与 Key 留空时沿用的是校对档当前默认那条，和真配音同一条路。
      // 为什么只带被测这一档的 id 而不是三档都带：真配音时那一步读的是校对的**默认**那条
      // （getTTSConfig 只挑 tts 一条）。跟着界面把校对也换成 B 套，就会出现
      // 「自检按 B 家网关绿了、点开始配音却走 A 家」这种最难解释的分歧。
      const profileId = currentRow(kind)?.id ?? ''
      const result = await api.testConnection(kind, payload, profileId || undefined)
      setTestResults((prev) => ({ ...prev, [kind]: result }))
      if (kind === 'tts') setVoiceStateTick((prev) => prev + 1)
    } catch {
      setTestResults((prev) => ({
        ...prev,
        [kind]: {
          level: 'fail',
          title: t('settings.test.failTitle'),
          message: t('settings.test.failMessage'),
        } as TestOutcome,
      }))
    } finally {
      testingRef.current = false
      setTestingKind(null)
    }
  }

  /**
   * 引擎起不来不必退出应用：首启下载模型失败、被外部杀掉这类情况，重启一次就能恢复。
   * 最长可能等 60 秒（首次要下载模型），所以按钮必须有「重启中」态，否则像坏了。
   */
  const handleRestartEngine = async () => {
    if (!api || restartingRef.current || testingRef.current) return
    restartingRef.current = true
    setRestarting(true)
    try {
      const result = await api.restartLocalEngine()
      if (result.ok) {
        toast.success(t('settings.toast.engineRestarted'))
        await handleTestConnection('asr')
      } else {
        toast.error(result.error || t('settings.toast.engineRestartFailed'), 8000)
      }
    } catch {
      toast.error(t('settings.toast.engineRestartLogs'), 8000)
    } finally {
      restartingRef.current = false
      setRestarting(false)
      // 权重是按需在引擎加载那一步才落盘的，成败都重量一遍：失败那次也可能已经下完、只是健康检查没过
      setModelUsageTick((prev) => prev + 1)
    }
  }

  /**
   * 本地配音引擎起不来时，应用内的出路。主进程那条 IPC 只认磁盘上已保存的那一档
   * （这边表单换了引擎没点保存，重启的还是保存过的），所以文案要把这一点写在按钮旁边。
   * 首启要解包、慢盘更久，所以和转写引擎一样必须有「重启中」态。
   */
  const handleRestartVoiceEngine = async () => {
    if (!api || restartingVoiceRef.current || testingRef.current) return
    restartingVoiceRef.current = true
    setRestartingVoice(true)
    try {
      const result = await api.restartLocalVoiceEngine()
      if (result.ok) {
        toast.success(t('settings.toast.voiceEngineRestarted'))
        // 重问一次状态刷新「组件在不在、端口活不活」。模型是第一次真合成才进内存的，重启后
        // /health 那一栏仍是 0，此时音色列表用的是档位表里那份实测值——不是「只列得出一个」。
        setVoiceStateTick((prev) => prev + 1)
      } else {
        toast.error(result.error || t('settings.toast.voiceEngineRestartFailed'), 8000)
      }
    } catch {
      toast.error(t('settings.toast.voiceEngineRestartLogs'), 8000)
    } finally {
      restartingVoiceRef.current = false
      setRestartingVoice(false)
    }
  }

  const handleCheckDictUpdate = async () => {
    if (!api || dictUpdating) return
    setDictUpdating(true)
    try {
      const result = await api.checkDictionaryUpdate()
      if (result.error) {
        toast.error(t('settings.toast.dictCheckError', { error: result.error }))
        return
      }
      if (!result.hasUpdate) {
        toast.info(t('settings.toast.dictLatest'))
        return
      }
      toast.loading(t('settings.toast.dictDownloading'))
      const download = await api.downloadDictionaryUpdate()
      if (download.success) {
        toast.success(t('settings.toast.dictUpdated'))
        await loadDictVersion()
      } else {
        toast.error(
          t('settings.toast.dictUpdateFailed', {
            error: download.error || t('settings.common.unknownError'),
          })
        )
      }
    } catch {
      toast.error(t('settings.toast.dictCheckFailed'))
    } finally {
      setDictUpdating(false)
    }
  }

  /**
   * 链接解析组件（yt-dlp）检查更新：清单里的版本比本机这版新才给「更新」按钮。
   * 网络不通时主进程回的是拼好的中文说明，直接 toast 出来，不要转成「未知错误」。
   */
  const handleCheckYtDlpUpdate = async () => {
    if (!api || ytDlpChecking || ytDlpApplying) return
    setYtDlpChecking(true)
    try {
      const result = await api.checkYtDlpUpdate()
      // 检查那一步顺带把本机快照也带回来了；信封里的 error 是「清单/网络」的原因，与本机探测无关，故留 null
      if (result.local) setYtDlpLocal({ info: result.local, error: null })
      if (!result.ok) {
        toast.error(result.error || t('settings.ytdlp.checkFailed'), 8000)
        return
      }
      setYtDlpRemote(result.remote ?? null)
      setYtDlpHasUpdate(!!result.hasUpdate)
      if (result.hasUpdate) {
        toast.info(t('settings.ytdlp.available', { version: result.remote?.version ?? '' }), 6000)
      } else {
        // 清单可能比本机这版还旧，那句「已是最新」要带上当前的版本号，否则用户无从判断自己在用哪版
        toast.info(
          t('settings.ytdlp.upToDate', {
            local: result.local?.version ?? t('settings.common.versionUnknown'),
            remote: result.remote?.version ?? '',
          }),
          6000
        )
      }
    } catch {
      toast.error(t('settings.ytdlp.checkFailedInternal'), 8000)
    } finally {
      setYtDlpChecking(false)
    }
  }

  /**
   * 下载约 37MB，慢网里要跑几分钟，所以必须订阅进度：
   * 只有按钮文字在变而不报字节，用户没法判断是真在动还是卡死了。
   */
  const handleApplyYtDlpUpdate = async () => {
    if (!api || ytDlpApplying || ytDlpChecking) return
    setYtDlpApplying(true)
    setYtDlpProgress(null)
    const unsubscribe = api.onYtDlpProgress?.((data) => setYtDlpProgress(data))
    try {
      const result = await api.applyYtDlpUpdate()
      if (result.success) {
        toast.success(t('settings.ytdlp.updated', { version: result.version ?? '' }), 8000)
        // 换的是 userData/bin 里的那一份，本机生效版本随之改变，要重新探一次再显示
        setYtDlpHasUpdate(false)
        const snapshot = await api.getYtDlpLocal()
        setYtDlpLocal(snapshot)
        if (snapshot.error)
          toast.error(t('settings.ytdlp.installedUnread', { error: snapshot.error }), 10000)
      } else if (result.systemSettingsHint) {
        // 与链接解析失败同一套处理：主进程判定「像是系统拦住执行」时才给一键直达隐私设置的入口
        toast.error(result.error || t('settings.ytdlp.updateFailed'), 10000, {
          label: t('settings.action.openPrivacy'),
          onClick: () => {
            void api.openSystemSettings()
          },
        })
      } else {
        toast.error(result.error || t('settings.ytdlp.updateFailed'), 10000)
      }
    } catch {
      toast.error(t('settings.ytdlp.updateFailedInternal'), 8000)
    } finally {
      unsubscribe?.()
      setYtDlpProgress(null)
      setYtDlpApplying(false)
    }
  }

  /**
   * 「问不出新版本」有两条来路：主进程回值里的 error（IPC 收口后走这条，见 ipc/guard.ts）
   * 和渲染层自己吃到的 reject（通道压根没注册）。两条共用同一个出口——
   * 失败几乎都是国内直连 GitHub 慢/被拦，只甩一句「请检查网络」用户手里没有第二个入口，
   * 所以给可复制的发布页直链，让他开加速或换官网下载。
   */
  const toastReleasePageUnavailable = (reason?: string | null) => {
    const releasePage = 'https://github.com/DaQI-X/Vv-Transcribe/releases/latest'
    toast.error(
      t('settings.update.unreachable', {
        reason: reason ? t('settings.update.unreachableReason', { reason }) : '',
      }),
      9000,
      {
        label: t('settings.action.copyReleasePage'),
        onClick: async () => {
          try {
            await navigator.clipboard.writeText(releasePage)
            toast.success(t('settings.update.releaseCopied'))
          } catch {
            void handleOpenExternal(releasePage)
          }
        },
      }
    )
  }

  const handleCheckUpdate = async () => {
    if (!api || checking) return
    setChecking(true)
    try {
      const info = await api.checkAppUpdate()
      setUpdateInfo(info)
      if (info.error) {
        // 绝不能落到下面那句「当前已是最新版本」——那是没查出来，不是查过了发现没有新版
        toastReleasePageUnavailable(info.error)
      } else if (info.hasUpdate) {
        toast.info(t('settings.update.found', { version: info.latestVersion }))
      } else {
        toast.info(t('settings.update.latest', { version: info.currentVersion }))
      }
    } catch {
      toastReleasePageUnavailable()
    } finally {
      setChecking(false)
    }
  }

  const handleOpenLogDirectory = async () => {
    if (!api) return
    try {
      const result = await api.openLogDirectory()
      if (!result.success) {
        toast.error(
          t('settings.log.openFailedReason', {
            error: result.error || t('settings.common.unknownReason'),
          })
        )
      }
    } catch {
      toast.error(t('settings.log.openFailed'))
    }
  }

  /**
   * 设置读不出来时唯一的自救入口：corrupt 留档的原件和上一次的 .bak 都住在这一层。
   * 实现放在 utils/userData，保存失败的 toast 用的是同一个（措辞必须与主进程那句话对上）。
   */
  const handleOpenUserDataDirectory = () => void openUserDataDirectory()

  const copyContactEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email)
      toast.success(t('settings.contact.emailCopied', { email }))
    } catch {
      toast.error(t('settings.contact.copyFailed', { email }))
    }
  }

  const handleContactDeveloper = async () => {
    if (!api) return
    try {
      const result = await api.contactDeveloper()
      if (!result.success) {
        // 系统没配默认邮件客户端时 openExternal 会直接失败，此时复制地址是唯一出路
        toast.error(
          t('settings.contact.clientBlocked', {
            reason: result.error || t('settings.contact.noMailApp'),
          }),
          9000,
          {
            label: t('settings.action.copyEmail'),
            onClick: () => copyContactEmail(result.email || CONTACT_EMAIL),
          }
        )
        return
      }
      // 成功只代表「已经把 mailto 交给系统」，macOS 上没装邮件应用时也不会报错，
      // 所以不把话说成「已打开写信窗口」；面板上的「复制邮箱地址」就是留好的退路。
      toast.info(t('settings.contact.handoff'), 9000)
    } catch {
      toast.error(t('settings.contact.launchFailed'))
    }
  }

  const handleCopyContactEmail = () => copyContactEmail(CONTACT_EMAIL)

  /**
   * 导出诊断包（#358）。三种结局要分开说，混一种就是句谎：
   * 用户自己点了取消（一个字别说）、包没写出来（error）、包写出来了但邮件客户端没起来
   * （mailError——文件是真在了，说成「导出失败」会让人重做一遍已经成功的那一步）。
   * 报的是文件名而不是路径：绝对路径正是这个功能自己不许写出去的东西，界面这一句也不开口子。
   */
  const handleExportDiagnostics = async () => {
    if (!api || diagnosticsBusy) return
    setDiagnosticsBusy(true)
    try {
      const result = await api.exportDiagnostics()
      if (result.canceled) return
      if (!result.success) {
        toast.error(
          t('settings.diag.exportFailedReason', {
            reason: result.error || t('settings.common.unknownReason'),
          }),
          9000,
          {
            label: t('settings.action.copyEmail'),
            onClick: () => copyContactEmail(result.email || CONTACT_EMAIL),
          }
        )
        return
      }
      const saved = t('settings.diag.exported', {
        name: result.name ?? '',
        size:
          typeof result.bytes === 'number'
            ? t('settings.diag.exportedSize', { bytes: formatBytes(result.bytes) })
            : '',
      })
      if (result.mailError) {
        // 不塞 action：`toast.info` 没有这个槽，而同一栏顶上那颗「复制邮箱地址」一直在屏幕上，
        // 比一颗 12 秒后会消失的按钮靠得住。话术跟 handleContactDeveloper 那一句保持一致。
        toast.info(t('settings.diag.mailBlocked', { saved, reason: result.mailError }), 12000)
        return
      }
      toast.success(t('settings.diag.attach', { saved }), 9000)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('settings.diag.exportFailed'))
    } finally {
      setDiagnosticsBusy(false)
    }
  }

  const handleOpenExternal = async (url: string) => {
    if (!api) return
    const result = await api.openExternal(url)
    if (!result.success) {
      toast.error(t('settings.feedback.openLinkFailed', { error: result.error ?? '' }))
    }
  }

  /**
   * 三档「当前使用」那一条＝自检那颗按钮的被测对象。
   * 读列表而不是读表单：弹窗里没点「保存」的那些字还没落盘，而真转写／校对／配音用的正是磁盘上这一条；
   * 这一档没有「当前使用」时按钮按不动，为什么按不动写在每个 Tab 的自检提示里。
   */
  const asrRow = currentRow('asr')
  const aiRow = currentRow('ai')
  const ttsRow = currentRow('tts')

  /**
   * 云端自检那句提示里要点的这家：厂商决定这次发的请求长什么样，也决定「空音色」是不是一个能出声的答案。
   * 读磁盘上那一条而不是表单——弹窗里没点「保存」的厂商还没落盘，而真配音用的正是磁盘这一条。
   */
  const ttsVendor = ttsVendorLabel(ttsRow?.values.ttsProvider)
  const ttsVoiceRequired = ttsVendorNeedsVoice(ttsRow?.values.ttsProvider)
  /** 这一家有没有「实测能用」的系统音色可让自检补位（空串＝没有，那句提示要换成「这页测不了这一家」） */
  const ttsProbeVoice = ttsVendorProbeVoice(ttsRow?.values.ttsProvider)
  /**
   * 「地址和 Key 留空＝沿用校对那一套」这条回落只对 OpenAI 兼容那一档成立：
   * MiniMax／百炼在校对那边通常没有对应网关，跟着回落就是把请求发到别人家去，得到一个 404/401。
   * 回落本身不改（同一家用两档的人确实能省一次粘贴），改的是这句话不许再一概而论。
   */
  const ttsOpenaiCompatible = ttsVendorOf(ttsRow?.values.ttsProvider) === 'openai'

  /**
   * 转写这一档同上一段：厂商决定这次请求长什么样，也决定面板上那两句话怎么说。
   * 一样读磁盘上「当前使用」那一条——弹窗里还没保存的厂商不算数，真转写用的是这一条。
   */
  const asrVendorName = asrVendorLabel(asrRow?.values.asrVendor)
  /** 讯飞那家：自检与真转写都要「提交完再等」，两句话都不能写成「点完就出结果」 */
  const asrAsync = asrVendorIsAsync(asrRow?.values.asrVendor)
  /** 「转写语言」那格对这一家有没有用（讯飞钉死 autodialect，这一格发不过去） */
  const asrLanguageApplies = asrVendorLanguageApplies(asrRow?.values.asrVendor)

  if (!tab) return null

  /**
   * 这个 Tab 上还有没有「右下角那颗保存设置」写得到的字段。
   * 校对一档从第⑧步起一个全局字段都没有（服务商／地址／Key／模型四格全住在弹窗里，当场落盘），
   * 那里再留一颗按钮，点下去弹的是「设置已保存」——而盘上什么都没变。
   * 关于页从 #385 起按平台分叉：随包带 `vv` 客户端的那个平台（mac 与 Windows，#378）上，
   * 那一格「本机 agent 入口」走的就是这颗按钮（保存即生效，不用重启），所以那里要有；
   * 没有那一格的平台上「什么都没得保存」的旧判断继续成立。
   */
  const hasPanelFields = tab !== 'ai' && (tab !== 'about' || hasAgentEntry)

  return (
    <div className="settings-overlay" onClick={requestClose}>
      <div className="settings-modal" onClick={(e) => e.stopPropagation()}>
        <div className="settings-modal__header">
          <span className="settings-modal__title">{tabTitleKey ? t(tabTitleKey) : null}</span>
          <button className="settings-modal__close" onClick={requestClose}>
            <X size={16} />
          </button>
        </div>

        <div className="settings-modal__body">
          {tab === 'asr' && (
            <>
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.asr.modeLabel')}</label>
                <select
                  className="settings-form-select"
                  value={values.asrProvider}
                  onChange={(e) => handleAsrProviderChange(e.target.value)}
                >
                  <option value="local">{t('settings.asr.modeLocal')}</option>
                  <option value="cloud">{t('settings.asr.modeCloud')}</option>
                </select>
                <span className="settings-form-hint">{t('settings.asr.modeHint')}</span>
              </div>
              {values.asrProvider !== 'cloud' && (
                <div className="settings-form-group">
                  <label className="settings-form-label">{t('settings.asr.tierLabel')}</label>
                  <select
                    className="settings-form-select"
                    value={values.asrLocalModel}
                    onChange={(e) => updateField('asrLocalModel', e.target.value)}
                  >
                    {LOCAL_MODEL_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {t(opt.labelKey)}
                      </option>
                    ))}
                  </select>
                  <span className="settings-form-hint">
                    {localModelTierHint(values.asrLocalModel, localModelUsage)}
                  </span>
                  <span className="settings-form-hint">
                    {describeLocalModelUsage(localModelUsage)}
                  </span>
                </div>
              )}
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.asr.langLabel')}</label>
                <select
                  className="settings-form-select"
                  value={values.asrLanguage}
                  onChange={(e) => updateField('asrLanguage', e.target.value)}
                >
                  {ASR_LANGUAGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <span className="settings-form-hint">
                  {values.asrProvider === 'cloud' && !asrLanguageApplies
                    ? // 这一格对讯飞那一条是空的：它的上传参数只收 autodialect／autominor，
                      // Whisper 那套语言短码发过去是一条 100020。不说清楚，用户会把一次方言识别
                      // 失败算到这一格头上，然后在这里反复改一个发不出去的值
                      t('settings.asr.langHintVendor', { vendor: asrVendorName })
                    : t('settings.asr.langHint')}
                </span>
              </div>
              {values.asrProvider === 'cloud' && (
                <ProfileList
                  capability="asr"
                  profiles={profiles}
                  editingId={profileDraft?.profileId ?? ''}
                  pane={profileDraft ? profileDraft.mode : 'closed'}
                  busy={profileBusy || draftSaving}
                  onEdit={(profileId) => openEditDialog('asr', profileId)}
                  onCreate={() => openNewDialog('asr')}
                  onDelete={(profileId) => handleDeleteProfile('asr', profileId)}
                />
              )}
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.test.label')}</label>
                <button
                  type="button"
                  onClick={() => handleTestConnection('asr')}
                  disabled={testingKind !== null || (values.asrProvider === 'cloud' && !asrRow)}
                  className="settings-modal__dict-update-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Plug size={12} />
                  {testingKind === 'asr'
                    ? t('settings.common.checking')
                    : values.asrProvider === 'cloud'
                      ? t('settings.test.testConnection')
                      : t('settings.test.engineStatus')}
                </button>
                {values.asrProvider !== 'cloud' && (
                  <button
                    type="button"
                    onClick={handleRestartEngine}
                    disabled={restarting || testingKind !== null}
                    className="settings-modal__dict-update-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 8 }}
                  >
                    <RotateCcw size={12} />
                    {restarting ? t('settings.common.restarting') : t('settings.test.restartEngine')}
                  </button>
                )}
                <span className="settings-form-hint">
                  {values.asrProvider === 'cloud'
                    ? !asrRow
                      ? testBlockedHint('asr')
                      : asrAsync
                        ? // 这一家不是「一发请求就有结论」：先上传换订单号，再轮询到对方出结果。
                          // 不说清等待量，用户会在第一分钟就认定按钮坏了、再点一次
                          t('settings.test.asrAsyncHint', {
                            row: profileRowTitle('asr', asrRow, t('settings.test.rowNoAppId')),
                          })
                        : t('settings.test.asrSyncHint', {
                            row: profileRowTitle('asr', asrRow, t('settings.test.rowNoModel')),
                          })
                    : t('settings.test.asrLocalHint')}
                </span>
                {testResults.asr && <TestResultView result={testResults.asr} />}
              </div>
            </>
          )}

          {tab === 'ai' && (
            <>
              {/* 校对这一档没有全局字段：屏幕上从「服务商」到「模型」那四格全住在弹窗里，
                  点这一栏的「新建API接入 / 编辑」当场写盘，右下角那颗「保存设置」在这里一个字都不写。 */}
              <ProfileList
                capability="ai"
                profiles={profiles}
                editingId={profileDraft?.profileId ?? ''}
                pane={profileDraft ? profileDraft.mode : 'closed'}
                busy={profileBusy || draftSaving}
                onEdit={(profileId) => openEditDialog('ai', profileId)}
                onCreate={() => openNewDialog('ai')}
                onDelete={(profileId) => handleDeleteProfile('ai', profileId)}
              />
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.test.label')}</label>
                <button
                  type="button"
                  onClick={() => handleTestConnection('ai')}
                  disabled={testingKind !== null || !aiRow}
                  className="settings-modal__dict-update-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Plug size={12} />
                  {testingKind === 'ai' ? t('settings.common.checking') : t('settings.test.testConnection')}
                </button>
                <span className="settings-form-hint">
                  {!aiRow
                    ? testBlockedHint('ai')
                    : t('settings.test.aiHint', {
                        row: profileRowTitle('ai', aiRow, t('settings.test.rowNoModel')),
                      })}
                </span>
                {testResults.ai && <TestResultView result={testResults.ai} />}
              </div>
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.dict.label')}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: '#9AA5B8' }}>
                    {dictVersion ? `v${dictVersion}` : t('settings.dict.notLoaded')}
                  </span>
                  <button
                    type="button"
                    onClick={handleCheckDictUpdate}
                    disabled={dictUpdating}
                    className="settings-modal__dict-update-btn"
                  >
                    {dictUpdating ? t('settings.common.checking') : t('settings.common.checkUpdate')}
                  </button>
                </div>
              </div>
            </>
          )}

          {tab === 'tts' && (
            <>
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.tts.engineLabel')}</label>
                <select
                  className="settings-form-select"
                  value={ttsLocal ? 'local' : 'cloud'}
                  onChange={(e) => handleTtsEngineChange(e.target.value)}
                >
                  {/* 括号只写「这一档要不要准备东西」，不写钱：默认档是云端（settingsService 的
                      ttsEngine 默认值就是 cloud），本地档的前置条件是按需组件下载。 */}
                  <option value="cloud">{t('settings.tts.engineCloud')}</option>
                  <option value="local">{t('settings.tts.engineLocal')}</option>
                </select>
                <span className="settings-form-hint">
                  {/* 整句在字典里占一行，不在 JSX 里拼：相邻两个 {} 之间那行空白会被 JSX 整段丢掉，
                      中文读着正好、英文就粘成一句；真要留白走 sentenceGap()，别靠换行 */}
                  {t('settings.tts.engineHint', {
                    engine: engineBinaryRowName(),
                    manifest: binaryManifestTag(localVoiceState?.binaryInManifest ?? null),
                  })}
                </span>
              </div>

              {ttsLocal && (
                <>
                  <div className="settings-form-group">
                    <label className="settings-form-label">{t('settings.tts.modelLabel')}</label>
                    <select
                      className="settings-form-select"
                      value={values.ttsLocalEngine || LOCAL_TTS_DEFAULT_ENGINE}
                      onChange={(e) => {
                        updateField('ttsLocalEngine', e.target.value)
                        // 编号是「这一档模型里的第几个说话人」，换档后旧编号指的是另一个人，不能留。
                        // 1.1.0 起这一页没有「本地音色」那格了，这一次归零是这个字段在这页唯一的写入点：
                        // 磁盘上那份默认编号还得跟着档位走，配音页打开时读的就是它。
                        updateField('ttsLocalVoice', '0')
                      }}
                    >
                      {LOCAL_TTS_ENGINE_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                          {modelPresenceTag(option.value, localVoiceState?.modelPresent[option.value])}
                        </option>
                      ))}
                    </select>
                    <span className="settings-form-hint">
                      {!localVoiceState
                        ? t('settings.tts.stateUnread')
                        : !localVoiceState.binaryPresent
                          ? missingBinaryHint(localVoiceState.binaryInManifest)
                          : localVoiceState.modelPresent[selectedTtsEngine] === false
                            ? missingModelHint(selectedTtsEngine)
                            : t('settings.tts.modelOnDisk', {
                                engine: localTtsEngineLabel(selectedTtsEngine),
                              })}
                      {/* 音色不在这一页（1.1.0）：它是「这一批想听哪一个」，入口只有配音页那一格。
                          这里只把「这一档有几个可挑」说一句，免得用户以为换档之后人还是那几个。 */}
                      {localVoiceState && (
                        <>
                          <br />
                          {(localVoiceState.speakers ?? 0) > 0
                            ? t('settings.tts.voiceCount', { count: localVoiceState.speakers })
                            : t('settings.tts.voiceCountUnknown')}
                        </>
                      )}
                      {selectedTtsCaveat && <><br />{selectedTtsCaveat}</>}
                      {localVoiceState &&
                        // 引擎那一行只在「清单里确实有它」或「还没查过清单」时才值得跳过去；
                        // 明确没有包时这一跳就是把人领到一行收着按钮的记录前面
                        ((!localVoiceState.binaryPresent && localVoiceState.binaryInManifest !== false) ||
                          (localVoiceState.modelPresent[selectedTtsEngine] === false &&
                            hasInAppDownload(selectedTtsEngine))) && (
                          <button
                            type="button"
                            className="voice-studio__link"
                            onClick={() => useSettingsModalStore.getState().open('about')}
                          >
                            {t('settings.tts.goComponents')}
                          </button>
                        )}
                    </span>
                  </div>
                </>
              )}

              {/* 本地档不看厂商、地址、Key、模型这四样：填了也不生效，摆在能切到的地方就是让人往不生效的框里填 Key */}
              {!ttsLocal && (
                <ProfileList
                  capability="tts"
                  profiles={profiles}
                  editingId={profileDraft?.profileId ?? ''}
                  pane={profileDraft ? profileDraft.mode : 'closed'}
                  busy={profileBusy || draftSaving}
                  onEdit={(profileId) => openEditDialog('tts', profileId)}
                  onCreate={() => openNewDialog('tts')}
                  onDelete={(profileId) => handleDeleteProfile('tts', profileId)}
                />
              )}
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.test.label')}</label>
                <button
                  type="button"
                  onClick={() => handleTestConnection('tts')}
                  disabled={testingKind !== null || (!ttsLocal && !ttsRow)}
                  className="settings-modal__dict-update-btn"
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Plug size={12} />
                  {testingKind === 'tts' ? t('settings.common.checking') : t('settings.test.testConnection')}
                </button>
                {ttsLocal && (
                  <button
                    type="button"
                    onClick={handleRestartVoiceEngine}
                    disabled={restartingVoice || testingKind !== null}
                    className="settings-modal__dict-update-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, marginLeft: 8 }}
                  >
                    <RotateCcw size={12} />
                    {restartingVoice
                      ? t('settings.common.restarting')
                      : t('settings.test.restartVoiceEngine')}
                  </button>
                )}
                <span className="settings-form-hint">
                  {ttsLocal
                    ? t('settings.test.ttsLocalHint')
                    : !ttsRow
                      ? testBlockedHint('tts')
                      : t('settings.test.ttsCloudHint', {
                          vendor: ttsVendor,
                          row: profileRowTitle('tts', ttsRow, t('settings.test.rowNoModel')),
                        }) +
                        sentenceGap() +
                        // 音色这一格 1.1.0 从这一页摘掉了，所以这里要说清「这次那个音色是从哪来的」：
                        // 收空音色的家跟磁盘上那一份；不收的家用主进程那份**有出处**的系统音色
                        // （MiniMax 是本机真 Key 实测过的，豆包是原厂 2.0 音色表第一行）；
                        // 连出处都没有（百炼）就直说这颗按钮测不了这一套，别把人绕到配音页填一个传不过来的值。
                        (ttsVoiceRequired
                          ? ttsProbeVoice
                            ? t('settings.test.ttsProbeVoice', { voice: ttsProbeVoice })
                            : t('settings.test.ttsNoProbeVoice', {
                                voice: ttsVoiceExample(ttsRow.values.ttsProvider),
                              })
                          : t('settings.test.ttsVoiceFromDisk')) +
                        sentenceGap() +
                        t('settings.test.ttsTail', {
                          gap: ttsOpenaiCompatible
                            ? ''
                            : t('settings.test.ttsVendorGap', { vendor: ttsVendor }),
                        })}
                </span>
                {testResults.tts && <TestResultView result={testResults.tts} />}
              </div>
            </>
          )}

          {tab === 'theme' && (
            <ThemeSettings
              theme={themeValue}
              onChange={setThemeValue}
              language={values.uiLanguage === 'en' ? 'en' : 'zh'}
              onLanguageChange={(language) => updateField('uiLanguage', language)}
            />
          )}

          {tab === 'about' && (
            <>
              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.version.label')}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 11, color: '#9AA5B8' }}>
                    {appVersion ? `v${appVersion}` : t('settings.common.reading')}
                  </span>
                  <button
                    type="button"
                    onClick={handleCheckUpdate}
                    disabled={checking}
                    className="settings-modal__dict-update-btn"
                  >
                    {checking ? t('settings.common.checking') : t('settings.common.checkUpdate')}
                  </button>
                </div>
                <span className="settings-form-hint">{t('settings.version.checkHint')}</span>
              </div>

              {updateInfo?.hasUpdate && (
                <div className="settings-update-notice">
                  <div className="settings-update-notice__title">
                    {t('settings.update.found', { version: updateInfo.latestVersion })}
                  </div>
                  <p className="settings-update-notice__text">
                    {t('settings.update.noticeBody', { version: updateInfo.currentVersion })}
                  </p>
                  <div className="settings-update-notice__actions">
                    <button
                      type="button"
                      className="settings-modal__save-btn"
                      onClick={() => handleOpenExternal(updateInfo.downloadUrl)}
                    >
                      {t('settings.update.goSite')}
                    </button>
                    {/* 官网那页的版本号是发版时手工同步的，可能比 GitHub 落后一版，所以发布页留在手边 */}
                    <button
                      type="button"
                      className="settings-modal__dict-update-btn"
                      onClick={() => handleOpenExternal(updateInfo.releaseUrl)}
                    >
                      {t('settings.update.goRelease')}
                    </button>
                  </div>
                </div>
              )}

              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.ytdlp.label')}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: 11, color: '#9AA5B8' }}>
                    {ytDlpLocal === null
                      ? t('settings.common.reading')
                      : ytDlpLocal.info === null
                        ? // 探测这一步炸了（原先这里根本没有失败分支，界面会永远停在「读取中...」演成还在查）
                          t('settings.ytdlp.localUnread')
                        : `${ytDlpLocal.info.version ?? t('settings.common.versionUnknown')}${t('ui.paren', {
                            inner: `${t(YTDLP_SOURCE_LABEL[ytDlpLocal.info.source])}${
                              ytDlpLocal.info.bytes !== null
                                ? t('ui.join.comma') + formatBytes(ytDlpLocal.info.bytes)
                                : ''
                            }`,
                          })}`}
                  </span>
                  <button
                    type="button"
                    onClick={handleCheckYtDlpUpdate}
                    disabled={ytDlpChecking || ytDlpApplying}
                    className="settings-modal__dict-update-btn"
                  >
                    {ytDlpChecking ? t('settings.common.checking') : t('settings.common.checkUpdate')}
                  </button>
                  {ytDlpHasUpdate && ytDlpRemote && (
                    <button
                      type="button"
                      onClick={handleApplyYtDlpUpdate}
                      disabled={ytDlpApplying || ytDlpChecking}
                      className="settings-modal__save-btn"
                    >
                      {ytDlpApplying
                        ? ytDlpProgress
                          ? t('settings.ytdlp.downloading', {
                              received: formatBytes(ytDlpProgress.received),
                              total: formatBytes(ytDlpProgress.total),
                            })
                          : t('settings.ytdlp.preparing')
                        : t('settings.ytdlp.updateTo', {
                            version: ytDlpRemote.version,
                            bytes: formatBytes(ytDlpRemote.bytes),
                          })}
                    </button>
                  )}
                </div>
                <span className="settings-form-hint">{t('settings.ytdlp.hint')}</span>
              </div>

              <ComponentsSection key={componentsKey} />

              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.log.label')}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    onClick={handleOpenLogDirectory}
                    className="settings-modal__dict-update-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <FolderOpen size={12} />
                    {t('settings.log.openFolder')}
                  </button>
                </div>
                <span className="settings-form-hint">{t('settings.log.hint')}</span>
              </div>

              {/*
                原先这两格（「本机数据」只有一颗打开目录，「配音片段缓存」只能清一样东西）并成了
                下面这一栏：同一个 userData 里的落点分两处报体积，用户看不出还剩多少。
                onCleared 用来把上面那栏「按需组件」重读一遍——组件删完还挂着「已安装」就是谎话。
              */}
              <LocalDataSection onCleared={() => setComponentsKey((prev) => prev + 1)} />

              {/* 门面三平台都能起，这一格按「这个包里有没有 vv」出现：mac 是 bin/vv、Windows 是
                  bin/vv.cmd（#378），Linux 两支都不随包，在那里摆这一格就是许一个装不出来的承诺。
                  见 electron-builder.cjs 里 darwin / win32 那两个 extraResources 分支。 */}
              {hasAgentEntry && (
                <div className="settings-form-group">
                  <label className="settings-form-label">{t('settings.agent.label')}</label>
                  <select
                    className="settings-form-select"
                    value={values.agentApi}
                    onChange={(e) => setValues((prev) => ({ ...prev, agentApi: e.target.value }))}
                  >
                    {AGENT_API_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {t(opt.labelKey)}
                      </option>
                    ))}
                  </select>
                  {/* 引流只做「用户主动动作」这一种：这颗按钮不拦路、不弹窗、也不改变任何行为，
                      开关关着它照样在——想知道这条入口能干什么，点开官网那一节就行。 */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                    <button
                      type="button"
                      onClick={() => void handleOpenExternal(DOCS_CLI_URL)}
                      className="settings-modal__dict-update-btn"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <BookOpen size={12} />
                      {t('settings.agent.viewUsage')}
                    </button>
                  </div>
                  <span className="settings-form-hint">{t('settings.agent.hint')}</span>
                </div>
              )}

              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.docs.label')}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => void handleOpenExternal(DOCS_URL)}
                    className="settings-modal__dict-update-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <BookOpen size={12} />
                    {t('settings.docs.open')}
                  </button>
                </div>
                <span className="settings-form-hint">{t('settings.docs.hint')}</span>
              </div>

              <div className="settings-form-group">
                <label className="settings-form-label">{t('settings.feedback.label')}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleExportDiagnostics}
                    disabled={diagnosticsBusy}
                    className="settings-modal__dict-update-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <FileDown size={12} />
                    {diagnosticsBusy ? t('settings.feedback.exporting') : t('settings.feedback.export')}
                  </button>
                  <button
                    type="button"
                    onClick={handleContactDeveloper}
                    className="settings-modal__dict-update-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Mail size={12} />
                    {t('settings.feedback.mail')}
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyContactEmail}
                    className="settings-modal__dict-update-btn"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                  >
                    <Copy size={12} />
                    {t('settings.action.copyEmail')}
                  </button>
                  <span style={{ fontSize: 11, color: '#9AA5B8' }}>{CONTACT_EMAIL}</span>
                </div>
                <span className="settings-form-hint">{t('settings.feedback.hint')}</span>
              </div>
            </>
          )}
        </div>

        <div className="settings-modal__footer">
          {confirmDiscard ? (
            <>
              <span className="settings-modal__dirty-tip">{t('settings.footer.dirtyTip')}</span>
              <button
                onClick={() => setConfirmDiscard(false)}
                className="settings-modal__cancel-btn"
              >
                {t('settings.footer.keepEditing')}
              </button>
              <button onClick={onClose} className="settings-modal__save-btn">
                {t('settings.footer.discard')}
              </button>
            </>
          ) : (
            <>
              <button onClick={requestClose} className="settings-modal__cancel-btn">
                {hasPanelFields ? t('settings.footer.cancel') : t('settings.footer.close')}
              </button>
              {hasPanelFields && (
                <button onClick={handleSave} disabled={saving} className="settings-modal__save-btn">
                  {saving
                    ? restartsEngine
                      ? t('settings.footer.savingRestart')
                      : t('settings.footer.saving')
                    : t('settings.footer.save')}
                </button>
              )}
            </>
          )}
        </div>

        {/* 三档共用这一个弹窗（#222 重写第⑧步）：同一时刻只可能为一条方案开着，
            所以挂在设置窗口里、由 `profileDraft.capability` 自己决定画哪一档的那几格。
            它用 createPortal 画到 body 上，点它自己的遮罩不关窗——里面刚敲的地址和 Key 不该被一次误点丢掉。 */}
        {profileDraft && (
          <ProfileDialog
            draft={profileDraft}
            encryptable={encryptable}
            // 新建而这一档本来就一条都没有时不出现那颗勾选：第一条落盘自动是当前使用的
            showCurrentCheck={
              profileDraft.mode === 'edit' ||
              (profiles?.profiles[profileDraft.capability].length ?? 0) > 0
            }
            busy={profileBusy || draftSaving}
            onFieldChange={setDraftField}
            onSecretChange={setDraftSecret}
            onClearSecret={clearDraftSecret}
            onCurrentChange={setDraftCurrent}
            onSave={commitDialog}
            onCancel={closeDialog}
          />
        )}
      </div>
    </div>
  )
}
