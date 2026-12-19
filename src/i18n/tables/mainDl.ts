/**
 * 主进程回传给界面的句子——**下载／组件／诊断那一路**（#256 第②步的切片之一）
 *
 * 口径整份跟 `./main.ts` 的头部一致（只抽会流到界面的句子、日志句保留中文、中文一个字不改写、
 * 只放对象字面量、主进程按相对路径引 `src/i18n/core`）。这里补四条这一片特有的：
 * - 键一律带 `main.dl.` 前缀。`main.conn.`／`main.comp.` 已经住在 `./main.ts`，那两块**不要动**，
 *   连 `componentService.ts` 里已有的 `main.comp.*` 调用点也不要顺手改前缀。
 * - **被正则或 `===` 回读的那句不要抽**：这一片最集中（`/返回\s*4\d{2}/`、`/返回\s*404/`、
 *   `message === '已取消下载'`、`problem.includes('指纹')`）。翻了它，换源判定和「本版没有包」
 *   那条闸门在英文档下会静默失效。遇到就留在源码里并写明原因，报告里点名。
 * - 每加一条中文，同一个键的英文也一并填进 `mainDlEn`：占位符名必须与中文那条完全一致。
 */
export const mainDlZh = {
  // —— 浏览器 Cookie 获取（browserCookieFetcher） ——
  'main.dl.noSystemBrowser': '未找到系统浏览器（Chrome/Edge）',
  'main.dl.noCookies': '未获取到 cookies',
  'main.dl.browserLaunchFailed': '无头浏览器启动失败',
  // —— 组件安装收尾（componentService） ——
  'main.dl.downloadCanceled': '已取消下载',
  // —— 音频探测与提取（audioProcessor） ——
  'main.dl.binaryMissing': '无法找到 {name} 二进制文件',
  'main.dl.ffprobeSpawnFail': '没能启动 ffprobe：{reason}',
  'main.dl.probeCanceled': '文件探测已取消',
  'main.dl.probeTimeout':
    '读取文件信息超时（{sec} 秒）。这个文件可能在移动硬盘或网络盘上，请先拷到本机再试',
  'main.dl.probeReadFail': '无法读取文件信息: {detail}',
  'main.dl.ffprobeExitCode': 'ffprobe 退出码 {code}',
  'main.dl.probeNotJson': '无法读取文件信息: ffprobe 的输出不是可以解析的 JSON',
  'main.dl.noAudioTrack': '该文件不包含音频轨道，无法转写',
  'main.dl.extractCanceled': '音频提取已取消',
  'main.dl.extractStalled':
    '音频提取卡住了（{sec} 秒没有任何进展），已中止。素材如果在移动硬盘或网络盘上，请先拷到本机再重试',
  'main.dl.extractFailed': '音频提取失败: {reason}',
  // —— 诊断包正文（diagnosticsService） ——
  'main.dl.diag.colon': '：',
  'main.dl.diag.empty': '（空）',
  'main.dl.diag.yes': '是',
  'main.dl.diag.no': '否',
  'main.dl.diag.settingsTitle': '== 配置摘要（磁盘上已保存的，不含任何凭据）==',
  'main.dl.diag.appId': '转写 AppID',
  'main.dl.diag.filled': '已填',
  'main.dl.diag.notFilled': '未填',
  'main.dl.diag.skippedFields':
    '（已跳过 {count} 格：{keys}——按 #281 那张表，这些键名一律不进包）',
  'main.dl.diag.noSkippedFields': '（这次脱敏视图里没有撞上凭据/原文键名的字段）',
  'main.dl.diag.profilesTitle': '== 方案（几套 API 接入）==',
  'main.dl.diag.maxProfiles': '每档上限',
  'main.dl.diag.capUsage': '{cap}：{count} 套，当前使用 {used}',
  'main.dl.diag.extraSecrets': '另有的凭据',
  'main.dl.diag.componentsTitle': '== 本机组件 ==',
  'main.dl.diag.noComponents': '（一份组件状态都没读到）',
  'main.dl.diag.installed': '已装',
  'main.dl.diag.notInstalled': '未装',
  'main.dl.diag.localBytes': '本机',
  'main.dl.diag.localVersion': '本机版本',
  'main.dl.diag.manifestVersion': '清单版本',
  'main.dl.diag.action': '建议动作',
  'main.dl.diag.inManifest': '清单有这条',
  'main.dl.diag.engineInManifest': '配音引擎在清单里',
  'main.dl.diag.logsTitle': '== 日志文件（userData/logs 里的那几份）==',
  'main.dl.diag.noLogs': '（这一层没读到任何 app*.log）',
  'main.dl.diag.tailPart':
    '（以下取自 {name} 的尾部 {count} 行，前面 {skipped} 行没带）',
  'main.dl.diag.tailAll': '（以下取自 {name} 的全部 {count} 行）',
  'main.dl.diag.noLogBody':
    '（这次没读到日志正文：目录没有、文件为空，或者正好被轮转挪走）',
  'main.dl.diag.title': 'Vv Transcribe 诊断包',
  'main.dl.diag.notice':
    '（本机生成，应用不会自己上传。凭据、文稿原文与绝对路径按 #281 那道闸门的规则隐去；日志正文落盘时已过同一道闸门，这里再对每行过一遍，为的是闸门之前写下的旧轮转档。）',
  'main.dl.diag.exportedAt': '导出时间',
  'main.dl.diag.envTitle': '== 运行环境 ==',
  'main.dl.diag.appVersion': '应用版本',
  'main.dl.diag.runMode': '运行方式',
  'main.dl.diag.packaged': '打包安装版',
  'main.dl.diag.devBuild': '开发版（未打包）',
  'main.dl.diag.platform': '平台',
  'main.dl.diag.osVersion': '系统版本',
  'main.dl.diag.uiLanguage': '界面语言',
  'main.dl.diag.dataDir': '数据目录名',
  'main.dl.diag.engineTitle': '== 本机转写引擎 ==',
  'main.dl.diag.serviceState': '服务状态',
  'main.dl.diag.ready': '已就绪',
  'main.dl.diag.notReady': '未就绪',
  'main.dl.diag.failReason': '失败原因',
  'main.dl.diag.none': '（无）',
  'main.dl.diag.unknown': '未知',
} as const satisfies Record<string, string>

export const mainDlEn: Partial<Record<keyof typeof mainDlZh, string>> = {
  'main.dl.noSystemBrowser': 'No system browser found (Chrome/Edge)',
  'main.dl.noCookies': 'No cookies were obtained',
  'main.dl.browserLaunchFailed': 'Failed to launch the headless browser',
  'main.dl.downloadCanceled': 'Download cancelled',
  'main.dl.binaryMissing': 'The {name} binary could not be found',
  'main.dl.ffprobeSpawnFail': 'Failed to start ffprobe: {reason}',
  'main.dl.probeCanceled': 'File probing was canceled',
  'main.dl.probeTimeout':
    'Reading file info timed out after {sec} seconds. The file may sit on an external or network drive; copy it to this machine first, then retry',
  'main.dl.probeReadFail': 'Could not read file info: {detail}',
  'main.dl.ffprobeExitCode': 'ffprobe exited with code {code}',
  'main.dl.probeNotJson': 'Could not read file info: the ffprobe output was not parseable JSON',
  'main.dl.noAudioTrack': 'This file has no audio track, so it cannot be transcribed',
  'main.dl.extractCanceled': 'Audio extraction was canceled',
  'main.dl.extractStalled':
    'Audio extraction made no progress for {sec} straight seconds and was aborted. If the media sits on an external or network drive, copy it to this machine before retrying',
  'main.dl.extractFailed': 'Audio extraction failed: {reason}',
  'main.dl.diag.colon': ': ',
  'main.dl.diag.empty': '(empty)',
  'main.dl.diag.yes': 'yes',
  'main.dl.diag.no': 'no',
  'main.dl.diag.settingsTitle': '== Settings summary (what is saved on disk; no credentials included) ==',
  'main.dl.diag.appId': 'Transcription AppID',
  'main.dl.diag.filled': 'filled',
  'main.dl.diag.notFilled': 'not filled',
  'main.dl.diag.skippedFields':
    '(skipped {count} fields: {keys} — per the #281 table, these key names never enter the bundle)',
  'main.dl.diag.noSkippedFields': 'This redacted view contained no fields whose names hit the credential/transcript list',
  'main.dl.diag.profilesTitle': '== Profiles (the API setups) ==',
  'main.dl.diag.maxProfiles': 'Per-cap limit',
  'main.dl.diag.capUsage': '{cap}: {count} profiles, currently in use: {used}',
  'main.dl.diag.extraSecrets': 'other credentials',
  'main.dl.diag.componentsTitle': '== Components on this machine ==',
  'main.dl.diag.noComponents': '(no component state could be read at all)',
  'main.dl.diag.installed': 'installed',
  'main.dl.diag.notInstalled': 'not installed',
  'main.dl.diag.localBytes': 'Local',
  'main.dl.diag.localVersion': 'Local version',
  'main.dl.diag.manifestVersion': 'Manifest version',
  'main.dl.diag.action': 'Suggested action',
  'main.dl.diag.inManifest': 'In manifest',
  'main.dl.diag.engineInManifest': 'TTS engine in manifest',
  'main.dl.diag.logsTitle': '== Log files (the ones under userData/logs) ==',
  'main.dl.diag.noLogs': '(no app*.log file could be read here)',
  'main.dl.diag.tailPart':
    '(below: the last {count} lines of {name}; {skipped} earlier lines were left out)',
  'main.dl.diag.tailAll': '(below: all {count} lines of {name})',
  'main.dl.diag.noLogBody':
    '(no log body this time: the folder is missing, the file is empty, or a rotation moved it just then)',
  'main.dl.diag.title': 'Vv Transcribe diagnostics package',
  'main.dl.diag.notice':
    '(Generated on this machine; the app never uploads it on its own. Credentials, raw document text and absolute paths are hidden by the #281 gate rules; the log body already passed that same gate when it was written, and every line goes through it again here — for old rotated logs written before the gate existed.)',
  'main.dl.diag.exportedAt': 'Exported at',
  'main.dl.diag.envTitle': '== Runtime environment ==',
  'main.dl.diag.appVersion': 'App version',
  'main.dl.diag.runMode': 'Run mode',
  'main.dl.diag.packaged': 'Installed build',
  'main.dl.diag.devBuild': 'Dev build (unpacked)',
  'main.dl.diag.platform': 'Platform',
  'main.dl.diag.osVersion': 'OS version',
  'main.dl.diag.uiLanguage': 'UI language',
  'main.dl.diag.dataDir': 'Data folder name',
  'main.dl.diag.engineTitle': '== Local transcription engine ==',
  'main.dl.diag.serviceState': 'Service state',
  'main.dl.diag.ready': 'ready',
  'main.dl.diag.notReady': 'not ready',
  'main.dl.diag.failReason': 'Failure reason',
  'main.dl.diag.none': '(none)',
  'main.dl.diag.unknown': 'unknown',
}
