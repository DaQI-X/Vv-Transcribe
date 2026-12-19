/**
 * 设置弹窗外围：组件与本机数据、方案列表与方案表单、外观页那张话术表（#256 全局文案的分片之一）
 *
 * 这一片管的文件：
 * - `src/components/settings/ComponentsSection.tsx`
 * - `src/components/settings/LocalDataSection.tsx`
 * - `src/components/settings/ProfileList.tsx`
 * - `src/components/settings/ProfileDialog.tsx`
 * - `src/components/settings/ApiKeyField.tsx`
 * - `src/components/settings/ProfileSwitchSelect.tsx`
 * - `src/utils/profileSpec.ts`
 * - `src/utils/localTtsEngines.ts`
 * - `src/stores/useProfileStore.ts`
 *
 * 四条口径，`src/i18n/zh.ts` 顶部与 `tests/i18n.test.ts` 钉着，动之前先看：
 * - 中文是底账、英文允许缺层：缺的那条界面退回中文，这是设计内的中间态，不是 bug。
 * - 英文值里不夹中文（原生语言名如 `settings.language.zh` 除外），且花括号占位符的集合必须与中文一致。
 * - 只有**界面会显示**的句子进这份账：日志句、CLI 的 stdout、送服务商的代码、用户的转写内容都不进。
 * - 键前缀按各自那一块取（`profile.`／`components.`／`localData.`），一行一句；界面里拼出来的部分（数组、单位、数字）留在调用点，字典只收整句。
 * 这一片只放对象字面量，**不要 import 别的东西**：`core.ts` 会顺着 `zh.ts` 把这里一起打进主进程与 CLI 的包，而那两个构建环境没有 DOM（`tsconfig.electron.json` 的 lib 只有 ES2023），沾 React 或 `document` 就直接编译失败。
 *
 * 两处刻意留在源码里的中文（抽出来会改坏功能）：
 * - `localTtsEngines.ts` 的 `engineBinaryRowName()`：它取的是主进程那一行**真显示出来**的行名，
 *   按需组件的 title 由 `componentService` 给、不经字典，这边一翻就等于指一个界面上不存在的行。
 * - `profileSpec.ts` 两张厂商表与主进程 `ASR_VENDOR_NAMES` / `ttsVendorCloneSpec` 的同字对账
 *   （`tests/asrVendor.test.ts`、`tests/ttsVendor.test.ts`）：所以这里的中文值一个字都没改，测试跑在中文档下才对得上。
 */
export const settingsZh = {
  // 能力名：下拉的标题与切换成功那句都要点名是哪一档
  'profile.noun.asr': '转写',
  'profile.noun.ai': '校对',
  'profile.noun.tts': '配音',

  // 服务商在界面上的名字（与主进程 ASR_VENDOR_NAMES、ttsVendor 那两家同名）
  'profile.vendor.openai': 'OpenAI 兼容接口',
  'profile.vendor.iflytek': '讯飞（录音文件转写大模型版）',
  'profile.vendor.dashscope': '阿里云百炼（CosyVoice）',
  'profile.vendor.volc': '豆包（火山引擎）',
  'profile.aiVendor.qwen': '通义千问',
  'profile.aiVendor.custom': '自定义兼容接口',

  // 弹窗里那一格的标题（跨 IPC 的 key 与 value 不动，只翻给人看的这一列）
  'profile.field.vendor': '厂商',
  'profile.field.provider': '服务商',
  'profile.field.model': '模型',
  'profile.field.ttsModel': '配音模型',
  'profile.field.resourceId': '资源编号',

  // 转写那一档
  'profile.asr.listLabel': '云端转写方案',
  'profile.asr.activity': '云端转写',
  'profile.asr.vendorHint':
    '决定这次转写的请求长什么样。换一家会把下面几格清空，不替你猜值（灰字只是举例）。讯飞是「上传换订单号、再轮询结果」的异步接口，要三样凭据（AppID / APIKey / APISecret），没有模型那一格。豆包与百炼的转写没接（它们只收公网可访问的音频地址，本机文件给不出这样的地址），豆包的配音在配音那一档。',
  'profile.asr.baseHint':
    '填到域名根就行，后面的路径按上面的「厂商」接；照对方文档粘完整端点也认，打的就是你填的这一条。留空时按 OpenAI 的官方地址发——只有 OpenAI 兼容那一档能这么省，换成 MiniMax 时空着多半就是 404/401。',
  'profile.asr.baseHintIflytek':
    '填到域名根就行，后面的 /v2/upload 与 /v2/getResult 由应用接上；照对方文档粘完整端点也认，打的就是你填的这一条。这一格不能留空：留空时应用不会拿别家的地址替它发，云端转写直接不可用。',
  'profile.asr.appIdHint':
    '讯飞开放平台那个应用的 APPID（形如 12345678）。它不是密钥，按明文存。要和下面两把属于同一个应用，串着用得到的是一句 100009「签名校验不通过」。',
  'profile.asr.apiKeyHintIflytek':
    '讯飞控制台里那把 APIKey（在请求参数里叫 accessKeyId）。三样凭据填串了，得到的都是同一句签名不通过。',
  'profile.asr.secretHintNew':
    '填一把，跟着「保存」一起存进这一条；不填＝这条没有 APISecret，讯飞的转写跑不起来',
  'profile.asr.secretHintEdit': '这一套还没有 APISecret：填一把，点「保存」才存进来',
  'profile.asr.secretHint':
    '讯飞控制台里那把 APISecret，只用来算这一趟请求的签名，一个字节都不发出去（所以和 API Key 一样加密存）。少了它对方回 100009「签名校验不通过」。',
  'profile.asr.modelHint':
    '转写接口要的模型名，各家以对方文档为准（OpenAI 兼容形如 whisper-1，MiniMax 是 asr-1.0）；留空按这一家的默认档发。建好后列表那一行显示的就是它。',
  'profile.asr.introNew':
    '建一条云端转写方案：先选厂商，再按对方文档填接口地址、Key 和模型（选厂商会把这几格清空，不替你猜值）。这里点「保存」当场写盘，右下角那颗「保存设置」与弹窗无关。',
  'profile.asr.emptyHint':
    '一条都还没有：点下面「新建API接入」，选好厂商、填好接口地址和 Key，点弹窗里的「保存」。第一条落盘就是当前使用的那一套。',
  'profile.asr.credSummary': '厂商、地址、模型（讯飞那一档是 AppID）',
  'profile.asr.panelNote':
    '弹窗里的「保存」当场写盘，「删除」也是当场、撤不回来；右下角那颗「保存设置」只管上面的模式与语言。',

  // 校对那一档
  'profile.ai.listLabel': '云端校对方案',
  'profile.ai.activity': 'AI 校对',
  'profile.ai.providerHint': '选一家会自动填入下面的接口地址和默认模型，改动了还能自己改回去',
  'profile.ai.baseHint': 'OpenAI / DeepSeek / 通义千问兼容地址；列表那一行显示的域名就是它',
  'profile.ai.modelHint': '校对走的对话模型；列表那一行显示的就是它',
  'profile.ai.introNew':
    '填这四格建一条 AI 校对方案：这里点「保存」当场写盘。这一页没有别的保存按钮，右下角那颗在这档不会出现。',
  'profile.ai.emptyHint':
    '一条都还没有：点下面「新建API接入」，填好服务商、接口地址、Key 和模型，点弹窗里的「保存」。第一条落盘就是当前使用的那一套。',
  'profile.ai.credSummary': '服务商、地址、模型',
  'profile.ai.panelNote':
    '弹窗里的「保存」当场写盘，「删除」也是当场、撤不回来；这一档的服务商、地址、Key、模型都住在弹窗里，所以这一页不设「保存设置」——没有面板字段可存。',

  // 配音那一档
  'profile.tts.listLabel': '云端配音方案',
  'profile.tts.activity': '云端配音',
  'profile.tts.vendorHint':
    '决定这次配音的请求长什么样。换一家会把下面几格（接口地址、API Key、配音模型，豆包还多一格资源编号）清空，不替你猜值——灰字只是举例。',
  'profile.tts.baseHint':
    '填到域名根为止就行，不用带版本号：后面的路径按上面的「厂商」接；照对方文档粘整条端点也认，此时打的就是你填的这一条。留空＝沿用「校对配置」的地址，只有 OpenAI 兼容那一档能这么省。声音复刻走的是另一条端点，配音页那一块可以单独指定地址。',
  'profile.tts.modelHintRequired':
    '这一家音频接口的模型 id，和校对模型是两回事（填校对模型会得到一句「模型不存在」）。各家型号以对方文档为准（MiniMax 形如 speech-2.8-hd，百炼形如 cosyvoice-v3-flash）。留空时配音不会启动。',
  'profile.tts.modelHintVolc':
    '豆包只有「声音复刻」的音色才需要模型名，用系统音色时留空即可（填了反而可能被回一句 InvalidModel）。复刻音色形如 seed-tts-2.0-standard。',
  'profile.tts.resourceIdHint':
    '豆包用它选「哪一版配音服务」，得和配音页那个音色同一版才对得上。留空按 {resourceId} 发；系统音色配 seed-tts-2.0，复刻音色配 seed-icl-2.0。',
  'profile.tts.introNew':
    '建一条云端配音方案：先选厂商，再按对方文档填接口地址、Key 和配音模型（选厂商会把这几格清空，不替你猜值；豆包多一格资源编号）。这里点「保存」当场写盘，右下角那颗「保存设置」与弹窗无关。',
  'profile.tts.emptyHint':
    '一条都还没有：点下面「新建API接入」，选好厂商、填好接口地址和 Key，点弹窗里的「保存」。第一条落盘就是当前使用的那一套。',
  'profile.tts.credSummary': '厂商、地址、配音模型（豆包还有资源编号）',
  'profile.tts.panelNote':
    '弹窗里的「保存」当场写盘，「删除」也是当场、撤不回来；右下角那颗「保存设置」只管上面的配音引擎。',
  'profile.tts.keyHintNew':
    '填一把，跟着「保存」一起存进这一条；不填＝配音沿用「校对配置」里那把 Key',
  'profile.tts.keyHintEdit': '留空＝沿用「校对配置」里已保存的那把 Key；填一把只给这一套用',

  // 三档共用那几句（源表里本来就指向同一份 const）
  'profile.keyHint.new': '填一把，跟着「保存」一起存进这一条；不填＝这条不带密钥',
  'profile.keyHint.edit': '这一套还没有 Key：填一把，点「保存」才存进来',
  'profile.intro.edit': '只改这一套的凭据，点「保存」当场写盘，别的那几套不动。',
  'profile.row.hostEmpty': '接口地址未填',

  // 复刻音色那一块面板念的几句（名字规矩与音频要求都是原厂口径）
  'profile.clone.nameLabelId': '新音色 ID',
  'profile.clone.nameLabelPrefix': '新音色名前缀',
  'profile.clone.minimax.nameRule':
    '8–256 个字符，字母开头、字母或数字结尾，只用字母/数字/-/_，且不能与已有音色重名',
  'profile.clone.minimax.audioRule':
    'mp3 / m4a / wav，10 秒–5 分钟，≤20MB，一段连续清楚的朗读（无背景音乐、噪声或别人的声音）',
  'profile.clone.dashscope.nameRule':
    '只用数字和字母、不超过 10 个字符；建好的完整音色名由对方拼（模型-前缀-唯一标识）',
  'profile.clone.dashscope.audioRule':
    'wav / mp3 / m4a，10–20 秒（最长 60 秒），采样率 ≥16kHz，原文件 ≤7.5MB（对方那 10MB 限的是编码后）',

  // 方案列表那一栏
  'profile.list.loadFailed':
    '方案列表这次没读出来——磁盘上已有的方案不会因此消失。新建、编辑、删除也先别用：关掉设置窗口重开一次。',
  'profile.row.current': '当前使用',
  'profile.row.editing': '编辑中',
  'profile.row.edit': '编辑',
  'profile.row.remove': '删除',
  'profile.newEntry': '新建API接入',
  'profile.limitHint': '最多 {max} 套，要再建一套先删掉一条',
  'profile.noCurrentHint':
    '这几套里没有「当前使用」的那一条，{activity}会被拦下：进那一行的「编辑」勾上再保存。',
  'profile.confirm.ask': '删掉「{name}」？',
  'profile.confirm.sweep': '这一套的{credentials}一起没掉，撤不回来。',
  'profile.confirm.andApiKey': '、API Key',
  'profile.confirm.tail.lastCurrent':
    '它是最后一条，也是「当前使用」那条——删掉后这一档一条方案都没有，{activity}会被拦下',
  'profile.confirm.tail.current':
    '它是「当前使用」那条——删掉后这几套里没有正在使用的方案，{activity}会被拦下',
  'profile.confirm.tail.last': '这是最后一条，删掉后这一档一条方案都没有',

  // 方案弹窗
  'profile.cancel': '取消',
  'profile.close': '关闭',
  'profile.save': '保存',
  'profile.saving': '保存中…',
  'profile.dialog.editEntry': '编辑API接入',
  'profile.dialog.typedHintNew': '这一套还没建出来，磁盘上没有可替换的 Key——这把跟着新建一起存',
  'profile.dialog.checkNew': '建好就设为当前使用',
  'profile.dialog.checkHint.newOn':
    '建出来就接管{activity}，原来那条被顶掉——下一次{activity}按这套走',
  'profile.dialog.checkHint.newOff': '不勾＝还是原来那条在跑，这套先建着',
  'profile.dialog.checkHint.editOn':
    '{activity}按这一套走。取消勾选再保存，这一档会暂时没有当前使用的方案',
  'profile.dialog.checkHint.editOff': '勾上再保存，{activity}才按这一套走',

  // 方案切换下拉，以及它成没成那几句
  'profile.switch.label': '{noun}方案',
  // 这两条是给**显示**用的：磁盘上存的是「默认」与「方案 N」（settingsService 那句注释把
  // 翻译这一层交给渲染层），中文值与磁盘上那两个字逐字相同，所以只有英文界面会变。
  'profile.default.name': '默认',
  'profile.generated.name': '方案 {n}',
  'profile.switch.none': '没有当前使用的方案',
  'profile.switch.unconfirmed': '这次切换没能确认。重开这一页，再看用的是哪一套',
  'profile.switch.gone': '这条方案已经不在列表里了，重开这一页再看一次',
  'profile.switch.done': '已把「{name}」设为当前使用的{noun}配置，下一次{noun}就按这套干活',

  // 密钥输入格（三档共用）
  'apiKey.status.encrypted': '已加密保存在本机 · 留空表示不修改',
  'apiKey.status.plaintext': '已保存在本机，但这条是明文 · 留空表示不修改',
  'apiKey.status.unreadable':
    '这台机器读不出已保存的那把 Key（可能换过电脑，或系统密钥库被清过），重新填写并保存即可',
  'apiKey.placeholder.saved': '已保存 · 留空不修改',
  'apiKey.hint.willClear': '将在点「{save}」后清除已保存的 Key',
  'apiKey.hint.willReplace': '点「{save}」后替换已保存的 Key',
  'apiKey.clearSaved': '清除已保存的 Key',
  'apiKey.plaintextWarn': '这台机器用不了系统密钥库，这把 Key 只能以明文存在配置文件里',

  // 按需组件那一栏
  'components.phase.download': '下载中',
  'components.phase.extract': '解压中',
  'components.phase.verify': '校验中',
  'components.action.install': '下载',
  'components.action.update': '更新',
  'components.action.repair': '重新下载',
  'components.group.asr': '本地转写用',
  'components.group.tts': '字幕配音用',
  'components.state.noRelease': '这个版本没有发布对应的下载包',
  'components.state.notInstalled': '未安装，下载约 {size}',
  'components.state.notInstalledShort': '未安装',
  'components.state.untracked': '已在组件目录里（无版本记录），占用 {size}',
  'components.state.unchecked': 'v{version}，占用 {size}（还没和清单对过）',
  'components.state.noPackage': 'v{version}，占用 {size}（清单里没有它的下载包）',
  'components.state.upToDate': 'v{version}，占用 {size}，已是本版可用的最新',
  'components.state.behind': 'v{version}，占用 {size}；本版认的是 v{remoteVersion}',
  'components.state.readFailed': '组件状态读不出来',
  'components.state.loading': '读取中...',
  'components.title': '按需组件',
  'components.total': '合计占用 {size}',
  'components.btn.working': '处理中...',
  'components.btn.updateTo': '到 v{version}',
  'components.btn.canceling': '取消中...',
  'components.btn.cancelDownload': '取消下载',
  'components.btn.removing': '删除中...',
  'components.btn.remove': '删除',
  'components.btn.checking': '检查中...',
  'components.btn.check': '检查清单',
  'components.btn.stopping': '停止中...',
  'components.btn.stopTts': '停止本地配音引擎',
  'components.btn.stopAsr': '停止本地转写引擎',
  'components.btn.restarting': '重启中...',
  'components.btn.restartAsr': '重启本地转写引擎',
  'components.unknownReason': '未知原因',
  'components.action.openPrivacy': '打开隐私设置',
  'components.intro':
    '下面这些组件不随安装包分发，缺哪个下哪个：引擎取我们仓库的 Release 资产，模型取 HuggingFace 上游仓库里钉死的那个提交。两条都按文件指纹校验过才会替换现有组件，中途失败或取消都不会留下半份。这里的「删除」只清应用自己下载的副本；本地转写引擎早先自己拉过一份模型缓存，那份要在「清空本机数据」里整体清。',
  'components.busyNote':
    '（有一批字幕配音正在逐段合成，等它跑完或先取消这一批，才能动组件）',
  'components.toast.listUnreadable': '按需组件状态读不出来：{reason}',
  'components.toast.checkFailed': '检查清单失败：{reason}',
  'components.toast.checked': '已和组件清单对过版本',
  'components.toast.installed': '组件已装上，可以直接用了',
  'components.toast.installFailed': '下载组件失败：{reason}',
  'components.toast.notDownloading': '这个组件现在没有在下载',
  'components.toast.removed': '已删除，磁盘空间已释放',
  'components.toast.removeFailed': '删除组件失败：{reason}',
  'components.toast.ttsStopped': '本地配音引擎已停止',
  'components.toast.ttsIdle': '本地配音引擎本来就没在跑',
  'components.toast.ttsStopFailed': '停止本地配音引擎失败',
  'components.toast.ttsStopError': '停止本地配音引擎失败：{reason}',
  'components.toast.asrStopped': '本地转写引擎已停止',
  'components.toast.asrIdle': '本地转写引擎本来就没在跑',
  'components.toast.asrStopFailed': '停止本地转写引擎失败',
  'components.toast.asrStopError': '停止本地转写引擎失败：{reason}',
  'components.toast.asrRestarted': '本地转写引擎已重启，可以直接开始转写',
  'components.toast.asrRestartFailed': '本地转写引擎重启失败，请稍后再试',
  'components.toast.asrRestartError': '本地转写引擎重启失败：{reason}',

  // 本机数据与缓存那一栏
  'localData.group.cache': '可以直接清，下次用到会自己长回来',
  'localData.group.component': '删了要重新下载',
  'localData.group.personal': '删了找不回来',
  'localData.size.unreadable': '体积读不出来',
  'localData.size.count': '{size} · {count} 项',
  'localData.size.warn': '有些项的体积没读出来：{error}',
  'localData.unknownReason': '未知原因',
  'localData.title': '本机数据与缓存',
  'localData.openDir': '打开数据目录',
  'localData.btn.counting': '统计中...',
  'localData.btn.clear': '清空本机数据…',
  'localData.btn.clearing': '清理中...',
  'localData.btn.confirm': '清空选中的 {count} 项',
  'localData.btn.cancel': '取消',
  'localData.btn.close': '关闭',
  'localData.dialogTitle': '清空本机数据与缓存',
  'localData.selected': '已选 {count} 项，约 {size}',
  'localData.freed': '已释放 {size}',
  'localData.result.nothing': '没有腾出空间（勾的那些项本来就没什么占用）',
  'localData.result.cleared': '清掉了：{items}',
  // 枚举分隔符：中文用顿号，英文没有对应的东西，拼句子时由调用点取这一格
  'localData.result.join': '、',
  'localData.result.failedLine': '{name}：{error}',
  'localData.intro':
    '这里列的是应用在这台电脑上留下的东西：日志、片段缓存、临时媒体，以及按需下载的组件、历史记录和设置（含 API Key）。点开看每一项占多少、勾哪些删哪些——默认只勾那些删了会自己长回来的派生物。设置没能解析时，原件会以 settings.json.corrupt-时间戳 的名字留在同一层，可以从那份文件里找回',
  'localData.toast.inventoryFailed': '本机数据清单读不出来：{reason}',
  'localData.toast.failedCount': '{count} 项没能清掉，原因列在弹窗里',
  'localData.toast.clearFailed': '清理失败：{reason}',

  // 本地配音引擎：档位名、缺件时那几句出路
  'ttsEngine.vits.label': 'VITS（体积小，音色支持少）',
  'ttsEngine.kokoro.label': 'Kokoro（体积大，音色支持多）',
  'ttsEngine.kokoro.caveat':
    'Kokoro 的英文按词表念：词表里没有的词（品牌名、缩写、部分复数形式）会被跳过，不出声也不报错。整段配音前先在页面里试听一句。',
  'ttsEngine.tag.modelMissing': '（模型还没下载）',
  'ttsEngine.tag.noPackage': '（本版没有下载包）',
  'ttsEngine.missingModel.download':
    '「{label}」的模型还没下载——去「设置 → 关于与更新 → 按需组件」，在那一行点下载。',
  'ttsEngine.missingModel.noPackage':
    '「{label}」这一版没有应用内下载包——把本地模型换回 {default}，或改用云端档。',
  'ttsEngine.missingBinary.noPackage':
    '这台机器上还没有引擎二进制，而这一版没有它的下载包——要现在就配音，请改用「云端接口」那一档。',
  'ttsEngine.missingBinary.download':
    '这台机器上还没有引擎二进制，配音跑不起来——去「设置 → 关于与更新 → 按需组件」的「{row}」那一行下载。',
  'ttsEngine.missingBinary.check':
    '这台机器上还没有引擎二进制，配音跑不起来——去「设置 → 关于与更新 → 按需组件」点「检查清单」，再看「{row}」那一行（本版有没有包，那一行会写明）。',
  'ttsEngine.binaryTag.noPackage': '这一版没有它的下载包，要现在就配音请用「云端接口」那一档',
  'ttsEngine.binaryTag.hasPackage': '这一版有它的下载包',
  'ttsEngine.binaryTag.unknown': '本版有没有它的下载包，点那一栏的「检查清单」才知道',
  'ttsEngine.voiceSid': '音色 {n}',
} as const satisfies Record<string, string>

export const settingsEn: Partial<Record<keyof typeof settingsZh, string>> = {
  'profile.noun.asr': 'transcription',
  'profile.noun.ai': 'proofreading',
  'profile.noun.tts': 'voice',

  'profile.vendor.openai': 'OpenAI-compatible',
  'profile.vendor.iflytek': 'iFlytek (audio file transcription)',
  'profile.vendor.dashscope': 'Alibaba Cloud Model Studio (CosyVoice)',
  'profile.vendor.volc': 'Doubao (Volcano Engine)',
  'profile.aiVendor.qwen': 'Qwen',
  'profile.aiVendor.custom': 'Custom compatible endpoint',

  'profile.field.vendor': 'Vendor',
  'profile.field.provider': 'Provider',
  'profile.field.model': 'Model',
  'profile.field.ttsModel': 'Voice model',
  'profile.field.resourceId': 'Resource ID',

  'profile.asr.listLabel': 'Cloud transcription profiles',
  'profile.asr.activity': 'cloud transcription',
  'profile.asr.vendorHint':
    'This decides what the transcription request looks like. Switching vendor clears the fields below instead of guessing values for you (the grey text only shows a shape). iFlytek is async: upload to get an order id, then poll for the result. It needs all three credentials (AppID / APIKey / APISecret) and has no model field. Doubao and Model Studio transcription are not wired up here — they only accept a publicly reachable audio URL, which a local file cannot provide. Doubao voice is on the voice tab.',
  'profile.asr.baseHint':
    "The domain root is enough; the app appends the path for the vendor above. Pasting a full endpoint from the vendor's docs works too — that exact URL is what gets called. Left empty, the request goes to OpenAI's official address. Only the OpenAI-compatible tier can skip this; leaving it empty on MiniMax usually means 404/401.",
  'profile.asr.baseHintIflytek':
    "The domain root is enough; the app appends /v2/upload and /v2/getResult. Pasting a full endpoint from the vendor's docs works too — that exact URL is what gets called. This field cannot be left empty: the app will not borrow another vendor's address for it, so cloud transcription is simply unavailable.",
  'profile.asr.appIdHint':
    'The APPID of that app on the iFlytek open platform (shaped like 12345678). It is not a secret, so it is stored in plain text. It has to belong to the same app as the two keys below; mixing them gives error 100009 "signature check failed".',
  'profile.asr.apiKeyHintIflytek':
    'The APIKey from the iFlytek console (called accessKeyId in the request parameters). Mix up any of the three credentials and you get the same signature-rejected error.',
  'profile.asr.secretHintNew':
    'Enter one and it is stored with this profile when you press Save. Left empty this profile has no APISecret, and iFlytek transcription will not run.',
  'profile.asr.secretHintEdit': 'This profile has no APISecret yet: enter one and press Save to store it.',
  'profile.asr.secretHint':
    'The APISecret from the iFlytek console. It is only used to sign this request — not one byte of it is sent, which is why it is stored encrypted like the API Key. Without it the vendor answers 100009 "signature check failed".',
  'profile.asr.modelHint':
    "The model name the transcription endpoint expects; take it from each vendor's docs (OpenAI-compatible uses something like whisper-1, MiniMax uses asr-1.0). Left empty, the vendor's default tier is used. Once created, this is what the list row shows.",
  'profile.asr.introNew':
    'Create a cloud transcription profile: pick a vendor, then fill in the endpoint, key and model from its docs (picking a vendor clears these fields rather than guessing). Save here writes to disk immediately; the Save settings button at the bottom right has nothing to do with this dialog.',
  'profile.asr.emptyHint':
    'None yet: press "New API connection" below, pick a vendor, fill in the endpoint and key, then press Save in the dialog. The first profile you store becomes the one in use.',
  'profile.asr.credSummary': 'vendor, endpoint and model (AppID on the iFlytek tier)',
  'profile.asr.panelNote':
    'Save in the dialog writes to disk on the spot, and so does Delete — there is no undo. The Save settings button at the bottom right only covers mode and language above.',

  'profile.ai.listLabel': 'Cloud proofreading profiles',
  'profile.ai.activity': 'AI proofreading',
  'profile.ai.providerHint':
    'Picking one fills in the endpoint and default model below; you can still change them afterwards',
  'profile.ai.baseHint':
    'An OpenAI / DeepSeek / Qwen-compatible address; the domain shown on the list row comes from here',
  'profile.ai.modelHint': 'The chat model proofreading runs on; this is what the list row shows',
  'profile.ai.introNew':
    'Fill these four fields to create an AI proofreading profile. Save here writes to disk immediately. Nothing else on this page saves, and the bottom-right button does not appear for this tab.',
  'profile.ai.emptyHint':
    'None yet: press "New API connection" below, fill in provider, endpoint, key and model, then press Save in the dialog. The first profile you store becomes the one in use.',
  'profile.ai.credSummary': 'provider, endpoint and model',
  'profile.ai.panelNote':
    'Save in the dialog writes to disk on the spot, and so does Delete — there is no undo. Provider, endpoint, key and model all live in the dialog for this tab, so this page has no Save settings button: there are no panel fields left to store.',

  'profile.tts.listLabel': 'Cloud voice profiles',
  'profile.tts.activity': 'cloud voice',
  'profile.tts.vendorHint':
    'This decides what the voice request looks like. Switching vendor clears the fields below (endpoint, API key, voice model, plus Resource ID on Doubao) instead of guessing values for you — the grey text only shows a shape.',
  'profile.tts.baseHint':
    'The domain root is enough, no version segment: the app appends the path for the vendor above. Pasting a whole endpoint from the vendor docs works too — that exact URL is what gets called. Left empty, the address from the proofreading tab is reused, and only the OpenAI-compatible tier can do that. Voice cloning uses a different endpoint, and the voice page lets you set its address separately.',
  'profile.tts.modelHintRequired':
    "The model id this vendor's audio endpoint expects. It is not the proofreading model (sending that gets you \"model does not exist\"). Take the name from each vendor's docs (MiniMax looks like speech-2.8-hd, Model Studio like cosyvoice-v3-flash). Left empty, voice output will not start.",
  'profile.tts.modelHintVolc':
    'Doubao only needs a model name for cloned voices — leave it empty for system voices (filling it in can get you an InvalidModel error). Cloned voices look like seed-tts-2.0-standard.',
  'profile.tts.resourceIdHint':
    'Doubao uses this to pick which version of the voice service to call, and it has to match the voice on the voice page. Left empty, the request uses {resourceId}. System voices go with seed-tts-2.0, cloned voices with seed-icl-2.0.',
  'profile.tts.introNew':
    'Create a cloud voice profile: pick a vendor, then fill in the endpoint, key and voice model from its docs (picking a vendor clears these fields rather than guessing; Doubao adds a Resource ID field). Save here writes to disk immediately; the Save settings button at the bottom right has nothing to do with this dialog.',
  'profile.tts.emptyHint':
    'None yet: press "New API connection" below, pick a vendor, fill in the endpoint and key, then press Save in the dialog. The first profile you store becomes the one in use.',
  'profile.tts.credSummary': 'vendor, endpoint and voice model (plus Resource ID on Doubao)',
  'profile.tts.panelNote':
    'Save in the dialog writes to disk on the spot, and so does Delete — there is no undo. The Save settings button at the bottom right only covers the voice engine above.',
  'profile.tts.keyHintNew':
    'Enter one and it is stored with this profile when you press Save. Left empty, voice reuses the key saved in the proofreading tab.',
  'profile.tts.keyHintEdit':
    'Left empty, voice reuses the key already saved in the proofreading tab; enter one to give it to this profile only.',

  'profile.keyHint.new':
    'Enter one and it is stored with this profile when you press Save. Left empty, this profile carries no key.',
  'profile.keyHint.edit': 'This profile has no key yet: enter one and press Save to store it.',
  'profile.intro.edit':
    'Changes the credentials of this profile only. Save writes to disk immediately; the other profiles are untouched.',
  'profile.row.hostEmpty': 'No endpoint set',

  'profile.clone.nameLabelId': 'New voice ID',
  'profile.clone.nameLabelPrefix': 'New voice name prefix',
  'profile.clone.minimax.nameRule':
    '8–256 characters, starting with a letter and ending with a letter or digit, letters/digits/-/_ only, and it must not clash with a voice you already have',
  'profile.clone.minimax.audioRule':
    'mp3 / m4a / wav, 10 seconds–5 minutes, up to 20MB, one continuous clear read-through (no background music, noise or another speaker)',
  'profile.clone.dashscope.nameRule':
    'Digits and letters only, no more than 10 characters; the vendor assembles the full voice name (model-prefix-unique id)',
  'profile.clone.dashscope.audioRule':
    'wav / mp3 / m4a, 10–20 seconds (60 seconds maximum), sample rate 16kHz or higher, source file up to 7.5MB (their 10MB limit applies after encoding)',

  'profile.list.loadFailed':
    'The profile list could not be read this time. Profiles already on disk are not affected. Do not create, edit or delete yet: close the settings window and open it again.',
  'profile.row.current': 'In use',
  'profile.row.editing': 'Editing',
  'profile.row.edit': 'Edit',
  'profile.row.remove': 'Delete',
  'profile.newEntry': 'New API connection',
  'profile.limitHint': 'Up to {max} profiles. Delete one before you add another.',
  'profile.noCurrentHint':
    'None of these profiles is marked as the one in use, so {activity} will be blocked: open Edit on a row, tick it there, then save.',
  'profile.confirm.ask': 'Delete "{name}"?',
  'profile.confirm.sweep': 'Its {credentials} go with it, and this cannot be undone.',
  'profile.confirm.andApiKey': ', the API key',
  'profile.confirm.tail.lastCurrent':
    'It is your only profile and the one in use, so this tab ends up with none and {activity} will be blocked.',
  'profile.confirm.tail.current':
    'It is the one in use, so afterwards none of these profiles is in use and {activity} will be blocked.',
  'profile.confirm.tail.last': 'It is your only profile, so this tab ends up with none.',

  'profile.cancel': 'Cancel',
  'profile.close': 'Close',
  'profile.save': 'Save',
  'profile.saving': 'Saving…',
  'profile.dialog.editEntry': 'Edit API connection',
  'profile.dialog.typedHintNew':
    'This profile does not exist yet, so there is no stored key to replace — this one is saved with the new profile',
  'profile.dialog.checkNew': 'Set as the one in use once created',
  'profile.dialog.checkHint.newOn':
    'Creating it takes over {activity}: the previous profile steps aside, and the next {activity} runs on this one.',
  'profile.dialog.checkHint.newOff':
    'Left unticked, the current profile keeps running and this one is only stored for later.',
  'profile.dialog.checkHint.editOn':
    '{activity} runs on this profile. Untick it and save, and this tab temporarily has no profile in use.',
  'profile.dialog.checkHint.editOff':
    'Tick it and save, and {activity} will run on this profile.',

  'profile.switch.label': 'Current {noun} profile',
  'profile.default.name': 'Default',
  'profile.generated.name': 'Profile {n}',
  'profile.switch.none': 'No profile in use',
  'profile.switch.unconfirmed':
    'This switch could not be confirmed. Reopen the page and check which profile is in use.',
  'profile.switch.gone': 'That profile is no longer in the list. Reopen the page and look again.',
  'profile.switch.done':
    '"{name}" is now the {noun} profile in use. The next {noun} run will use it.',

  'apiKey.status.encrypted': 'Stored encrypted on this device · leave empty to keep it',
  'apiKey.status.plaintext':
    'Stored on this device, but this one is plain text · leave empty to keep it',
  'apiKey.status.unreadable':
    'This device cannot read the stored key (the machine changed, or the system keychain was cleared). Enter it again and save.',
  'apiKey.placeholder.saved': 'Saved · leave empty to keep it',
  'apiKey.hint.willClear': 'Pressing "{save}" clears the stored key',
  'apiKey.hint.willReplace': 'Pressing "{save}" replaces the stored key',
  'apiKey.clearSaved': 'Clear stored key',
  'apiKey.plaintextWarn':
    'The system keychain is not available on this device, so this key can only be stored as plain text in the settings file',

  'components.phase.download': 'Downloading',
  'components.phase.extract': 'Extracting',
  'components.phase.verify': 'Verifying',
  'components.action.install': 'Download',
  'components.action.update': 'Update',
  'components.action.repair': 'Download again',
  'components.group.asr': 'For local transcription',
  'components.group.tts': 'For subtitle voice',
  'components.state.noRelease': 'This version has no matching download published',
  'components.state.notInstalled': 'Not installed, about {size} to download',
  'components.state.notInstalledShort': 'Not installed',
  'components.state.untracked': 'In the component folder (no version recorded), {size} used',
  'components.state.unchecked': 'v{version}, {size} used (not compared against the manifest yet)',
  'components.state.noPackage': 'v{version}, {size} used (the manifest has no package for it)',
  'components.state.upToDate': 'v{version}, {size} used, already the newest this build can use',
  'components.state.behind': 'v{version}, {size} used; this build expects v{remoteVersion}',
  'components.state.readFailed': 'Component status could not be read',
  'components.state.loading': 'Reading...',
  'components.title': 'Optional components',
  'components.total': '{size} used in total',
  'components.btn.working': 'Working...',
  'components.btn.updateTo': 'to v{version}',
  'components.btn.canceling': 'Cancelling...',
  'components.btn.cancelDownload': 'Cancel download',
  'components.btn.removing': 'Deleting...',
  'components.btn.remove': 'Delete',
  'components.btn.checking': 'Checking...',
  'components.btn.check': 'Check manifest',
  'components.btn.stopping': 'Stopping...',
  'components.btn.stopTts': 'Stop local voice engine',
  'components.btn.stopAsr': 'Stop local transcription engine',
  'components.btn.restarting': 'Restarting...',
  'components.btn.restartAsr': 'Restart local transcription engine',
  'components.unknownReason': 'unknown reason',
  'components.action.openPrivacy': 'Open privacy settings',
  'components.intro':
    "These components are not shipped inside the installer; each one downloads when you need it. The engine comes from our repository's Release assets, the models from a pinned commit in their upstream HuggingFace repositories. Both are checked against a file fingerprint before an existing component is replaced, so a failure or a cancel part way through leaves nothing half-written. Delete here only removes the copy this app downloaded itself; the local transcription engine pulled its own model cache earlier, and that one is cleared under \"Clear local data\".",
  'components.busyNote':
    '(A batch of subtitle voice is synthesizing right now. Let it finish, or cancel that batch, before touching the components.)',
  'components.toast.listUnreadable': 'Could not read the component status: {reason}',
  'components.toast.checkFailed': 'Checking the manifest failed: {reason}',
  'components.toast.checked': 'Component versions compared against the manifest',
  'components.toast.installed': 'Component installed and ready to use',
  'components.toast.installFailed': 'Downloading the component failed: {reason}',
  'components.toast.notDownloading': 'That component is not downloading right now',
  'components.toast.removed': 'Deleted, disk space released',
  'components.toast.removeFailed': 'Deleting the component failed: {reason}',
  'components.toast.ttsStopped': 'Local voice engine stopped',
  'components.toast.ttsIdle': 'The local voice engine was not running',
  'components.toast.ttsStopFailed': 'Could not stop the local voice engine',
  'components.toast.ttsStopError': 'Could not stop the local voice engine: {reason}',
  'components.toast.asrStopped': 'Local transcription engine stopped',
  'components.toast.asrIdle': 'The local transcription engine was not running',
  'components.toast.asrStopFailed': 'Could not stop the local transcription engine',
  'components.toast.asrStopError': 'Could not stop the local transcription engine: {reason}',
  'components.toast.asrRestarted': 'Local transcription engine restarted, ready to transcribe',
  'components.toast.asrRestartFailed':
    'The local transcription engine failed to restart, try again later',
  'components.toast.asrRestartError': 'The local transcription engine failed to restart: {reason}',

  'localData.group.cache': 'Safe to clear — these grow back the next time they are needed',
  'localData.group.component': 'Deleting these means downloading them again',
  'localData.group.personal': 'Deleting these cannot be undone',
  'localData.size.unreadable': 'Size unknown',
  'localData.size.count': '{size} · {count} entries',
  'localData.size.warn': 'Some sizes could not be read: {error}',
  'localData.unknownReason': 'unknown reason',
  'localData.title': 'Local data and caches',
  'localData.openDir': 'Open data folder',
  'localData.btn.counting': 'Counting...',
  'localData.btn.clear': 'Clear local data…',
  'localData.btn.clearing': 'Clearing...',
  'localData.btn.confirm': 'Clear the {count} selected',
  'localData.btn.cancel': 'Cancel',
  'localData.btn.close': 'Close',
  'localData.dialogTitle': 'Clear local data and caches',
  'localData.selected': '{count} selected, about {size}',
  'localData.freed': '{size} released',
  'localData.result.nothing':
    'Nothing was freed (what you selected took up hardly any space)',
  'localData.result.cleared': 'Cleared: {items}',
  'localData.result.join': ', ',
  'localData.result.failedLine': '{name}: {error}',
  'localData.intro':
    'This lists what the app has left on this computer: logs, clip caches and temporary media, plus downloaded optional components, history and settings (including API keys). Open it to see how much each one takes and choose what goes. Only derived data that grows back is ticked by default. When the settings file cannot be parsed, the original is kept next to it under the name settings.json.corrupt-timestamp, and you can recover it from there.',
  'localData.toast.inventoryFailed': 'Could not read the local data inventory: {reason}',
  'localData.toast.failedCount':
    '{count} entries could not be cleared; the reasons are listed in the dialog',
  'localData.toast.clearFailed': 'Cleaning failed: {reason}',

  'ttsEngine.vits.label': 'VITS (small download, fewer voices)',
  'ttsEngine.kokoro.label': 'Kokoro (large download, more voices)',
  'ttsEngine.kokoro.caveat':
    "Kokoro reads English against a word list. Words that are not in it (brand names, abbreviations, some plurals) are skipped — no sound and no error. Preview a single line on the page before you voice a whole run.",
  'ttsEngine.tag.modelMissing': '(model not downloaded yet)',
  'ttsEngine.tag.noPackage': '(no package in this build)',
  'ttsEngine.missingModel.download':
    'The model for "{label}" is not downloaded yet — go to Settings → About and updates → Optional components and press Download on that row.',
  'ttsEngine.missingModel.noPackage':
    'This build has no in-app package for "{label}" — switch the local model back to {default}, or use the cloud tab.',
  'ttsEngine.missingBinary.noPackage':
    'The engine binary is not on this machine and this build has no package for it — to do voice work now, switch to the cloud endpoint tab.',
  'ttsEngine.missingBinary.download':
    'The engine binary is not on this machine, so voice output cannot run — download it from the "{row}" row under Settings → About and updates → Optional components.',
  'ttsEngine.missingBinary.check':
    'The engine binary is not on this machine, so voice output cannot run — press Check manifest under Settings → About and updates → Optional components, then look at the "{row}" row (it says whether this build has a package).',
  'ttsEngine.binaryTag.noPackage':
    'this build has no package for it — use the cloud endpoint tab to do voice work now',
  'ttsEngine.binaryTag.hasPackage': 'this build has a package for it',
  'ttsEngine.binaryTag.unknown':
    'press Check manifest in that section to find out whether this build has a package',
  'ttsEngine.voiceSid': 'Voice {n}',
}
