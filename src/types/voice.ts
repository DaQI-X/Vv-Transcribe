/**
 * 配音（TTS）的前端数据结构
 * 一律与 electron/preload/index.d.ts 的同名类型对齐：跨 IPC 的边界只有这一份声明，
 * 组件里再各写一份会各自漂移（原先弹窗就是这么干的）。
 */

/** 过 IPC 的段落形状：时间轴只存在于渲染层，主进程不存第二份 */
export interface VoiceSegment {
  /** 段落 id，主进程只用来回指失败清单，不透明 */
  id: string
  /** 秒，浮点。纯文本朗读没有字幕时间轴，两边都给 0＝按顺序首尾相接 */
  startTime: number
  endTime: number
  text: string
  /**
   * 段级音色：这一段用哪个音色，留空＝跟随设置里那一个。本地档填的是 sid（'0'、'1'…），
   * 云端档填的是厂商音色 id。取值合不合法由主进程在**花钱之前**逐段判（见 ttsService），
   * 判不过只废那一段并报名字，绝不静默退回全局——退回了用户听到的就不是他点名的那个音色了。
   */
  voice?: string
}

/** 进度推送：index/total 是真实段号，不做假百分比 */
export interface VoiceProgress {
  jobId: string
  /**
   * 'reused'＝这一段复用缓存里的旧音频，没调接口也没花钱（#362）。
   * 它单独成一档而不是混进 'synthesizing'：界面上「这一段正在花钱」和「这一段白捡」是两件事，
   * 合并了用户就只能等整批跑完才知道省没省。
   */
  stage: 'synthesizing' | 'reused' | 'skipped' | 'failed' | 'assembling' | 'done'
  /** 1 起算的真实段号；0＝已发起、第一段还在接口那边；assembling/done 时等于总数 */
  index: number
  total: number
  segmentId?: string
  /** 失败原因，或「空段落，未调用接口」 */
  note?: string
}

/** 拼好的整条配音轨 */
export interface VoiceTrack {
  filePath: string
  bytes: number
  /** 配音轨总时长（ffprobe 实测，秒） */
  duration: number
  /** 因为「配音比字幕槽位长」被往后推的段数——整条可能比原片长，必须如实报 */
  pushedCount: number
  /** 接口时长没读出来、只能按字幕槽位估算的段数 */
  estimatedCount: number
  /** 原时间轴最后一段的结束点；纯文本朗读没有时间轴，这个值是 0，界面别拿它说话 */
  originalEnd: number
}

/** 整批跑完的返回值：track 为 null 时（一段都没成/被取消在拼接前）只有失败清单可看 */
export interface VoiceSynthesizeResult {
  jobId: string | null
  track: VoiceTrack | null
  clipCount: number
  /** 其中几段是复用缓存的旧音频（#362）：clipCount 减它就是这一批真调了几次接口 */
  reused: number
  failures: Array<{ segmentId: string; index: number; error: string }>
  /** 空段落 id：没调接口、没花钱 */
  skipped: string[]
  canceled: boolean
  /** 连续失败熔断的原因；跟「用户自己点了取消」分开报 */
  abortedReason: string | null
  error: string | null
}
