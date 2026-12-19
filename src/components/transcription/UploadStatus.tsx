/**
 * 上传/处理状态展示组件
 * 根据转写状态切换三种视图：
 * - UploadingView: 文件读取中（提取音频阶段）
 * - ProcessingView: ASR 转写中（带波形动画、进度条和取消入口）
 * - FailureView: 处理失败（显示错误信息和重试按钮）
 */
import { useState } from 'react'
import { X, Volume2, Loader2, Ban } from 'lucide-react'
import { toast } from '@/components/ui/Toast'
import { getElectronAPI } from '@/hooks/useElectronAPI'
import { useI18n } from '@/i18n'
import { useTranscriptionStore, type TranscriptionModelInfo } from '@/stores/useTranscriptionStore'
import { formatBytes } from '@/utils/formatBytes'

function UploadingView({ fileName, fileSize }: { fileName: string | null; fileSize: number | null }) {
  const { t } = useI18n()
  const sizeText = fileSize ? formatBytes(fileSize) : ''

  return (
    <div className="status-container">
      <div className="status-card status-card--uploading">
        <div className="uploading-spinner">
          <Loader2 className="uploading-spinner__icon animate-spin" size={32} />
        </div>

        <div className="uploading-title">{t('home.status.uploading')}</div>
        <div className="uploading-desc">{t('home.status.uploadingDesc')}</div>

        <div className="uploading-file-info">
          <Volume2 className="uploading-file-info__icon" size={14} />
          <span className="uploading-file-info__name">{fileName || t('home.status.unnamedFile')}</span>
          {sizeText && <span className="uploading-file-info__size">{sizeText}</span>}
        </div>
      </div>
    </div>
  )
}

function ProcessingView({ fileName, progress, stage, model, onCancel, cancelling }: {
  fileName: string | null
  progress: number
  stage: string | null
  model: TranscriptionModelInfo | null
  onCancel: () => void
  cancelling: boolean
}) {
  const { t } = useI18n()
  const loadingModel = stage === 'loading_model'
  const downloading = stage === 'downloading_model'
  /**
   * 「提交完还要等对方出结果」那一段（1.1.2 讯飞，#343）。进度条在这一段是**钉住的**：
   * 对方只给一个没有实测依据的 `taskEstimateTime`，按它换算百分比就是编数（口径见 `ASRStage`）。
   * 所以这一句必须自己说清「停着不等于卡住」——不说，用户会在第五分钟点取消重传，
   * 而重传只是重新排一次队。
   */
  const waitingOrder = stage === 'waiting_order'
  // 体积由引擎随状态事件报来（各档位权重差 3 倍多），写死一个数会对另一档撒谎。
  // `MB` 这个单位留在调用点拼：字典只收 `{size}`，口径见 tests/formatBytes.test.ts 那份持有者名单
  const weightsNote = model?.weightsMb ? t('home.boot.weightsNote', { tier: model.tier, size: `${model.weightsMb}MB` }) : ''
  /**
   * 取件那一段的字节由宿主自己量（#435），所以这里能报「已取多少 / 共多少」——引擎自己下载时
   * 给不出这个数，它只报档位。`total` 在首个响应头之前是 0，那时只报已取，别写成「/ 0B」。
   */
  const download = model?.download
  const takenNote = download
    ? download.total > 0
      ? t('home.boot.takenOf', { taken: formatBytes(download.done), total: formatBytes(download.total) })
      : t('home.boot.takenOnly', { taken: formatBytes(download.done) })
    : ''
  /**
   * 这一档的权重可能出自「按需组件」装好的那份（`source === 'directory'`，#436）——那时
   * 装载阶段压根不联网，劝人去确认网络会把人引到错的地方。宿主取件失败回退给引擎时也是这句。
   */
  const fromComponents = model?.source === 'directory'
  const loadingNote = fromComponents
    ? t('home.boot.loadingLocal', { tier: model?.tier ?? '' })
    : t('home.boot.modelHint', { note: weightsNote })

  return (
    <div className="status-container">
      <div className="status-card status-card--processing">
        <div className="processing-header">
          <div className="processing-badge">
            <span className="processing-badge__dot" />
            <span className="processing-badge__text">{t('home.status.badge')}</span>
          </div>
        </div>

        <div className="processing-waveform">
          <svg className="waveform-svg" viewBox="0 0 400 80" preserveAspectRatio="none">
            <defs>
              <linearGradient id="waveGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#1b55f5" />
                <stop offset="50%" stopColor="#3378ff" />
                <stop offset="100%" stopColor="#1b55f5" />
              </linearGradient>
            </defs>
            <path
              className="waveform-path waveform-path--back"
              d="M0,40 C50,20 100,60 150,40 C200,20 250,60 300,40 C350,20 400,60 400,40"
              fill="none"
              stroke="url(#waveGradient)"
              strokeWidth="2"
              opacity="0.3"
            />
            <path
              className="waveform-path waveform-path--front"
              d="M0,40 C50,60 100,20 150,40 C200,60 250,20 300,40 C350,60 400,20 400,40"
              fill="none"
              stroke="url(#waveGradient)"
              strokeWidth="3"
            />
          </svg>
        </div>

        <div className="processing-text">
          <span className="processing-text__title">
            {downloading
              ? t('home.status.downloadModel')
              : waitingOrder
                ? t('home.status.waitingOrder')
                : loadingModel
                  ? t('home.status.loadingModel')
                  : t('home.status.asrRunning')}
          </span>
          <span className="processing-text__desc">
            {downloading
              ? t('home.boot.downloadDesc', { note: takenNote })
              : waitingOrder
                ? t('home.boot.waitingDesc')
                : loadingModel
                  ? loadingNote
                  : t('home.status.asrDesc')}
          </span>
        </div>

        <div className="processing-progress">
          <div className="processing-progress__bar">
            <div
              className="processing-progress__fill"
              style={{ width: `${Math.round(progress)}%` }}
            />
          </div>
          <span className="processing-progress__text">{Math.round(progress)}%</span>
        </div>

        <div className="processing-file-name">{fileName}</div>

        <button className="processing-cancel-btn" onClick={onCancel} disabled={cancelling}>
          <Ban size={14} />
          {cancelling ? t('home.action.canceling') : t('home.status.cancelTranscribe')}
        </button>
      </div>
    </div>
  )
}

function FailureView({ title, message, fileName, onRetry, buttonLabel }: {
  title: string
  message: string
  fileName: string | null
  onRetry: () => void
  buttonLabel?: string
}) {
  const { t } = useI18n()

  return (
    <div className="status-container">
      <div className="status-card">
        <div className="failure-content">
          <div className="failure-icon">
            <X size={28} />
          </div>

          <span className="failure-title">{title}</span>
          <span className="failure-message">{message}</span>

          {fileName && (
            <span className="failure-file-info">{fileName}</span>
          )}

          <button onClick={onRetry} className="failure-retry-btn">
            {buttonLabel || t('home.status.reupload')}
          </button>
        </div>
      </div>
    </div>
  )
}

export function UploadStatus() {
  const { fileName, fileSize, status, progress, stage, modelInfo, error, reset, jobId } = useTranscriptionStore()
  const { t } = useI18n()
  const [cancelling, setCancelling] = useState(false)

  const isProcessing = status === 'transcribing'
  const isFailed = status === 'error' || !!error

  const handleRetry = () => {
    reset()
  }

  const handleCancel = async () => {
    const api = getElectronAPI()
    if (!api || !jobId) {
      reset()
      return
    }
    setCancelling(true)
    try {
      const result = await api.cancelTranscription(jobId)
      // 收口后这条通道不再 reject（见 ipc/guard.ts），失败长成回值里的 ok:false。
      // 不读它，用户点「取消」看到的只是转圈停了一下，而任务照旧在跑、照旧花钱
      if (!result.ok) {
        setCancelling(false)
        toast.error(result.error || t('home.status.cancelFailed'))
      }
    } catch (err) {
      setCancelling(false)
      toast.error(err instanceof Error ? err.message : t('home.status.cancelFailed'))
    }
    // 不在这里 reset：等 asr:start 以 canceled 结束，由 FileUploader 统一回到初始态
  }

  if (isFailed) {
    return (
      <FailureView
        title={t('home.status.failedTitle')}
        message={error || t('home.status.unknownError')}
        fileName={fileName}
        onRetry={handleRetry}
        buttonLabel={t('home.status.reupload')}
      />
    )
  }

  if (isProcessing) {
    return (
      <ProcessingView
        fileName={fileName}
        progress={progress}
        stage={stage}
        model={modelInfo}
        onCancel={handleCancel}
        cancelling={cancelling}
      />
    )
  }

  return <UploadingView fileName={fileName} fileSize={fileSize} />
}
