/**
 * 字幕规矩判定（#356）：`vv check`、MCP 那把校验 tool 与（将来）界面共用的一份真相。
 *
 * 三层里只做两层：
 * - **L1 结构层**——本文件硬编码：能不能解析、序号、时间戳写法、倒挂/零时长、相邻重叠、控制字符与乱码。
 *   分级判据只有一条：**会不会有一条字幕上不了屏**。会丢的报 error（退出码 1），只是写法不标准但照样显示的报 warn。
 *   不分这两档的话，大量能正常播放的外来稿子会被整片拒掉，用户怀疑的是工具而不是文件。
 * - **L2 排版层**——阈值住 preset 数据文件（`src/data/subtitle-presets/*.json`），不是代码常量：
 *   每屏行数、每行字数、停留时长、阅读速度、相邻间隙、帧格。每条阈值必须带 `cite`（短，进报错文本）
 *   和 `source`（长，进末尾的出处表）。报错**不许写成「不合规」**，只写成「超本档上限 X —— 依据〈cite〉」：
 *   有的出处根本没给数字、二手转述之间还互相冲突，只有把来路印出来这句话才站得住。
 * - **L3 语言层不判**：译制稿那四条（去标点用半角空格断句、数字转汉字、重复三遍只上三次、删句头语气词）
 *   要的是改稿，与本应用「不自动改稿」「忠实转写」两条底线正面冲突，且需要 NLP。
 *
 * 两处故意不判，别当 bug 补回来：
 * 1. **相邻间隙 ≥0.08 秒**：界面那侧的不变量只保证「数组序＝时间序、相邻不重叠」（timelineEdit.ts），
 *    不保证留了间隙。判它会把自家合法产物报成红。三档 preset 里 `minGap` 都写 `off`，谁要谁自己开。
 * 2. **「出现/消失误差 ≤3 帧」**：那是对着原片量的；SRT 文件里既没有帧率也没有参考音轨，离线判不了。
 *    只有显式给了 `--fps`，才跑得起来那一条「落点不在这一部片子的帧格上」，而且它只出提示。
 *
 * 这一份不 import electron、不碰 DOM、不读文件：界面与 CLI 判的是同一个函数，两边不许出现两个数。
 */
import broadcastCnPreset from '../data/subtitle-presets/broadcast-cn.json'
import netflixCjkPreset from '../data/subtitle-presets/netflix-cjk.json'
import vvDefaultPreset from '../data/subtitle-presets/vv-default.json'
import {
  cuesFromSegments,
  parseSubtitle,
  type ParseIssue,
  type SubtitleCue,
  type SubtitleFormat,
} from './subtitleParse'
import { charCount } from './timelineEdit'
// 走 core 不走 `@/i18n`：这一份被 `electron/cli/vv.ts` 直接 import，而 `tsconfig.electron.json` 的
// lib 只有 ES2023（没有 DOM），index 那一层要摸 document 与 localStorage，沾上就直接编译失败（#256）
import { t, type MessageKey, type MessageVars } from '../i18n/core'

/** 一条规矩的四级开关：off＝不跑（进 skipped），info＝只出一条汇总，warn/error＝逐条 */
export const RULE_LEVELS = ['error', 'warn', 'info', 'off'] as const
export type RuleLevel = (typeof RULE_LEVELS)[number]
export type FindingLevel = Exclude<RuleLevel, 'off'>

/** preset 里必须写全的六条；少一条就报错——「没判」和「判过」不许在报告里长得一样 */
export const RULE_IDS = [
  'linesPerCue',
  'charsPerLine',
  'cueDuration',
  'readingSpeed',
  'minGap',
  'frameGrid',
] as const
export type RuleId = (typeof RULE_IDS)[number]

/**
 * 六条规矩在报告里的叫法。**存键而不是存句子**：这张表在模块顶层就建好了，写成中文常量等于把
 * 装载那一刻的语言钉死，取值时现查才跟着界面语言走（#256）。
 */
const RULE_LABEL: Record<RuleId, MessageKey> = {
  linesPerCue: 'subtitle.rule.linesPerCue',
  charsPerLine: 'subtitle.rule.charsPerLine',
  cueDuration: 'subtitle.rule.cueDuration',
  readingSpeed: 'subtitle.rule.readingSpeed',
  minGap: 'subtitle.rule.minGap',
  frameGrid: 'subtitle.rule.frameGrid',
}

function ruleLabel(ruleId: RuleId): string {
  return t(RULE_LABEL[ruleId])
}

/** 每条允许的数值旋钮；不在这里面的键（拼错的 `maxChars`）一律拒，免得它静默不生效 */
const RULE_KNOBS: Record<RuleId, readonly string[]> = {
  linesPerCue: ['max'],
  charsPerLine: ['max'],
  cueDuration: ['min', 'max'],
  readingSpeed: ['maxCharsPerSecond'],
  minGap: ['min'],
  frameGrid: [],
}
const COMMON_KEYS = ['level', 'cite', 'source', 'counting']

export interface RuleSpec {
  level: RuleLevel
  cite: string
  source: string
  counting?: string
  max?: number
  min?: number
  maxCharsPerSecond?: number
}

export interface SubtitlePreset {
  schema: number
  id: string
  title: string
  why: string
  rules: Record<RuleId, RuleSpec>
}

export interface Finding {
  layer: 'L1' | 'L2'
  level: FindingLevel
  /** L2 用 RuleId；L1 用细粒度 id，好让测试与 --json 按项计数 */
  rule:
    | RuleId
    | 'parse'
    | 'timestamp'
    | 'counter'
    | 'timing'
    | 'order'
    | 'overlap'
    | 'chars'
    | 'empty'
  /** L2 的尾部已拼上「—— 依据〈cite〉」 */
  message: string
  /** 第几条（1 基，按出现顺序）；一条 finding 涉及多条时省略，改在 message 里举例 */
  cue?: number
  /** 文件里的行号（1 基），指的就是下面那段原文所在的那一行；直接判定那条路没有文件，省略 */
  line?: number
  /** 文件上那一行原文，或越线的那一行台词：报错要能念回来 */
  detail?: string
}

export interface SkippedRule {
  rule: string
  label: string
  reason: string
}

export interface CheckReport {
  format: SubtitleFormat
  cueCount: number
  /** 归一化后的整份档位，含每条的 cite/source：--json 的消费方（agent）要能自己查依据 */
  preset: SubtitlePreset
  fps: number | null
  findings: Finding[]
  summary: { error: number; warn: number; info: number }
  checked: string[]
  skipped: SkippedRule[]
  /** 门槛只看「有没有 error」：warn/info 都不拦路 */
  exitCode: 0 | 1
}

export interface CheckOptions {
  preset: SubtitlePreset
  fps?: number | null
}

/** segments 的最小形状：与 TranscriptionSegment 一致，但不把渲染层的类型拖进 node 侧 */
export interface SegmentLike {
  startTime: number
  endTime: number
  text: string
}

// ——— 档位装载 ————————————————————————————————————————————————————

export type PresetResult = { ok: true; preset: SubtitlePreset } | { ok: false; errors: string[] }

const BUILTIN: Record<string, unknown> = {
  'vv-default': vvDefaultPreset,
  'broadcast-cn': broadcastCnPreset,
  'netflix-cjk': netflixCjkPreset,
}

/** 随包那三档的 id；`--preset <名字>` 只认这些，其余按文件路径读 */
export const BUILTIN_PRESET_IDS = Object.keys(BUILTIN)

export const DEFAULT_PRESET_ID = 'vv-default'

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readText(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null
}

function readNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

/**
 * 校验一份 preset，并把不认识的键挡在外面。
 *
 * `cite`/`source` 必填：这是「报错文本要把出处印出来」「不许说成官方要求」唯一的机制保证。
 * 手改的那份少写出处就装载不了，而不是生成一条没有依据的红——后者会把二手转述伪装成规范原文。
 */
export function validatePreset(raw: unknown, where: string): PresetResult {
  const errors: string[] = []
  if (!isRecord(raw)) {
    return {
      ok: false,
      errors: [t('subtitle.preset.notObject', { where })],
    }
  }

  const id = readText(raw.id)
  const title = readText(raw.title)
  const why = readText(raw.why)
  if (!id) errors.push(t('subtitle.preset.missingId', { where }))
  if (!title) errors.push(t('subtitle.preset.missingTitle', { where }))
  if (!why) errors.push(t('subtitle.preset.missingWhy', { where }))
  const schema = readNumber(raw.schema)
  if (schema !== 1) {
    errors.push(
      t('subtitle.preset.schema', {
        where,
        detail:
          raw.schema === undefined
            ? t('subtitle.preset.schemaUnset')
            : t('subtitle.preset.schemaIs', { value: String(raw.schema) }),
      })
    )
  }
  if (!isRecord(raw.rules)) errors.push(t('subtitle.preset.missingRules', { where }))
  if (errors.length > 0) return { ok: false, errors }

  const rawRules = raw.rules as Record<string, unknown>
  for (const key of Object.keys(rawRules)) {
    if (!(RULE_IDS as readonly string[]).includes(key)) {
      errors.push(t('subtitle.preset.unknownRule', { where, key, ids: RULE_IDS.join(t('ui.join.dun')) }))
    }
  }
  for (const ruleId of RULE_IDS) {
    if (!Object.prototype.hasOwnProperty.call(rawRules, ruleId)) {
      errors.push(t('subtitle.preset.missingRule', { where, ruleId, label: ruleLabel(ruleId) }))
    }
  }
  if (errors.length > 0) return { ok: false, errors }

  const rules = {} as Record<RuleId, RuleSpec>
  for (const ruleId of RULE_IDS) {
    const entry = rawRules[ruleId]
    if (!isRecord(entry)) {
      errors.push(t('subtitle.preset.ruleNotObject', { where, ruleId }))
      continue
    }
    const known = [...COMMON_KEYS, ...RULE_KNOBS[ruleId]]
    for (const key of Object.keys(entry)) {
      if (!known.includes(key)) {
        errors.push(t('subtitle.preset.unknownKey', { where, ruleId, key, keys: known.join(t('ui.join.dun')) }))
      }
    }
    if (typeof entry.level !== 'string' || !(RULE_LEVELS as readonly string[]).includes(entry.level)) {
      errors.push(t('subtitle.preset.badLevel', { where, ruleId, value: String(entry.level) }))
      continue
    }
    const cite = readText(entry.cite)
    const source = readText(entry.source)
    if (!cite) errors.push(t('subtitle.preset.missingCite', { where, ruleId }))
    if (!source) errors.push(t('subtitle.preset.missingSource', { where, ruleId }))
    let counting: string | undefined
    if (entry.counting !== undefined) {
      counting = readText(entry.counting) ?? undefined
      if (!counting) errors.push(t('subtitle.preset.badCounting', { where, ruleId }))
    }

    const spec: RuleSpec = { level: entry.level as RuleLevel, cite: cite ?? '', source: source ?? '' }
    if (counting) spec.counting = counting
    for (const knob of RULE_KNOBS[ruleId]) {
      const value = readNumber(entry[knob])
      if (value === null) {
        errors.push(t('subtitle.preset.knobNotNumber', { where, ruleId, knob, value: String(entry[knob]) }))
        continue
      }
      // minGap 的 min 允许 0（「只要不许重叠」那种档位）；其余边界写 0 等于把这条关掉，那该由 level: off 来说
      const allowZero = ruleId === 'minGap'
      if (allowZero ? value < 0 : value <= 0) {
        errors.push(
          t('subtitle.preset.knobBound', {
            where,
            ruleId,
            knob,
            bound: allowZero ? t('subtitle.preset.boundNonNegative') : t('subtitle.preset.boundPositive'),
            value,
          })
        )
        continue
      }
      if ((ruleId === 'linesPerCue' || ruleId === 'charsPerLine') && !Number.isInteger(value)) {
        errors.push(t('subtitle.preset.knobNotInteger', { where, ruleId, knob, value }))
        continue
      }
      if (knob === 'max' || knob === 'min') spec[knob] = value
      else spec.maxCharsPerSecond = value
    }
    if (ruleId === 'cueDuration' && spec.min !== undefined && spec.max !== undefined && spec.min >= spec.max) {
      errors.push(t('subtitle.preset.durationOrder', { where, min: spec.min, max: spec.max }))
    }
    rules[ruleId] = spec
  }

  if (errors.length > 0) return { ok: false, errors }
  return { ok: true, preset: { schema: 1, id: id!, title: title!, why: why!, rules } }
}

/** 随包档位也走一遍校验：随包文件写坏了要在这里响，而不是等到用户在用 */
export function builtinPreset(id: string): PresetResult {
  const raw = BUILTIN[id]
  if (raw === undefined) {
    return {
      ok: false,
      errors: [t('subtitle.preset.unknownBuiltin', { id, ids: BUILTIN_PRESET_IDS.join(t('ui.join.dun')) })],
    }
  }
  return validatePreset(raw, t('subtitle.preset.builtinWhere', { id }))
}

/** 三档必须都在、每条的出处字段一个都不能少（tests/subtitleSpec.test.ts 钉这条） */
export function builtinPresets(): SubtitlePreset[] {
  return BUILTIN_PRESET_IDS.map((id) => {
    const loaded = builtinPreset(id)
    if (!loaded.ok) throw new Error(loaded.errors.join(t('ui.join.semi')))
    return loaded.preset
  })
}

// ——— L1 结构层 ————————————————————————————————————————————————————

/** 替换符：读文件时那段字节没被认出来，屏幕上是个方框或问号（多半根本不是 UTF-8） */
const REPLACEMENT_CHAR = /\uFFFD/
/** 落单代理项：半个 emoji。文本再往下走会一路被丢成 ?，所以它算「上不了屏」 */
const LONE_SURROGATE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/
/** C0/C1 控制字符；\t 与换行留着（台词里制表符不算坏，换行已经被切成行） */
const CONTROL_CHAR = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F]/
/** 私有区：那是某个软件的图标字体，别的软件打开只有空白或方框 */
const PRIVATE_USE = /[\uE000-\uF8FF\u{F0000}-\u{FFFFD}\u{100000}-\u{10FFFD}]/u

/** 阈值边界上不许出现「0.999 秒，下限 1 秒」这种看着自相矛盾的读数：往下越线截尾，往上越线进一 */
function shown(n: number, digits: number, direction: 'down' | 'up'): string {
  const factor = 10 ** digits
  const adjusted = direction === 'down' ? Math.floor(n * factor) / factor : Math.ceil(n * factor) / factor
  return adjusted.toFixed(digits)
}

function truncate(text: string): string {
  return text.length > 60 ? `${text.slice(0, 60)}…` : text
}

/** 「第 3、7、12 条」——超过三处只举前三条并点名总数，一份坏文件不该刷 500 行同样的话 */
function sampleHits(indexes: number[]): string {
  const head = indexes.slice(0, 3).map((n) => t('subtitle.cueItem', { n })).join(t('ui.join.dun'))
  return indexes.length > 3 ? t('subtitle.cueItemMore', { head, total: indexes.length }) : head
}

/**
 * 同一件坏法只出一条：句子交给字典，命中的那几条由 `{hits}` 现取（超过三处收口成「共 N 条」）。
 * 其余要填的数（如「共 5 处」那种尾巴）由调用点算好传进来，判据本身不在这儿。
 */
function pushAggregate(
  findings: Finding[],
  level: FindingLevel,
  rule: Finding['rule'],
  cues: SubtitleCue[],
  indexes: number[],
  key: MessageKey,
  vars?: MessageVars,
): void {
  if (indexes.length === 0) return
  const first = cues.find((cue) => cue.index === indexes[0])
  const finding: Finding = {
    layer: 'L1',
    level,
    rule,
    message: t(key, { hits: sampleHits(indexes), ...vars }),
  }
  if (first && first.line > 0) {
    finding.line = first.line
    if (first.timing) finding.detail = truncate(first.timing)
  }
  findings.push(finding)
}

/** 一处一条的 L1：这些天生只可能零星出现，全列不算刷屏 */
function pushPerCue(
  findings: Finding[],
  level: FindingLevel,
  rule: Finding['rule'],
  cue: SubtitleCue,
  message: string,
): void {
  const finding: Finding = { layer: 'L1', level, rule, cue: cue.index, message }
  if (cue.line > 0) {
    finding.line = cue.line
    if (cue.timing) finding.detail = truncate(cue.timing)
  }
  findings.push(finding)
}

function checkStructure(
  cues: SubtitleCue[],
  issues: ParseIssue[],
  format: SubtitleFormat,
  findings: Finding[],
): void {
  // 解析器说「这一块我没认出来」的一律 error：那是整块上不了屏的坏法
  for (const issue of issues) {
    const finding: Finding = { layer: 'L1', level: 'error', rule: 'parse', message: issue.message }
    if (issue.line !== null) finding.line = issue.line
    if (issue.snippet) finding.detail = truncate(issue.snippet)
    findings.push(finding)
  }

  // 时间戳写法分软硬：WebVTT 的语法只认点号加三位毫秒，写错的条浏览器整条丢（error）；
  // SRT 没有正式规范，逗号写成了点照样播，只是跨软件时最容易掉时间（warn）。
  const commaInVtt: number[] = []
  const dotInSrt: number[] = []
  const digitsOff: number[] = []
  const noMillis: number[] = []
  for (const cue of cues) {
    for (const time of [cue.start, cue.end]) {
      if (time.delimiter === null) {
        noMillis.push(cue.index)
        continue
      }
      if (format === 'srt' && time.delimiter === '.') dotInSrt.push(cue.index)
      if (format === 'vtt' && time.delimiter === ',') commaInVtt.push(cue.index)
      if (time.fractionDigits !== 3) digitsOff.push(cue.index)
    }
  }
  pushAggregate(findings, 'error', 'timestamp', cues, commaInVtt, 'subtitle.stampCommaInVtt')
  pushAggregate(findings, 'warn', 'timestamp', cues, dotInSrt, 'subtitle.stampDotInSrt')
  pushAggregate(
    findings,
    format === 'vtt' ? 'error' : 'warn',
    'timestamp',
    cues,
    digitsOff,
    'subtitle.stampMillisDigits',
  )
  pushAggregate(findings, 'warn', 'timestamp', cues, noMillis, 'subtitle.stampNoMillis')

  // 序号：SRT 的写法是每条一个自增数字。VTT 不需要，所以不判。
  if (format === 'srt') {
    const noNumber: number[] = []
    const jumps: string[] = []
    const jumpedAt: number[] = []
    let previous: number | null = null
    for (const cue of cues) {
      if (cue.number === null) {
        noNumber.push(cue.index)
        continue
      }
      if (previous !== null && cue.number !== previous + 1) {
        jumps.push(t('subtitle.counterJump', { cue: cue.index, from: previous, to: cue.number }))
        jumpedAt.push(cue.index)
      }
      previous = cue.number
    }
    // 这两条都是 warn：缺序号或跳号在 libass 那一类渲染器里照样逐条上屏，只有少数按序号排序的对账工具会在意
    pushAggregate(findings, 'warn', 'counter', cues, noNumber, 'subtitle.counterMissing')
    if (jumps.length > 0) {
      pushAggregate(findings, 'warn', 'counter', cues, jumpedAt, 'subtitle.counterGaps', {
        jumps: jumps.slice(0, 3).join(t('ui.join.semi')),
        more: jumps.length > 3 ? t('subtitle.counterMore', { count: jumps.length }) : '',
      })
    }
  }

  // 落点本身：倒挂与零时长都是「这一条播不出来」，所以 error
  for (const cue of cues) {
    const duration = cue.end.value - cue.start.value
    if (duration < 0) {
      pushPerCue(
        findings,
        'error',
        'timing',
        cue,
        t('subtitle.timingReversed', {
          cue: cue.index,
          seconds: shown(Math.abs(duration), 3, 'up'),
        }),
      )
    } else if (duration === 0) {
      pushPerCue(findings, 'error', 'timing', cue, t('subtitle.timingZero', { cue: cue.index }))
    }
  }

  // 相邻两条：「数组序＝时间序、相邻不重叠」是播放器、配音铺轴与导出三处共同的前提，破了要当场点名
  for (let i = 1; i < cues.length; i++) {
    const prev = cues[i - 1]!
    const cur = cues[i]!
    if (cur.start.value < prev.start.value) {
      pushPerCue(
        findings,
        'error',
        'order',
        cur,
        t('subtitle.orderReversed', {
          cue: cur.index,
          start: shown(cur.start.value, 3, 'up'),
          prevCue: prev.index,
          prevStart: shown(prev.start.value, 3, 'down'),
        }),
      )
    } else if (cur.start.value < prev.end.value) {
      pushPerCue(
        findings,
        'error',
        'overlap',
        cur,
        t('subtitle.overlap', {
          prevCue: prev.index,
          prevEnd: shown(prev.end.value, 3, 'up'),
          cue: cur.index,
          start: shown(cur.start.value, 3, 'down'),
          overlap: shown(prev.end.value - cur.start.value, 3, 'up'),
        }),
      )
    }
  }

  const glyphKinds: { re: RegExp; level: FindingLevel; key: MessageKey }[] = [
    { re: REPLACEMENT_CHAR, level: 'error', key: 'subtitle.glyphReplacement' },
    { re: LONE_SURROGATE, level: 'error', key: 'subtitle.glyphSurrogate' },
    { re: CONTROL_CHAR, level: 'error', key: 'subtitle.glyphControl' },
    { re: PRIVATE_USE, level: 'warn', key: 'subtitle.glyphPrivateUse' },
  ]
  for (const kind of glyphKinds) {
    const hits: number[] = []
    for (const cue of cues) {
      if (cue.lines.some((line) => kind.re.test(line))) hits.push(cue.index)
    }
    pushAggregate(findings, kind.level, 'chars', cues, hits, kind.key)
  }

  const blank: number[] = []
  for (const cue of cues) {
    if (cue.lines.length === 0) blank.push(cue.index)
  }
  // 空台词不拦路：自家产物里它可能是一段故意留白的空档，内容没坏
  pushAggregate(findings, 'warn', 'empty', cues, blank, 'subtitle.emptyCue')
}

// ——— L2 排版层（阈值与出处都来自档位）——————————————————————————————————

interface Violation {
  cue?: number
  line?: number
  detail?: string
  message: string
}

/** 关掉某条的理由不能只写「没判」，要说清为什么这条值得关掉（前四条同一句，存键不存句子，理由同上） */
const OFF_REASON: Record<RuleId, MessageKey> = {
  linesPerCue: 'subtitle.off.default',
  charsPerLine: 'subtitle.off.default',
  cueDuration: 'subtitle.off.default',
  readingSpeed: 'subtitle.off.default',
  minGap: 'subtitle.off.minGap',
  frameGrid: 'subtitle.off.frameGrid',
}

/** 跨行不加额外字符：CPS 数的是上屏字符，那个换行本身不上屏 */
function totalChars(cue: SubtitleCue): number {
  return cue.lines.reduce((sum, line) => sum + charCount(line), 0)
}

/**
 * 越线的是上屏的字时，原文要念台词：时间行那一串 `-->` 在报错里已经被复述过一遍数字，
 * 再念一次等于把真正要改的那几个字藏起来。
 *
 * 行号跟着原文走：台词紧挨在时间行下面，第 position 行就在 `cue.line + 1 + position`。
 * 直接判定那条路没有文件（`cue.line` 是 0），给不出行号，但台词照样是台词。
 * 多行时用 `⏎` 表示那个硬换行——它是判据的一部分（每屏几行），不能糊成空格。
 */
function citeText(cue: SubtitleCue, position?: number): { line?: number; detail?: string } {
  const picked = position === undefined ? cue.lines : cue.lines.slice(position, position + 1)
  const detail = picked.join('⏎')
  if (detail === '') return {}
  return { line: cue.line > 0 ? cue.line + 1 + (position ?? 0) : undefined, detail }
}

function layoutViolations(
  ruleId: RuleId,
  spec: RuleSpec,
  cues: SubtitleCue[],
  fps: number | null,
): Violation[] {
  switch (ruleId) {
    case 'linesPerCue': {
      const max = spec.max ?? 0
      const hits: Violation[] = []
      for (const cue of cues) {
        if (cue.lines.length > max) {
          const quote = citeText(cue)
          hits.push({
            cue: cue.index,
            line: quote.line,
            detail: quote.detail,
            message: t('subtitle.overLines', { cue: cue.index, lines: cue.lines.length, max }),
          })
        }
      }
      return hits
    }
    case 'charsPerLine': {
      const max = spec.max ?? 0
      const hits: Violation[] = []
      for (const cue of cues) {
        cue.lines.forEach((line, position) => {
          const count = charCount(line)
          if (count <= max) return
          const quote = citeText(cue, position)
          hits.push({
            cue: cue.index,
            line: quote.line,
            detail: quote.detail,
            message: t('subtitle.overChars', {
              cue: cue.index,
              line: position + 1,
              count,
              max,
            }),
          })
        })
      }
      return hits
    }
    case 'cueDuration': {
      const min = spec.min ?? 0
      const max = spec.max ?? Number.POSITIVE_INFINITY
      const hits: Violation[] = []
      for (const cue of cues) {
        const duration = cue.end.value - cue.start.value
        // 倒挂与零时长归 L1 报红，这里不重复念一遍
        if (duration <= 0) continue
        if (duration < min) {
          hits.push({
            cue: cue.index,
            line: cue.line || undefined,
            detail: cue.timing || undefined,
            message: t('subtitle.shortCue', {
              cue: cue.index,
              seconds: shown(duration, 3, 'down'),
              min,
            }),
          })
        } else if (duration > max) {
          hits.push({
            cue: cue.index,
            line: cue.line || undefined,
            detail: cue.timing || undefined,
            message: t('subtitle.longCue', {
              cue: cue.index,
              seconds: shown(duration, 3, 'up'),
              max,
            }),
          })
        }
      }
      return hits
    }
    case 'readingSpeed': {
      const max = spec.maxCharsPerSecond ?? 0
      const hits: Violation[] = []
      for (const cue of cues) {
        const duration = cue.end.value - cue.start.value
        const chars = totalChars(cue)
        if (duration <= 0 || chars === 0) continue
        const speed = chars / duration
        if (speed > max) {
          const quote = citeText(cue)
          hits.push({
            cue: cue.index,
            line: quote.line,
            detail: quote.detail,
            message: t('subtitle.fastReading', {
              cue: cue.index,
              chars,
              seconds: shown(duration, 3, 'down'),
              speed: shown(speed, 2, 'up'),
              max,
            }),
          })
        }
      }
      return hits
    }
    case 'minGap': {
      const min = spec.min ?? 0
      const hits: Violation[] = []
      for (let i = 1; i < cues.length; i++) {
        const prev = cues[i - 1]!
        const cur = cues[i]!
        const gap = cur.start.value - prev.end.value
        // 负数就是重叠，那是 L1 已经报红的那一件事，这里不再叠一条
        if (gap < 0) continue
        if (gap < min) {
          hits.push({
            cue: cur.index,
            line: cur.line || undefined,
            detail: cur.timing || undefined,
            message: t('subtitle.smallGap', {
              prevCue: prev.index,
              cue: cur.index,
              gap: shown(gap, 3, 'up'),
              min,
            }),
          })
        }
      }
      return hits
    }
    case 'frameGrid': {
      if (fps === null) return []
      // 这条没有容差旋钮可写：离线最多偏离半帧，而规范给的容差本来就是三帧，所以半帧这条判不出「越线」。
      // 报的只能是「有多少落点不在这部片子的帧格上、最远差多少毫秒」——烧字幕时它们会被挪到最近的帧上。
      let off = 0
      let worstMs = 0
      for (const cue of cues) {
        for (const value of [cue.start.value, cue.end.value]) {
          const frames = value * fps
          const deviationMs = (Math.abs(frames - Math.round(frames)) / fps) * 1000
          if (deviationMs <= 1e-6) continue
          off += 1
          if (deviationMs > worstMs) worstMs = deviationMs
        }
      }
      if (off === 0) return []
      return [
        {
          message: t('subtitle.offGrid', {
            fps,
            count: off,
            ms: shown(worstMs, 1, 'up'),
          }),
        },
      ]
    }
    default:
      return []
  }
}

function emitLayout(
  findings: Finding[],
  ruleId: RuleId,
  spec: RuleSpec,
  level: FindingLevel,
  violations: Violation[],
): void {
  if (violations.length === 0) return
  if (level === 'info') {
    // info 就是一条汇总：这正是 vv-default 那种「只报数、不拦路」的档位的实现方式
    const examples = violations.slice(0, 3).map((violation) => violation.message).join(t('ui.join.semi'))
    const more = violations.length > 3 ? t('subtitle.moreExamples', { count: violations.length - 3 }) : ''
    findings.push({
      layer: 'L2',
      level: 'info',
      rule: ruleId,
      message: t('subtitle.infoSummary', {
        label: ruleLabel(ruleId),
        count: violations.length,
        examples,
        more,
        cite: spec.cite,
      }),
    })
    return
  }
  for (const violation of violations) {
    const finding: Finding = {
      layer: 'L2',
      level,
      rule: ruleId,
      message: t('subtitle.withBasis', { message: violation.message, cite: spec.cite }),
    }
    if (violation.cue !== undefined) finding.cue = violation.cue
    if (violation.line !== undefined) finding.line = violation.line
    if (violation.detail) finding.detail = truncate(violation.detail)
    findings.push(finding)
  }
}

function checkLayout(
  cues: SubtitleCue[],
  preset: SubtitlePreset,
  fps: number | null,
  findings: Finding[],
  checked: string[],
  skipped: SkippedRule[],
): void {
  for (const ruleId of RULE_IDS) {
    const spec = preset.rules[ruleId]
    const level: RuleLevel = spec.level
    if (level === 'off') {
      skipped.push({ rule: ruleId, label: ruleLabel(ruleId), reason: t(OFF_REASON[ruleId]) })
      continue
    }
    if (ruleId === 'frameGrid' && fps === null) {
      skipped.push({
        rule: ruleId,
        label: ruleLabel(ruleId),
        reason: t('subtitle.noFpsSkip'),
      })
      continue
    }
    checked.push(ruleLabel(ruleId))
    emitLayout(findings, ruleId, spec, level, layoutViolations(ruleId, spec, cues, fps))
  }
}

// ——— 入口 ————————————————————————————————————————————————————————

function judge(
  cues: SubtitleCue[],
  issues: ParseIssue[],
  format: SubtitleFormat,
  options: CheckOptions,
): CheckReport {
  const fps = options.fps ?? null
  const findings: Finding[] = []
  const checked: string[] = []
  const skipped: SkippedRule[] = []
  checkStructure(cues, issues, format, findings)
  checkLayout(cues, options.preset, fps, findings, checked, skipped)
  const summary = { error: 0, warn: 0, info: 0 }
  for (const finding of findings) summary[finding.level] += 1
  return {
    format,
    cueCount: cues.length,
    preset: options.preset,
    fps,
    findings,
    summary,
    checked,
    skipped,
    exitCode: summary.error > 0 ? 1 : 0,
  }
}

/** 判一份文件原文（`vv check`、MCP 那把 tool 走这里） */
export function checkSubtitleText(text: string, options: CheckOptions): CheckReport {
  const parsed = parseSubtitle(text)
  return judge(parsed.cues, parsed.issues, parsed.format, options)
}

/** 判界面里那份 segments：时间点先过一遍导出那把尺，两条路的结论必须一字不差 */
export function checkSegments(
  segments: SegmentLike[],
  options: CheckOptions,
  format: SubtitleFormat = 'srt',
): CheckReport {
  return judge(cuesFromSegments(segments, format), [], format, options)
}

// ——— 给人看的排版 ——————————————————————————————————————————————————
//
// 这一段是 `vv check` 打到自己标准输出的那份报告骨架，按 `src/i18n/tables/spec.ts` 头部第三条口径
// **留在中文里**：那份 stdout 是脚本与 agent 的解析接口（`tests/vvCli.test.ts` 按整行对账），不是界面。
// 只有这里读到的 `label`／`checked`／`skipped` 来自字典——CLI 从不设语言，core 那侧恒为中文（#256）。

const LEVEL_MARK: Record<FindingLevel, string> = { error: '错误', warn: '警告', info: '提示' }

const LAYER_TITLE: Record<'L1' | 'L2', string> = {
  L1: '结构层（这一层不看档位，文件自己就能判）',
  L2: '排版层（阈值与出处来自档位）',
}

/** L3 不判这件事要跟着报告走：一份「全绿」的输出容易被读成「这稿子能交」 */
export const SCOPE_NOTE =
  '这里只判「文件自己就能判」的两层。译制稿那四条文字改写——去标点用半角空格断句、数字转汉字、重复三遍只上三次、删句头语气词——属 L3，本工具不判：判它要的是改稿，而这个应用的两条底线是不自动改稿、忠实转写。'

function knobText(ruleId: RuleId, spec: RuleSpec): string {
  switch (ruleId) {
    case 'linesPerCue':
      return `上限 ${spec.max} 行`
    case 'charsPerLine':
      return `上限 ${spec.max} 字`
    case 'cueDuration':
      return `${spec.min}–${spec.max} 秒`
    case 'readingSpeed':
      return `上限 ${spec.maxCharsPerSecond} 字每秒`
    case 'minGap':
      return `不小于 ${spec.min} 秒`
    case 'frameGrid':
      return '按 --fps 判落点'
    default:
      return ''
  }
}

/** 人看的那份输出：先结论、再逐条、再「哪些没判」、最后每条阈值的来路 */
export function renderReport(report: CheckReport, file?: string): string {
  const out: string[] = []
  out.push(
    `${file ? `校验 ${file}` : '校验'}：${report.format === 'srt' ? 'SRT' : 'WebVTT'}，${report.cueCount} 条字幕`,
  )
  out.push(
    `档位：${report.preset.title}（${report.preset.id}）${report.fps === null ? '' : ` · 帧率 ${report.fps} fps`}`,
  )

  if (report.findings.length === 0) out.push('判过的项目没有一条越线。')
  for (const layer of ['L1', 'L2'] as const) {
    const group = report.findings.filter((finding) => finding.layer === layer)
    if (group.length === 0) continue
    out.push('', `〔${LAYER_TITLE[layer]}〕`)
    for (const finding of group) {
      out.push(`  ${LEVEL_MARK[finding.level]}｜${finding.message}`)
      if (finding.detail) {
        out.push(`      原文${finding.line === undefined ? '' : `（第 ${finding.line} 行）`}：${finding.detail}`)
      }
    }
  }

  out.push(
    '',
    `合计：错误 ${report.summary.error} 条 · 警告 ${report.summary.warn} 条 · 提示 ${report.summary.info} 条`,
    report.summary.error > 0 ? '有错误，这一趟拦路（退出码 1）。' : '没有错误：警告与提示都不拦路（退出码 0）。',
  )

  if (report.checked.length > 0) out.push(`判了：${report.checked.join('、')}`)
  if (report.skipped.length > 0) {
    out.push('未判：')
    for (const item of report.skipped) out.push(`  · ${item.label} —— ${item.reason}`)
  }

  const cited = RULE_IDS.filter((ruleId) => report.preset.rules[ruleId].level !== 'off')
  out.push('', '这一档每条阈值的来路（报错里的「依据」就是这张表，它不是官方红线）：')
  for (const ruleId of cited) {
    const spec = report.preset.rules[ruleId]
    out.push(`  · ${ruleLabel(ruleId)} ${knobText(ruleId, spec)} —— ${spec.cite}`)
    out.push(`      ${spec.source}`)
    if (spec.counting) out.push(`      数法：${spec.counting}`)
  }
  out.push(`  这一档为什么这么取：${report.preset.why}`)
  out.push('', SCOPE_NOTE)
  return out.join('\n')
}