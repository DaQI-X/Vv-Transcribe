/**
 * 渲染层崩溃兜底
 *
 * 没有这一层时，任何一个组件渲染抛错都会把整棵树换成一页空白：用户对着白屏，
 * 不知道是应用挂了还是自己在加载，正在跑的转写/配音结果也就跟着没了地方可看。
 *
 * 三条和主进程 crashWatch 一致的规矩：
 * 1. 先落日志。这张卡片是唯一能出现在用户眼前的现场，但真正能定位的是 app.log 里那一条。
 * 2. 不依赖 toast。崩溃往往就发生在界面本身，toast 容器可能正是坏掉的那部分，
 *    所以提示、复制成功与否都只用自己的状态在卡片里显示。
 * 3. 不替用户决定丢不丢数据。重载会丢掉这份还没导出的结果，所以只提供按钮，不自动刷。
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Copy, FolderOpen, RotateCcw, TriangleAlert } from 'lucide-react'
import { getElectronAPI } from '@/hooks/useElectronAPI'
import { t } from '@/i18n'

interface Props {
  children: ReactNode
}

interface State {
  message: string
  stack: string
  /** 复制/开目录这些操作的结果，只在这张卡片里说话，不走 toast */
  notice: string
}

/** 拼一段能直接贴进邮件的现场：错误本体 + 版本号 + UA（Electron/系统都能从 UA 读出来） */
function buildDetails(message: string, stack: string): string {
  return [
    `${t('crash.detail.time')}${new Date().toISOString()}`,
    `${t('crash.detail.error')}${message}`,
    stack,
    `${t('crash.detail.env')}${navigator.userAgent}`,
  ].join('\n')
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { message: '', stack: '', notice: '' }

  static getDerivedStateFromError(err: unknown): Partial<State> {
    return {
      message: err instanceof Error ? err.message : String(err),
      stack: err instanceof Error ? (err.stack ?? '') : '',
      notice: '',
    }
  }

  componentDidCatch(err: Error, info: ErrorInfo) {
    // 跨 IPC 只送结论，不送用户文稿内容：栈里可能带着组件 props 的片段，
    // 但界面崩溃这条链路本身不该再决定「哪些文本算敏感」，所以原文一律不落日志。
    const api = getElectronAPI()
    api?.log({
      level: 'ERROR',
      module: 'RendererCrash',
      message: err.message,
      data: { stack: err.stack, componentStack: info.componentStack },
    })?.catch(() => {
      // 日志送出去不能再抛：那会被全局 unhandledrejection 接住，于是又发一次注定失败的 IPC
    })
  }

  private copyDetails = async () => {
    const text = buildDetails(this.state.message, this.state.stack)
    try {
      await navigator.clipboard.writeText(text)
      this.setState({ notice: t('crash.notice.copied') })
    } catch {
      this.setState({ notice: t('crash.notice.copyFailed') })
    }
  }

  private openLogs = async () => {
    const api = getElectronAPI()
    if (!api) {
      this.setState({ notice: t('crash.notice.noLogDir') })
      return
    }
    try {
      const result = await api.openLogDirectory()
      this.setState({
        // result.error 是主进程那句原话，这里不翻（见 src/i18n 顶部第 3 条）
        notice: result.success
          ? t('crash.notice.folderOpened')
          : t('crash.notice.openFailed', { reason: result.error || t('crash.detail.unknown') }),
      })
    } catch {
      this.setState({ notice: t('crash.notice.folderOpenFailed') })
    }
  }

  render() {
    if (!this.state.message) return this.props.children

    const details = buildDetails(this.state.message, this.state.stack)

    return (
      <div className="crash-card">
        <div className="crash-card__inner">
          <div className="crash-card__head">
            <TriangleAlert size={20} className="crash-card__icon" />
            <h1 className="crash-card__title">{t('crash.title')}</h1>
          </div>
          <p className="crash-card__lead">{t('crash.body')}</p>
          <p className="crash-card__message">{this.state.message}</p>

          <div className="crash-card__actions">
            <button type="button" className="crash-card__btn" onClick={() => void this.copyDetails()}>
              <Copy size={14} />
              <span>{t('crash.copy')}</span>
            </button>
            <button type="button" className="crash-card__btn" onClick={() => void this.openLogs()}>
              <FolderOpen size={14} />
              <span>{t('crash.openLogFolder')}</span>
            </button>
            <button
              type="button"
              className="crash-card__btn crash-card__btn--primary"
              onClick={() => window.location.reload()}
            >
              <RotateCcw size={14} />
              <span>{t('crash.reload')}</span>
            </button>
          </div>

          {this.state.notice && <p className="crash-card__notice">{this.state.notice}</p>}

          <details className="crash-card__details">
            <summary>{t('crash.details')}</summary>
            <pre>{details}</pre>
          </details>
        </div>
      </div>
    )
  }
}
