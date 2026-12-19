/**
 * 转写主页面
 * 顶部 tab 决定看哪一块：字幕配音是一整个页面（工作台），其余按文件状态切换三种视图：
 * 上传区 → 处理状态 → 结果展示（播放器 + 编辑器）
 * 顶部导航包含品牌标识、历史记录入口和设置下拉菜单（转写配置 / 校对配置 / 配音配置）；
 * 历史记录是浮在页面右侧的抽屉，不占这三种视图的布局
 */
import { useState, useRef, useCallback, useEffect } from 'react'
import { History, Settings } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { FileUploader } from '@/components/transcription/FileUploader'
import { UploadStatus } from '@/components/transcription/UploadStatus'
import { TranscriptEditor } from '@/components/transcription/TranscriptEditor'
import { AudioPlayer } from '@/components/transcription/AudioPlayer'
import { HistoryPanel } from '@/components/transcription/HistoryPanel'
import { VoiceStudio } from '@/components/transcription/VoiceStudio'
import { SettingsModal } from '@/components/settings/SettingsModal'
import { toast } from '@/components/ui/Toast'
import { Dropdown } from '@/components/ui/Dropdown'
import { useTranscriptionStore } from '@/stores/useTranscriptionStore'
import { usePlayerStore } from '@/stores/usePlayerStore'
import { useReferenceStore } from '@/stores/useReferenceStore'
import { useSettingsModalStore } from '@/stores/useSettingsModalStore'
import { useHistoryStore } from '@/stores/useHistoryStore'
import { useVoiceStudioStore } from '@/stores/useVoiceStudioStore'
import { getElectronAPI } from '@/hooks/useElectronAPI'
import { openUserDataDirectory } from '@/utils/userData'
import { SETTINGS_TABS } from '@/utils/settingsTabs'
import { useI18n } from '@/i18n'
import logoIcon from '@/assets/mac/logo_1024.png'

export function Transcription() {
  const navigate = useNavigate()
  /** 齿轮菜单那五项的标题读的是 `utils/settingsTabs`，与设置弹窗同一份账（#256） */
  const { t } = useI18n()
  // 设置弹窗改成全局状态：开工前置校验等入口也要能把某个 tab 直接打开
  const settingsTab = useSettingsModalStore((s) => s.tab)
  const openSettings = useSettingsModalStore((s) => s.open)
  const closeSettings = useSettingsModalStore((s) => s.close)
  const [appVersion, setAppVersion] = useState('')
  // 历史记录抽屉的开关也放 store：入口在标题栏、抽屉在页面另一头，两边点的都是同一颗状态
  const historyOpen = useHistoryStore((s) => s.open)
  const toggleHistory = useHistoryStore((s) => s.toggleOpen)
  const { fileName, status, reset } = useTranscriptionStore()
  // 顶部 tab 也存在 store 里：配音跑起来是分钟级的后台任务，状态跟着组件走会丢
  const tab = useVoiceStudioStore((s) => s.tab)

  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return
    api.getAppVersion()
      .then(setAppVersion)
      .catch(() => {})
  }, [])

  /**
   * 设置没能从磁盘读出来时，启动就得当面说一次。不说，界面看到的是「几把 Key 全是 none」，
   * 用户以为是自己漏填——而真相是磁盘那份被留档了（或根本读不了），继续保存会把它盖掉。
   * 只在启动时报：保存失败走 settings:save 的 saveError，两条话不会出现同一句弹两遍。
   */
  useEffect(() => {
    const api = getElectronAPI()
    if (!api) return
    api
      .getSettings()
      .then((saved) => {
        // 整份读不出来时回的是 null（IPC 收口后不再 reject，见 ipc/guard.ts）。
        // 这一种比 storageProblem 还安静：设置页会显示「几把 Key 全是 none」，
        // 用户以为是自己漏填，其实磁盘那份根本没读到——此时最不该做的就是让他顺手保存覆盖
        if (saved === null) {
          toast.error(
            t('home.page.settingsUnread'),
            20000,
            {
              label: t('home.page.openDataDir'),
              onClick: () => void openUserDataDirectory(),
            }
          )
          return
        }
        const problem = saved.storageProblem
        if (typeof problem !== 'string' || !problem) return
        toast.error(problem, 20000, {
          label: t('home.page.openDataDir'),
          onClick: () => void openUserDataDirectory(),
        })
      })
      .catch(() => {})
  }, [])

  const clickCountRef = useRef(0)
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const headerRef = useRef<HTMLElement>(null)

  const handleVersionClick = async () => {
    clickCountRef.current += 1

    if (clickTimerRef.current) {
      clearTimeout(clickTimerRef.current)
    }

    clickTimerRef.current = setTimeout(() => {
      clickCountRef.current = 0
    }, 2000)

    if (clickCountRef.current >= 8) {
      clickCountRef.current = 0
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current)
      }

      const api = getElectronAPI()
      if (api) {
        const result = await api.openLogDirectory()
        if (result.success) {
          toast.success(t('home.page.logsOpened'))
        } else {
          toast.error(t('home.page.logOpenFailed', { reason: result.error ?? t('home.data.unknownReason') }))
        }
      }
    }
  }

  const handleHeaderDoubleClick = useCallback(() => {
    const api = getElectronAPI()
    if (api?.toggleWindowMaximize) {
      api.toggleWindowMaximize()
    }
  }, [])

  const handleGoHome = useCallback(() => {
    // 稿子要被清空了，从这份稿子长出来的配音产物也就没有归属，当场回收
    useVoiceStudioStore.getState().backToUpload()
    reset()
    usePlayerStore.getState().reset()
    useReferenceStore.getState().clearReference()
    navigate('/')
  }, [navigate, reset])

  const hasFile = !!fileName
  const isCompleted = status === 'completed'
  const showStatusView = hasFile && !isCompleted
  const showTranscriptionView = hasFile && isCompleted

  return (
    <div>
      <header
        ref={headerRef}
        className="harder_top"
        onDoubleClick={handleHeaderDoubleClick}
      >
        <div className="header_brand">
          <img src={logoIcon} alt="Vv Transcribe" className="header_logo_icon" />
          <span className="header_app_name">Vv Transcribe</span>
        </div>
        <div className="header_actions">
          <div className="header_history">
            <button
              type="button"
              className={historyOpen ? 'is-on' : undefined}
              onClick={toggleHistory}
              title={historyOpen ? t('home.page.historyCollapse') : t('home.page.historyExpand')}
              aria-pressed={historyOpen}
            >
              <History size={16} />
            </button>
          </div>
          <div className="header_settings">
            <Dropdown items={SETTINGS_TABS.map((item) => ({ key: item.key, label: t(item.labelKey), onClick: () => openSettings(item.key) }))}>
              <button>
                <Settings size={16} />
              </button>
            </Dropdown>
          </div>
        </div>
      </header>

      <main style={{ flex: 1, overflow: 'hidden' }}>
        {tab === 'voice' ? (
          <VoiceStudio />
        ) : !hasFile ? (
          <FileUploader />
        ) : showStatusView ? (
          <UploadStatus />
        ) : showTranscriptionView ? (
          <div className="result-layout">
            <div className="result-layout__player">
              <AudioPlayer />
            </div>
            <div className="result-layout__editor">
              <TranscriptEditor onGoHome={handleGoHome} />
            </div>
          </div>
        ) : null}
      </main>

      {/* 历史记录浮在三种视图之上（fixed），不占布局：为了一条查完就要收回去的记录，
          把字幕编辑器挤窄是本末倒置 */}
      <HistoryPanel />

      <div className="version_footer">
        <span
          className="version_footer_text"
          onClick={handleVersionClick}
          style={{ cursor: 'pointer', userSelect: 'none' }}
        >
          {appVersion ? `Vv Transcribe v${appVersion}` : 'Vv Transcribe'}
        </span>
      </div>

      <SettingsModal tab={settingsTab} onClose={closeSettings} />
    </div>
  )
}
