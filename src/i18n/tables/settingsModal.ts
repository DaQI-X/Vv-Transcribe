/**
 * 设置弹窗本体（那一格一格的标签、提示、占位符、保存与校验话术）（#256 全局文案的分片之一）
 *
 * 这一片管的文件：
 * - `src/components/settings/SettingsModal.tsx`
 *
 * 四条口径，`src/i18n/zh.ts` 顶部与 `tests/i18n.test.ts` 钉着，动之前先看：
 * - 中文是底账、英文允许缺层：缺的那条界面退回中文，这是设计内的中间态，不是 bug。
 * - 英文值里不夹中文（原生语言名如 `settings.language.zh` 除外），且花括号占位符的集合必须与中文一致。
 * - 只有**界面会显示**的句子进这份账：日志句、CLI 的 stdout、送服务商的代码、用户的转写内容都不进。
 * - 键一律带 `settings.` 前缀（`zh.ts` 里那组骨架就是这一块的），一行一句；界面里拼出来的部分留在调用点，字典只收整句。
 * 这一片只放对象字面量，**不要 import 别的东西**：`core.ts` 会顺着 `zh.ts` 把这里一起打进主进程与 CLI 的包，而那两个构建环境没有 DOM（`tsconfig.electron.json` 的 lib 只有 ES2023），沾 React 或 `document` 就直接编译失败。
 *
 * `zh.ts` 骨架里已有的那几条（`settings.tab.*`／`settings.theme.*`／`settings.language.*`／
 * `settings.footer.*`／`settings.toast.saved`、`savedRestarted`、`saveFailed`）留在原处不搬，
 * 这里只补弹窗本体那一大片还没账的话术，键名与它们一律不重名。
 */
export const settingsModalZh = {
  // 几页共用的按钮态与兜底词
  'settings.common.checking': '检查中...',
  'settings.common.checkUpdate': '检查更新',
  'settings.common.reading': '读取中...',
  'settings.common.restarting': '重启中…',
  'settings.common.unknownError': '未知错误',
  'settings.common.unknownReason': '未知原因',
  'settings.common.versionUnknown': '版本未知',
  // toast 上那几颗可点的动作：不是话术，是按钮名，单独一组好找
  'settings.action.openDataDir': '打开数据目录',
  'settings.action.openPrivacy': '打开隐私设置',
  'settings.action.copyReleasePage': '复制发布页',
  'settings.action.copyEmail': '复制邮箱地址',

  // 转写配置那一页
  'settings.asr.modeLabel': '转写模式',
  'settings.asr.modeLocal': '本地转写（默认）',
  'settings.asr.modeCloud': '云端优先（需配置 API Key）',
  'settings.asr.modeHint':
    '决定音频在本机转还是发去云端，对整个应用生效。选「云端优先」才会出现下面的方案列表',
  'settings.asr.tierLabel': '本地模型档位',
  'settings.asr.tierFastOption': '快速（base 档）',
  'settings.asr.tierSmallOption': '精准（small 档）',
  'settings.asr.tierFastName': '快速档',
  'settings.asr.tierSmallName': '精准档',
  'settings.asr.langLabel': '转写语言',
  'settings.asr.langHint':
    '本地和云端都按这个语言转写，保存后对下一次生效。选错会整段跑偏、甚至输出成另一种语言的翻译；非中文暂不支持本地校对（误听表和词库都是中文的），要走「校对配置」里的 AI 校对',
  'settings.asr.langHintVendor':
    '「当前使用」那一条是{vendor}：这一家自己判语种，这一格发不过去，选什么都不影响它的结果。换成别的那一家时才按这里选的语言转写。非中文暂不支持本地校对（误听表和词库都是中文的），要走「校对配置」里的 AI 校对',
  // 本地权重那一行占用读数：三种「没有数」分开说，整句由这几格拼出来
  'settings.asr.usageReading': '权重占用读取中…',
  'settings.asr.usageError': '权重占用读不出来：{error}',
  'settings.asr.usageNone': '两档权重都还没下载到本机',
  'settings.asr.usageCached': '{name}已占 {bytes}',
  'settings.asr.usageMissing': '{name}未下载',
  'settings.asr.usageShared': '（两档共用的那份只算一次）',
  'settings.asr.usageTotal': '{parts}，合计 {bytes}{shared}',
  'settings.asr.sizeApprox': '约 {bytes}',
  'settings.asr.tierHintSmall':
    '精准档实测能把「英雄觉醒在即」听对，快速档这一段听成了「英雄绝性在急」。代价：{cost}耗时约为快速档的 2.8 倍。保存后引擎自动重启一次',
  'settings.asr.tierCostDownload': '首次下载{size}，',
  'settings.asr.tierHintFast':
    '快速档：{weight}实测转一分钟音频约 5–9 秒；中文里偶有「英雄觉醒在即」被听成「英雄绝性在急」这类改意思的同音错字，字幕要求严就切精准档。保存后引擎自动重启一次',
  'settings.asr.tierWeightSize': '权重{size}，',

  // 校对页的本地词典那一格
  'settings.dict.label': '本地词典',
  'settings.dict.notLoaded': '未加载',

  // 配音配置那一页
  'settings.tts.engineLabel': '配音引擎',
  'settings.tts.engineCloud': '云端接口（默认）',
  'settings.tts.engineLocal': '本地配音（需下载引擎和模型）',
  'settings.tts.engineHint':
    '本地这一档的引擎二进制和模型都不在安装包里，要先在「设置 → 关于与更新 → 按需组件」里下载。引擎是「{engine}」那一行（{manifest}），模型那一行的名字就是下面「本地模型」里选中的那一档。切到这里不会立刻拉起引擎——第一次配音时才启动，那时第一次会多花几秒解包和读模型。',
  'settings.tts.modelLabel': '本地模型',
  'settings.tts.stateUnread': '还没读到本机的组件状态——这一档暂时不能配音。',
  'settings.tts.modelOnDisk':
    '{engine}的模型已在磁盘上。换档要点「保存设置」才生效；配音页那次换档只对本次调用有效，不会写回这里。',
  'settings.tts.voiceCount':
    '这一档共 {count} 个音色，从 1 开始编号；上游没给音色名字，只能到配音页挨个试听来认。',
  'settings.tts.voiceCountUnknown': '这一档的音色总数要引擎报一次才知道，所以现在只能按默认那一个算。',
  'settings.tts.goComponents': '去按需组件',

  // 三页都有的「配置自检」那一格
  'settings.test.label': '配置自检',
  'settings.test.testConnection': '测试连接',
  'settings.test.engineStatus': '检查引擎状态',
  'settings.test.restartEngine': '重启本地引擎',
  'settings.test.restartVoiceEngine': '重启本地配音引擎',
  'settings.test.asrAsyncHint':
    '按「当前使用」那一套（{row}）已保存的地址与三样凭据真实走一次：上传一份静音样本换订单号，再轮询到出结果，最长等 3 分钟——按钮一直转不是卡住了，花费可忽略。弹窗里没点「保存」的那些字不算',
  'settings.test.asrSyncHint':
    '按「当前使用」那一套（{row}）已保存的地址、模型和 Key 真实走一次转写接口：上传 1 秒静音，花费可忽略。弹窗里没点「保存」的那些字不算',
  'settings.test.asrLocalHint':
    '只检查本机引擎是否在线，不发网络请求；引擎没起来点「重启本地引擎」，不用退出应用',
  'settings.test.aiHint':
    '按「当前使用」那一套（{row}）已保存的地址、模型和 Key 发一条最短的校对请求（花费可忽略），确认这个模型能按我们的 JSON 格式返回。弹窗里没点「保存」的那些字不算',
  'settings.test.ttsLocalHint':
    '按上面选的这一档在本机合成一句话（约 10 个字），不需要先保存。这一档不调接口、不花钱；引擎还没下载或模型还没下载时会直接告诉你缺哪一样，不用等配音跑失败。引擎端口被上一代占住、启动后秒退这类情况点「重启本地配音引擎」，不用退出应用重开——重启用的是已保存的那一档，表单里换了没保存不算。',
  'settings.test.ttsCloudHint':
    '按「当前使用」那一套（「{vendor}」 · {row}）已保存的地址、模型和 Key 合成一句话（约 10 个字），确认这一套能出音频。',
  'settings.test.ttsProbeVoice':
    '这一家不收空音色，而这一页没有音色格，所以自检用应用补的那一个系统音色「{voice}」——验的是地址、Key 和模型这三样；你在字幕配音页填的那个音色听不听得到，要到那一页点「试听」才验得到。',
  'settings.test.ttsNoProbeVoice':
    '这一家不收空音色，而这一页没有音色格，应用也不替你猜一个没有出处的音色 id，所以这颗按钮测不了这一套：要验地址、Key 和模型，去字幕配音页的「音色」那一格填一个（例如 {voice}）再点「试听」——那一次用的就是这套方案。',
  'settings.test.ttsVoiceFromDisk':
    '音色跟磁盘上那一份走——1.1.0 起这一页没有音色格了，旧版存过就用它，没存过干脆不发这一项，不影响这次自检。',
  'settings.test.ttsTail':
    '本次只合成一句，按字符计费的接口上这是最小的一笔；弹窗里没点「保存」的那些字不算，地址和 Key 留空时沿用校对那一套{gap}。',
  'settings.test.ttsVendorGap':
    '——「{vendor}」在校对那边一般没有对应的网关，这两格空着多半就是 404/401，要在这一条里填全',
  'settings.test.failTitle': '测试没能跑完',
  'settings.test.failMessage': '应用内部出错，请关闭设置窗口后重试',
  // 行上没填标题格时，句子里给那一套的临时称呼
  'settings.test.rowNoAppId': '没填 AppID',
  'settings.test.rowNoModel': '没填模型',
  'settings.profile.unnamed': '这一套',
  // 自检按钮按不动的三种原因
  'settings.test.blockedListMissing':
    '方案列表这次没读出来，这颗先按不动：关掉设置窗口重开一次再看（磁盘上已有的方案不会因此消失）',
  'settings.test.blockedNoProfile':
    '还没有方案可测：点上面「新建API接入」，在弹窗里建出第一条',
  'settings.test.blockedNoCurrent':
    '没有「当前使用」的那一条，这颗按不动：进要用的那一行的「编辑」，勾上再保存',

  // 关于页：版本与更新
  'settings.version.label': '当前版本',
  'settings.version.checkHint': '查询 GitHub Release 是否有新版本',
  'settings.update.found': '发现新版本 v{version}',
  'settings.update.latest': '当前已是最新版本（v{version}）',
  'settings.update.noticeBody':
    '当前版本为 v{version}。本应用不自动安装更新：官网那一页会按你的网络出口选下载源（GitHub 慢的地方走加速镜像），取最新安装包覆盖安装即可。',
  'settings.update.goSite': '去官网下载',
  'settings.update.goRelease': 'GitHub 发布页',
  'settings.update.unreachable':
    '连不上发布服务器（多为国内直连 GitHub 过慢所致）{reason}。可复制发布页地址，开网络加速后用浏览器下载，或访问官网 vvscribe.com',
  'settings.update.unreachableReason': '，主进程那边的原话是：{reason}',
  'settings.update.releaseCopied': '发布页地址已复制，可在浏览器粘贴打开',

  // 链接解析组件（yt-dlp）那一格
  'settings.ytdlp.label': '链接解析组件',
  'settings.ytdlp.sourceUpdated': '应用内更新过',
  'settings.ytdlp.sourceBundled': '安装包内置',
  'settings.ytdlp.sourceSystem': '本机安装的 yt-dlp',
  'settings.ytdlp.sourcePath': '系统 PATH 上的 yt-dlp',
  'settings.ytdlp.localUnread': '本机那份读不出来',
  'settings.ytdlp.readFailed': '链接解析组件读不出来：{error}',
  'settings.ytdlp.checkFailed': '检查链接解析组件更新失败',
  'settings.ytdlp.checkFailedInternal': '检查链接解析组件更新失败：应用内部出错',
  'settings.ytdlp.available': '链接解析组件可更新到 {version}',
  'settings.ytdlp.upToDate': '链接解析组件无需更新（本机 {local}，清单 {remote}）',
  'settings.ytdlp.updated': '链接解析组件已更新到 {version}，下次解析链接就用它',
  'settings.ytdlp.installedUnread': '更新装上了，但本机这版读不出来：{error}',
  'settings.ytdlp.updateFailed': '链接解析组件更新失败',
  'settings.ytdlp.updateFailedInternal': '链接解析组件更新失败：应用内部出错',
  'settings.ytdlp.downloading': '下载中 {received}/{total}',
  'settings.ytdlp.preparing': '准备中...',
  'settings.ytdlp.updateTo': '更新到 {version}（{bytes}）',
  'settings.ytdlp.hint':
    '链接转写用的解析规则由它提供，站点改了规则就要换一版组件。更新只替换应用自己那份副本，不动安装包里的内置版本，失败会自动退回原来的',

  // 运行日志那一格
  'settings.log.label': '运行日志',
  'settings.log.openFolder': '打开日志文件夹',
  'settings.log.openFailed': '打开日志文件夹失败',
  'settings.log.openFailedReason': '打开日志文件夹失败：{error}',
  'settings.log.hint': '转写或校对失败时，把这里的日志文件随邮件发给开发者便于排查',

  // 帮助文档那一格
  'settings.docs.label': '帮助文档',
  'settings.docs.open': '打开使用文档',
  'settings.docs.hint': '转写、校对、字幕配音的操作步骤与常见问题都写在那里，改内容只改线上那一份',

  // 本机 agent 入口那一格
  'settings.agent.label': '本机 agent 入口',
  'settings.agent.off': '关（默认）',
  'settings.agent.on': '开',
  'settings.agent.viewUsage': '查看用法',
  'settings.agent.hint':
    '开＝这台机器上的另一个进程也能把音频交给这个应用转写、拿回字幕：终端里的「vv」命令和接了 MCP 的 AI 客户端走的就是这一条。边界四条：只监听本机（127.0.0.1，局域网里别人连不进来）；每次运行一枚随机口令，存在上面「本机数据与缓存」那一栏点名的目录里的一个私有文件，界面上不显示、也不进诊断包，应用退出就删掉；从这个入口出去的只有文件路径、语言和「用哪一套配置」，API Key 一个字节都不经过它；关着的时候那个端口根本不存在。点「保存设置」当场生效，不用重启',

  // 问题反馈那一格：导出诊断包与联系开发者
  'settings.feedback.label': '问题反馈',
  'settings.feedback.export': '导出诊断包',
  'settings.feedback.exporting': '生成中...',
  'settings.feedback.mail': '发邮件反馈',
  'settings.feedback.hint':
    '诊断包只有版本与系统、配置摘要（不含 Key）和日志尾部；文件只留在你选的位置，应用不会自己发出去——附上它比说「转写不准」更好定位',
  'settings.feedback.openLinkFailed': '打开链接失败：{error}',
  'settings.diag.exportFailed': '导出诊断包失败',
  'settings.diag.exportFailedReason': '导出诊断包失败：{reason}',
  'settings.diag.exported': '已导出诊断包 {name}{size}',
  'settings.diag.exportedSize': '（{bytes}）',
  'settings.diag.mailBlocked':
    '{saved}。邮件客户端没能打开（{reason}），可点「复制邮箱地址」自己把这封信发出去并附上它',
  'settings.diag.attach': '{saved}，把它附在邮件里',
  'settings.contact.emailCopied': '邮箱地址已复制：{email}',
  'settings.contact.copyFailed': '复制失败，请手动记下：{email}',
  'settings.contact.clientBlocked': '打不开邮件客户端：{reason}',
  'settings.contact.noMailApp': '系统可能没有默认的邮件应用',
  'settings.contact.handoff':
    '已把邮件交给系统默认邮件客户端。若没有任何反应，说明没配默认邮件应用，可点「复制邮箱地址」自行发送',
  'settings.contact.launchFailed': '唤起邮件客户端失败',

  // 方案增删改的回执（弹窗那颗「保存」与列表的「删除」都走这几句）
  'settings.toast.opUnconfirmed':
    '这次操作没能确认。关掉设置窗口重开一次，再看列表是不是磁盘上那样',
  'settings.toast.saveUnconfirmed': '这次保存没能确认。关掉设置窗口重开一次，再看磁盘上是什么样',
  'settings.toast.createUnconfirmed':
    '说好了要新建一条，可列表里没多出来。关掉设置窗口重开一次，再看磁盘上是什么样',
  'settings.toast.rowGone': '这条方案已经不在列表里了，关掉设置窗口重开一次再看',
  'settings.toast.settingsReadFailed':
    '设置读不出来。下面显示的是默认值，先别保存，否则会覆盖磁盘上那份。',
  'settings.toast.profilesReadFailed':
    '配置方案列表这次没读出来。下面那几个全局字段是真值，方案没丢；新建 / 编辑 / 删除先不要用，关掉设置窗口重开一次再看',
  'settings.toast.keysSaved': '，{keys} 也一起存好了',
  'settings.toast.newKeys': '，含新填的 {keys}',
  'settings.toast.clearedKeys': '，已保存的 {keys} 也从磁盘清掉了',
  'settings.toast.keysIncluded': '（含它保存的 {keys}）',
  'settings.toast.createdWhenEmpty':
    '磁盘上一条{listLabel}都没有，已先建好「{row}」{keyNote}，它就是当前使用的那一套',
  'settings.toast.created': '已建好「{row}」{keyNote}。{currentNote}',
  'settings.toast.nowCurrent': '它现在就是「当前使用」的那一套，下一次{activity}按它走',
  'settings.toast.keepPrevious':
    '当前使用的还是原来那一条——要换过来，进这一行的「编辑」勾上「当前使用」再保存',
  'settings.toast.savedProfile': '已存好「{row}」的凭据{keyNote}{pointerNote}{staleNote}',
  'settings.toast.pointerOn': '；它现在是「当前使用」的那一套，下一次{activity}按它走',
  'settings.toast.pointerOff':
    '；这一档现在没有「当前使用」的方案，{activity}会被拦下，要用的话进某一行的「编辑」勾上再保存',
  'settings.toast.listStale':
    '；方案列表这次没跟着刷新，关掉设置窗口重开一次看到的才是磁盘上真实的样子',
  'settings.toast.deleted': '已删掉「{row}」{keyTail}，{tail}',
  'settings.toast.deletedLast':
    '{activity}现在一条方案都没有了：点「新建API接入」，在弹窗里填好那几格再点「保存」',
  'settings.toast.deletedKeepsCurrent': '当前使用的还是「{row}」那一条，它一个字没动',
  'settings.toast.deletedNoCurrent':
    '这几套里现在没有「当前使用」的那一条，{activity}会被拦下：进某一行的「编辑」勾上再保存',

  // 引擎与词库的重启、更新回执
  'settings.toast.engineRestarted': '本地引擎已重启，可以直接开始转写',
  'settings.toast.engineRestartFailed': '本地引擎重启失败，请稍后再试',
  'settings.toast.engineRestartLogs':
    '本地引擎重启失败。可在「关于与更新 → 打开日志文件夹」取日志后重新安装',
  'settings.toast.voiceEngineRestarted': '本地配音引擎已重启，可以去配音页直接跑',
  'settings.toast.voiceEngineRestartFailed': '本地配音引擎重启失败，请稍后再试',
  'settings.toast.voiceEngineRestartLogs':
    '本地配音引擎重启失败。可在「关于与更新 → 打开日志文件夹」取日志后重新下载组件',
  'settings.toast.dictCheckError': '检查词库更新失败：{error}',
  'settings.toast.dictCheckFailed': '检查词库更新失败',
  'settings.toast.dictLatest': '词库已是最新版本',
  'settings.toast.dictDownloading': '正在下载词库更新...',
  'settings.toast.dictUpdated': '词库更新成功',
  'settings.toast.dictUpdateFailed': '词库更新失败：{error}',
  'settings.toast.agentOn': '本机 agent 入口已打开，命令行和 MCP 客户端现在能连上这个应用了',
  'settings.toast.agentOff': '本机 agent 入口已关闭，那个监听端口和它的凭据都收回了',
} as const satisfies Record<string, string>

export const settingsModalEn: Partial<Record<keyof typeof settingsModalZh, string>> = {
  'settings.common.checking': 'Checking...',
  'settings.common.checkUpdate': 'Check for updates',
  'settings.common.reading': 'Reading...',
  'settings.common.restarting': 'Restarting...',
  'settings.common.unknownError': 'unknown error',
  'settings.common.unknownReason': 'unknown reason',
  'settings.common.versionUnknown': 'version unknown',
  'settings.action.openDataDir': 'Open data folder',
  'settings.action.openPrivacy': 'Open privacy settings',
  'settings.action.copyReleasePage': 'Copy release page',
  'settings.action.copyEmail': 'Copy email address',

  'settings.asr.modeLabel': 'Transcription mode',
  'settings.asr.modeLocal': 'Local (default)',
  'settings.asr.modeCloud': 'Cloud first (needs an API key)',
  'settings.asr.modeHint':
    'Decides whether audio is transcribed on this machine or sent to a cloud service, and it applies to the whole app. The plan list below only shows up when you pick "Cloud first".',
  'settings.asr.tierLabel': 'Local model tier',
  'settings.asr.tierFastOption': 'Fast (base tier)',
  'settings.asr.tierSmallOption': 'Accurate (small tier)',
  'settings.asr.tierFastName': 'fast tier',
  'settings.asr.tierSmallName': 'accurate tier',
  'settings.asr.langLabel': 'Transcription language',
  'settings.asr.langHint':
    'Both local and cloud transcription follow this language, starting with the next run after you save. The wrong choice can throw off the whole passage, or turn it into a translation in another language. Local proofreading does not cover non-Chinese audio yet (its mishearing table and dictionary are Chinese), so use the AI proofreading under "Proofreading".',
  'settings.asr.langHintVendor':
    'The plan marked "in use" is {vendor}. That vendor picks the language itself, so this field never reaches it and nothing you choose here changes its result. This field only matters once the plan in use is a different vendor. Local proofreading does not cover non-Chinese audio yet (its mishearing table and dictionary are Chinese), so use the AI proofreading under "Proofreading".',
  'settings.asr.usageReading': 'Reading the weight file sizes...',
  'settings.asr.usageError': 'Could not read the weight file sizes: {error}',
  'settings.asr.usageNone': 'Neither tier has been downloaded to this machine',
  'settings.asr.usageCached': '{name} uses {bytes}',
  'settings.asr.usageMissing': '{name} not downloaded',
  'settings.asr.usageShared': '(the weights both tiers share are counted once)',
  'settings.asr.usageTotal': '{parts}, total {bytes}{shared}',
  'settings.asr.sizeApprox': 'about {bytes}',
  'settings.asr.tierHintSmall':
    'In our tests the accurate tier heard a phrase right that the fast tier turned into same-sounding characters with a different meaning. Cost: {cost}it takes about 2.8 times as long as the fast tier. Saving restarts the engine once.',
  'settings.asr.tierCostDownload': 'a first download of {size}; ',
  'settings.asr.tierHintFast':
    'Fast tier: {weight}in our tests one minute of audio takes about 5-9 seconds. In Chinese it occasionally swaps a character for a homophone and changes the meaning, so move to the accurate tier when the subtitles have to be exact. Saving restarts the engine once.',
  'settings.asr.tierWeightSize': 'the weights are {size}; ',

  'settings.dict.label': 'Local dictionary',
  'settings.dict.notLoaded': 'Not loaded',

  'settings.tts.engineLabel': 'Voice engine',
  'settings.tts.engineCloud': 'Cloud API (default)',
  'settings.tts.engineLocal': 'Local voice (needs an engine and model download)',
  'settings.tts.engineHint':
    'Neither the engine binary nor the models for the local tier ship in the installer: download them first under "Settings → About and updates → Optional components". The engine is the "{engine}" row ({manifest}), and the model row is named after whichever tier you pick under "Local model" below. Switching here does not start the engine; it starts on the first voice run, which takes a few extra seconds to unpack the files and load the model.',
  'settings.tts.modelLabel': 'Local model',
  'settings.tts.stateUnread':
    "The component status of this machine hasn't been read yet, so this tier cannot run voice work for now.",
  'settings.tts.modelOnDisk':
    'The {engine} model is already on disk. A tier change here needs "Save settings" to take effect; a tier change on the voice page applies to that call only and is not written back here.',
  'settings.tts.voiceCount':
    'This tier has {count} voices, numbered from 1. The upstream does not name them, so you have to audition each one on the voice page to tell them apart.',
  'settings.tts.voiceCountUnknown':
    'The engine has to report the voice count once before we know it, so only the default voice is counted for now.',
  'settings.tts.goComponents': 'Open Optional components',

  'settings.test.label': 'Configuration check',
  'settings.test.testConnection': 'Test connection',
  'settings.test.engineStatus': 'Check engine status',
  'settings.test.restartEngine': 'Restart local engine',
  'settings.test.restartVoiceEngine': 'Restart local voice engine',
  'settings.test.asrAsyncHint':
    'This runs a real request against the address and the three credentials saved in the plan marked "in use" ({row}): it uploads a silent sample to get a job id, then polls until the result is in, for up to 3 minutes. The button spinning that long is not a freeze, and the cost is negligible. Text you typed in the dialog without pressing "Save" does not count.',
  'settings.test.asrSyncHint':
    'This calls the transcription endpoint once for real, using the address, model and key saved in the plan marked "in use" ({row}): it uploads 1 second of silence. The cost is negligible. Text you typed in the dialog without pressing "Save" does not count.',
  'settings.test.asrLocalHint':
    'Only checks whether the local engine is online; no network request is made. If the engine is down, press "Restart local engine" instead of quitting the app.',
  'settings.test.aiHint':
    'This sends the shortest proofreading request we can build, using the address, model and key saved in the plan marked "in use" ({row}), to confirm the model answers in our JSON format. The cost is negligible. Text you typed in the dialog without pressing "Save" does not count.',
  'settings.test.ttsLocalHint':
    'This synthesizes one sentence locally with the tier selected above (about 10 characters) and does not need to be saved first. This tier makes no API call and costs nothing. If the engine or the model has not been downloaded, it says which one is missing right away, instead of waiting for a voice run to fail. When the engine port is held by an older instance, or the engine exits seconds after starting, press "Restart local voice engine" rather than quitting and reopening the app; a restart uses the saved tier only, so a tier you picked in this form but never saved does not count.',
  'settings.test.ttsCloudHint':
    'This synthesizes one sentence (about 10 characters) using the address, model and key saved in the plan marked "in use" ("{vendor}" / {row}), to confirm that this setup produces audio.',
  'settings.test.ttsProbeVoice':
    'This vendor does not accept an empty voice, and this page has no voice field, so the check uses the system voice the app supplies: "{voice}". That verifies the address, the key and the model. Whether the voice you typed on the voice page reaches the request can only be checked by pressing "Preview" there.',
  'settings.test.ttsNoProbeVoice':
    'This vendor does not accept an empty voice, this page has no voice field, and the app will not guess a voice id it cannot source, so this button cannot check that setup. To verify the address, key and model, type a voice into the "Voice" field on the voice page (for example {voice}) and press "Preview": that run uses this plan.',
  'settings.test.ttsVoiceFromDisk':
    'The voice comes from what is on disk. Since 1.1.0 this page has no voice field: an older saved value is used if there is one, otherwise the field is simply not sent. Neither case affects this check.',
  'settings.test.ttsTail':
    'Only one sentence is synthesized, which is the smallest possible charge on a per-character API. Text you typed in the dialog without pressing "Save" does not count, and leaving the address and key empty falls back to the proofreading plan{gap}.',
  'settings.test.ttsVendorGap':
    ' - "{vendor}" usually has no matching gateway on the proofreading side, so those two fields left empty most likely mean a 404 or 401: fill both in this plan',
  'settings.test.failTitle': 'The test did not finish',
  'settings.test.failMessage':
    'The app hit an internal error. Close the settings window and try again.',
  'settings.test.rowNoAppId': 'AppID not filled in',
  'settings.test.rowNoModel': 'model not filled in',
  'settings.profile.unnamed': 'this plan',
  'settings.test.blockedListMissing':
    'The plan list could not be read this time, so this button is idle. Close the settings window and open it again to retry. Plans already on disk are not lost by this.',
  'settings.test.blockedNoProfile':
    'There is no plan to test yet: press "New API connection" above and create the first one in the dialog.',
  'settings.test.blockedNoCurrent':
    'No plan is marked "in use", so this button is idle: open "Edit" on the row you want to use, tick the box and save.',

  'settings.version.label': 'Current version',
  'settings.version.checkHint': 'Checks GitHub Releases for a newer version',
  'settings.update.found': 'A newer version is out: v{version}',
  'settings.update.latest': 'This is the latest version (v{version})',
  'settings.update.noticeBody':
    'You are on v{version}. This app does not install updates by itself: the site picks a download source for your network exit (a mirrored fast path where GitHub is slow), so take the newest installer there and install over this one.',
  'settings.update.goSite': 'Download from the site',
  'settings.update.goRelease': 'GitHub release page',
  'settings.update.unreachable':
    'The release server could not be reached (usually a slow direct connection to GitHub from mainland China){reason}. You can copy the release page address, turn on a network accelerator and download it in a browser, or go to vvscribe.com.',
  'settings.update.unreachableReason': ', in the words of the background process: {reason}',
  'settings.update.releaseCopied': 'Release page address copied, ready to paste into a browser',

  'settings.ytdlp.label': 'Link parsing component',
  'settings.ytdlp.sourceUpdated': 'updated inside the app',
  'settings.ytdlp.sourceBundled': 'bundled with the installer',
  'settings.ytdlp.sourceSystem': 'yt-dlp installed on this machine',
  'settings.ytdlp.sourcePath': 'yt-dlp on the system PATH',
  'settings.ytdlp.localUnread': 'The local copy could not be read',
  'settings.ytdlp.readFailed': 'The link parsing component could not be read: {error}',
  'settings.ytdlp.checkFailed': 'The update check for the link parsing component failed',
  'settings.ytdlp.checkFailedInternal':
    'The update check for the link parsing component failed: internal app error',
  'settings.ytdlp.available': 'The link parsing component can be updated to {version}',
  'settings.ytdlp.upToDate':
    'The link parsing component needs no update (local {local}, manifest {remote})',
  'settings.ytdlp.updated':
    'The link parsing component is now on {version}, and the next link parse uses it',
  'settings.ytdlp.installedUnread': 'The update installed, but this machine cannot read it: {error}',
  'settings.ytdlp.updateFailed': 'The link parsing component update failed',
  'settings.ytdlp.updateFailedInternal':
    'The link parsing component update failed: internal app error',
  'settings.ytdlp.downloading': 'Downloading {received}/{total}',
  'settings.ytdlp.preparing': 'Preparing...',
  'settings.ytdlp.updateTo': 'Update to {version} ({bytes})',
  'settings.ytdlp.hint':
    'It supplies the parsing rules used for transcribing links, so a site that changes its rules needs a newer component. An update replaces only the copy the app keeps for itself: the version bundled with the installer is untouched, and a failed update falls back to what was there before.',

  'settings.log.label': 'Run log',
  'settings.log.openFolder': 'Open log folder',
  'settings.log.openFailed': 'The log folder could not be opened',
  'settings.log.openFailedReason': 'The log folder could not be opened: {error}',
  'settings.log.hint':
    'When transcription or proofreading fails, attach the log file from here to your email so the cause can be traced',

  'settings.docs.label': 'Documentation',
  'settings.docs.open': 'Open the guide',
  'settings.docs.hint':
    'The steps and the common questions for transcription, proofreading and voice all live there, and only the online copy is updated',

  'settings.agent.label': 'Local agent endpoint',
  'settings.agent.off': 'Off (default)',
  'settings.agent.on': 'On',
  'settings.agent.viewUsage': 'See how to use it',
  'settings.agent.hint':
    'On: another process on this machine can hand audio to this app for transcription and get subtitles back. The "vv" command in a terminal and any AI client connected over MCP use this door. Four boundaries: it listens on this machine only (127.0.0.1, so nothing else on your network can reach it); a random token is generated for each run and kept in a private file inside the folder named by the "Local data and cache" section above, it is not shown in the interface, not packed into the diagnostics file, and deleted when the app quits; only file paths, a language and "which plan to use" leave through this door, no byte of an API key does; when it is off, that port does not exist at all. Press "Save settings" and it takes effect on the spot, no restart needed.',

  'settings.feedback.label': 'Problem reports',
  'settings.feedback.export': 'Export diagnostics',
  'settings.feedback.exporting': 'Building...',
  'settings.feedback.mail': 'Report by email',
  'settings.feedback.hint':
    'The diagnostics file holds only the version and system, a configuration summary (no keys) and the tail of the log. The file stays where you choose to save it and the app never sends it on its own. Attaching it says far more than "the transcription is wrong".',
  'settings.feedback.openLinkFailed': 'The link could not be opened: {error}',
  'settings.diag.exportFailed': 'The diagnostics file could not be exported',
  'settings.diag.exportFailedReason': 'The diagnostics file could not be exported: {reason}',
  'settings.diag.exported': 'Diagnostics exported: {name}{size}',
  'settings.diag.exportedSize': ' ({bytes})',
  'settings.diag.mailBlocked':
    '{saved}. The mail client did not open ({reason}); press "Copy email address" and send the note yourself with this file attached.',
  'settings.diag.attach': '{saved}; attach it to your email',
  'settings.contact.emailCopied': 'Email address copied: {email}',
  'settings.contact.copyFailed': 'Copy failed, please note the address down by hand: {email}',
  'settings.contact.clientBlocked': 'The mail client could not be opened: {reason}',
  'settings.contact.noMailApp': 'the system may have no default mail app',
  'settings.contact.handoff':
    'The message was handed to your default mail client. If nothing happened, no default mail app is set: press "Copy email address" and send it yourself.',
  'settings.contact.launchFailed': 'The mail client could not be started',

  'settings.toast.opUnconfirmed':
    'This action could not be confirmed. Close the settings window and open it again, then check whether the list matches the disk.',
  'settings.toast.saveUnconfirmed':
    'This save could not be confirmed. Close the settings window and open it again, then check what is on disk.',
  'settings.toast.createUnconfirmed':
    'A new plan was supposed to be created, but the list did not grow. Close the settings window and open it again, then check what is on disk.',
  'settings.toast.rowGone':
    'That plan is no longer in the list. Close the settings window and open it again.',
  'settings.toast.settingsReadFailed':
    'The settings could not be read. What you see below are the defaults. Do not save yet, or you overwrite the copy on disk.',
  'settings.toast.profilesReadFailed':
    'The plan list could not be read this time. The global fields below are real values and no plan was lost. Hold off on New / Edit / Delete, close the settings window and open it again.',
  'settings.toast.keysSaved': ', and {keys} were stored with it',
  'settings.toast.newKeys': ', including the {keys} you just filled in',
  'settings.toast.clearedKeys': ', and the stored {keys} was removed from disk too',
  'settings.toast.keysIncluded': ' (with its stored {keys})',
  'settings.toast.createdWhenEmpty':
    'There was no {listLabel} on disk, so "{row}" was created first{keyNote}, and it is the plan in use now.',
  'settings.toast.created': '"{row}" was created{keyNote}. {currentNote}',
  'settings.toast.nowCurrent':
    'It is the plan marked "in use" now, and the next {activity} runs on it.',
  'settings.toast.keepPrevious':
    'The plan in use is still the previous one. To switch, open "Edit" on this row, tick "in use" and save.',
  'settings.toast.savedProfile': 'Credentials saved for "{row}"{keyNote}{pointerNote}{staleNote}',
  'settings.toast.pointerOn':
    '; it is the plan marked "in use" now, and the next {activity} runs on it',
  'settings.toast.pointerOff':
    '; this capability now has no plan marked "in use", so {activity} will be stopped. To use it again, tick the box in "Edit" on one of the rows and save',
  'settings.toast.listStale':
    '; the plan list was not refreshed this time, so close the settings window and open it again to see what is really on disk',
  'settings.toast.deleted': '"{row}" was deleted{keyTail}. {tail}',
  'settings.toast.deletedLast':
    '{activity} now has no plans left: press "New API connection", fill the fields in the dialog and press "Save"',
  'settings.toast.deletedKeepsCurrent':
    'The plan in use is still "{row}", and nothing in it changed',
  'settings.toast.deletedNoCurrent':
    'None of these plans is marked "in use" now, so {activity} will be stopped: open "Edit" on one of the rows, tick the box and save',

  'settings.toast.engineRestarted': 'The local engine restarted, and transcription can start right away',
  'settings.toast.engineRestartFailed': 'The local engine did not restart. Try again in a moment.',
  'settings.toast.engineRestartLogs':
    'The local engine did not restart. Collect the log under "About and updates > Open log folder", then reinstall.',
  'settings.toast.voiceEngineRestarted':
    'The local voice engine restarted, and the voice page can run again',
  'settings.toast.voiceEngineRestartFailed':
    'The local voice engine did not restart. Try again in a moment.',
  'settings.toast.voiceEngineRestartLogs':
    'The local voice engine did not restart. Collect the log under "About and updates > Open log folder", then download the component again.',
  'settings.toast.dictCheckError': 'The dictionary update check failed: {error}',
  'settings.toast.dictCheckFailed': 'The dictionary update check failed',
  'settings.toast.dictLatest': 'The dictionary is already up to date',
  'settings.toast.dictDownloading': 'Downloading the dictionary update...',
  'settings.toast.dictUpdated': 'The dictionary was updated',
  'settings.toast.dictUpdateFailed': 'The dictionary update failed: {error}',
  'settings.toast.agentOn':
    'The local agent endpoint is open, so a terminal and any MCP client can reach this app now',
  'settings.toast.agentOff':
    'The local agent endpoint is closed: its listening port and its credentials are gone',
}
