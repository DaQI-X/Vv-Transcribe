/**
 * 设置 → 关于与更新里的「按需组件」栏
 *
 * 装的是本地配音的引擎二进制与两份模型，外加本地转写用的两档 Whisper 权重（#434）。它们都不进
 * 安装包（本地配音那三行合计 500MB 以上，两档权重再加 147.9MB / 486.2MB，而大部分用户用不到全部），
 * 所以这一栏存在的意义就是把「缺了怎么补上」这件事
 * 放在用户已经知道的地方——和「链接解析组件」并排，不再新开一个 Tab。
 *
 * 三条口径跟着主进程走，界面自己不发明：
 * - 组件名、说明、能装哪些，全在 services/componentService.ts 的 SPECS 白名单里；
 *   界面只印 id/title/hint，未知 id 到不了主进程。
 * - 版本与体积谁说了算看来源：钉了上游指纹的模型不读清单，打开这一栏就答得出「未安装，下载约 135.5MB」；
 *   引擎那一条要等用户点「检查清单」才有远端版本，没查过时那两位是 null，界面就说「还没和清单对过」，
 *   不拿 0 冒充已知。体积数字只有一处算法（主进程按表内字节数报，界面走 utils/formatBytes.ts），
 *   所以组件行和提示语不会出现「129MB」与「135.5MB」并排这种同一份东西两个数。
 * - 下载体积的分母可能是 0（清单没写 bytes），这时只显示已下载的字节数，不给假百分比。
 *
 * 面板顶部那两颗「停止」是闸门留下的（#434/#230）：两个引擎都在应用里常驻，权重和模型文件正被
 * 进程占着，主进程一律拦住不让动。界面只把 `component:busy` 那三个布尔换成按钮，
 * 「到底占没占」由主进程说——它自己不猜，也从不因为按钮在转圈就写一份自己的状态。
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { Download, RefreshCw, Square, Trash2 } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { getElectronAPI } from '@/hooks/useElectronAPI'
import { sentenceGap, t, useI18n } from '@/i18n'
import type { ComponentPhase, ComponentProgress, ComponentPurpose, ComponentResult, ComponentState } from '@/types/component'
import { formatBytes } from '@/utils/formatBytes'

/**
 * 阶段名按主进程真正在做的事分三种说；「下载中 30%」套在解压上是骗人。
 * 三张表都写成 getter：表在模块加载时就建好了，写字面量等于把中文冻在切语言之前，
 * 而这三个值是在每次渲染里取的。
 */
const PHASE_LABEL: Record<ComponentPhase, string> = {
  get download() {
    return t('components.phase.download')
  },
  get extract() {
    return t('components.phase.extract')
  },
  get verify() {
    return t('components.phase.verify')
  },
}

const ACTION_LABEL: Record<ComponentState['action'], string> = {
  get install() {
    return t('components.action.install')
  },
  get update() {
    return t('components.action.update')
  },
  get repair() {
    return t('components.action.repair')
  },
  none: '',
}

/**
 * 分组标题（#440）：五行的名字都不带用途，混在一列里就是「快速档语音模型」和「VITS」并排——
 * 用户看不出哪几行删了会影响转写。判式取主进程带来的 `purpose`，不按 id 前缀猜。
 * 顺序按应用的主流程：先转写再配音。
 */
const GROUPS: { purpose: ComponentPurpose; label: string }[] = [
  { purpose: 'asr', get label() { return t('components.group.asr') } },
  { purpose: 'tts', get label() { return t('components.group.tts') } },
]

/**
 * 一行状态：已装的说版本和占用，没装的说要多大；清单取不到下载包时不能给「可下载」的错觉。
 * inManifest=false 有三种成因——清单里没本机这个平台、这一版压根没给这个组件钉来源、
 * 以及清单那两个入口都答 404（这一版没发布清单）。界面拿到的是同一个布尔，分不开三者，
 * 所以文案只说三者共同成立的那一半：现在拿不到包。
 */
function describe(s: ComponentState): string {
  if (!s.installed) {
    return s.inManifest === false
      ? t('components.state.noRelease')
      : s.remoteBytes !== null
        ? t('components.state.notInstalled', { size: formatBytes(s.remoteBytes) })
        : t('components.state.notInstalledShort')
  }
  const size = formatBytes(s.bytes)
  if (s.localVersion === null) return t('components.state.untracked', { size })
  if (s.inManifest === null) {
    return t('components.state.unchecked', { version: s.localVersion, size })
  }
  if (s.inManifest === false) {
    return t('components.state.noPackage', { version: s.localVersion, size })
  }
  return s.action === 'none'
    ? t('components.state.upToDate', { version: s.localVersion, size })
    : t('components.state.behind', {
        version: s.localVersion,
        size,
        // `action !== 'none'` 就是清单里给了更新，这一格有新版号
        remoteVersion: s.remoteVersion ?? '',
      })
}

export function ComponentsSection() {
  // 订阅语言：这一栏的文案大半在 describe 与那几张表里现取，但不订阅就不重画。
  // 组件里取到的 t 与模块级那个是同一个函数，模块级那份是给表与 describe 用的。
  const { t } = useI18n()
  const [states, setStates] = useState<ComponentState[] | null>(null)
  /** 磁盘那一份读不出来时给的原因；不能只留 null，否则这一栏会一直「读取中...」而没人知道为什么 */
  const [listError, setListError] = useState<string | null>(null)
  const [checking, setChecking] = useState(false)
  /** id → 在跑的阶段进度；不在这里就说明没在下载 */
  const [progress, setProgress] = useState<Record<string, ComponentProgress>>({})
  /** 正在等结果的组件，按动作记，避免下载/删除按钮在 await 期间还能再点一次 */
  const [pending, setPending] = useState<Record<string, 'install' | 'remove' | 'cancel'>>({})
  const [busy, setBusy] = useState<{
    engineRunning: boolean
    synthesizing: boolean
    asrEngineRunning: boolean
  } | null>(null)
  /** 两颗「停止」各等各的结果：共用一个布尔时按下一颗会让另一颗一起转圈，那是在假报进度 */
  const [stopping, setStopping] = useState(false)
  const [stoppingAsr, setStoppingAsr] = useState(false)
  const [restartingAsr, setRestartingAsr] = useState(false)
  const api = getElectronAPI()
  /** 卸载时进度流要能退订，否则设置窗关了事件还在往已销毁的组件上 setState */
  const mounted = useRef(true)

  const applyState = useCallback((next: ComponentState | undefined) => {
    if (!next) return
    setStates((prev) => (prev ? prev.map((s) => (s.id === next.id ? next : s)) : prev))
  }, [])

  const refresh = useCallback(async () => {
    if (!api) return
    const [snapshot, busyNow] = await Promise.all([api.listComponents(), api.getComponentBusy()])
    if (!mounted.current) return
    setListError(snapshot.error)
    // 读失败时不回那一份 []：表格里「一个组件都没有」和「磁盘读不出来」是两句话，
    // 后者只有顶部那一行加 toast 能说清
    if (snapshot.error === null) setStates(snapshot.components)
    else toast.error(t('components.toast.listUnreadable', { reason: snapshot.error }), 10000)
    setBusy(busyNow)
  }, [api, t])

  useEffect(() => {
    mounted.current = true
    if (!api) return
    void refresh()
    const unsubscribe = api.onComponentProgress?.((p) => {
      if (mounted.current) setProgress((prev) => ({ ...prev, [p.id]: p }))
    })
    return () => {
      mounted.current = false
      unsubscribe?.()
    }
  }, [api, refresh])

  /** 失败一律走 toast；看着像系统拦住了写入/执行时，顺手给一个能点的「打开隐私设置」 */
  const reportFailure = useCallback((result: ComponentResult) => {
    const message = result.error || t('ipc.failFallback')
    if (result.canceled) {
      // 用户自己按的取消，与链接转写那两条链路口径一致（FileUploader 用的也是 info）：
      // 红色失败条会让人以为下载坏了，继而反复重试
      toast.info(message)
      return
    }
    if (result.systemSettingsHint) {
      toast.error(
        message,
        10000,
        api ? { label: t('components.action.openPrivacy'), onClick: () => void api.openSystemSettings() } : undefined
      )
    } else {
      toast.error(message, 10000)
    }
  }, [api, t])

  const setTaskPending = (id: string, kind: 'install' | 'remove' | 'cancel' | null) => {
    setPending((prev) => {
      const next = { ...prev }
      if (kind) next[id] = kind
      else delete next[id]
      return next
    })
  }

  const handleCheck = async () => {
    if (!api || checking) return
    setChecking(true)
    try {
      const result = await api.checkComponents()
      if (!mounted.current) return
      // 清单那一步整个炸了时 components 是空的，不能拿它覆盖已经读到的那一份磁盘状态
      if (result.ok || result.components.length > 0) setStates(result.components)
      if (!result.ok) {
        // 清单读不通时组件列表仍是有用的那一份，所以只报原因，不假装磁盘也坏了
        toast.error(t('components.toast.checkFailed', { reason: result.error || t('components.unknownReason') }), 10000)
      } else {
        toast.success(t('components.toast.checked'))
      }
    } catch (err) {
      toast.error(
        t('components.toast.checkFailed', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        10000
      )
    } finally {
      if (mounted.current) setChecking(false)
    }
  }

  const handleInstall = async (id: string) => {
    if (!api) return
    setTaskPending(id, 'install')
    setProgress((prev) => ({ ...prev, [id]: { id, phase: 'download', done: 0, total: 0 } }))
    try {
      const result = await api.installComponent(id)
      if (!mounted.current) return
      if (result.ok) {
        applyState(result.state)
        toast.success(t('components.toast.installed'))
      } else {
        reportFailure(result)
      }
    } catch (err) {
      toast.error(
        t('components.toast.installFailed', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        10000
      )
    } finally {
      if (mounted.current) {
        setTaskPending(id, null)
        setProgress((prev) => {
          const next = { ...prev }
          delete next[id]
          return next
        })
        // 中途取消/断流留下的那份半成品不一定改得动磁盘状态，收尾再读一次磁盘为准
        void refresh()
      }
    }
  }

  const handleCancel = async (id: string) => {
    if (!api || pending[id] === 'cancel') return
    setTaskPending(id, 'cancel')
    try {
      const result = await api.cancelComponentInstall(id)
      if (!result.ok && mounted.current) toast.info(result.error || t('components.toast.notDownloading'))
    } finally {
      if (mounted.current) setTaskPending(id, null)
    }
  }

  const handleRemove = async (id: string) => {
    if (!api) return
    setTaskPending(id, 'remove')
    try {
      const result = await api.removeComponent(id)
      if (!mounted.current) return
      if (result.ok) {
        applyState(result.state)
        toast.success(t('components.toast.removed'))
      } else {
        reportFailure(result)
      }
    } catch (err) {
      toast.error(
        t('components.toast.removeFailed', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        10000
      )
    } finally {
      if (mounted.current) setTaskPending(id, null)
    }
  }

  /** 引擎不会在配完音后自己退，所以「先停引擎」这颗按钮必须在这儿——没有它，同一会话里组件永远动不了 */
  const handleStopEngine = async () => {
    if (!api || stopping) return
    setStopping(true)
    try {
      const result = await api.stopLocalVoiceEngine()
      if (!mounted.current) return
      if (result.ok) {
        toast.success(result.stopped ? t('components.toast.ttsStopped') : t('components.toast.ttsIdle'))
      } else toast.error(result.error || t('components.toast.ttsStopFailed'), 10000)
      // 停没停成以主进程为准，界面不自记一份「我觉得它停了」
      void refresh()
    } catch (err) {
      toast.error(
        t('components.toast.ttsStopError', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        10000
      )
    } finally {
      if (mounted.current) setStopping(false)
    }
  }

  /**
   * 停掉本地转写引擎（#434）：Whisper 权重那两行动目录前必须先停，理由与上面那颗一样。
   * 转写正在进行中时主进程会拒绝（停引擎等于截断这条 NDJSON 流），拒绝的原话直接弹出来。
   */
  const handleStopAsrEngine = async () => {
    if (!api || stoppingAsr) return
    setStoppingAsr(true)
    try {
      const result = await api.stopLocalEngine()
      if (!mounted.current) return
      if (result.ok) {
        toast.success(result.stopped ? t('components.toast.asrStopped') : t('components.toast.asrIdle'))
      } else toast.error(result.error || t('components.toast.asrStopFailed'), 10000)
      void refresh()
    } catch (err) {
      toast.error(
        t('components.toast.asrStopError', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        10000
      )
    } finally {
      if (mounted.current) setStoppingAsr(false)
    }
  }

  /**
   * 停完得能起回去：这一颗存在的全部理由是让「停止」不是一句单向的劝告。
   * 重启最长可能等 60 秒（首次还要下模型），所以必须有「重启中」态，否则像坏了。
   */
  const handleRestartAsrEngine = async () => {
    if (!api || restartingAsr) return
    setRestartingAsr(true)
    try {
      const result = await api.restartLocalEngine()
      if (!mounted.current) return
      if (result.ok) toast.success(t('components.toast.asrRestarted'))
      else toast.error(result.error || t('components.toast.asrRestartFailed'), 10000)
      void refresh()
    } catch (err) {
      toast.error(
        t('components.toast.asrRestartError', {
          reason: err instanceof Error ? err.message : String(err),
        }),
        10000
      )
    } finally {
      if (mounted.current) setRestartingAsr(false)
    }
  }

  const totalBytes = (states ?? []).reduce((sum, s) => sum + s.bytes, 0)
  const anyInstalling = Object.keys(pending).some((id) => pending[id] === 'install')

  /** 一行的样子与动作全在这一段里，分组只套一层标题——两处各写一份迟早漏掉一颗按钮 */
  const renderRow = (s: ComponentState) => {
    const p = progress[s.id]
    const task = pending[s.id]
    const percent = p && p.total > 0 ? Math.min(100, Math.round((p.done / p.total) * 100)) : null
    return (
      <div className="vv-component-row" key={s.id}>
        <div className="vv-component-row__head">
          <span className="vv-component-row__name">{s.title}</span>
          <span className="vv-component-row__meta">{describe(s)}</span>
        </div>
        <div className="vv-component-row__hint">{s.hint}</div>

        {p && (
          <div className="vv-component-progress">
            <div className="media-progress__bar">
              <div
                className="media-progress__fill"
                style={{ width: `${percent === null ? 100 : percent}%`, opacity: percent === null ? 0.35 : 1 }}
              />
            </div>
            <span className="vv-component-progress__text">
              {PHASE_LABEL[p.phase]}
              {p.step ? ` ${p.step}` : ''} {formatBytes(p.done)}
              {p.total > 0 ? ` / ${formatBytes(p.total)}` : ''}
              {percent !== null ? t('ui.paren', { inner: `${percent}%` }) : ''}
            </span>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {s.action !== 'none' && s.inManifest !== false && (
            <button
              type="button"
              onClick={() => void handleInstall(s.id)}
              disabled={!!p || task === 'remove' || busy?.synthesizing === true}
              className="settings-modal__save-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 14px', fontSize: 12 }}
            >
              <Download size={12} />
              {task === 'install' ? t('components.btn.working') : ACTION_LABEL[s.action]}
              {s.action === 'update' && s.remoteVersion
                ? t('components.btn.updateTo', { version: s.remoteVersion })
                : ''}
            </button>
          )}
          {p && (
            <button
              type="button"
              onClick={() => void handleCancel(s.id)}
              disabled={task === 'cancel'}
              className="settings-modal__dict-update-btn"
            >
              {task === 'cancel' ? t('components.btn.canceling') : t('components.btn.cancelDownload')}
            </button>
          )}
          {s.installed && !p && (
            <button
              type="button"
              onClick={() => void handleRemove(s.id)}
              disabled={task === 'remove' || busy?.synthesizing === true}
              className="settings-modal__dict-update-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <Trash2 size={12} />
              {task === 'remove' ? t('components.btn.removing') : t('components.btn.remove')}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="settings-form-group">
      <label className="settings-form-label">{t('components.title')}</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <button
          type="button"
          onClick={handleCheck}
          disabled={checking || anyInstalling}
          className="settings-modal__dict-update-btn"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <RefreshCw size={12} />
          {checking ? t('components.btn.checking') : t('components.btn.check')}
        </button>
        {busy?.engineRunning && (
          <button
            type="button"
            onClick={handleStopEngine}
            disabled={stopping || busy.synthesizing}
            className="settings-modal__dict-update-btn"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <Square size={12} />
            {stopping ? t('components.btn.stopping') : t('components.btn.stopTts')}
          </button>
        )}
        {/*
          转写引擎同样是常驻进程（转写完不退），而权重那两行的目录正躺在它的读取路径上，
          所以 #434 的闸门必须配这颗「停止」——否则同一会话里那两行永远点不动，只能退出应用重开。
          下面那颗「重启」是给这颗按钮收尾的：停完起不回去，「停止」就成了一句单向的劝告。
        */}
        {busy?.asrEngineRunning && (
          <button
            type="button"
            onClick={handleStopAsrEngine}
            disabled={stoppingAsr}
            className="settings-modal__dict-update-btn"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <Square size={12} />
            {stoppingAsr ? t('components.btn.stopping') : t('components.btn.stopAsr')}
          </button>
        )}
        {busy && !busy.asrEngineRunning && (
          <button
            type="button"
            onClick={handleRestartAsrEngine}
            disabled={restartingAsr}
            className="settings-modal__dict-update-btn"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <RefreshCw size={12} />
            {restartingAsr ? t('components.btn.restarting') : t('components.btn.restartAsr')}
          </button>
        )}
        <span style={{ fontSize: 11, color: '#9AA5B8' }}>
          {states === null
            ? listError
              ? t('components.state.readFailed')
              : t('components.state.loading')
            : t('components.total', { size: formatBytes(totalBytes) })}
        </span>
      </div>
      {/*
        这段说明原先只讲配音，可下面还站着两行转写权重（#440）——读到「本地配音用的引擎和模型」
        的人会以为那两行是别处来的。口径改成「不随安装包分发的组件」，再点一句删不到引擎旧缓存这件事，
        因为面板里的「删除」只动应用自己下载的副本（#439 那台机器就是这么显示着已安装的）。
      */}
      <span className="settings-form-hint">
        {t('components.intro')}
        {busy?.synthesizing && sentenceGap()}
        {busy?.synthesizing && t('components.busyNote')}
      </span>

      {GROUPS.map((g) => {
        const rows = (states ?? []).filter((s) => s.purpose === g.purpose)
        if (rows.length === 0) return null
        return (
          <div key={g.purpose} className="vv-component-group">
            <div className="vv-component-group__title">{g.label}</div>
            {rows.map(renderRow)}
          </div>
        )
      })}
    </div>
  )
}
