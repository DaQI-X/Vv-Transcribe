/**
 * 字幕配音工作台（页面）
 *
 * 左输入、右结果，两个卡片就完事：
 * - 左边管「要念什么、用哪档模型、哪个音色、多快」，并在点下去之前把「要调用多少次」写在脸上——
 *   云端档每一次都花用户自己 Key 里的钱。
 * - 右边只有一个状态位（待开始 / 合成中 / 完成），不并列摆两块进度。
 *
 * 这一页从上到下就三格：选方案（本地档＝选模型）→ 选音色 → 设倍速（1.1.0 收敛成这样）：
 * - 云端档那一格是「配音方案」下拉：一条方案＝厂商 + 接口地址 + Key + 配音模型这一组凭据（1.1.1
 *   多了「厂商」这一项，它决定请求发往哪条路径、长什么样），
 *   所以「换模型」在这档里本来就是「换一套」，不再有第二个手输的模型格——下拉里那一行念的就是模型名，
 *   旁边再摆一个输入框说的是同一件事，用户只会以为是两件事。
 * - 本地档同一格换成「配音模型」下拉（白名单里那两档）。这是这一次调用的参数，不写回设置。
 * - 音色两档都留着：本地能枚举（引擎报编号），云端能填什么由服务商决定，各家字段名与取值都不一样。
 *   云端这一格是「手输 + 边打边筛」（#340）：厂商自己给「列音色」接口时（四家里只有 MiniMax 给），
 *   进这一页就用用户那把 Key 现取一份，挂成自己画的下拉候选，自己复刻过的音色也在里面；取不到或这家没这条接口
 *   就退回纯手输，配一句文档链接的出路。OpenAI 兼容留空＝不指定，请求里干脆不带这一项；
 *   MiniMax 与百炼把音色当必填（1.1.1），留空会在点「开始配音」时被主进程当场拦下并点名这一家——
 *   这里不猜一个默认音色，因为猜错了用户听到的是另一把嗓子，比报错更难发现。
 *   真被模型拒绝了，接口回的原话会出现在结果卡上。
 * - 段级音色挂在字幕那一条来源上（`SegmentVoiceEditor`）：这一栏只在**列得出候选**时出现——
 *   本地要引擎报得出 speakers，云端要 `tts:voiceList` 读回非空。列不出还让人逐段手打，代价是
 *   听不出来的（那一段白花钱 + 一条废音轨），所以宁可整栏收起并说明为什么没有。文稿那一条来源
 *   没有段级：它的段是按标点切的，序号会随正文改而漂移，把音色钉在一个会挪位置的东西上对不上。
 * - 「云端还是本地」这一档不在页面上给选择：它决定花不花钱、要不要拉起本机进程，
 *   是用户保存过的长期配置，只在「设置 → 配音配置」里改。
 * - 云端那一格（#222 第④步的 ProfileSwitchSelect）做的还是「设为当前使用」，不是「这一次用哪套」：
 *   它决定的是后面每次调用花谁的 Key、打哪家网关。语义、文案、禁用条件跟设置页那颗同一口径，
 *   界面上不留第二种「切方案」。挂这一个控件的只剩校对弹窗和这一页（转写首页原来也有一条，
 *   #222 重写第③步撤了），落盘与话术都在 useProfileStore 一处。
 *
 * 合成中那张卡复用转写的 processing 视觉（徽章 + 波形 + 进度 + 取消），因为它是同一件事：
 * 一个分钟级的活儿在后台跑。段号是主进程推回来的真实段号，不是编出来的百分比。
 *
 * 这一页不改字幕、不动时间轴，产物是一条独立的音轨。轴本身在转写结果页改（#361），
 * 所以这条轨配完之后用户又去挪过轴的话，结果卡上会点名说「这条是按旧轴铺的」。
 */
import { useEffect, useRef, useState } from 'react'
import { AlertTriangle, AudioLines, ChevronDown, ChevronRight, Download, Loader2, Volume2 } from 'lucide-react'
import { useTranscriptionStore } from '@/stores/useTranscriptionStore'
import { useSettingsModalStore } from '@/stores/useSettingsModalStore'
import { getElectronAPI } from '@/hooks/useElectronAPI'
import { toast } from '@/components/ui/Toast'
import {
  useVoiceStudioStore,
  VOICE_SPEED_OPTIONS,
  type VendorVoiceOption,
} from '@/stores/useVoiceStudioStore'
import { switchableProfiles, useProfileStore } from '@/stores/useProfileStore'
import { ProfileSwitchSelect } from '@/components/settings/ProfileSwitchSelect'
import {
  profileRowTitle,
  ttsVendorClonesVoices,
  ttsVendorLabel,
  ttsVendorNeedsVoice,
  ttsVoiceExample,
  ttsVoiceListUrl,
} from '@/utils/profileSpec'
import { formatBytes } from '@/utils/formatBytes'
import { formatTime } from '@/utils/formatTime'
import { timelineSpan } from '@/utils/timelineEdit'
import {
  LOCAL_TTS_ENGINE_OPTIONS,
  localTtsEngineCaveat,
  localTtsEngineLabel,
  missingModelHint,
  modelPresenceTag,
  voiceSidLabel,
  voiceSidOptions,
} from '@/utils/localTtsEngines'
import { StudioTabs } from './StudioTabs'
import { VoiceCloneDialog } from './VoiceCloneDialog'
import { Trans } from '@/components/ui/Trans'
import { sentenceGap, t, useI18n } from '@/i18n'

/**
 * 「这条轨比原时间轴长多少」那一格不能直接套 formatTime：那把尺 floor 到整秒，2026-10-30
 * 那批 12 段的实测差是 0.11 秒（轨 58.31 / 原时间轴 58.42，见 app.log 的 Voice track assembled），
 * 落进界面就成了「这条不比它长（差 00:00）」。这行的用途是告诉用户要不要拿这条轨去重铺字幕，
 * 而 00:00 读起来像严丝合缝——1 秒以内的差在这儿不是零。
 */
function formatDrift(delta: number): string {
  const abs = Math.abs(delta)
  return abs < 1 ? t('voice.drift.underOneSecond') : t('voice.drift.by', { time: formatTime(abs) })
}

/** file:// 前缀与播放器同源（依赖 webSecurity: false，见 AudioPlayer） */
function toMediaUrl(filePath: string): string {
  return `file://${filePath}`
}

/** 合成中：转写那套 processing 卡的原样复用，只把文案换成配音 */
function RunningCard() {
  const { t } = useI18n()
  const progress = useVoiceStudioStore((s) => s.progress)
  const live = useVoiceStudioStore((s) => s.live)
  const queue = useVoiceStudioStore((s) => s.queue)
  const mode = useVoiceStudioStore((s) => s.mode)
  const cancelRequested = useVoiceStudioStore((s) => s.cancelRequested)
  const cancel = useVoiceStudioStore((s) => s.cancel)

  const percent = progress && progress.total > 0 ? Math.min(100, Math.round((progress.index / progress.total) * 100)) : 0
  const current = progress && progress.index > 0 ? queue[progress.index - 1]?.text ?? '' : ''

  const stageText = (() => {
    if (!progress) return mode === 'local' ? t('voice.run.localFirst') : t('voice.run.cloudFirst')
    if (progress.stage === 'assembling') return t('voice.run.assembling', { total: progress.total })
    if (progress.stage === 'done') return t('voice.run.assembled')
    if (progress.stage === 'failed')
      return t('voice.run.segmentFailed', { index: progress.index, note: progress.note || t('voice.run.unknownReason') })
    if (progress.stage === 'skipped') return t('voice.run.segmentSkipped', { index: progress.index })
    // 这一段没调接口（#362）：这一句是这批里最该被看见的一格——用户等的就是「这次少花了几段钱」
    if (progress.stage === 'reused') return t('voice.run.segmentReused', { index: progress.index })
    if (progress.index === 0)
      return mode === 'local' ? t('voice.run.waitingLocal') : t('voice.run.waitingApi')
    return t('voice.run.progress', { index: progress.index, total: progress.total })
  })()

  // 拼接与收尾这两步在主进程没有取消位（tts:cancel 那时返回 'late'）：按钮留着就是承诺一个按下去没用的动作
  const lateStage = progress?.stage === 'assembling' || progress?.stage === 'done'

  return (
    <div className="status-card status-card--processing">
      <div className="processing-header">
        <div className="processing-badge">
          <span className="processing-badge__dot" />
          <span className="processing-badge__text">{t('voice.run.badge')}</span>
        </div>
      </div>

      <div className="processing-waveform">
        <svg className="waveform-svg" viewBox="0 0 400 80" preserveAspectRatio="none">
          <defs>
            <linearGradient id="waveGradientVoice" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#1b55f5" />
              <stop offset="50%" stopColor="#3378ff" />
              <stop offset="100%" stopColor="#1b55f5" />
            </linearGradient>
          </defs>
          <path
            className="waveform-path waveform-path--back"
            d="M0,40 C50,20 100,60 150,40 C200,20 250,60 300,40 C350,20 400,60 400,40"
            fill="none"
            stroke="url(#waveGradientVoice)"
            strokeWidth="2"
            opacity="0.3"
          />
          <path
            className="waveform-path waveform-path--front"
            d="M0,40 C50,60 100,20 150,40 C200,60 250,20 300,40 C350,60 400,20 400,40"
            fill="none"
            stroke="url(#waveGradientVoice)"
            strokeWidth="3"
          />
        </svg>
      </div>

      <div className="processing-text">
        <span className="processing-text__title">{stageText}</span>
        <span className="processing-text__desc">
          {lateStage
            ? mode === 'local'
              ? t('voice.run.lateLocal')
              : t('voice.run.lateCloud')
            : current
              ? t('voice.run.reading', { text: `${current.slice(0, 40)}${current.length > 40 ? '…' : ''}` })
              : mode === 'local'
                ? t('voice.run.serialLocal')
                : t('voice.run.serialCloud')}
        </span>
      </div>

      <div className="processing-progress">
        <div className="processing-progress__bar">
          <div className="processing-progress__fill" style={{ width: `${percent}%` }} />
        </div>
        <span className="processing-progress__text">{percent}%</span>
      </div>

      <div className="voice-studio__tally">
        {t('voice.run.tally', { done: live.done, failed: live.failed, skipped: live.skipped })}
        {/* 这一段只在真复用过时出现：一路从零开始配的用户看到这行只会多出疑问 */}
        {live.reused > 0 && t('voice.run.tallyReused', { reused: live.reused })}
        {cancelRequested && t('voice.run.cancelRequested')}
      </div>

      {!lateStage && (
        <button className="processing-cancel-btn" onClick={() => void cancel()} disabled={cancelRequested}>
          {cancelRequested ? t('voice.run.canceling') : t('voice.run.cancelBtn')}
        </button>
      )}

      <p className="voice-studio__note">
        {progress?.stage === 'assembling'
          ? t('voice.run.noteAssembling')
          : progress?.stage === 'done'
            ? t('voice.run.noteDone')
            : mode === 'local'
              ? t('voice.run.noteLocal')
              : t('voice.run.noteCloud')}
      </p>
    </div>
  )
}

/** 完成 / 失败：一条轨 + 它的花销账目 */
function ResultCard() {
  const { t } = useI18n()
  const result = useVoiceStudioStore((s) => s.result)
  const source = useVoiceStudioStore((s) => s.source)
  const mode = useVoiceStudioStore((s) => s.mode)
  const configProvider = useVoiceStudioStore((s) => s.configProvider)
  const saving = useVoiceStudioStore((s) => s.saving)
  const save = useVoiceStudioStore((s) => s.save)
  const clearResult = useVoiceStudioStore((s) => s.clearResult)
  const axisEnd = timelineSpan(useTranscriptionStore((s) => s.segments))?.end ?? null
  if (!result) return null

  const track = result.track
  // 轴是 1.1.4 才放开编辑的（#361）：铺轴用的落点是点「开始配音」那一刻读的那份，
  // 之后挪了轴这条轨不会自己跟着挪——不写出来，用户会把「轴改过了」当成「配音没改」
  const axisMoved =
    track && axisEnd !== null && Math.abs(axisEnd - track.originalEnd) >= 0.001 ? axisEnd : null

  return (
    <div className="voice-studio__result">
      {track ? (
        <>
          <audio className="voice-result__audio" controls src={toMediaUrl(track.filePath)} />
          <ul className="voice-result__stats">
            <li>
              <Trans
                k="voice.result.trackLine"
                vars={{ duration: formatTime(track.duration), bytes: formatBytes(track.bytes) }}
                bold={['duration']}
              />
              {track.duration === 0 && t('voice.result.noDuration')}
            </li>
            {source === 'subtitle' ? (
              <li>
                {track.duration > track.originalEnd
                  ? t('voice.result.longer', {
                      end: formatTime(track.originalEnd),
                      drift: formatDrift(track.duration - track.originalEnd),
                    })
                  : t('voice.result.notLonger', {
                      end: formatTime(track.originalEnd),
                      drift: formatDrift(track.duration - track.originalEnd),
                    })}
              </li>
            ) : (
              <li>{t('voice.result.plainTextNote')}</li>
            )}
            {/* 挪过轴之后这条轨落点就旧了：只说「重跑一遍」不够，得把「不花钱」说在前面，
                否则用户以为重来一次又要按段数掏钱（#362 的片段缓存就是为这一步留的） */}
            {axisMoved && source === 'subtitle' && (
              <li className="voice-result__stat--warn">
                <AlertTriangle size={13} />
                {t('voice.result.axisMoved', {
                  original: formatTime(track.originalEnd),
                  now: formatTime(axisMoved),
                  drift: formatDrift(axisMoved - track.originalEnd),
                })}
              </li>
            )}
            {/* 这两条警告说的是「相对字幕槽位」的落点，纯文本没有时间轴，套上去就是自己编一个不存在的问题吓人 */}
            {source === 'subtitle' && track.pushedCount > 0 && (
              <li className="voice-result__stat--warn">
                <AlertTriangle size={13} />
                {t('voice.result.pushed', { count: track.pushedCount })}
              </li>
            )}
            {source === 'subtitle' && track.estimatedCount > 0 && (
              <li className="voice-result__stat--warn">
                <AlertTriangle size={13} />
                {t('voice.result.estimated', { count: track.estimatedCount })}
              </li>
            )}
            <li>
              {t('voice.result.successCount', { count: result.clipCount })}
              {/* 花没花钱是这一版功能唯一的可见结果，所以它跟段数并排写在同一行，另起一行反而像句注释 */}
              {result.reused > 0 &&
                t('voice.result.reusedNote', { reused: result.reused, fresh: result.clipCount - result.reused })}
              {result.skipped.length > 0 && t('voice.result.skippedNote', { count: result.skipped.length })}
              {result.canceled &&
                (mode === 'local' ? t('voice.result.canceledLocal') : t('voice.result.canceledCloud'))}
            </li>
          </ul>
          {result.abortedReason && (
            <p className="voice-result__abort">
              <AlertTriangle size={13} />
              {result.abortedReason}
            </p>
          )}
          {result.failures.length > 0 && (
            <div className="voice-result__failures">
              <span className="voice-result__failures-title">{t('voice.result.failuresTitle', { count: result.failures.length })}</span>
              {result.failures.slice(0, 3).map((failure) => (
                <p key={failure.segmentId} className="voice-result__failure">
                  {t('voice.result.failureLine', { index: failure.index, error: failure.error })}
                </p>
              ))}
              {result.failures.length > 3 && (
                <p className="voice-result__failure">
                  {t('voice.result.moreFailures', { count: result.failures.length - 3 })}
                </p>
              )}
            </div>
          )}
          <p className="voice-result__scope">{t('voice.result.scopeNote')}</p>
        </>
      ) : (
        <>
          <p className="voice-result__empty">{result.error || t('voice.result.emptyError')}</p>
          {result.failures.length > 0 && (
            <div className="voice-result__failures">
              <span className="voice-result__failures-title">
                {mode === 'local' ? t('voice.result.rawLocal') : t('voice.result.rawApi')}
              </span>
              <p className="voice-result__failure">{result.failures[0].error}</p>
            </div>
          )}
          <p className="voice-result__scope">
            {mode === 'local'
              ? t('voice.result.scopeLocalFail')
              : ttsVendorNeedsVoice(configProvider)
                ? t('voice.result.scopeCloudFail', { vendor: ttsVendorLabel(configProvider) })
                : t('voice.result.scopeCloudFailOptional')}
          </p>
        </>
      )}

      <div className="voice-studio__result-actions">
        <button className="settings-modal__cancel-btn" onClick={clearResult}>
          {t('voice.btn.clear')}
        </button>
        {track && (
          <button className="settings-modal__save-btn" onClick={() => void save()} disabled={saving}>
            <Download size={14} />
            {saving ? t('voice.btn.saving') : t('voice.btn.saveTrack')}
          </button>
        )}
        {!track && (
          <button
            className="settings-modal__save-btn"
            onClick={() => useSettingsModalStore.getState().open('tts')}
          >
            {t('voice.btn.testConfig')}
          </button>
        )}
      </div>
      <p className="voice-studio__note">{t('voice.result.noSaveNote')}</p>
    </div>
  )
}

/**
 * 「音色」那一格 + 自己画的下拉候选（#340 的跟进）。
 *
 * 原本用的是原生 `<datalist>`：它把「边打边筛 + 键盘上下选」免费给我们，可面板钉在哪、多高、
 * 溢出不溢出全部不归样式管——Chromium 觉得下方不够就翻到输入框**上面**，把正在输入的那一格盖住，
 * 而 MiniMax 那份名单有几百条，它给的高度也不受控（2026-11-07 用户点名要「固定在下边、超出滚动」）。
 * 定位、固定高度、滚动条这三样 datalist 一样都不开放，所以只能自己画。
 */
function VendorVoiceInput(props: {
  value: string
  candidates: VendorVoiceOption[]
  placeholder: string
  disabled: boolean
  onChange: (value: string) => void
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const rows = useRef<(HTMLDivElement | null)[]>([])

  const query = props.value.trim().toLowerCase()
  // 与 datalist 的口径一致：按输入的串在 id 与名字里做不区分大小写的子串筛
  const filtered =
    query === ''
      ? props.candidates
      : props.candidates.filter(
          (item) =>
            item.id.toLowerCase().includes(query) || item.name.toLowerCase().includes(query)
        )

  // 键盘选到第几行，得跟着滚进可视区：列表是定高的，不滚就等于箭头键选了一个看不见的候选
  useEffect(() => {
    if (active >= 0) rows.current[active]?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const choose = (id: string) => {
    props.onChange(id)
    setOpen(false)
    setActive(-1)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault()
        setOpen(false)
      }
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (filtered.length === 0) return
      event.preventDefault()
      if (!open) {
        setOpen(true)
        setActive(0)
        return
      }
      setActive((current) =>
        event.key === 'ArrowDown'
          ? Math.min(current + 1, filtered.length - 1)
          : Math.max(current - 1, 0)
      )
      return
    }
    if (event.key === 'Enter' && open && active >= 0 && filtered[active]) {
      event.preventDefault()
      choose(filtered[active].id)
    }
  }

  return (
    <div className="voice-studio__voice-box">
      <input
        className="settings-form-input"
        type="text"
        value={props.value}
        placeholder={props.placeholder}
        disabled={props.disabled}
        onChange={(event) => {
          props.onChange(event.target.value)
          setActive(-1)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={open && filtered.length > 0}
        aria-controls="voice-studio-vendor-voices"
      />
      {open && filtered.length > 0 && (
        <div className="voice-studio__voice-list" id="voice-studio-vendor-voices" role="listbox">
          {filtered.map((item, index) => (
            <div
              key={item.id}
              ref={(node) => {
                rows.current[index] = node
              }}
              className={`voice-studio__voice-option${index === active ? ' is-active' : ''}`}
              role="option"
              aria-selected={index === active}
              // mousedown 里拦住默认行为：否则这一点先让输入框失焦，blur 抢先把列表关掉，
              // 选择根本来不及发生（这是自己写的下拉最经典的一个坑）
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => choose(item.id)}
            >
              <code>{item.id}</code>
              {/* 复刻过的标一下：账号里的复刻音色与厂商系统音色在这一格里长得一样 */}
              <span>{item.source === 'clone' ? `${item.name}${t('voice.voice.cloneTag')}` : item.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

/**
 * 段级音色那一栏（只有字幕来源有）。默认收起，标题上直接念「已点名几段」，
 * 免得为一件多数批次用不上的事占掉整屏高度。
 *
 * 摆不摆由「这一档列不列得出候选」决定：本地档要 `speakers` 有数（引擎 /health 报的，
 * 或那份钉死 sha256 的模型表回实测的 5 / 103），云端档要 `tts:voiceList` 读回来非空。
 * 列不出还让人逐段手打，症状是**听不出来**的——300 段里打错一个字符，那一段就是一次白花的钱
 * 加一条废音轨，而界面当时什么都没说。所以列不出就整栏收起，并在旁边写清为什么没有。
 */
function SegmentVoiceEditor(props: {
  segments: { id: string; text: string }[]
  options: { value: string; label: string }[]
  overrides: Record<string, string>
  onChange: (segmentId: string, voice: string) => void
  disabled: boolean
}) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  // 只数「现在这份稿子里还在的段」：字幕段可能被删掉，账上留着的旧指向不该报成一个点名
  const named = props.segments.filter((segment) => !!props.overrides[segment.id]).length

  return (
    <div className="voice-seg-voices">
      <button
        type="button"
        className="voice-seg-voices__head"
        onClick={() => setOpen((value) => !value)}
        disabled={props.disabled}
      >
        {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
        <span>{t('voice.form.segVoiceLabel', { count: named })}</span>
      </button>
      {open && (
        <div className="voice-seg-voices__list">
          {props.segments.map((segment, index) => {
            const named = props.overrides[segment.id] ?? ''
            // 换过一次档（云端↔本地）或候选还没读回来时，账上留着的值可能已经不在列里。
            // 把它原样列出来并标一句，比让 select 显示成空白强：空白会让人以为没点过名，
            // 而合成时那个值是照发出去的。
            const stale = !!named && !props.options.some((option) => option.value === named)
            return (
            <div className="voice-seg-voices__row" key={segment.id}>
              <span className="voice-seg-voices__index">{index + 1}</span>
              <span className="voice-seg-voices__text" title={segment.text}>
                {segment.text}
              </span>
              <select
                className="settings-form-select voice-seg-voices__select"
                value={named}
                onChange={(event) => props.onChange(segment.id, event.target.value)}
                disabled={props.disabled}
              >
                <option value="">{t('voice.form.segVoiceFollow')}</option>
                {props.options.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
                {stale && (
                  <option value={named}>{`${named}${t('voice.form.segVoiceStale')}`}</option>
                )}
              </select>
            </div>
            )
          })}
          <p className="voice-seg-voices__note">{t('voice.form.segVoiceNote')}</p>
        </div>
      )}
    </div>
  )
}

export function VoiceStudio() {
  const { t } = useI18n()
  // 声音复刻弹窗（#347）。开合只活在这一页：复刻那几格本来就不落盘，关窗也不取消已经发出去的请求
  const [cloneDialogOpen, setCloneDialogOpen] = useState(false)
  const source = useVoiceStudioStore((s) => s.source)
  const setSource = useVoiceStudioStore((s) => s.setSource)
  const text = useVoiceStudioStore((s) => s.text)
  const setText = useVoiceStudioStore((s) => s.setText)
  const voice = useVoiceStudioStore((s) => s.voice)
  const setVoice = useVoiceStudioStore((s) => s.setVoice)
  const engine = useVoiceStudioStore((s) => s.engine)
  const setEngine = useVoiceStudioStore((s) => s.setEngine)
  const speed = useVoiceStudioStore((s) => s.speed)
  const setSpeed = useVoiceStudioStore((s) => s.setSpeed)
  const voiceOverrides = useVoiceStudioStore((s) => s.voiceOverrides)
  const setVoiceOverride = useVoiceStudioStore((s) => s.setVoiceOverride)
  const mode = useVoiceStudioStore((s) => s.mode)
  const configModel = useVoiceStudioStore((s) => s.configModel)
  const configVoice = useVoiceStudioStore((s) => s.configVoice)
  const configProvider = useVoiceStudioStore((s) => s.configProvider)
  const configEngine = useVoiceStudioStore((s) => s.configEngine)
  const speakers = useVoiceStudioStore((s) => s.speakers)
  const engineModelPresent = useVoiceStudioStore((s) => s.engineModelPresent)
  const vendorVoices = useVoiceStudioStore((s) => s.vendorVoices)
  const vendorVoicesError = useVoiceStudioStore((s) => s.vendorVoicesError)
  // 复刻进行中要让入口那颗按钮自己变脸：弹窗关掉之后（用户说「关掉这扇窗不会取消它」）
  // 页面得留着「这件事还在跑」的痕迹，否则看起来就是什么都没发生
  const cloning = useVoiceStudioStore((s) => s.cloning)
  const profiles = useProfileStore((s) => s.slice.tts.profiles)
  const profileId = useProfileStore((s) => s.slice.tts.profileId)
  const setProfile = useVoiceStudioStore((s) => s.setProfile)
  const phase = useVoiceStudioStore((s) => s.phase)
  const preview = useVoiceStudioStore((s) => s.preview)
  const previewing = useVoiceStudioStore((s) => s.previewing)
  const previewOne = useVoiceStudioStore((s) => s.previewOne)
  const buildQueue = useVoiceStudioStore((s) => s.buildQueue)
  const start = useVoiceStudioStore((s) => s.start)

  const segments = useTranscriptionStore((s) => s.segments)

  const subtitleQueue = segments.filter((segment) => !!segment && segment.text.trim() !== '')
  const emptyCount = segments.filter((segment) => !!segment && segment.text.trim() === '').length
  const queue = buildQueue()
  const callCount = queue.length
  const charCount = queue.reduce((sum, segment) => sum + segment.text.length, 0)
  const running = phase === 'running'

  const local = mode === 'local'
  /**
   * 方案列表：只在这条档确实有第二套可换时才长成一行控件（判断收在 switchableProfiles，
   * 下拉自己也用它）。null＝这次没读出来，整块收起而不是显示「只有默认那套」——
   * 那句话会把用户已有的方案说成不存在。
   */
  const showProfileSelect = !!switchableProfiles(profiles)
  const currentProfile = (profiles ?? []).find((profile) => profile.id === profileId)
  /** 下拉的当前值：界面上没改过就用设置里那一档/那个编号 */
  const selectedEngine = engine || configEngine
  const voiceValue = voice || (local ? (/^\d+$/.test(configVoice) ? configVoice : '0') : '')
  const sids = voiceSidOptions(speakers, configVoice)
  /** 当前选中的这档模型在不在磁盘上；还没查到（undefined）时按「别拦、别乱标」处理 */
  const selectedPresent = engineModelPresent[selectedEngine] !== false
  /** 这一档「用得起来才知道的坑」，空串＝没有 */
  const engineCaveat = localTtsEngineCaveat(selectedEngine)
  /**
   * 这一批会打到哪家（1.1.1）。这不是装饰：MiniMax 与百炼把音色当必填，
   * 那句「留空＝不发这一项」对它们不成立，而这一格说错的症状是听不出来的——
   * 界面写着 A、出声是 B，只有真去听才知道，所以界面必须自己说准。
   */
  const vendorLabel = ttsVendorLabel(configProvider)
  const voiceRequired = ttsVendorNeedsVoice(configProvider)
  const voiceListUrl = ttsVoiceListUrl(configProvider)
  /**
   * 音色那格的占位：留空时真用哪个名字，看主进程那次回落（`withOverrides` 是 `voice || base.voice`，
   * 而 `base.voice` 只在「这一家收空音色」时才从设置里带过来，见 getTTSConfig）。
   * 必填那两家不能先念 configVoice：那半多半是 1.1.0 从旧方案迁过来的外家名字（alloy），
   * 摆在框里等于劝人照抄一个当场会被拦下的值。
   */
  const voicePlaceholder = voiceRequired
    ? t('voice.voice.requiredPlaceholder', { vendor: vendorLabel, example: ttsVoiceExample(configProvider) })
    : configVoice || t('voice.voice.emptyPlaceholder')

  /**
   * 音色那格的候选（#340）：只在厂商自己给「列音色」这条接口时才有东西，是刚才拿用户那把 Key
   * 现取的，所以自己复刻过的也在里面、也不会过期。**没有候选不等于这家没音色**——四家里只有
   * MiniMax 给这条接口，另三家是刻意不接的（理由记在 ttsVendor.ts）。
   * 去重按 id：同一条音色可能同时出现在系统名单和复刻名单里，重复的 <option> 会让候选列表长出两行一样的。
   */
  const vendorVoiceOptions = vendorVoices.filter(
    (item, index) => vendorVoices.findIndex((other) => other.id === item.id) === index
  )
  const hasVendorVoices = vendorVoiceOptions.length > 0
  /**
   * 段级音色的候选（字幕来源才有那一栏）。列不出来就给 null，让那一栏自己收起：
   * 本地档 `speakers === 0` 是「还不知道」而不是「只有一个」；云端那一份要 `tts:voiceList` 真读回非空。
   * 收不起一栏的手输框比没有这一栏更坏——填错的代价是那一段白花钱，而当时界面什么都没说。
   */
  const segVoiceOptions = local
    ? speakers > 0
      ? sids.map((sid) => ({ value: sid, label: voiceSidLabel(sid) }))
      : null
    : hasVendorVoices
      ? vendorVoiceOptions.map((item) => ({ value: item.id, label: item.name || item.id }))
      : null

  /** 打开厂商那份系统音色列表；链接由主进程白名单把关，被拦下要说原因，不能静默无反应 */
  const openVoiceList = async () => {
    const api = getElectronAPI()
    if (!api) return
    const result = await api.openExternal(voiceListUrl)
    if (!result.success) toast.error(t('voice.link.openFailed', { error: result.error ?? t('home.data.unknownReason') }))
  }

  return (
    <div className="voice-studio">
      <StudioTabs />

      <div className="voice-studio__grid">
        <section className="voice-studio__panel voice-studio__panel--form">
          <div className="voice-studio__body">
            <div className="voice-studio__label">{t('voice.form.content')}</div>

            <div className="voice-studio__sources">
              <button
                className={`voice-source ${source === 'text' ? 'active' : ''}`}
                onClick={() => setSource('text')}
                disabled={running}
              >
                {t('voice.form.sourceText')}
              </button>
              <button
                className={`voice-source ${source === 'subtitle' ? 'active' : ''}`}
                onClick={() => setSource('subtitle')}
                disabled={running || subtitleQueue.length === 0}
                title={subtitleQueue.length === 0 ? t('voice.form.subtitleDisabledTip') : undefined}
              >
                {t('voice.form.sourceSubtitle')}
                {subtitleQueue.length > 0 && (
                  <span className="voice-source__count">{t('voice.form.countBadge', { count: subtitleQueue.length })}</span>
                )}
              </button>
            </div>

            {source === 'text' ? (
              <>
                <textarea
                  className="voice-studio__input"
                  placeholder={t('voice.form.textPlaceholder')}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  disabled={running}
                />
                <p className="voice-studio__hint">
                  {text.trim() ? t('voice.form.charCount', { count: text.trim().length.toLocaleString() }) : t('voice.form.noInput')}
                  {callCount > 0 && t('voice.form.willCall', { count: callCount })}
                </p>
              </>
            ) : (
              <>
                <div className="voice-studio__readonly">
                  <div>
                    <Trans
                      k="voice.form.readyCounts"
                      vars={{ count: subtitleQueue.length, chars: charCount.toLocaleString() }}
                      bold={['count', 'chars']}
                    />
                  </div>
                  {emptyCount > 0 && <div className="voice-studio__hint">{t('voice.form.emptySegments', { count: emptyCount })}</div>}
                  <div className="voice-studio__hint">{t('voice.form.readonlyHint')}</div>
                </div>
                {/* 段级音色挂在字幕这一支：文稿那一份的段是按标点切出来的，段号会随正文改而漂移，
                    把音色钉在一个会挪位置的序号上，用户下次进来对不上是哪一段 */}
                {subtitleQueue.length > 0 &&
                  (segVoiceOptions ? (
                    <SegmentVoiceEditor
                      segments={subtitleQueue}
                      options={segVoiceOptions}
                      overrides={voiceOverrides}
                      onChange={setVoiceOverride}
                      disabled={running}
                    />
                  ) : (
                    // 有段可配音、却列不出候选时才说这一句；一段都没有时上面那句「共 0 段」已经把话讲完
                    <p className="voice-studio__hint">
                      {t(local ? 'voice.form.segVoiceNoLocal' : 'voice.form.segVoiceNoCloud')}
                    </p>
                  ))}
              </>
            )}

            <div className="voice-studio__fields">
              {/* 这一格按 mode 分叉，两种模式各问各的「用哪档模型」：
                  本地档＝白名单里那两档，界面上直接换（这一次调用的参数，不写回设置）；
                  云端档＝整套「配音方案」，换的是地址 + Key + 模型这一组凭据，所以它做的是「设为当前使用」，
                  没有「只把模型换一下」这种半套状态。列表没读出来或只有一套时这个控件自己不出现。 */}
              {local ? (
                <label className="voice-studio__field voice-studio__field--wide">
                  <span className="voice-studio__label">{t('voice.form.modelLabel')}</span>
                  <select
                    className="settings-form-select"
                    value={selectedEngine}
                    onChange={(e) => setEngine(e.target.value)}
                    disabled={running}
                  >
                    {LOCAL_TTS_ENGINE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                        {modelPresenceTag(option.value, engineModelPresent[option.value])}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <ProfileSwitchSelect
                  capability="tts"
                  className="voice-studio__field voice-studio__field--wide"
                  labelClassName="voice-studio__label"
                  disabled={running || previewing}
                  switchTo={(picked) => setProfile(picked)}
                />
              )}
              <label className="voice-studio__field">
                <span className="voice-studio__label">{t('voice.form.voiceLabel')}</span>
                {local ? (
                  <select
                    className="settings-form-select"
                    value={voiceValue}
                    onChange={(e) => setVoice(e.target.value)}
                    disabled={running}
                  >
                    {sids.map((sid) => (
                      <option key={sid} value={sid}>
                        {voiceSidLabel(sid)}
                      </option>
                    ))}
                  </select>
                ) : hasVendorVoices ? (
                  <VendorVoiceInput
                    value={voice}
                    candidates={vendorVoiceOptions}
                    placeholder={voicePlaceholder}
                    disabled={running}
                    onChange={setVoice}
                  />
                ) : (
                  <input
                    className="settings-form-input"
                    type="text"
                    value={voice}
                    onChange={(e) => setVoice(e.target.value)}
                    placeholder={voicePlaceholder}
                    disabled={running}
                  />
                )}
              </label>
              <label className="voice-studio__field">
                <span className="voice-studio__label">{t('voice.form.speedLabel')}</span>
                <select
                  className="settings-form-select"
                  value={speed}
                  onChange={(e) => setSpeed(Number(e.target.value))}
                  disabled={running}
                >
                  {VOICE_SPEED_OPTIONS.map((option) => (
                    <option key={option} value={option}>
                      {option}×
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <p className="voice-studio__hint">
              {local
                ? speakers > 0
                  ? t('voice.hint.localVoices', { count: speakers })
                  : // 只报数、不给出路：这一档的模型在不在盘上、能不能下载，这句话都猜不到，
                    // 写一条会被前置检查当场拦下的出路比不写更糟
                    t('voice.hint.localUnknown')
                : // 音色列表链接要内联在这段话里，所以云端这一支用 fragment；
                  // 相邻两个 `{}` 之间那行空白会被 JSX 整段丢掉（不是折成一个空格），
                  // 于是中文读着正好、英文粘成 `shimmer).Leaving`——句间衔接一律用 sentenceGap()，
                  // 它按当前语言给「中文不留白、英文留一格」，空格不进字典值。
                  <>
                    {voiceRequired
                      ? t('voice.hint.voiceRequired', {
                          vendor: vendorLabel,
                          example: ttsVoiceExample(configProvider),
                        })
                      : t('voice.hint.voiceOptional')}
                    {sentenceGap()}
                    {/* 名单按「取到了什么」三分支，一句都不多说：取到了就说清候选是刚取的（复刻的也在里面），
                        这时再挂文档链接是重复；问了没问到就摆原因，出路是那一份链接；
                        这家根本没这条接口就只挂链接。写「这家没有音色名单」是谎：四家里只有 MiniMax 给接口。 */}
                    {hasVendorVoices ? (
                      t('voice.hint.vendorCandidates', { count: vendorVoiceOptions.length, vendor: vendorLabel })
                    ) : (
                      <>
                        {/* 原因那句多半是接口原话（尾巴有没有标点不由这里定），先收一个句号再接下一句 */}
                        {vendorVoicesError
                          ? t('voice.hint.vendorListFailed', {
                              reason: vendorVoicesError.replace(/[。.！!？?]$/, ''),
                            }) + sentenceGap()
                          : ''}
                        {voiceListUrl ? (
                          <>
                            {/* 衔接用的空格写在 JSX 里，不带进字典：字典值尾部的空格看不见，
                                下一个编辑的人（或格式化工具）会顺手把它抹掉，英文就粘成一坨 */}
                            {t('voice.hint.listSee')}{' '}
                            <button className="voice-studio__link" onClick={openVoiceList}>
                              {t('voice.hint.listLink')}
                            </button>
                            {t('voice.hint.listEnd')}
                          </>
                        ) : (
                          ''
                        )}
                      </>
                    )}
                    {sentenceGap()}
                    {/* 留空等于什么，先问这一家收不收空音色。反过来写就是说谎：1.1.0 把音色摘出方案后，
                        必填那两家的 `base.voice` 是空串，而设置根上那份旧名字多半属于别家。
                        这句要和「开始配音」当场拦下的那句（ttsConfigProblem）对得上。 */}
                    {voiceRequired
                      ? configVoice
                        ? t('voice.hint.emptyBlockedOther', { voice: configVoice })
                        : t('voice.hint.emptyBlockedPlain')
                      : configVoice
                        ? t('voice.hint.emptyUsesSaved', { voice: configVoice })
                        : t('voice.hint.emptyOmits')}
                  </>}
            </p>

            {local && engineCaveat && <p className="voice-studio__hint">{engineCaveat}</p>}

            {/* 本地档没有复刻这回事（引擎只会念随包的那几把嗓子），所以只在云端档、且这一家真支持时挂。
                这里只留一颗入口（#347）：复刻那几格摊开比这一列剩下的都高，摆进页面就把「开始配音」
                挤到折叠线以下，所以挪进弹窗。弹窗不再「用完就关」——#349 要的就是那串新音色 id
                得在窗里摆出来，用户才知道这一趟真成了。 */}
            {!local && ttsVendorClonesVoices(configProvider) && (
              <div className="voice-studio__clone-entry">
                <span className="voice-studio__label">{t('voice.clone.title')}</span>
                <button
                  className="settings-modal__cancel-btn"
                  onClick={() => {
                    // 上一次的回执得清掉：那串 id 说的是上一次，重开一扇带着旧答案的窗会让人以为这一次也成了
                    useVoiceStudioStore.getState().resetCloneResult()
                    setCloneDialogOpen(true)
                  }}
                >
                  {cloning ? <Loader2 size={14} className="animate-spin" /> : <AudioLines size={14} />}
                  {cloning ? t('voice.clone.busy') : t('voice.clone.startBtn')}
                </button>
                <span className="voice-studio__hint">
                  {cloning ? t('voice.clone.busyHint') : t('voice.clone.idleHint')}
                </span>
              </div>
            )}

            <div className="voice-studio__config">
              {/* 本地档不提配音方案：那条下拉只在云端档出现，方案里那四项凭据（厂商/地址/Key/模型）
                  这一档一个都不读，说出去就是「你以为在用的那套其实没参与」 */}
              {!local && !showProfileSelect && currentProfile && (
                <>
                  {t('voice.cfg.profileLabel')} <code>{profileRowTitle('tts', currentProfile)}</code>
                  {' · '}
                </>
              )}
              {local ? t('voice.cfg.engineLocal') : t('voice.cfg.engineCloud')}
              {' · '}
              {local ? (
                <code>{localTtsEngineLabel(selectedEngine)}</code>
              ) : (
                <>
                  {/* 厂商也念出来：同一条网关地址后面接哪条路径、请求长什么样，都是它定的；
                      只看模型名认不出这一批要打到哪家去 */}
                  {t('voice.cfg.vendorLabel')} <code>{vendorLabel}</code>
                  {' · '}
                  {/* 只有「当前使用那套的模型」这一份：页面上没有手输的覆盖，所以这里念的就是待会儿真发出去的那个 */}
                  {t('voice.cfg.modelLabel')} <code>{configModel || t('voice.cfg.notFilled')}</code>
                </>
              )}
              {/* 这句只在本地档说：它讲的是「本机那一档模型的权重不在盘上」，而云端档一个字都不读它。
                  1.1.0 本机 CDP 回放时这句话正挂在「配音引擎：云端接口」后面，还补了一句「现在开跑会被拦下」——
                  而云端那次调用根本不会因为本地模型缺失被拦，摆在横幅里就是让界面说一句假话 */}
              {local && !selectedPresent && (
                <>
                  {' '}
                  <span className="voice-studio__hint">
                    {missingModelHint(selectedEngine)}
                    {sentenceGap()}
                    {t('voice.cfg.blocked')}
                  </span>
                </>
              )}
              <button
                className="voice-studio__link"
                onClick={() => useSettingsModalStore.getState().open('tts')}
              >
                {t('voice.cfg.goConfig')}
              </button>
            </div>

          </div>

          {/* 钉住的这一段（#345）：「试听 + 开始配音」是这一页的主动作，展开复刻那块之后
              上面的字段比面板高，让它们自己滚，按钮不能跟着跑出视野 */}
          <div className="voice-studio__footer">
            <div className="voice-studio__preview">
              <button className="settings-modal__cancel-btn" onClick={() => void previewOne()} disabled={previewing || running}>
                <Volume2 size={14} />
                {previewing ? t('voice.btn.previewing') : t('voice.btn.preview')}
              </button>
              {preview ? (
                <audio className="voice-preview__audio" controls src={toMediaUrl(preview.filePath)} />
              ) : (
                <span className="voice-studio__hint">
                  {local ? t('voice.hint.previewLocal') : t('voice.hint.previewCloud')}
                </span>
              )}
            </div>

            <p className="voice-studio__cost">
              {local
                ? <Trans k="voice.cost.local" vars={{ count: callCount }} bold={['count']} />
                : <Trans k="voice.cost.cloud" vars={{ count: callCount }} bold={['count']} />}
            </p>

            <button className="voice-studio__cta" onClick={() => void start()} disabled={running || callCount === 0}>
              <AudioLines size={16} />
              {running ? t('voice.btn.running') : t('voice.btn.start')}
            </button>
          </div>
        </section>

        <section className="voice-studio__panel">
          {phase === 'running' ? (
            <RunningCard />
          ) : phase === 'done' ? (
            <ResultCard />
          ) : (
            <div className="voice-studio__placeholder">
              <AudioLines size={28} />
              <span>{t('voice.idle.title')}</span>
              <span className="voice-studio__hint">{t('voice.idle.hint')}</span>
            </div>
          )}
        </section>
      </div>

      {cloneDialogOpen && (
        <VoiceCloneDialog vendor={configProvider} onClose={() => setCloneDialogOpen(false)} />
      )}
    </div>
  )
}
