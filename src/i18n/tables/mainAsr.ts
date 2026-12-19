/**
 * 主进程回传给界面的句子——**转写那一路**（#256 第②步的切片之一）
 *
 * 口径整份跟 `./main.ts` 的头部一致（只抽会流到界面的句子、日志句保留中文、中文一个字不改写、
 * 只放对象字面量、主进程按相对路径引 `src/i18n/core`）。这里补三条这一片特有的：
 * - 键一律带 `main.asr.` 前缀，别用 `main.conn.`／`main.comp.`（那两块住在 `./main.ts`）。
 * - **被正则或 `===` 回读的那句不要抽**：主进程里有几处拿中文句子当契约
 *   （`/返回\s*4\d{2}/`、`message === '已取消下载'` 这一类）。翻了它，判断在英文档下会静默失效。
 *   遇到这种句子就留在源码里，在旁边写清为什么留，并在完成报告里点名这一处。
 * - 每加一条中文，同一个键的英文也一并填进 `mainAsrEn`：占位符名必须与中文那条完全一致。
 */
export const mainAsrZh = {
  // —— 转写进行中对引擎的两种操作（ipc/asrHandlers） ——
  'main.asr.restartBlockedBusy':
    '转写正在进行中，重启会中断当前任务。请等它跑完，或先点取消',
  'main.asr.stopBlockedBusy':
    '转写正在进行中，停引擎会中断当前任务。请等它跑完，或先点取消',

  // —— 转写作业本体（services/transcribeJob） ——
  'main.asr.transcribeFailed': '转写失败',
  'main.asr.canceled': '转写已取消',

  // —— 组件面板里两档 Whisper 权重的行（services/asrModelUpstream） ——
  'main.asr.modelRowBase': '快速档语音模型（base）',
  'main.asr.modelHintBase': '本地转写用的 Whisper 权重，取自 HuggingFace 上游仓库里钉死的那个提交',
  'main.asr.modelRowSmall': '精准档语音模型（small）',
  'main.asr.modelHintSmall':
    '本地转写用的 Whisper 权重，比快速档准，取自 HuggingFace 上游仓库里钉死的那个提交',

  // —— 云端转写那一趟（services/asr/cloudASR） ——
  'main.asr.cloudHttpFail': '云端转写接口返回 {status}（POST {url}）：{detail}',
  'main.asr.cloudNoDetail': '对方没有附带说明',
  'main.asr.cloudTimeout':
    '云端转写等了 {minutes} 分钟也没有回音，这一趟已中止（POST {url}）。素材很长、或这家服务前面在排队时本来就可能这么久，可以稍后拿同一份音频再试一次',
  'main.asr.orderTimeout':
    '讯飞转写等到上限还没出结果（订单号 {orderId}，已查询 {polls} 次）。这一家收长音频本来就要排队等，可以拿这个订单号稍后再查，或改用别的服务',
  'main.asr.orderFailed': '讯飞这一单没转出结果：{reason}（订单号 {orderId}）',

  // —— 厂商适配层（services/asr/asrVendor）——
  'main.asr.fileTooBig': '{name} 单次转写上传上限 {max}，这一份音频是 {size}',
  // 时长单位：数字与单位之间的空格留在调用点的模板里，值本身不带。
  // 英文取缩写（hr/min），这样「1 小时」和「6 小时」用不着单复数分支——这套字典没有那个机制。
  'main.asr.unitHours': '小时',
  'main.asr.unitMinutes': '分钟',
  'main.asr.fileTooLong': '{name} 单次转写只收 {max}以内的音频，这一份是 {mine}。{tail}',
  'main.asr.fileTooLongAsync':
    '这一家已经是「上传换订单号再轮询」的异步接口，5 小时就是它的硬上限，超过只能先把音频切开分几次转',
  'main.asr.fileTooLongNoAsync': '这一家没有长音频异步接口可用，或改用支持分段上传的服务',

  // —— 转写降级与取权重的闸门（services/asr/asrManager） ——
  'main.asr.engineStopFail': '本地转写引擎没能停下来，没法安全地替换模型权重',
  'main.asr.engineRestartFail': '本地转写引擎没能重新启动，请重新启动应用',
  'main.asr.cloudFail': '云端转写失败',
  'main.asr.cloudAndLocalFail': '云端转写失败：{cloud}；本地转写引擎也不可用（{local}）',
  'main.asr.engineNotRunning': '本地转写引擎未运行，请重新启动应用',
  'main.asr.tierSwitchFail': '本地转写引擎没能切到这套配置要用的档位，请重试或重启应用',
  'main.asr.weightCanceled': '模型权重下载已取消',
  // 英文那条开头那个空格是给拼接用的：它紧跟在上一句后面，中文用「（）」不需要
  'main.asr.installNote': '（模型权重下载也没成：{error}）',

  // —— 本地引擎那一趟流式请求（services/asr/localASR） ——
  // 缺文件那一句里枚举个数用的分隔符；中文顿号、英文逗号加空格
  'main.asr.fileJoin': '、',
  'main.asr.localFail': '本地转写失败',
  'main.asr.noStream': '本地 ASR 服务未返回数据流',
  'main.asr.streamIncomplete': '本地转写服务中断，结果不完整',
  'main.asr.weightsIncomplete':
    '本地转写模型的权重文件不完整（缺 {files}）。这与网络无关：请到「设置 → 关于与更新 → 按需组件」找到这一档点「重新下载」，装完再转写。',
  'main.asr.weightsFromComponents':
    '本地转写模型读不出来（{tier} 档吃的是「按需组件」装好的那份，这一步不联网）。请到「设置 → 关于与更新 → 按需组件」找到这一档点「重新下载」。',
  'main.asr.tierSize': '（{tier} 档约 {mb}MB）',
  'main.asr.firstDownloadFailed':
    '首次使用需要下载语音模型{size}，这一步没有完成。请确认网络可访问 hf-mirror.com（国内直连即可，不需要代理）后重试；模型只需成功下载一次，之后本机离线可用。',
  'main.asr.tokenRejected':
    '本地转写引擎拒绝了这次请求（访问凭证对不上）。到「设置 → 转写」点「重启本地引擎」，或完全退出 Vv Transcribe 后重新启动',
} as const satisfies Record<string, string>

export const mainAsrEn: Partial<Record<keyof typeof mainAsrZh, string>> = {
  'main.asr.restartBlockedBusy':
    'A transcription is running. Restarting would interrupt the current task. Wait for it to finish, or cancel it first',
  'main.asr.stopBlockedBusy':
    'A transcription is running. Stopping the engine would interrupt the current task. Wait for it to finish, or cancel it first',
  'main.asr.transcribeFailed': 'Transcription failed',
  'main.asr.canceled': 'Transcription canceled',
  'main.asr.modelRowBase': 'Fast-tier speech model (base)',
  'main.asr.modelHintBase':
    'Whisper weights used by local transcription, taken from one pinned commit of the HuggingFace upstream repo',
  'main.asr.modelRowSmall': 'Accurate-tier speech model (small)',
  'main.asr.modelHintSmall':
    'Whisper weights used by local transcription, more accurate than the fast tier, taken from one pinned commit of the HuggingFace upstream repo',
  'main.asr.cloudHttpFail': 'The transcription API returned {status} (POST {url}): {detail}',
  'main.asr.cloudNoDetail': 'the provider added no explanation',
  'main.asr.cloudTimeout':
    'The cloud transcription got no reply after {minutes} minutes, so this request was canceled (POST {url}). Long media, or a queue in front of this service, can genuinely take this long. Try the same audio again later',
  'main.asr.orderTimeout':
    'The iFlytek transcription reached its wait limit without a result (order {orderId}, polled {polls} times). This provider queues long audio before it transcribes it. Query this order again later, or switch to another service',
  'main.asr.orderFailed': 'This iFlytek order produced no transcription: {reason} (order {orderId})',
  'main.asr.fileTooBig': '{name} accepts up to {max} per upload. This audio file is {size}',
  'main.asr.unitHours': 'hr',
  'main.asr.unitMinutes': 'min',
  'main.asr.fileTooLong': '{name} accepts audio no longer than {max}. This file is {mine}. {tail}',
  'main.asr.fileTooLongAsync':
    'This provider already works the async way — upload, take an order id, poll — and 5 hr is its hard ceiling. Past that, split the audio and transcribe the pieces',
  'main.asr.fileTooLongNoAsync':
    'This provider has no async endpoint for long audio. Split the audio, or use a service that takes it in chunks',
  'main.asr.engineStopFail':
    'The local transcription engine did not stop, so its model weights cannot be replaced safely',
  'main.asr.engineRestartFail':
    'The local transcription engine did not restart. Quit and reopen the app',
  'main.asr.cloudFail': 'Cloud transcription failed',
  'main.asr.cloudAndLocalFail':
    'Cloud transcription failed: {cloud}. The local transcription engine is unavailable too ({local})',
  'main.asr.engineNotRunning':
    'The local transcription engine is not running. Quit and reopen the app',
  'main.asr.tierSwitchFail':
    'The local transcription engine could not switch to the tier this profile uses. Try again, or restart the app',
  'main.asr.weightCanceled': 'The model weights download was canceled',
  'main.asr.installNote': ' (the model weights download failed too: {error})',
  'main.asr.fileJoin': ', ',
  'main.asr.localFail': 'Local transcription failed',
  'main.asr.noStream': 'The local ASR service returned no data stream',
  'main.asr.streamIncomplete': 'The local transcription service stopped, so the result is incomplete',
  'main.asr.weightsIncomplete':
    'The local transcription model is missing weight files ({files}). This has nothing to do with the network: open Settings → About and updates → Optional components, find this tier and press Re-download, then transcribe again',
  'main.asr.weightsFromComponents':
    'The local transcription model cannot be read (the {tier} tier uses the copy that Optional components installed, and that step never goes online). Open Settings → About and updates → Optional components, find this tier and press Re-download',
  'main.asr.tierSize': ' ({tier} tier, about {mb}MB)',
  'main.asr.firstDownloadFailed':
    'The first run needs a speech model download{size}, and that step did not finish. Check that hf-mirror.com is reachable (a direct connection works in mainland China, no proxy needed) and try again. The model downloads once; after that this machine runs offline',
  'main.asr.tokenRejected':
    'The local transcription engine rejected this request (the access credential does not match). Press Restart local engine under Settings → Transcription, or quit Vv Transcribe completely and open it again',
}
