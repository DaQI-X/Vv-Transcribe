/**
 * 主进程回传给界面的句子——**设置、数据、其余零碎**（#256 第②步的切片之一）
 *
 * 口径整份跟 `./main.ts` 的头部一致（只抽会流到界面的句子、日志句保留中文、中文一个字不改写、
 * 只放对象字面量、主进程按相对路径引 `src/i18n/core`）。这里补四条这一片特有的：
 * - 键一律带 `main.misc.` 前缀。`main.conn.`／`main.comp.` 已经住在 `./main.ts`，那两块不要动。
 * - `agentFacade.ts` 与 `electron/cli/vv.ts` 的回话**不进这份账**：那是给脚本和 agent 解析的接口文本。
 *   `logRedact.ts`／`logger.ts` 的标签是日志侧的，同样留中文。
 * - **被正则或 `===` 回读的那句不要抽**：遇到就留在源码里并写明原因，报告里点名。
 * - 每加一条中文，同一个键的英文也一并填进 `mainMiscEn`：占位符名必须与中文那条完全一致。
 */
export const mainMiscZh = {
  // —— userDataStore：配置文件读不懂时递给设置页的那一句 ——
  'main.misc.notJsonObject': '文件内容不是一个 JSON 对象',

  // —— 主进程入口（electron/main/index.ts）：开屏页与错误页读的那几句 ——
  'main.misc.asrStillStarting': '本地转写引擎还在启动中，请等开屏结束后再试',
  'main.misc.asrNotStarted': '本地转写引擎未能启动，可在「设置 → 转写配置」点「重启本地引擎」',
  'main.misc.readStateFail': '读不出服务状态：{message}',
  'main.misc.initFail': '服务初始化失败，请重启应用',

  // —— ipc/dataHandlers：本机数据那一栏的失败形状 ——
  'main.misc.clearIdsShape': '清理项必须是一组 id',
  'main.misc.clearFailed': '清理没能完成',

  // —— ipc/historyHandlers：界面向账本要东西时的三道判式 ——
  'main.misc.badId': '记录 id 必须是字符串',
  'main.misc.noCopyToShow': '这一条没有可以显示的副本',

  // —— ipc/fileHandlers：系统面板的 filters 名字与回给界面的 error ——
  'main.misc.filterAv': '音视频文件',
  'main.misc.filterReference': '参考文稿',
  'main.misc.filterTranscript': '转写文本',
  'main.misc.extractFail': '音频提取失败',
  'main.misc.probeFail': '无法读取音频信息',
  'main.misc.resolveFail': '链接解析失败',
  'main.misc.downloadFail': '下载失败',
  'main.misc.saveFail': '保存失败',
  'main.misc.writeFail': '写入文件失败',

  // —— ipc/updateHandlers：检查更新、外链白名单、诊断包导出与反馈邮件（正文用户在邮件客户端里看得见） ——
  'main.misc.githubStatus': 'GitHub API 返回 {status}',
  'main.misc.noLatestVersion': '无法解析最新版本号',
  'main.misc.badUrl': '无效的链接',
  'main.misc.linkNotAllowed': '不允许打开该链接',
  'main.misc.openPrivacyManual': '请手动打开系统设置里的隐私与安全选项',
  'main.misc.diagFilter': '诊断包（纯文本）',
  'main.misc.diagInSweepDir':
    '诊断包不能存进转写临时目录那一层——那里过一天会被自动清掉，请改选桌面或文档',
  'main.misc.mailSubject': 'Vv Transcribe v{version} 问题反馈',
  'main.misc.mailDescribe': '请描述：在哪一步失败、上传的是什么素材、预期结果是什么。',
  'main.misc.mailVersion': '应用版本：v{version}',
  'main.misc.mailSystem': '系统：{platform} {arch} / {systemVersion}',
  'main.misc.mailLogTail':
    '日志：设置 → 关于与更新 → 打开日志文件夹，请把其中的 .log 文件作为附件一并发来',
  'main.misc.mailDiagTail': '诊断包：已导出 {name}（就在你刚才选的位置），请把它作为附件发回来',

  // —— ipc/settingsHandlers：保存回执上的四个槽（error／saveError／agentNote）与自检结论 ——
  'main.misc.tierBusy':
    '档位已保存，但有转写正在跑，重启引擎会中断它。等这次转写结束后点「重启本地引擎」，新档位才会生效',
  'main.misc.tierFailed':
    '档位已保存，但本地引擎没能自动重启。点「重启本地引擎」再试一次，成功后新档位才生效',
  'main.misc.agentOpenFail': '设置已写入，但本机 agent 入口没能打开：{reason}',
  'main.misc.agentToggleFail': '设置已写入，但本机 agent 入口的开关没能切换（{message}）',
  'main.misc.unreadableKey':
    '这台机器读不出已保存的 API Key（可能换过电脑，或系统密钥库被清过）。重新填一次并保存即可',
  'main.misc.saveWriteFail':
    '设置没能写入（{message}）。界面上填的内容还在，不用重填；清出磁盘空间或修好目录权限后再存一次',
  'main.misc.saveWriteFailShort': '设置没能写入（{message}）。界面上填的内容还在，不用重填',
  'main.misc.profilesWriteFail': '配置没能写入（{message}）。清出磁盘空间或修好目录权限后再试一次',
  'main.misc.cannotTest': '还测不了',
  'main.misc.testNotFinished': '测试没能跑完',

  // —— services/settingsService：闸门、方案规矩、读盘结论（settings 页的 storageProblem／saveError） ——
  'main.misc.writeBlocked':
    '设置文件当前读不出来（权限或磁盘问题），为避免覆盖你已保存的配置，本次没有写入。请检查这台机器上的应用数据目录后重试',
  'main.misc.writeBlockedNewer':
    '这台机器上的设置文件来自更新版本的应用，本版本读不懂它的配置格式，为避免覆盖，本次没有写入。请使用该更新版本的应用来保存设置',
  'main.misc.profileLimit': '每一类配置最多 {max} 套，先删掉一套再新建',
  'main.misc.profileCreateFirst':
    '这一类现在还没有任何配置方案，这几项没地方可存。请点这一类的「新建API接入」，在弹窗里填好那几格再点弹窗里的「保存」',
  'main.misc.profileMissing': '{label}里已经没有这套方案了（可能在别处被删掉），请重新选一次',
  'main.misc.loadCorrupt':
    '设置文件没能解析，已把原件保留为 {archive}，本次从默认配置开始。要找回原来的配置请在「打开数据目录」里查看那份文件',
  'main.misc.loadNewerVersion':
    '这台机器上的设置文件来自更新版本的应用（配置格式 v{version}，本版本只认到 v{current}），本次按默认配置运行；为防覆盖，保存已停用。装上那个更新版本即可恢复，你已保存的配置没有被改动',
  'main.misc.loadUnreadable':
    '设置文件没能读取（{detail}），本次按默认配置运行；为防覆盖，保存已暂时停用',
  'main.misc.migrationGap': '配置格式 v{from} 到 v{to} 之间缺一步迁移',
  'main.misc.archiveFailed': '解析失败，且原件没能改名保留，写下去会盖掉它',
  'main.misc.unknownCapability': '不知道要改哪一类配置，请重新选一次',
  'main.misc.profileNameRequired': '方案名不能为空，随便起一个能认出来的名字',

  // —— 多条失败/说明拼成一句时的分隔符：中文用全角，英文得换成半角 ——
  'main.misc.joinDun': '、',
  'main.misc.joinSemi': '；',

  // —— services/crashWatch：崩溃卡片、系统对话框、推给界面的那句通知 ——
  'main.misc.goneCrashed': '界面进程崩溃了。可以重新加载，但这次没导出的结果会丢',
  'main.misc.goneKilled': '界面进程被系统结束了（内存紧张时系统会这么挑）。可以重新加载，正在跑的任务会中断',
  'main.misc.goneOom': '界面进程内存用完了。长文稿加上逐句音频最容易撞上，重新加载后建议先导出结果',
  'main.misc.goneEviction': '系统在回收内存时收回了界面进程。不是你操作的问题，重新加载即可',
  'main.misc.goneAbnormal': '界面进程异常退出。可以重新加载，反复出现请把日志发给开发者',
  'main.misc.goneLaunchFail': '界面进程没能起来。请退出应用后重新打开',
  'main.misc.goneIntegrity': '安装包完整性校验没通过（文件可能被改过或下载不完整）。请重新下载安装包',
  'main.misc.goneExitCode': '（退出码 {code}）',
  'main.misc.goneReasonNote': '（原因 {reason}）',
  'main.misc.goneFallback': '界面进程消失了{reason}{exit}。请重新加载',
  'main.misc.childProcessDefault': '子进程',
  'main.misc.childNamed': '{type}（{reason}）',
  'main.misc.childGone': '应用的后台组件退出：{named}。功能可能受影响，请留意接下来的报错',
  'main.misc.loadFail': '界面没能加载（{code} {description}）。如果这是安装后的第一次打开，安装包可能不完整',
  'main.misc.dialogTitle': '应用遇到了意料之外的错误',
  'main.misc.dialogLogHint':
    '{message}\n\n日志在「设置 → 运行日志 → 打开日志文件夹」，把 app.log 随邮件发给开发者能帮上忙。',
  'main.misc.reloadDetail':
    '{message}\n\n重新加载会丢掉这次还没导出的结果；已经重开过 {count} 次了，再往下还是白屏的话请退出应用重开。',
  'main.misc.noReloadDetail':
    '{message}\n\n这个问题在 {sec} 秒内已经出现过，不再给重载的选项了：请退出应用后重新打开。',
  'main.misc.btnReload': '重新加载',
  'main.misc.btnAck': '知道了',
  'main.misc.btnQuit': '退出应用',
  'main.misc.rejectionNotice':
    '应用后台有一步没跑完（已记进日志）。如果这正好发生在你刚才那个操作上，请确认结果对不对，必要时重试一次',
  'main.misc.uncaughtFallback': '主进程里抛出了一个没有预期的异常。',
} as const satisfies Record<string, string>

export const mainMiscEn: Partial<Record<keyof typeof mainMiscZh, string>> = {
  'main.misc.notJsonObject': 'The file content is not a JSON object',
  'main.misc.asrStillStarting':
    'The local transcription engine is still starting. Wait for the launch screen to finish, then try again.',
  'main.misc.asrNotStarted':
    "The transcription engine didn't start. Press 'Restart local engine' under Settings → Transcription.",
  'main.misc.readStateFail': 'Could not read the service status: {message}',
  'main.misc.initFail': 'Service initialization failed. Restart the app.',
  'main.misc.clearIdsShape': 'The list to clear has to be a set of ids',
  'main.misc.clearFailed': 'The cleanup did not finish',
  'main.misc.badId': 'The record id has to be a string',
  'main.misc.noCopyToShow': 'This record has no saved copy to show',
  'main.misc.filterAv': 'Audio and video files',
  'main.misc.filterReference': 'Reference text',
  'main.misc.filterTranscript': 'Transcript text',
  'main.misc.extractFail': 'Audio extraction failed',
  'main.misc.probeFail': 'Could not read the audio information',
  'main.misc.resolveFail': 'Could not resolve the link',
  'main.misc.downloadFail': 'Download failed',
  'main.misc.saveFail': 'Could not save',
  'main.misc.writeFail': 'Could not write the file',
  'main.misc.githubStatus': 'GitHub API returned {status}',
  'main.misc.noLatestVersion': 'Could not read the latest version number',
  'main.misc.badUrl': 'Invalid link',
  'main.misc.linkNotAllowed': 'This link is not allowed to open',
  'main.misc.openPrivacyManual': 'Please open Privacy and Security in the system settings yourself',
  'main.misc.diagFilter': 'Diagnostics package (plain text)',
  'main.misc.diagInSweepDir':
    'The diagnostics package cannot be saved in the transcription temp folder - that level is cleared automatically after a day. Pick Desktop or Documents instead.',
  'main.misc.mailSubject': 'Vv Transcribe v{version} issue report',
  'main.misc.mailDescribe':
    'Please describe: which step failed, what media you uploaded, and what you expected.',
  'main.misc.mailVersion': 'App version: v{version}',
  'main.misc.mailSystem': 'System: {platform} {arch} / {systemVersion}',
  'main.misc.mailLogTail':
    'Logs: Settings - About and updates - Open log folder, then attach the .log files from there.',
  'main.misc.mailDiagTail':
    'Diagnostics: exported {name} (in the location you just chose); please attach it to this mail.',
  'main.misc.tierBusy':
    'The tier is saved, but a transcription is running and restarting the engine would interrupt it. Wait for it to finish, then press "Restart local engine" - only then does the new tier take effect.',
  'main.misc.tierFailed':
    'The tier is saved, but the local engine did not restart on its own. Press "Restart local engine" and try again; the new tier takes effect once it is up.',
  'main.misc.agentOpenFail': 'Settings were written, but the local agent endpoint did not open: {reason}',
  'main.misc.agentToggleFail':
    'Settings were written, but the local agent endpoint switch did not change ({message})',
  'main.misc.unreadableKey':
    'This machine cannot read the saved API Key (the computer may have changed, or the keychain was cleared). Fill it in again and save.',
  'main.misc.saveWriteFail':
    'Settings were not written ({message}). What you typed is still on screen, so there is no need to enter it again. Free up disk space or fix the folder permissions and save once more.',
  'main.misc.saveWriteFailShort':
    'Settings were not written ({message}). What you typed is still on screen, so there is no need to enter it again.',
  'main.misc.profilesWriteFail':
    'The configuration was not written ({message}). Free up disk space or fix the folder permissions and try again.',
  'main.misc.cannotTest': 'Cannot test this yet',
  'main.misc.testNotFinished': 'The test did not finish',
  'main.misc.writeBlocked':
    'The settings file cannot be read right now (permissions or a disk problem). This write was skipped so your saved configuration is not overwritten. Check the app data folder on this machine and try again.',
  'main.misc.writeBlockedNewer':
    'The settings file on this machine comes from a newer version of the app, and this version cannot read its configuration format. This write was skipped so nothing is overwritten. Save your settings with that newer version.',
  'main.misc.profileLimit': 'Each kind of configuration holds at most {max} profiles. Delete one before creating another.',
  'main.misc.profileCreateFirst':
    'This kind has no configuration profile yet, so these fields have nowhere to go. Press "New API connection" for this kind, fill the fields in the dialog, then press "Save" there.',
  'main.misc.profileMissing':
    'The {label} list no longer has this profile (it may have been deleted elsewhere). Choose one again.',
  'main.misc.loadCorrupt':
    'The settings file could not be parsed. The original was kept as {archive}, and this session started from the default configuration. To recover it, open that file under "Open data folder".',
  'main.misc.loadNewerVersion':
    'The settings file on this machine comes from a newer version of the app (configuration format v{version}; this version reads up to v{current}). It runs on default settings now, and saving is disabled to avoid overwriting. Install that newer version to restore it; your saved configuration was not changed.',
  'main.misc.loadUnreadable':
    'The settings file could not be read ({detail}). It runs on default settings now, and saving is paused to avoid overwriting.',
  'main.misc.migrationGap': 'One migration step is missing between configuration format v{from} and v{to}',
  'main.misc.archiveFailed': 'Parsing failed and the original could not be renamed to keep it, so writing would overwrite it',
  'main.misc.unknownCapability': 'It is unclear which kind of configuration to change. Please choose again.',
  'main.misc.profileNameRequired': 'The profile name cannot be empty. Pick any name you can recognise.',
  'main.misc.joinDun': ', ',
  'main.misc.joinSemi': '; ',
  'main.misc.goneCrashed':
    'The interface process crashed. You can reload it, but the result you have not exported yet will be lost.',
  'main.misc.goneKilled':
    'The system ended the interface process (it picks one when memory runs low). You can reload it; running tasks will be interrupted.',
  'main.misc.goneOom':
    'The interface process ran out of memory. Long scripts with per-sentence audio hit this most often. Export the result first after reloading.',
  'main.misc.goneEviction':
    'The system took back the interface process while reclaiming memory. This is not caused by anything you did; reloading is enough.',
  'main.misc.goneAbnormal':
    'The interface process exited abnormally. You can reload it. If it keeps happening, send the log to the developer.',
  'main.misc.goneLaunchFail': 'The interface process did not start. Quit the app and open it again.',
  'main.misc.goneIntegrity':
    'The installer failed its integrity check (files may have been changed, or the download was incomplete). Download the installer again.',
  'main.misc.goneExitCode': '(exit code {code})',
  'main.misc.goneReasonNote': '(reason {reason})',
  'main.misc.goneFallback': 'The interface process disappeared{reason}{exit}. Please reload.',
  'main.misc.childProcessDefault': 'Child process',
  'main.misc.childNamed': '{type} ({reason})',
  'main.misc.childGone':
    'A background component of the app exited: {named}. Some features may be affected, so watch for the errors that follow.',
  'main.misc.loadFail':
    'The interface did not load ({code} {description}). If this is the first time you opened the app after installing it, the installer may be incomplete.',
  'main.misc.dialogTitle': 'The app hit an unexpected error',
  'main.misc.dialogLogHint':
    '{message}\n\nThe log is under Settings - Running logs - Open log folder. Attaching app.log to your mail helps.',
  'main.misc.reloadDetail':
    '{message}\n\nReloading discards the result you have not exported yet. The interface was already reopened {count} times; if the screen stays blank again, quit the app and open it again.',
  'main.misc.noReloadDetail':
    '{message}\n\nThis already happened within {sec} seconds, so the reload option is not offered again: quit the app and open it again.',
  'main.misc.btnReload': 'Reload',
  'main.misc.btnAck': 'Got it',
  'main.misc.btnQuit': 'Quit the app',
  'main.misc.rejectionNotice':
    'A background step did not finish (it is in the log). If this happened during the action you just ran, check the result and retry if needed.',
  'main.misc.uncaughtFallback': 'An unexpected exception was thrown in the main process.',
}
