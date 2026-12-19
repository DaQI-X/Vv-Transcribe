/**
 * 设置里的「测试连接 / 检查引擎状态」
 *
 * 为什么必须真发一次请求：只探活（GET /v1/models 之类）证明不了这套配置能干活。
 * 模型名写错是最常见的失败，而绝大多数兼容网关对任意模型名都照常返回 200 列表，
 * 探活全绿、真正转写时才报错。所以这里带上 1 秒静音音频和一条最小校对样例，
 * 走的就是干活时那两个接口，把失败提前到用户还在填表的时候。
 *
 * 测试用的是表单里的当前值，不读已保存设置、也不写盘 —— 用户应当在「没点保存」的情况下
 * 就能验证刚填的这组配置。
 *
 * 云端那几条腿都靠真发请求；本地配音那一腿是「起引擎 + 真合成一句」（见 testLocalTTS）：
 * 它没有接口可探，而且「服务能收请求」和「模型能出声」之间还隔着解包与惰性加载两步。
 */
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { randomUUID } from 'node:crypto'
import { rm } from 'node:fs/promises'
import { logger } from './logger'
import { normalizeApiBase, normalizeLocalVoice, normalizeTtsEngine } from './settingsService'
import { getLocalEngineDetail } from './asrServiceManager'
import {
  COMPONENT_ROW_TITLES,
  getLocalTtsStatus,
  missingComponentsMessage,
  normalizeLocalTtsEngine,
  parseLocalTtsSid,
  synthesizeLocally,
} from './localTtsEngine'
import { hasActiveTTSSynthesis } from './ttsService'
import {
  buildSpeechRequest,
  normalizeTtsVendor,
  readSpeechAudio,
  ttsVendorNeedsModel,
  ttsVendorNeedsVoice,
  ttsVendorProbeVoice,
  TTS_VENDOR_NAMES,
  TTS_VENDOR_RESOURCE_ID,
  type TtsAudioResult,
} from './ttsVendor'
import {
  ASR_VENDOR_DEFAULT_MODEL,
  ASR_VENDOR_NAMES,
  asrVendorUsesOrderFlow,
  buildAsrRequest,
  normalizeAsrVendor,
  readAsrResponse,
  type AsrReadResult,
} from './asr/asrVendor'
import {
  IFLYTEK_FAIL_SILENT,
  IFLYTEK_PROBE_DEADLINE_MS,
  iflytekFailTypeMessage,
  runIflytekOrderFlow,
  type IflytekFlowResult,
} from './asr/iflytekAsr'
import { engineBinaryInManifest } from './componentService'
import { AI_CHAT_PATH, DEFAULT_PROMPT } from './ai/openaiCompatible'
import { appendApiPath } from './apiPath'
// 相对路径而非 @/ 别名：主进程这条 build 链（vite.config.ts 里 electron 那两项）没有配别名，
// 用 @/ 会在打包时才炸，tsc 却是过的
import { formatBytes } from '../../../src/utils/formatBytes'
import { t, type MessageKey } from '../../../src/i18n/core'

export type TestLevel = 'pass' | 'warn' | 'fail'

export interface TestOutcome {
  /** pass=可以直接干活；warn=能用但有会让工作阶段掉级的坑；fail=干活一定失败 */
  level: TestLevel
  /** 一句话结论，加粗显示 */
  title: string
  /** 人话解释 + 下一步该改什么 */
  message: string
}

export interface AsrTestValues {
  /** 云端／本地这一档（不是厂商）——名字沿用界面那格，别和下面的 vendor 混 */
  provider: string
  /**
   * 云端走哪一家（'openai' | 'minimax' | 'iflytek'），决定这次自检发的请求长什么样。
   * 表单里带了这一格就按它测；没带（空串）落回 OpenAI 兼容——与真转写的取值口径同一个函数。
   */
  vendor?: string
  apiBase: string
  apiKey: string
  model: string
  /**
   * 讯飞那一家的另外两样凭据（1.1.2，#343）。别家不看这两格；讯飞三样少一样签名就不成立，
   * 所以自检在发请求之前先把它们数齐——真发一趟只会回一句 100009「签名校验不通过」，
   * 用户看不出到底少的是哪一格。
   * `apiSecret` 走 safeStorage，界面传来的是解密后的值，用完即弃，不进日志（见 logRedact）。
   */
  appId?: string
  apiSecret?: string
}

export interface AITestValues {
  apiBase: string
  apiKey: string
  model: string
}

export interface TTSTestValues {
  /**
   * 配音引擎档（'cloud' | 'local'）。不传按云端处理——界面表单在用户还没点保存时也要能测，
   * 所以这一档必须跟着表单走，不能读已保存设置（那样测的就不是他刚选的那个组合了）。
   */
  engine?: string
  /** 本地档要用哪个引擎（如 sherpa-onnx-vits-zh-ll / kokoro-multi-lang-v1_1），同样来自表单当前值 */
  localEngine?: string
  /**
   * 云端档走哪一家（'openai' | 'minimax' | 'dashscope' | 'volc'），决定这次自检发的请求是什么形状。
   * 表单里带了这一格就按它测；没带时（配音页那颗按钮只带地址/Key/模型）由 settingsHandlers
   * 回落成设置里保存的那一份——测的必须是干活时那一家，理由与下面音色那一项相同。
   */
  provider?: string
  apiBase: string
  apiKey: string
  model: string
  /**
   * 资源编号（1.1.2，#342）：那一格只在豆包时画得出来（`TTS_VENDOR_RESOURCE_ID` 里不是 null 的一家）。
   * 豆包拿它选「哪一版配音服务」，标准音色与复刻音色是两条不同的编号，所以它既不是模型也不是密钥。
   */
  resourceId?: string
  /**
   * 云端＝服务商的音色名，本地＝音色编号。
   * 本地档跟着表单走：表单换引擎时把编号归回第一个，这一档测的就是换完那档的第一个说话人；
   * 表单没带（空串）按真配音同一口径落回推荐档 0，不拦人——1.1.0 起设置页没有这一格，空串才是常态。
   * 云端档面板上没有这一格（1.1.0 起音色不在方案里），传来的空串由 settingsHandlers 回落成
   * 设置里那一份全局值。两边都空时：OpenAI 兼容那档干脆不发这一项（有些模型不收音色），
   * MiniMax、阿里云百炼与豆包那三家必填，空着就当场判「还测不了」（1.1.1 起按厂商分叉）。
   */
  voice: string
}

const TEST_TIMEOUT_MS = 30_000

/**
 * 配音这一腿单独放宽到 60 秒，与 ttsService 里真实合成的超时对齐。
 * 共用 30 秒会出现「自检报超时、批量配音却跑得通」的分歧，那种结论比不测更误导。
 */
const TTS_TEST_TIMEOUT_MS = 60_000

/** HTTP 状态码 → 用户能照着做的解释。键是常见错误码，其余走兜底文案 */
const STATUS_HINTS: Record<number, MessageKey> = {
  400: 'main.conn.hint400',
  401: 'main.conn.hint401',
  403: 'main.conn.hint403',
  // 404 的两种成因要分开说：地址填深了（粘了完整端点）和模型名不存在。
  // 旧那句「检查是否填成站点根地址」把方向写反了——根地址才是对的，这次 404 就是这么来的。
  // 1.1.1 起「已经是这条端点」的地址按原话打、不再二次接路径（见 apiPath.appendApiPath），
  // 所以这句不能只说「只该填到根」；最终地址由 httpFail 念出来，对照对方文档即可
  404: 'main.conn.hint404',
  405: 'main.conn.hint405',
  408: 'main.conn.hint408',
  413: 'main.conn.hint413',
  422: 'main.conn.hint422',
  429: 'main.conn.hint429',
}

/**
 * `url` 是这一次真的打出去的那个地址（归一化后的根 + 应用自己接上的路径）。
 * 报 404 时只说「检查地址」用户没法自查：他粘的是文档里的原话，看不出应用在后面又接了一层。
 * 把最终 URL 念出来，路径拼错这件事当场就能自己看出来；这里绝不带 Key。
 */
function httpFail(status: number, body: string, url?: string): TestOutcome {
  const hint = STATUS_HINTS[status] ? t(STATUS_HINTS[status]) : (status >= 500 ? t('main.conn.serverBusy') : t('main.conn.serverError'))
  const snippet = body.replace(/\s+/g, ' ').trim().slice(0, 200)
  const where = url ? t('main.conn.requestUrl', { url }) : ''
  return {
    level: 'fail',
    title: t('main.conn.httpTitle', { status }),
    message: snippet ? `${hint}${where}${t('main.conn.serverNote', { snippet })}` : `${hint}${where}`,
  }
}

/**
 * undici 把真实原因藏在 err.cause 里，直接抛给用户只会看到一句 "fetch failed"。
 * 这里按错误码翻成可操作的中文。
 */
function connectFail(err: unknown): TestOutcome {
  const e = err as Error & { cause?: { code?: string; message?: string } }
  const code = String(e.cause?.code || '').toUpperCase()
  const raw = e.cause?.message || e.message || String(err)

  let hint: string
  // TimeoutError 是 AbortSignal.timeout 到点时抛的那个名字（不是 AbortError），
  // 漏掉它会把一次「等响应等太久」报成「无法建立连接」
  if (e.name === 'AbortError' || e.name === 'TimeoutError' || code.includes('TIMEOUT')) {
    hint = t('main.conn.timeoutHint')
  } else if (code.includes('ENOTFOUND') || code.includes('EAI_AGAIN')) {
    hint = t('main.conn.dnsHint')
  } else if (code.includes('ECONNREFUSED')) {
    hint = t('main.conn.refusedHint')
  } else if (code.includes('ECONNRESET')) {
    hint = t('main.conn.resetHint')
  } else if (code.includes('CERT') || code.includes('SSL') || code.includes('SELF_SIGNED')) {
    hint = t('main.conn.tlsHint')
  } else if (code.includes('PROXY') || code.includes('TUNNEL')) {
    hint = t('main.conn.proxyHint')
  } else {
    hint = t('main.conn.noConnect')
  }

  logger.warn('ConnTest', 'connect failed', { code, raw })
  // 括号里给原始原因：错误码经常是空的，只剩一句 TypeError 对用户毫无意义
  const label = code || raw
  return { level: 'fail', title: t('main.conn.cantConnectTitle'), message: t('main.conn.connectMsg', { hint, label }) }
}

/** 亚秒级请求显示成「0.0 秒」会像坏了，这种情况下直接给毫秒 */
function formatLatency(ms: number): string {
  return ms < 1000
    ? t('main.conn.latencyMs', { ms: Math.max(10, Math.round(ms / 10) * 10) })
    : t('main.conn.latencySec', { sec: (ms / 1000).toFixed(1) })
}

/**
 * 自检产物的体积：两档共用一句话，0 字节在上面已经被拦成失败了。
 * 尺子用 src/utils/formatBytes.ts 那一把（1000 进位），和界面「按需组件」「关于」里念出来的体积
 * 同源。以前这里自己按 1024 除一遍，结果是同一份产物在自检弹窗里和在设置页里数字对不上——
 * 用户只会当成应用自己不清楚自己在说什么。
 */
function audioSize(bytes: number): string {
  return t('main.conn.audioSize', { size: formatBytes(bytes) })
}

/** 校验地址是否可作为请求前缀；返回 null 表示通过，否则返回该改什么 */
function invalidBase(base: string): string | null {
  if (!base) return t('main.conn.baseEmpty')
  let url: URL
  try {
    url = new URL(base)
  } catch {
    return t('main.conn.baseIncomplete', { base })
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    return t('main.conn.baseScheme', { scheme: url.protocol })
  }
  return null
}

/**
 * 1 秒 16kHz 单声道静音 PCM WAV，在内存里拼，不落盘也不打进安装包。
 * 静音是为了让成本压到最低：它只考察「鉴权是否通过、模型名是否存在、能不能解码并回结构」，
 * 不考察识别质量。
 */
function buildSilentWav(seconds = 1): Buffer {
  const sampleRate = 16000
  const dataSize = sampleRate * seconds * 2
  const buf = Buffer.alloc(44 + dataSize)

  buf.write('RIFF', 0)
  buf.writeUInt32LE(36 + dataSize, 4)
  buf.write('WAVE', 8)
  buf.write('fmt ', 12)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20) // PCM
  buf.writeUInt16LE(1, 22) // mono
  buf.writeUInt32LE(sampleRate, 24)
  buf.writeUInt32LE(sampleRate * 2, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(dataSize, 40)
  return buf
}

/** provider=local 时不叫「测试连接」，因为没有任何连接可测，改成查本机引擎 */
async function checkLocalEngine(): Promise<TestOutcome> {
  const detail = await getLocalEngineDetail()
  if (!detail.ready) {
    return {
      level: 'fail',
      title: t('main.conn.engineUnavailTitle'),
      message: detail.error || t('main.conn.engineNoAnswer'),
    }
  }

  // 档位只报引擎自己说的，不读设置：这里要说的是「此刻干活用的是哪一档」，
  // 用户表单里刚改还没保存的值不算数，报出来只会让人以为已经生效了
  const tierNote = detail.loadedModel ? t('main.conn.tierNote', { model: detail.loadedModel }) : ''
  const modelNote = detail.modelLoaded
    ? t('main.conn.modelLoaded', { tierNote })
    : t('main.conn.modelNotLoaded')
  if (detail.protocol !== null && detail.protocol < 2) {
    return {
      level: 'warn',
      title: t('main.conn.oldProtoTitle'),
      message: t('main.conn.oldProtoMsg', { protocol: detail.protocol }),
    }
  }
  return {
    level: 'pass',
    title: t('main.conn.engineOkTitle'),
    message: t('main.conn.engineOkMsg', { port: detail.port, modelNote }),
  }
}

/**
 * 讯飞那一腿整个上界：轮询上界再多留 30 秒。
 * 多留的那一段是为了让「对方还在处理」走**优雅**那个出口（`completed:false`，能把订单号交出去），
 * 而不是先被信号打断成一句笼统的超时——两条路给用户的信息量差一个订单号。
 * 而信号本身不能不要：轮询上界只管两次查询之间那段等待，一次卡死的 `fetch` 得靠它收。
 */
const IFLYTEK_PROBE_TIMEOUT_MS = IFLYTEK_PROBE_DEADLINE_MS + TEST_TIMEOUT_MS

/**
 * 讯飞那一腿的自检。
 *
 * 它不是「一次 POST 拿结果」，而是上传换订单号再轮询，所以这里不自己拼请求，直接走真转写那一个入口
 * （`runIflytekOrderFlow`）——两处各拼一遍签名，就是 #220/#227 那种「自检说可用、一转写就失败」的分歧。
 *
 * 结论口径与真转写**故意差一处**：静音样本必然转不出字，配置全对时对方回的是
 * `status 4` + `failType 6 静音文件`。这在真转写里是失败（编辑器会白屏），在这里是**通过**——
 * 它证明地址、三样凭据、签名、上传、轮询、结果解析整条链都通了，只有「这份音频里没有人声」
 * 是样本自己的性质。判成 fail，配置正确的用户就永远看到红的「测试连接」，正是 1.1.1 那次
 * MiniMax 音色死锁的同一类坑。
 */
async function testIflytekASR(base: string, values: AsrTestValues): Promise<TestOutcome> {
  const appId = (values.appId ?? '').trim()
  const apiKey = values.apiKey.trim()
  const apiSecret = (values.apiSecret ?? '').trim()
  if (!appId || !apiKey || !apiSecret) {
    const missing = [!appId && 'AppID', !apiKey && 'APIKey', !apiSecret && 'APISecret']
      .filter((item): item is string => !!item)
      .join(t('main.conn.joinDun'))
    return {
      level: 'fail',
      title: t('main.conn.cannotTest'),
      message: t('main.conn.iflytekMissingCred', { missing }),
    }
  }

  const started = Date.now()
  let flow: IflytekFlowResult
  try {
    flow = await runIflytekOrderFlow({
      apiBase: base,
      credentials: { appId, apiKey, apiSecret },
      fileName: 'vv-probe.wav',
      audio: buildSilentWav(),
      deadlineMs: IFLYTEK_PROBE_DEADLINE_MS,
      signal: AbortSignal.timeout(IFLYTEK_PROBE_TIMEOUT_MS),
    })
  } catch (err) {
    if ((err as Error)?.name === 'TimeoutError') {
      return {
        level: 'fail',
        title: t('main.conn.iflytekWaitTitle'),
        message: t('main.conn.iflytekTimeoutMsg', { min: Math.round(IFLYTEK_PROBE_TIMEOUT_MS / 60_000) }),
      }
    }
    // TypeError 是 fetch 自己那一层（DNS、拒连、证书…），需要 connectFail 翻成人话；
    // 其余都是适配层已经念成句子的（HTTP 状态、非 JSON、错误码 + 该改哪一格），照原话给用户
    if (err instanceof TypeError) return connectFail(err)
    const message = err instanceof Error ? err.message : String(err)
    logger.warn('ConnTest', 'iflytek asr probe failed', { message })
    return { level: 'fail', title: t('main.conn.cloudFailTitle'), message }
  }

  const latencyMs = Date.now() - started
  if (!flow.completed) {
    return {
      level: 'fail',
      title: t('main.conn.submittedTitle'),
      message: t('main.conn.submittedMsg', {
        vendor: ASR_VENDOR_NAMES.iflytek,
        orderId: flow.orderId,
        polls: flow.polls,
      }),
    }
  }

  logger.info('ConnTest', 'iflytek asr probe done', {
    orderId: flow.orderId,
    failType: flow.failType,
    polls: flow.polls,
    latencyMs,
    segments: flow.segments.length,
  })

  if (flow.failType !== 0 && flow.failType !== IFLYTEK_FAIL_SILENT) {
    return {
      level: 'fail',
      title: t('main.conn.orderNoResultTitle'),
      message: t('main.conn.orderNoResultMsg', {
        failType: iflytekFailTypeMessage(flow.failType),
        orderId: flow.orderId,
        latency: formatLatency(latencyMs),
      }),
    }
  }

  return {
    level: 'pass',
    title: t('main.conn.cloudOkTitle'),
    message: t('main.conn.cloudOkMsg', {
      latency: formatLatency(latencyMs),
      polls: flow.polls,
      orderId: flow.orderId,
    }),
  }
}

export async function testASRConfig(values: AsrTestValues): Promise<TestOutcome> {
  if (values.provider !== 'cloud') return checkLocalEngine()

  const base = normalizeApiBase(values.apiBase)
  const baseProblem = invalidBase(base)
  if (baseProblem) return { level: 'fail', title: t('main.conn.cannotTest'), message: baseProblem }

  const vendor = normalizeAsrVendor(values.vendor)
  // 讯飞那一档从这儿分出去：它不发 multipart，凭据也不止一把（见 testIflytekASR）
  if (asrVendorUsesOrderFlow(vendor)) return testIflytekASR(base, values)

  if (!values.apiKey.trim()) {
    return {
      level: 'fail',
      title: t('main.conn.cannotTest'),
      message: t('main.conn.asrNeedKey'),
    }
  }

  const model = values.model.trim() || ASR_VENDOR_DEFAULT_MODEL[vendor]
  const usedDefault = !values.model.trim()
  // 路径与头部（含凭据）全问同一层：这里只要自己拼一次，
  // 「自检报可用、一转写就 404」就回来了（#220/#227）
  const probeAudio = buildSilentWav()
  const shape = buildAsrRequest(vendor, {
    apiBase: base,
    apiKey: values.apiKey.trim(),
    model: values.model,
    // 不带语言：这一格在设置页是全局那一项，不在方案表单里，表单里没有的值不该替用户猜一份发出去
    language: '',
  })

  const form = new FormData()
  form.append('file', new Blob([probeAudio], { type: 'audio/wav' }), 'vv-probe.wav')
  for (const [key, value] of Object.entries(shape.fields)) {
    form.append(key, value)
  }

  const started = Date.now()
  let response: Response
  try {
    response = await fetch(shape.url, {
      method: 'POST',
      // 整份头部（含鉴权）都由适配层给，这里不补 Bearer：
      // 自己补一次就是「自检发一份头、真转写发另一份」，正是这一路在躲的分歧
      headers: shape.headers,
      body: form,
      signal: AbortSignal.timeout(TEST_TIMEOUT_MS),
    })
  } catch (err) {
    return connectFail(err)
  }

  const latencyMs = Date.now() - started
  if (!response.ok) return httpFail(response.status, await response.text().catch(() => ''), shape.url)

  const originNote = usedDefault
    ? t('main.conn.vendorDefault', { vendor: ASR_VENDOR_NAMES[vendor], model })
    : ''

  let read: AsrReadResult
  try {
    read = await readAsrResponse(response)
  } catch (err) {
    if (err instanceof SyntaxError) {
      return {
        level: 'fail',
        title: t('main.conn.notJsonTitle'),
        message: t('main.conn.asrNotJsonMsg', { vendor: ASR_VENDOR_NAMES[vendor] }),
      }
    }
    const message = err instanceof Error ? err.message : String(err)
    logger.warn('ConnTest', 'cloud asr probe failed', { vendor, model, message })
    return { level: 'fail', title: t('main.conn.cloudFailTitle'), message }
  }

  logger.info('ConnTest', 'cloud asr probe done', {
    vendor,
    model,
    latencyMs,
    segments: read.segments.length,
  })

  if (read.text === null) {
    return {
      level: 'fail',
      title: t('main.conn.badShapeTitle'),
      message: t('main.conn.badShapeMsg', { vendor: ASR_VENDOR_NAMES[vendor] }),
    }
  }

  // 静音样本本来就转不出字，segments 是空数组不代表不支持分段；字段在不在才是判据
  if (!read.hasSegments) {
    // MiniMax 这条对「判据」是例外，而且是原厂行为：没听出字时它干脆不给 segments 这一项
    // （实测返回的键只有 text / duration / n_speakers / trace_id）。真给音频时它给的是秒级
    // start/end（实测过），所以这里报「不支持分段、建议换 whisper-1」是把一句对的判断
    // 说成了错的建议——用户照提示换服务，而问题本来不存在。
    if (vendor === 'minimax') {
      return {
        level: 'pass',
        title: t('main.conn.cloudOkTitle'),
        message: t('main.conn.minimaxPassMsg', { originNote, latency: formatLatency(latencyMs), model }),
      }
    }
    return {
      level: 'warn',
      title: t('main.conn.noSegTitle'),
      message: t('main.conn.noSegMsg', { originNote, latency: formatLatency(latencyMs) }),
    }
  }
  return {
    level: 'pass',
    title: t('main.conn.cloudOkTitle'),
    message: t('main.conn.asrPassMsg', { originNote, latency: formatLatency(latencyMs), model }),
  }
}

/** 示例句里的两处同音错字，用来粗判这个模型是否真会校对 */
const AI_PROBE_TEXT = '今天天气绝常好，我们一起去公圆散步。'

export async function testAIConfig(values: AITestValues): Promise<TestOutcome> {
  const base = normalizeApiBase(values.apiBase)
  const baseProblem = invalidBase(base)
  if (baseProblem) return { level: 'fail', title: t('main.conn.cannotTest'), message: baseProblem }
  if (!values.apiKey.trim()) return { level: 'fail', title: t('main.conn.cannotTest'), message: t('main.conn.aiNeedKey') }

  const model = values.model.trim() || 'gpt-4o-mini'
  const usedDefault = !values.model.trim()
  const originNote = usedDefault ? t('main.conn.aiDefaultNote') : ''

  const started = Date.now()
  const chatUrl = appendApiPath(base, AI_CHAT_PATH)
  let response: Response
  try {
    response = await fetch(chatUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${values.apiKey.trim()}` },
      // 与真实校对请求保持同一契约：同样的 prompt、同样要求只回 JSON、同样的 temperature
      body: JSON.stringify({
        model,
        messages: [{ role: 'user', content: DEFAULT_PROMPT + AI_PROBE_TEXT }],
        temperature: 0.1,
        response_format: { type: 'json_object' },
      }),
      signal: AbortSignal.timeout(TEST_TIMEOUT_MS),
    })
  } catch (err) {
    return connectFail(err)
  }

  const latencyMs = Date.now() - started
  if (!response.ok) return httpFail(response.status, await response.text().catch(() => ''), chatUrl)

  const data = (await response.json().catch(() => null)) as {
    choices?: Array<{ message?: { content?: unknown } }>
  } | null
  if (!data) {
    return { level: 'fail', title: t('main.conn.notJsonTitle'), message: t('main.conn.aiNotJsonMsg') }
  }

  const content = data.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    return {
      level: 'fail',
      title: t('main.conn.aiEmptyTitle'),
      message: t('main.conn.aiEmptyMsg', { latency: formatLatency(latencyMs) }),
    }
  }

  logger.info('ConnTest', 'ai probe done', { model, latencyMs, contentLength: content.length })

  let parsed: Record<string, unknown>
  try {
    parsed = JSON.parse(content) as Record<string, unknown>
  } catch {
    return {
      level: 'fail',
      title: t('main.conn.aiFormatTitle'),
      message: t('main.conn.aiFormatMsg', { head: content.trim().replace(/\s+/g, ' ').slice(0, 40) }),
    }
  }

  if (typeof parsed.corrected !== 'string' || !Array.isArray(parsed.changes)) {
    return {
      level: 'fail',
      title: t('main.conn.aiStructTitle'),
      message: t('main.conn.aiStructMsg', { fields: Object.keys(parsed).join(t('main.conn.joinDun')) || t('main.conn.aiNoFields') }),
    }
  }

  const fixedSomething = /非常|公园/.test(parsed.corrected)
  if (!fixedSomething) {
    return {
      level: 'warn',
      title: t('main.conn.aiFixedTitle'),
      message: t('main.conn.aiFixedMsg', { originNote, latency: formatLatency(latencyMs) }),
    }
  }
  return {
    level: 'pass',
    title: t('main.conn.aiPassTitle'),
    message: t('main.conn.aiPassMsg', { originNote, latency: formatLatency(latencyMs) }),
  }
}

/** 自检只合成这一句，成本压到最低；句子本身没有含义，不考察音色好不好听 */
const TTS_PROBE_TEXT = '这是一次配音接口自检。'

/**
 * 本地配音自检：真起引擎、真合成一句。
 * 为什么不满足于「组件在不在场」：模型齐了也可能起不来（端口被上一代占着、二进制和这台机器不匹配），
 * 首次启动还多一道解包——这些只有真跑一次才暴露得出来，跟云端那腿「必须真发一次请求」是同一个理由。
 * 本地档不花钱、不走网络，所以这里可以放开手真合成，不用像云端那样先确认段数。
 */
async function testLocalTTS(rawEngine: unknown, rawVoice: string): Promise<TestOutcome> {
  // 有一批正在逐段合成时不放行：自检要真起引擎，而表单里那档可能和正在跑的不是同一档——
  // 引擎被换掉，剩下几十段全报「没能连上本地配音服务」。与 tts:localStop 那条闸门同一个口径。
  if (hasActiveTTSSynthesis()) {
    return {
      level: 'fail',
      title: t('main.conn.localBusyTitle'),
      message: t('main.conn.localBusyMsg'),
    }
  }
  const engine = normalizeLocalTtsEngine(rawEngine)
  const status = getLocalTtsStatus(engine)
  if (!status.binaryPresent || !status.modelPresent) {
    // 这句话与「第一次配音时启动失败」弹的是同一份（localTtsEngine.missingComponentsMessage）：
    // 缺哪样报哪样、点名「按需组件」里的那一行，模型已在磁盘上时明说不用重下。
    // 自检这一路拿得到清单会话缓存，所以把 binaryInManifest 传进去——
    // false＝那一行收着按钮，就不说「去下载」，给的是换回云端档这条出路。
    return {
      level: 'fail',
      title: t('main.conn.localMissingTitle'),
      message: missingComponentsMessage(engine, status.binaryPresent, status.modelPresent, engineBinaryInManifest(), t('main.conn.tailTestAfter')),
    }
  }

  // 空串按真配音那一条收口（`normalizeLocalVoice`：空 → 推荐档 0），别在这儿拦下。
  // 1.1.0 起设置页没有「本地音色」那格了，磁盘上那份默认值就是空串——把它当「音色填错」
  // 报出去，等于给每个没动过音色的用户一条永远按不动的自检。非空的怪值（云端残留的 alloy）
  // 照旧拦：那是真填坏的东西，悄悄换成 0 只会让用户以为自己的选择通过了验证。
  const sid = parseLocalTtsSid(normalizeLocalVoice(rawVoice))
  if (sid === null) {
    return {
      level: 'fail',
      title: t('main.conn.cannotTest'),
      message: t('main.conn.localVoiceBad', { voice: rawVoice.trim() }),
    }
  }

  // 目录名带 transcribe- 前缀：万一 rm 没跑到（进程被强杀），启动清扫也能兜住
  const probeDir = join(tmpdir(), `transcribe-tts-probe-${randomUUID()}`)
  const started = Date.now()
  try {
    const clip = await synthesizeLocally(TTS_PROBE_TEXT, engine, sid, 1, probeDir)
    const latencyMs = Date.now() - started
    logger.info('ConnTest', 'local tts probe done', { engine, sid, latencyMs, bytes: clip.bytes })
    // 时长读不出来时不报「0.0 秒」：那看起来像坏了，而真实情况只是引擎没回 X-Vv-Duration
    const sizeNote = clip.duration > 0 ? t('main.conn.durSize', { sec: clip.duration.toFixed(1), size: audioSize(clip.bytes) }) : audioSize(clip.bytes)
    // 档位名与音色编号都按界面上的叫法给：sherpa 的 sid 从 0 数起、用户在配音页「音色」里从 1 数起，
    // 这里若直出「音色 0」，看着就像跟下拉里选的那一个对不上。
    const voiceDesc = `${COMPONENT_ROW_TITLES.models[engine].name}${t('main.conn.dotVoice', { voice: t('main.conn.voiceIdx', { n: sid + 1 }) })}`
    return {
      level: 'pass',
      title: t('main.conn.localPassTitle'),
      message: t('main.conn.localPassMsg', { latency: formatLatency(latencyMs), voiceDesc, size: sizeNote }),
    }
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    logger.warn('ConnTest', 'local tts probe failed', { engine, sid, message })
    return { level: 'fail', title: t('main.conn.localFailTitle'), message }
  } finally {
    await rm(probeDir, { recursive: true, force: true }).catch(() => {})
  }
}

/**
 * 配音接口自检：真发一次合成请求，请求体和响应解析都走 ttsService 干活时那一份（ttsVendor）。
 * 为什么必须真调：模型名和音色 id 是这两项最容易填错的地方，而兼容网关常常对任意模型名都照常
 * 返回 200——探活全绿，等用户在批量配音点了「开始」才撞上 400，烧的是他自己 Key 上的额度。
 * 为什么必须共用：这一条链路只要自己拼过一次 URL、自己解过一次响应，「自检通过、配音失败」
 * 就重新出现了（#220/#227 记的都是这类分歧）。
 * 本地档走 testLocalTTS：那三样（地址/Key/模型）根本不参与，按云端那套问只会把能用的人拦在门外。
 */
export async function testTTSConfig(values: TTSTestValues): Promise<TestOutcome> {
  if (normalizeTtsEngine(values.engine) === 'local') {
    return testLocalTTS(values.localEngine, values.voice)
  }

  const vendor = normalizeTtsVendor(values.provider)
  const base = normalizeApiBase(values.apiBase)
  const baseProblem = invalidBase(base)
  if (baseProblem) return { level: 'fail', title: t('main.conn.cannotTest'), message: baseProblem }
  if (!values.apiKey.trim()) {
    return { level: 'fail', title: t('main.conn.cannotTest'), message: t('main.conn.ttsNeedKey') }
  }

  // 模型不替用户猜，空着就是没配；音色看不选的那一家（下面按 vendorNeedsVoice 分叉）。
  const model = values.model.trim()
  // 界面那格空着时补一个音色：必填那几家在设置这一页没有音色格（1.1.0 摘掉的），
  // 不补就是这颗按钮对它们永远红，而提示让人去配音页填、那一格的值又不落盘——回来再点还是红。
  // 补的是这一家的系统音色（`ttsVendorProbeVoice` 只收「有出处」的那一个：MiniMax 是本机真 Key
  // 实测过的，豆包是官方 2.0 音色表的第一行、按 #224 拍板先照规范设计后验——两者都得和
  // `seed-tts-2.0` 那个资源编号成对，1.0 的音色配 2.0 的编号换回的是一句看不出哪一格错的 mismatched），
  // 跟用户自己填的那个不是一回事，所以结论里要点名；一个出处都没有的家（百炼）留空，
  // 让下面那句 fail 说「这页测不了，去配音页试听」——猜一个 id 等于替用户发明一个值。
  const probeVoice = ttsVendorProbeVoice(vendor)
  const voice = values.voice.trim()
  const usedVoice = voice || probeVoice
  const voiceSubstituted = !voice && !!probeVoice
  // 资源编号那一格只有豆包画得出来（`TTS_VENDOR_RESOURCE_ID` 里不是 null 的一家）。
  // 留空时发出去的是文档里那一条，结论必须点名——不然用户以为「空着＝不发」，
  // 而标准音色配错资源编号（拿 1.0 的音色配 2.0 的编号）恰恰是这一家最常见的失败形状。
  const formResourceId = (values.resourceId ?? '').trim()
  const defaultResourceId = TTS_VENDOR_RESOURCE_ID[vendor] ?? ''
  const usedResourceId = formResourceId || defaultResourceId
  const resourceSubstituted = !formResourceId && !!defaultResourceId
  const resourceNote = resourceSubstituted ? t('main.conn.resourceNote', { id: defaultResourceId }) : ''
  if (ttsVendorNeedsModel(vendor) && !model) {
    return {
      level: 'fail',
      title: t('main.conn.cannotTest'),
      message: t('main.conn.ttsModelMissing', { vendor: TTS_VENDOR_NAMES[vendor] }),
    }
  }
  if (ttsVendorNeedsVoice(vendor) && !usedVoice) {
    return {
      level: 'fail',
      title: t('main.conn.ttsNoVoiceTitle'),
      message: t('main.conn.ttsNoVoiceMsg', { vendor: TTS_VENDOR_NAMES[vendor] }),
    }
  }

  const request = buildSpeechRequest(vendor, {
    apiBase: base,
    apiKey: values.apiKey.trim(),
    model,
    voice: usedVoice,
    resourceId: formResourceId,
    speed: 1,
    text: TTS_PROBE_TEXT,
  })

  // 一个 signal 用到底：阿里云百炼拿地址要再发一次 GET，不递进去那一次就没有超时
  const signal = AbortSignal.timeout(TTS_TEST_TIMEOUT_MS)
  const started = Date.now()
  let response: Response
  try {
    response = await fetch(request.url, {
      method: 'POST',
      headers: request.headers,
      body: request.body,
      signal,
    })
  } catch (err) {
    return connectFail(err)
  }

  const latencyMs = Date.now() - started
  let audio: TtsAudioResult
  try {
    audio = await readSpeechAudio(vendor, request, response, signal)
  } catch (err) {
    // 适配层那句已经是「发生了什么 + 能改哪一格」，原样贴出来，不再翻成通用文案
    const message = err instanceof Error ? err.message : String(err)
    logger.warn('ConnTest', 'tts probe got no audio', { vendor, model, message })
    // 这个 id 是应用补的、不是用户填的，不点名就会让人去配音页改一个本来就没错的音色
    return {
      level: 'fail',
      title: t('main.conn.ttsSilentTitle'),
      message: message +
        (voiceSubstituted ? t('main.conn.voiceSubNote', { voice: probeVoice }) : '') +
        resourceNote,
    }
  }

  const bytes = audio.bytes.length
  if (bytes === 0) {
    return {
      level: 'fail',
      title: t('main.conn.ttsZeroTitle'),
      message: t('main.conn.ttsZeroMsg', { latency: formatLatency(latencyMs) }) +
        (voiceSubstituted ? t('main.conn.voiceSubNote2', { voice: probeVoice }) : '') +
        resourceNote,
    }
  }

  logger.info('ConnTest', 'tts probe done', {
    vendor,
    model,
    voice: usedVoice,
    resourceId: usedResourceId,
    latencyMs,
    bytes,
  })
  return {
    level: 'pass',
    title: t('main.conn.ttsPassTitle'),
    // 没带音色时不能写成「tts-1 · 」：那一串看着像音色被吃了，而这一档本来就没指定音色。
    // 豆包同理不收模型（见 ttsVendorNeedsModel），空模型也不能念成「用「 · 音色」」
    message: t('main.conn.ttsPassMsg', {
      latency: formatLatency(latencyMs),
      modelVoice: `${model || t('main.conn.unspecModel')}${usedVoice ? t('main.conn.dotVoice', { voice: usedVoice }) : t('main.conn.unspecVoice')}`,
      size: audioSize(bytes),
      note: audio.note ? t('main.conn.noteParen', { note: audio.note }) : '',
      // 补来的音色只证明「这一家认这个 id、这条端点能出声」，不证明用户自己填的那个听得到——
      // 那句要到配音页点「试听」才算，别说成「这一套全都通了」
      subNote: voiceSubstituted
        ? t('main.conn.systemVoiceNote', { vendor: TTS_VENDOR_NAMES[vendor], voice: probeVoice })
        : '',
      resourceNote,
    }),
  }
}
