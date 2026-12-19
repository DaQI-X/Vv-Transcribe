/**
 * 界面文案的英文那一层（#257）
 *
 * 类型是 `Partial`：这里缺一条不是漏翻，是「这一条还没重写」——取值时退回中文底账（`zh.ts`），
 * 所以界面会出现中英混排，但不会出现空白。等这一份填满了再改回全量约束。
 *
 * 英文是按重写算的，不是照中文字面译：语气对齐官网 `/en` 那份文档，主语给清楚，
 * 不用 seamless / powerful / effortless 那一类词。
 *
 * 分片的表在 `tables/` 下与中文并排（一个区域一个文件，两语言同一处改，防止只补一边），
 * 这里聚合成一份。
 */
import type { MessageKey } from './zh'
import { homeEn } from './tables/home'
import { mainEn } from './tables/main'
import { mainAsrEn } from './tables/mainAsr'
import { mainAiEn } from './tables/mainAi'
import { mainDlEn } from './tables/mainDl'
import { mainMiscEn } from './tables/mainMisc'
import { mainTtsEn } from './tables/mainTts'
import { settingsEn } from './tables/settings'
import { settingsModalEn } from './tables/settingsModal'
import { specEn } from './tables/spec'
import { voiceEn } from './tables/voice'

export const en: Partial<Record<MessageKey, string>> = {
  ...homeEn,
  ...mainEn,
  ...mainAsrEn,
  ...mainAiEn,
  ...mainTtsEn,
  ...mainDlEn,
  ...mainMiscEn,
  ...settingsEn,
  ...settingsModalEn,
  ...specEn,
  ...voiceEn,
  'boot.phase.starting': 'Starting',
  'boot.phase.asr': 'Starting the transcription engine',
  'boot.phase.dict': 'Preparing the dictionary',
  'boot.phase.ready': 'Almost ready',
  'boot.error.timeout': 'The services did not finish starting in time. Quit the app and open it again.',
  'boot.error.title': 'The services failed to start',
  'boot.error.retry': 'Quit the app and open it again.',

  'crash.title': 'The interface hit an unexpected error',
  'crash.body':
    'The app is still running, only this view failed. Reloading discards any result you have not exported yet. If that result matters, save the log using the buttons below before you reload.',
  'crash.copy': 'Copy details',
  'crash.openLogFolder': 'Open log folder',
  'crash.reload': 'Reload',
  'crash.details': 'Error details',
  'crash.notice.copied': 'Copied, ready to paste into an email',
  'crash.notice.copyFailed': 'Copy failed. Select the text below by hand.',
  'crash.notice.noLogDir': 'The log folder is not reachable from here. Open the app data folder yourself.',
  'crash.notice.folderOpened': 'Log folder opened. Send app.log together with these details.',
  'crash.notice.openFailed': 'Could not open it: {reason}',
  'crash.notice.folderOpenFailed': 'Could not open the log folder',
  'crash.detail.time': 'Time: ',
  'crash.detail.error': 'Error: ',
  'crash.detail.env': 'Environment: ',
  'crash.detail.unknown': 'unknown reason',

  // 与 zh 那四条同位：并列用半角逗号加空格，括号前留一格（前导空格不会被格式化工具吃掉）
  'ui.join.dun': ', ',
  'ui.join.comma': ', ',
  'ui.join.semi': '; ',
  'ui.join.bar': ' | ',
  'ui.paren': ' ({inner})',

  'settings.tab.asr': 'Transcription',
  'settings.tab.ai': 'Proofreading',
  'settings.tab.tts': 'Voice',
  'settings.tab.theme': 'Appearance',
  'settings.tab.about': 'About and updates',
  'settings.theme.mode': 'Theme',
  'settings.theme.light': 'Light',
  'settings.theme.dark': 'Dark',
  'settings.theme.hint': 'Choose how the app looks',
  'settings.language.label': 'Interface language',
  // 语言名两种界面里都写原生名：英文界面上把它译成 "Chinese" 反而让母语者找不到自己那一项
  'settings.language.zh': '中文',
  'settings.language.en': 'English',
  'settings.language.hint': 'Changes the text of this app only, not the language of transcription, proofreading or voice output',

  'settings.footer.dirtyTip': 'Unsaved changes',
  'settings.footer.keepEditing': 'Keep editing',
  'settings.footer.discard': 'Discard changes',
  'settings.footer.cancel': 'Cancel',
  'settings.footer.close': 'Close',
  'settings.footer.save': 'Save settings',
  'settings.footer.saving': 'Saving...',
  'settings.footer.savingRestart': 'Saving (restarting the local engine...)',
  'settings.toast.saved': 'Settings saved',
  'settings.toast.savedRestarted': 'Settings saved, the local engine restarted on the new tier',
  'settings.toast.saveFailed': 'Could not save the settings',

  'ipc.failFallback': 'The operation did not complete',
}
