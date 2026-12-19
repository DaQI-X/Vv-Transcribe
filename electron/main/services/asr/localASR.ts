/**
 * 本地 ASR 转写提供者
 * 通过 HTTP 调用本地 Python ASR 服务（faster-whisper + FastAPI，运行在 127.0.0.1:8000）
 * 支持进度回调和任务取消
 *
 * 请求一律带 asrServiceManager 那份访问凭证（#353）：引擎只绑回环，但同一台机器上的
 * 任何进程都能连上 8000 并让它在盘上任意路径取音频，所以那道校验默认开着。
 * 凭证不落盘也不跨 IPC，由主进程这一个模块附带，具体原因写在 getLocalEngineAuthHeader 上。
 */
import { basename } from 'node:path'
import type { ASRModelInfo, ASRProvider, ASRSegment, ASRProgress, ASRStage } from './types'
import { toSimplified } from './simplifyChinese'
import { getLocalEngineAuthHeader } from '../asrServiceManager'
import { logger } from '../logger'
// 相对路径：electron 构建没有 `@` 别名，tsconfig.electron.json 的 lib 也无 DOM（同 ipc/guard.ts）
import { t } from '../../../../src/i18n/core'

const TAG = 'LocalASR'

/** 写死 127.0.0.1 而不是 localhost：引擎只绑 IPv4 回环，而某些机器上 localhost 先解析到 ::1 */
const PYTHON_ASR_URL = 'http://127.0.0.1:8000'

/**
 * 首次转写要在 loading_model 阶段从 hf-mirror 拉权重，弱网/离线时 Python 抛回来的是
 * huggingface_hub 的英文报错原文，用户看到的是「一段看不懂的英文 + 只能重新上传」。
 * 挂在哪一步由引擎随 error 事件给出，体积按档位由 status 事件给出，这里只补「怎么办」，原文进日志。
 *
 * 但「怎么办」不能只有一句：#436 之后这一档可能压根没联网——权重是「按需组件」按指纹表装好的那份。
 * 那两种情况劝人去访问 hf-mirror 是句谎话，会把人引到错的地方查半天，所以按引擎自报的出处分三条说。
 *
 * ⚠️ #256 下面三条整话进了字典，但中文值是一字不改搬过去的：`tests/localEngineAuth.test.ts:147-168`
 * 按「这与网络无关」「这一步不联网」「首次使用需要下载语音模型」「138MB」这些拼好后的子串回读，
 * 其中两条还断言 `not.toContain('hf-mirror')`——那是「目录里缺文件／目录整份读不出来这两种情况
 * 不许劝人查网络」这条行为的守卫，中文档下照旧成立。英文那三条值同样**不许**出现 hf-mirror，
 * 这条约束由同文件里补的英文档用例看着。
 */
function explainLocalFailure(detail: string, stage: string | null, modelInfo: ASRModelInfo | null): string {
  if (stage !== 'loading_model') return detail || t('main.asr.localFail')
  logger.error(TAG, 'Whisper model load failed', { detail })
  const missing = modelInfo?.missingFiles ?? []
  if (missing.length > 0) {
    return t('main.asr.weightsIncomplete', { files: missing.join(t('main.asr.fileJoin')) })
  }
  if (modelInfo?.source === 'directory') {
    return t('main.asr.weightsFromComponents', { tier: modelInfo.tier ?? '' })
  }
  const size = modelInfo?.weightsMb
    ? t('main.asr.tierSize', { tier: modelInfo.tier ?? '', mb: modelInfo.weightsMb })
    : ''
  return t('main.asr.firstDownloadFailed', { size })
}

export class LocalASRProvider implements ASRProvider {
  readonly name = 'local'
  readonly type = 'local' as const
  private cancelled = false

  async isAvailable(): Promise<boolean> {
    try {
      const response = await fetch(`${PYTHON_ASR_URL}/health`, { 
        method: 'GET',
        signal: AbortSignal.timeout(2000)
      })
      return response.ok
    } catch (err) {
      // 只记 message 的话盘上永远是那句 'fetch failed'；真原话在 cause 上（本机实测端口无人
      // 监听时 cause.code=ECONNREFUSED 而 cause.message 是空串，两处都得读）
      const cause = err instanceof Error ? (err.cause as { code?: string; message?: string } | undefined) : undefined
      logger.warn(TAG, 'Python service not available', {
        message: err instanceof Error ? err.message : String(err),
        cause: cause ? `${cause.code ?? ''} ${cause.message ?? ''}`.trim() : undefined,
      })
      return false
    }
  }

  async transcribe(
    audioFilePath: string,
    options: {
      language?: string
      localModel?: string
      onProgress?: (progress: ASRProgress) => void
      signal?: AbortSignal
    },
  ): Promise<ASRSegment[]> {
    this.cancelled = false

    if (options.signal) {
      options.signal.addEventListener('abort', () => {
        this.cancelled = true
      })
    }

    options.onProgress?.({ percent: 10 })

    const tier = options.localModel || 'base'
    logger.info(TAG, 'Calling Python ASR service', {
      file: basename(audioFilePath),
      language: options.language,
      model: tier,
    })

    const response = await fetch(`${PYTHON_ASR_URL}/transcribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...getLocalEngineAuthHeader() },
      body: JSON.stringify({
        audio_path: audioFilePath,
        language: options.language || 'zh',
        model: tier,
      }),
      signal: options.signal,
    })

    if (this.cancelled) throw new Error(t('main.asr.canceled'))

    if (!response.ok) {
      // 401 不能说成「服务挂了」，更不能只把英文原文甩给用户：它的意思是站在端口上的
      // 那个引擎认的不是本次这份凭证——端口上坐着上一代残尸或别的程序，出路是重启引擎
      if (response.status === 401) {
        logger.warn(TAG, 'Engine rejected the bearer token', { status: response.status })
        // 这句的中文值与原来一字不差：tests/localEngineAuth.test.ts:110 按 toContain('重启本地引擎')
        // 回读，同一条用例 :111 还断言 not.toContain('Missing or invalid')——两句合起来才是
        // 「401 要说那句有出路的中文，而不是甩引擎原文」这条行为的守卫
        throw new Error(t('main.asr.tokenRejected'))
      }
      const error = (await response.json().catch(() => null)) as { detail?: string } | null
      throw new Error(error?.detail || `Python ASR service error: ${response.status}`)
    }

    if (!response.body) throw new Error(t('main.asr.noStream'))

    const segments: ASRSegment[] = []
    let audioDuration = 0
    let completed = false
    /** 最后一次 status 事件的阶段、档位与权重体积，供进度显示和 error 兜底说明用 */
    let lastStage: ASRStage | null = null
    let lastModelInfo: ASRModelInfo | null = null

    const consume = (line: string) => {
      if (!line) return
      const event = JSON.parse(line) as {
        type?: string
        duration?: number
        startTime?: number
        endTime?: number
        text?: string
        detail?: string
        stage?: string
        model?: string
        weightsMb?: number
        modelSource?: string
        missingFiles?: string[]
      }

      if (event.type === 'start') {
        audioDuration = event.duration ?? 0
      } else if (event.type === 'status') {
        // 加载/下载模型期间一条片段也不会有，只能把阶段透给宿主
        lastStage = (event.stage as ASRStage) ?? lastStage
        lastModelInfo = {
          tier: event.model || tier,
          weightsMb: event.weightsMb ?? null,
          // 引擎没发这两位（旧引擎、或手动起的服务）就当没说，退回原先那句「去确认网络」
          source: event.modelSource === 'directory' || event.modelSource === 'repo' ? event.modelSource : undefined,
          missingFiles: Array.isArray(event.missingFiles) ? event.missingFiles : undefined,
        }
        options.onProgress?.({ percent: 10, stage: event.stage as ASRStage, model: lastModelInfo })
      } else if (event.type === 'segment') {
        const segment: ASRSegment = {
          startTime: event.startTime ?? 0,
          endTime: event.endTime ?? 0,
          // 逐段就转，界面边出字边是简体；等收尾再整体转会让人先看到一串繁体
          text: toSimplified(event.text ?? '', options.language),
        }
        segments.push(segment)
        // 真实进度 = 已转写到的音频位置 / 音频总时长，映射到 10..95，收尾交给完成信号
        const ratio = audioDuration > 0 ? Math.min(1, segment.endTime / audioDuration) : 0
        options.onProgress?.({ percent: 10 + ratio * 85, segment })
      } else if (event.type === 'done') {
        completed = true
      } else if (event.type === 'error') {
        // 引擎说得出挂在哪一步就用它说的；字段缺失（旧引擎）才退回最后一次 status
        throw new Error(explainLocalFailure(event.detail || '', event.stage ?? lastStage, lastModelInfo))
      }
    }

    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''

    // 用户取消时 signal 会让 read() 直接抛 AbortError，比旧实现更早真正停下推理
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      buffer += decoder.decode(chunk.value, { stream: true })

      let cut = buffer.indexOf('\n')
      while (cut >= 0) {
        consume(buffer.slice(0, cut).trim())
        buffer = buffer.slice(cut + 1)
        cut = buffer.indexOf('\n')
      }
    }
    consume(buffer.trim())

    if (this.cancelled) throw new Error(t('main.asr.canceled'))
    // 没收到 done 就断流说明服务中途挂了，把半截结果当成功返回比报错更糟
    if (!completed) throw new Error(t('main.asr.streamIncomplete'))

    logger.info(TAG, 'Transcription completed', { segments: segments.length })
    options.onProgress?.({ percent: 100 })

    return segments
  }

  cancel(): void {
    this.cancelled = true
  }
}
