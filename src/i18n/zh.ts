/**
 * 界面文案的中文底账（#256）
 *
 * 这一份是**唯一的事实来源**：英文那份（`en.ts`）只允许出现这里的键，缺了就退回读这里
 * （见 `core.ts` 的取值顺序）。理由是英文文案要按官网 `/en` 那条同口径重写，本版本填不满，
 * 而「半句英文半句中文」里中文那半必须是「还没写」而不是「写丢了」。
 *
 * 键按界面区域分前缀，不用嵌套对象：`t('settings.tab.asr')` 这种写法能在编辑器里全文搜到，
 * 嵌套取值搜不到，而这一层的改动基本都是「一句话改了要记得改几处」那一类。
 *
 * 分片的表在 `tables/` 下（一个区域一个文件，中英文并排放），这里聚合成一份：
 * 界面取值只认 `zh`／`en` 这两个对象，不知道底下分了几个文件。
 *
 * 不进这份账的东西：转写／校对／配音的**输出内容**、ASR 送服务商的**语种代码**、
 * 词典与文件里的用户数据、`logger` 的日志句（给排查用的，跟着界面语言变只会让历史 grep 失效）、
 * 以及 `vv` 命令行的 stdout（那是给脚本和 agent 解析的接口，不是给人看的界面）。
 * 除此之外，主进程回传给界面的那些句子**都进这份账**——它在生成那一站就查字典（见 `core.ts`）。
 */
import { homeZh } from './tables/home'
import { mainZh } from './tables/main'
import { mainAsrZh } from './tables/mainAsr'
import { mainAiZh } from './tables/mainAi'
import { mainDlZh } from './tables/mainDl'
import { mainMiscZh } from './tables/mainMisc'
import { mainTtsZh } from './tables/mainTts'
import { settingsZh } from './tables/settings'
import { settingsModalZh } from './tables/settingsModal'
import { specZh } from './tables/spec'
import { voiceZh } from './tables/voice'

export const zh = {
  ...homeZh,
  ...mainZh,
  ...mainAsrZh,
  ...mainAiZh,
  ...mainTtsZh,
  ...mainDlZh,
  ...mainMiscZh,
  ...settingsZh,
  ...settingsModalZh,
  ...specZh,
  ...voiceZh,
  // 启动到失败这一条链（SplashScreen / ErrorPage / main.tsx 的轮询）
  'boot.phase.starting': '正在启动',
  'boot.phase.asr': '正在启动转写引擎',
  'boot.phase.dict': '正在准备词库',
  'boot.phase.ready': '即将就绪',
  'boot.error.timeout': '服务初始化超时，请关闭应用后重新打开',
  'boot.error.title': '服务初始化失败',
  'boot.error.retry': '请关闭应用后重新打开',

  // 渲染层崩溃卡片（ErrorBoundary：类组件，走模块级 t，不用 hook）
  'crash.title': '界面遇到了意料之外的错误',
  'crash.body':
    '应用还在运行，这一页只是界面坏了。重新加载会丢掉这次还没导出的结果；如果这份结果很重要，请先按下面的方式把日志留下，再决定要不要重载。',
  'crash.copy': '复制详情',
  'crash.openLogFolder': '打开日志文件夹',
  'crash.reload': '重新加载',
  'crash.details': '错误详情',
  'crash.notice.copied': '已复制，可以直接贴进邮件',
  'crash.notice.copyFailed': '复制没成功，可以手动选中下面这段文字',
  'crash.notice.noLogDir': '当前环境拿不到日志目录，请手动打开应用的数据文件夹',
  'crash.notice.folderOpened': '已打开日志文件夹，请把 app.log 一并发给开发者',
  'crash.notice.openFailed': '打开失败：{reason}',
  'crash.notice.folderOpenFailed': '打开日志文件夹失败',
  // 这三条是贴进邮件那段的行首标签，冒号带在值里：中文要全角、英文要半角，写在模板里就只有一种能用
  'crash.detail.time': '时间：',
  'crash.detail.error': '错误：',
  'crash.detail.env': '环境：',
  'crash.detail.unknown': '未知原因',

  // 并列项与括号的衔接符（#256）：全角还是半角属于语言，不属于句子。写死在模板字符串里，
  // 换英文就得到 `address、model、key` 这种半中半英的排版；写进字典则两种语言各钉一次。
  'ui.join.dun': '、',
  'ui.join.comma': '，',
  'ui.join.semi': '；',
  'ui.join.bar': ' ｜ ',
  'ui.paren': '（{inner}）',

  // 设置弹窗的骨架：五条 Tab 的标题 + 外观那一页
  'settings.tab.asr': '转写配置',
  'settings.tab.ai': '校对配置',
  'settings.tab.tts': '配音配置',
  'settings.tab.theme': '外观',
  'settings.tab.about': '关于与更新',
  'settings.theme.mode': '主题模式',
  'settings.theme.light': '亮色',
  'settings.theme.dark': '暗色',
  'settings.theme.hint': '选择应用的主题',
  'settings.language.label': '界面语言',
  'settings.language.zh': '中文',
  'settings.language.en': 'English',
  'settings.language.hint': '只改应用自己的文字，不改转写、校对、配音输出的语种',
  // 弹窗右下角那一排：换语言的整条交互闭环（点它才生效、脏了要二次确认）都住在这儿
  'settings.footer.dirtyTip': '有未保存的修改',
  'settings.footer.keepEditing': '继续编辑',
  'settings.footer.discard': '放弃修改',
  'settings.footer.cancel': '取消',
  'settings.footer.close': '关闭',
  'settings.footer.save': '保存设置',
  'settings.footer.saving': '保存中...',
  'settings.footer.savingRestart': '保存中（重启本地引擎…）',
  'settings.toast.saved': '设置已保存',
  'settings.toast.savedRestarted': '设置已保存，本地引擎已按新档位重启',
  'settings.toast.saveFailed': '保存失败',
  // 主进程那一份账从这里开始：ipcHandle 收住抛出物之后，连兜底句也要跟着语言走（见 electron/main/ipc/guard.ts）
  'ipc.failFallback': '操作失败',
} as const satisfies Record<string, string>

export type MessageKey = keyof typeof zh
