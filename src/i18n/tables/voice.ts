/**
 * 字幕配音页：音色的选择、时长与时间轴、复刻弹窗、那几个 tab（#256 全局文案的分片之一）
 *
 * 这一片管的文件：
 * - `src/components/transcription/VoiceStudio.tsx`
 * - `src/components/transcription/VoiceCloneDialog.tsx`
 * - `src/components/transcription/StudioTabs.tsx`
 * - `src/stores/useVoiceStudioStore.ts`
 * - `src/utils/timelineEdit.ts`
 *
 * 四条口径，`src/i18n/zh.ts` 顶部与 `tests/i18n.test.ts` 钉着，动之前先看：
 * - 中文是底账、英文允许缺层：缺的那条界面退回中文，这是设计内的中间态，不是 bug。
 * - 英文值里不夹中文（原生语言名如 `settings.language.zh` 除外），且花括号占位符的集合必须与中文一致。
 * - 只有**界面会显示**的句子进这份账：日志句、CLI 的 stdout、送服务商的代码、用户的转写内容都不进。
 * - 键一律带 `voice. `前缀，一行一句；界面里拼出来的部分（数组、单位、数字）留在调用点，字典只收整句。
 * 这一片只放对象字面量，**不要 import 别的东西**：`core.ts` 会顺着 `zh.ts` 把这里一起打进主进程与 CLI 的包，而那两个构建环境没有 DOM（`tsconfig.electron.json` 的 lib 只有 ES2023），沾 React 或 `document` 就直接编译失败。
 */
export const voiceZh = {
  // StudioTabs：顶部 tab 条（转写两个入口 + 配音）与那颗清空按钮的悬停话术
  'voice.tabs.backToTranscript': '返回转写',
  'voice.tabs.backHome': '返回首页',
  'voice.tabs.clearDraftBtn': '清空文稿',
  'voice.tabs.localFile': '本地文件',
  'voice.tabs.url': '音视频链接',
  'voice.tabs.voice': '字幕配音',
  'voice.tabs.clearRunning': '配音正在跑，先取消或等它跑完',
  'voice.tabs.clearFromTranscript': '「从转写带入」的稿子来自转写结果，这里清的是本页的输入框，不动那份稿',
  'voice.tabs.clearEmpty': '输入框已经是空的',
  'voice.tabs.clearDraftTip': '清空输入框里的文稿（已经配好的那条轨不动）',

  // 两处以上共用的短按钮
  'voice.btn.close': '关闭',
  'voice.btn.cancel': '取消',
  'voice.btn.clear': '清空',
  'voice.btn.collapse': '收起',
  'voice.btn.gotIt': '知道了',
  'voice.btn.saving': '保存中…',
  'voice.btn.saveTrack': '保存配音轨',
  'voice.btn.testConfig': '去配音配置测连接',
  'voice.btn.preview': '试听第一句',
  'voice.btn.previewing': '试听合成中…',
  'voice.btn.start': '开始配音',
  'voice.btn.running': '配音进行中…',
  'voice.btn.startClone': '开始复刻',

  // VoiceStudio：结果卡里「比原时间轴长多少」那一格的措辞
  'voice.drift.underOneSecond': '差不到 1 秒',
  'voice.drift.by': '差 {time}',

  // RunningCard：合成进行中的那张卡
  'voice.run.badge': 'AI 配音中',
  'voice.run.localFirst': '正在让本机引擎念第一段…',
  'voice.run.cloudFirst': '正在发起第一批调用…',
  'voice.run.assembling': '正在把 {total} 段拼成一条音轨…',
  'voice.run.assembled': '配音轨已拼好',
  'voice.run.segmentFailed': '第 {index} 段失败：{note}',
  'voice.run.unknownReason': '未知原因',
  'voice.run.segmentSkipped': '第 {index} 段是空的，没合成',
  'voice.run.segmentReused': '第 {index} 段复用之前配好的音频，没调用接口',
  'voice.run.waitingLocal': '第 1 段还在本机引擎那边…',
  'voice.run.waitingApi': '第 1 段还在接口那边…',
  'voice.run.progress': '已合成 {index} / {total} 段',
  'voice.run.lateLocal': '拼接读的是已经落盘的片段，本机引擎这一轮已经用完了',
  'voice.run.lateCloud': '拼接读的是已经下载好的片段，不再调用接口',
  'voice.run.reading': '正在念：{text}',
  'voice.run.serialLocal': '逐段串行交给本机引擎，一段一次合成',
  'voice.run.serialCloud': '逐段串行调用配音接口，一段一次请求',
  'voice.run.tally': '成功 {done} · 失败 {failed} · 跳过 {skipped}',
  'voice.run.tallyReused': ' · 复用 {reused}',
  'voice.run.cancelRequested': '（已请求取消，正在收尾）',
  'voice.run.canceling': '正在取消…',
  'voice.run.cancelBtn': '取消配音',
  'voice.run.noteAssembling':
    '逐段那一步已经跑完，现在是本地 ffmpeg 在拼这一条轨：不再调接口、不再花钱，但也停不下来——拦下来等于把已经合成好的段白扔。所以这一步没有取消按钮，等它跑完轨照常给你。',
  'voice.run.noteDone': '配音轨已经拼好了，正在收尾。',
  'voice.run.noteLocal': '取消只拦后面的段落；正在念的那一段要等它跑完，这一段不花钱但省不下来。',
  'voice.run.noteCloud': '取消只拦后面的段落，正在飞的那一次请求已经发出去了，钱已经花掉。',

  // ResultCard：完成 / 失败那一张卡与它的账目
  'voice.result.trackLine': '配音轨 {duration} · {bytes}',
  'voice.result.noDuration': '（总时长没读到）',
  'voice.result.longer': '原时间轴到 {end}，这条比它长（{drift}）',
  'voice.result.notLonger': '原时间轴到 {end}，这条不比它长（{drift}）',
  'voice.result.plainTextNote': '纯文本连续朗读，按顺序首尾相接，没有字幕时间轴',
  'voice.result.axisMoved':
    '字幕时间轴在这条轨之后又改过：这条按 {original} 铺，现在的轴到 {now}（{drift}）。重跑一遍就按新轴铺，只有改过字的段才会重新调用接口',
  'voice.result.pushed': '{count} 段配音比字幕槽位长，已顺延到后面——这条轨和画面越到后面差得越多',
  'voice.result.estimated': '{count} 段解出来是空音频（一个采样都没有），落点按字幕槽位估算',
  'voice.result.successCount': '成功 {count} 段',
  'voice.result.reusedNote': '（复用 {reused} 段没调用接口，新配 {fresh} 段）',
  'voice.result.skippedNote': ' · 空段落跳过 {count} 段',
  'voice.result.canceledLocal': '（你取消了，后面的段没再念）',
  'voice.result.canceledCloud': '（你取消了，后面的段没调用）',
  'voice.result.failuresTitle': '{count} 段失败：',
  'voice.result.failureLine': '第 {index} 段：{error}',
  'voice.result.moreFailures': '还有 {count} 段，原因同上一类',
  'voice.result.scopeNote': '字幕与时间轴没有改动，这是一条独立的音轨。',
  'voice.result.emptyError': '一段都没合成成功，没有可以拼起来的音频。',
  'voice.result.rawLocal': '本机引擎回的原话：',
  'voice.result.rawApi': '接口回的原话：',
  'voice.result.scopeLocalFail':
    '本地这一档不看地址和 Key；引擎二进制、模型、音色编号三样里任何一样不对，都长这样。',
  'voice.result.scopeCloudFail':
    '厂商、地址、Key、模型这四样里任何一样不对都长这样；「{vendor}」还不收空音色——没填音色当场就拦下、不调接口，填了但这家不认这个音色也长这样。',
  'voice.result.scopeCloudFailOptional':
    '厂商、地址、Key、模型这四样里任何一样不对都长这样；音色是可选的，填了而这个模型不认，也是这一句。',
  'voice.result.noSaveNote': '不保存的话，清空或重开一批就把这一版产物删掉。',

  // VoiceStudio 左列：内容、来源、三个下拉的标签
  'voice.form.content': '要配音的内容',
  'voice.form.sourceText': '纯文本',
  'voice.form.sourceSubtitle': '从转写带入',
  'voice.form.subtitleDisabledTip': '先转写出一份稿子，才能按字幕时间轴铺',
  'voice.form.countBadge': '{count} 段',
  'voice.form.textPlaceholder': '输入或粘贴要朗读的文本，长文会按句读切成多次调用。',
  'voice.form.charCount': '{count} 字',
  'voice.form.noInput': '还没输入',
  'voice.form.willCall': ' · 会切成 {count} 次调用',
  'voice.form.readyCounts': '共 {count} 段可配音，约 {chars} 字',
  'voice.form.emptySegments': '另外 {count} 段是空的，会被跳过。',
  'voice.form.readonlyHint': '文字要改请回转写页编辑，这里按当前段落原样念。',
  // 段级音色那一栏（默认收起）
  'voice.form.segVoiceLabel': '按段指定音色（已点名 {count} 段）',
  'voice.form.segVoiceFollow': '跟随上面的音色',
  'voice.form.segVoiceStale': '（不在当前候选里）',
  'voice.form.segVoiceNote':
    '点了名的段单独按那个音色合成，没点名的段跟上面那一格走。这仍然只是这一次任务的取值，不写回配音方案。',
  'voice.form.segVoiceNoLocal':
    '这一档本地模型还没报出有几个音色（引擎没把模型读进内存时不知道），所以这里先不摆逐段选择器——先跑一次试听，或到「设置 → 配音配置」把模型下好，这一栏就会出现。',
  'voice.form.segVoiceNoCloud':
    '这一家的音色清单还没读回来（接口地址、Key，或这家压根没有列音色的接口），所以不摆逐段选择器：列不出候选还让人逐段手打，打错的那一段就是白花钱的一条废音轨。',
  'voice.form.modelLabel': '配音模型',
  'voice.form.voiceLabel': '音色',
  'voice.form.speedLabel': '倍速',

  // 「音色」那一格自己说的话
  'voice.voice.requiredPlaceholder': '「{vendor}」的音色必填，例如 {example}',
  'voice.voice.emptyPlaceholder': '留空＝不发这一项',
  'voice.voice.cloneTag': '（自己复刻）',

  // 音色那一格下面的灰字说明
  'voice.hint.localVoices': '这一档有 {count} 个音色，从 1 开始编号。上游没给名字，只能挨个试听来认。',
  'voice.hint.localUnknown': '这一档的音色总数还没报上来，所以现在只列得出默认那一个。',
  'voice.hint.voiceRequired': '「{vendor}」要音色才出声，填一个音色 id（例如 {example}）。',
  'voice.hint.voiceOptional':
    '能念哪些音色由服务商定，这一格手输（OpenAI 兼容常见的六个：alloy、echo、fable、onyx、nova、shimmer）。',
  'voice.hint.vendorCandidates': '边打边筛：{count} 个候选刚从「{vendor}」取来，标「自己复刻」的是你账号里的。',
  'voice.hint.vendorListFailed': '音色名单这次没取到：{reason}。',
  // 名单那句里嵌着一颗链接按钮，拆成三段；段间的空格在 JSX 里补，字典值不带首尾空格
  'voice.hint.listSee': '名单见',
  'voice.hint.listLink': '系统音色列表',
  'voice.hint.listEnd': '。',
  'voice.hint.emptyBlockedPlain': '留空＝点「开始配音」会被当场拦下。',
  'voice.hint.emptyBlockedOther': '留空＝点「开始配音」会被当场拦下（设置里存的「{voice}」是别家名字）。',
  'voice.hint.emptyUsesSaved': '留空＝用设置里存着的「{voice}」（只作用于这一批，不写回设置）。',
  'voice.hint.emptyOmits': '留空＝请求里不发这一项，有的模型本来就不收。',
  'voice.hint.previewLocal': '先听一句再整批跑：编号选错，重跑的是几十分钟的机器活儿。',
  'voice.hint.previewCloud': '先听一句再整批跑：音色不对跑完一整篇，烧的是额度。',

  // 声音复刻（#347 弹窗 + 页面上的入口）
  'voice.clone.title': '声音复刻',
  'voice.clone.busy': '复刻进行中…',
  'voice.clone.startBtn': '用自己的录音建一把音色',
  'voice.clone.busyHint':
    '请求已经在对方那边跑了，关掉这扇窗不会取消它。建好了把那串音色 id 填进上面那格「音色」，不写回设置。',
  'voice.clone.idleHint': '建好的音色填进上面那格「音色」，不写回设置。',
  'voice.clone.pickFile': '选一段录音',
  'voice.clone.changeFile': '换一个文件',
  'voice.clone.pickFileHint': '先点「选一段录音」挑一个文件。',
  'voice.clone.startNextHint': '点右下角「开始复刻」，录音这会儿才发出去。',
  'voice.clone.step1Hint': '这一步只挑文件，还没有发出去。音频要求：{rule}。',
  'voice.clone.step2Hint': '第 1 步选完录音，这里自动填一个，想改就改。{rule}。',
  'voice.clone.runningOneStep':
    '正在「{vendor}」那边建这把音色，录音跟着请求一起发过去。可能要几十秒，最长 2 分钟。关掉这扇窗不会取消它。',
  'voice.clone.runningTwoStep':
    '正在「{vendor}」那边建这把音色，先把录音传上去换一个文件号，再拿它建音色。可能要几十秒，最长 2 分钟。关掉这扇窗不会取消它。',
  'voice.clone.doneLabel': '建好了，音色 id 是',
  'voice.clone.doneHint': '已经填进配音页那格「音色」，直接用就行。',
  'voice.clone.targetsLabel': '这一趟打到',
  'voice.clone.noTargets': '还没推导出地址，去配音配置里填上接口地址',
  'voice.clone.endpointNone': '地址不对？改一个',
  'voice.clone.endpointEdit': '改地址',
  'voice.clone.endpointPlaceholder': '复刻接口地址，留空＝用上面那条',
  'voice.clone.endpointHint':
    '默认拿配音方案那一格的域名根去接复刻路径。网关只转发配音那条、或那一格留空时，这里单独填一个；只作用于这一次，不写回设置。',
  'voice.clone.accountNote': '建好的音色留在「{vendor}」的账号里，本应用删不掉，只能去对方控制台删。',
  'voice.clone.runningBtn': '复刻中…',
  'voice.clone.pickFileFirst': '先点「选一段录音」挑一个文件——这一步只在本地挑，还没发出去',
  'voice.clone.fillNameField': '先把「{label}」那一格填上',
  'voice.clone.nameFieldFallback': '新音色 ID',
  'voice.clone.noReason': '复刻没成功，主进程没给原因',
  'voice.clone.doneToast': '复刻好了，「音色」那一格已经填上 {id}',

  // 页面底部那行「这一批打到哪儿」的配置摘要
  'voice.cfg.profileLabel': '配音方案',
  'voice.cfg.engineLocal': '配音引擎：本地（在你这台电脑上跑，不调接口）',
  'voice.cfg.engineCloud': '配音引擎：云端接口',
  'voice.cfg.vendorLabel': '厂商',
  'voice.cfg.modelLabel': '模型',
  'voice.cfg.notFilled': '未填写',
  'voice.cfg.blocked': '（现在开跑会被拦下）',
  'voice.cfg.goConfig': '去配音配置',

  // 「开始配音」上面的那行花费预告
  'voice.cost.local':
    '本机合成 {count} 段（逐段串行，不调接口、不花钱）。第一次配音多花几秒：引擎要起来、模型要读进内存。',
  'voice.cost.cloud':
    '将调用 {count} 次接口（逐段串行，按服务商计费）。倍速是否生效由接口说了算，个别服务商只认固定档位。',

  // 右列空态
  'voice.idle.title': '合成后在这里播放和导出',
  'voice.idle.hint': '一次一批：这一版产物在你清空或重开之前一直能听。',

  // 打开厂商文档链接被主进程拦下
  'voice.link.openFailed': '打开链接失败：{error}',

  // store 里在 React 之外拼的 toast 话术
  'voice.toast.settingsReadFailed': '配音设置读不出来，本页先按云端档显示；去设置里重新保存一次可恢复',
  'voice.toast.costLine': '复用 {reused} 段、新合成 {fresh} 段',
  'voice.toast.canceled': '已取消，已完成的 {count} 段拼成了一条轨',
  'voice.toast.canceledCost': '已取消，已完成的 {count} 段拼成了一条轨（{cost}）',
  'voice.toast.done': '字幕配音完成，{count} 段',
  'voice.toast.doneCost': '字幕配音完成，{count} 段：{cost}',

  'voice.preview.noText': '先给它一点文本',
  'voice.preview.done': '试听已生成，{seconds} 秒',
  'voice.preview.doneNoDuration': '试听已生成（这条没读到时长，不影响播放）',
  'voice.preview.failed': '试听失败',

  'voice.start.noSegments': '没有非空段落，没什么可以配音',
  'voice.start.noText': '先输入要配音的文本',
  'voice.start.failed': '字幕配音没能跑完',

  'voice.cancel.failed': '取消没落进去：{reason}',
  'voice.cancel.requested': '已请求取消，正在收尾',
  'voice.cancel.late':
    '逐段那一步已经跑完了，现在是本地 ffmpeg 在拼这一条轨——不再调接口、不再花钱，也停不下来。等它跑完，轨照常给你（已经合成好的段扔掉就白费了）',
  'voice.cancel.gone': '这批任务已经不在了',

  'voice.save.saved': '已保存 {name}',
  'voice.save.failed': '保存失败',

  // timelineEdit：整轴平移与单段改起止的闸门话术
  'voice.timeline.noSubtitles': '还没有字幕，时间轴没东西可移',
  'voice.timeline.offsetNotNumber': '偏移量得是一个数字（单位秒），比如 0.2 或 -1.5。你填的是「{value}」',
  'voice.timeline.offsetZero': '偏移量是 0，时间轴不会有任何变化；要往前挪就填负数',
  'voice.timeline.shiftMax': '最多只能往前 {max} 秒：最早那段现在从 {max} 秒开始，再往前就掉到 0 之前了',
  'voice.timeline.shiftSummary': '{count} 段整体{direction} {offset} 秒，轴现在是 {start}–{end} 秒',
  'voice.timeline.directionLater': '往后',
  'voice.timeline.directionEarlier': '往前',
  'voice.timeline.startNotNumber': '「起」得是一个数字（单位秒），比如 12.5。你填的是「{value}」',
  'voice.timeline.endNotNumber': '「止」得是一个数字（单位秒），比如 15.3。你填的是「{value}」',
  'voice.timeline.startBeforeZero': '起点不能早于 0 秒（你填的是 {value} 秒）',
  'voice.timeline.timesEqual': '止点必须晚于起点：两格都填了 {value} 秒，这一段长度是 0',
  'voice.timeline.timesReversed': '止点必须晚于起点：填的是 {start} → {end} 秒，这一段是倒着的',
  'voice.timeline.overlapsPrev':
    '起点不能早于上一段的止点 {time} 秒：两段重叠时播放器只亮先命中的那段、配音铺轴也跟着错位。要挪到那儿，先把上一段改掉',
  'voice.timeline.overlapsNext':
    '止点不能晚于下一段的起点 {time} 秒：两段重叠时播放器只亮先命中的那段、配音铺轴也跟着错位。要挪到那儿，先把下一段改掉',
  'voice.timeline.segmentUpdated': '这一段现在是 {start} → {end} 秒',
  'voice.timeline.notFound': '没找到这一段，列表可能已经变了；重新点一下那行再试',
  'voice.timeline.cutEmpty':
    '文字切点得落在字与字之间：现在切出来{side}是空的。把光标点到要分开的两个字中间，再右键这一行',
  'voice.timeline.sideHead': '前半',
  'voice.timeline.sideTail': '后半',
  'voice.timeline.splitTooShort':
    '这一段只有 {start}–{end} 秒，摊不出两半都落得住的起止。先把这一段的止点改晚一点（或起点改早一点）再拆',
  'voice.timeline.splitSummary':
    '拆成两段：{start}–{cut} 和 {cut}–{end} 秒（按 {headChars}/{tailChars} 字摊的时间；落点不对就改这两段的起止）',
  'voice.timeline.mergeLast': '这已经是最后一行，下面没有可并的段。要并进来的是上面那条的话，去它那一行右键',
  'voice.timeline.mergeSummary': '并成一段：{start}–{end} 秒、{chars} 字',
  'voice.timeline.mergeSummaryGap': '并成一段：{start}–{end} 秒、{chars} 字，中间 {gapStart}–{gapEnd} 秒原本是空档',
  'voice.timeline.deleteLast':
    '这是最后一段，删掉就没有字幕可导出、也没法撤销。要整份重来，用返回按钮回上传页',
  'voice.timeline.deleteSummary': '删掉这一段，还剩 {count} 段',
  'voice.timeline.deleteSummaryGap': '删掉这一段，还剩 {count} 段；{gapStart}–{gapEnd} 秒现在是空档',
} as const satisfies Record<string, string>

export const voiceEn: Partial<Record<keyof typeof voiceZh, string>> = {
  // StudioTabs
  'voice.tabs.backToTranscript': 'Back to transcript',
  'voice.tabs.backHome': 'Back to home',
  'voice.tabs.clearDraftBtn': 'Clear draft',
  'voice.tabs.localFile': 'Local file',
  'voice.tabs.url': 'Media link',
  'voice.tabs.voice': 'Subtitle voiceover',
  'voice.tabs.clearRunning': 'Voiceover is running. Cancel it or wait for it to finish first.',
  'voice.tabs.clearFromTranscript':
    'The "From transcript" script lives in the transcription result. This button only clears this page\'s input box and leaves that script alone.',
  'voice.tabs.clearEmpty': 'The input box is already empty',
  'voice.tabs.clearDraftTip': 'Clear the script in the input box (the finished track stays)',

  // shared buttons
  'voice.btn.close': 'Close',
  'voice.btn.cancel': 'Cancel',
  'voice.btn.clear': 'Clear',
  'voice.btn.collapse': 'Collapse',
  'voice.btn.gotIt': 'Got it',
  'voice.btn.saving': 'Saving…',
  'voice.btn.saveTrack': 'Save voice track',
  'voice.btn.testConfig': 'Test the connection in the voiceover settings',
  'voice.btn.preview': 'Preview first line',
  'voice.btn.previewing': 'Preparing preview…',
  'voice.btn.start': 'Start voiceover',
  'voice.btn.running': 'Voiceover running…',
  'voice.btn.startClone': 'Start cloning',

  // drift wording
  'voice.drift.underOneSecond': 'less than 1s off',
  'voice.drift.by': '{time} off',

  // RunningCard
  'voice.run.badge': 'AI voiceover running',
  'voice.run.localFirst': 'Waiting for the local engine to speak the first segment…',
  'voice.run.cloudFirst': 'Starting the first API calls…',
  'voice.run.assembling': 'Assembling {total} segments into one track…',
  'voice.run.assembled': 'The voice track is assembled',
  'voice.run.segmentFailed': 'Segment {index} failed: {note}',
  'voice.run.unknownReason': 'unknown reason',
  'voice.run.segmentSkipped': 'Segment {index} was empty, so nothing was synthesized',
  'voice.run.segmentReused': 'Segment {index} reused the earlier audio, no API call',
  'voice.run.waitingLocal': 'Segment 1 is still with the local engine…',
  'voice.run.waitingApi': 'Segment 1 is still with the API…',
  'voice.run.progress': 'Synthesized {index} / {total} segments',
  'voice.run.lateLocal': 'Assembly reads clips already saved to disk; the local engine is done for this run',
  'voice.run.lateCloud': 'Assembly reads clips already downloaded; no more API calls',
  'voice.run.reading': 'Speaking: {text}',
  'voice.run.serialLocal': 'Segments go to the local engine one after another, one synthesis each',
  'voice.run.serialCloud': 'Segments call the voiceover API one after another, one request each',
  'voice.run.tally': '{done} done · {failed} failed · {skipped} skipped',
  'voice.run.tallyReused': ' · {reused} reused',
  'voice.run.cancelRequested': '(cancellation requested, wrapping up)',
  'voice.run.canceling': 'Canceling…',
  'voice.run.cancelBtn': 'Cancel voiceover',
  'voice.run.noteAssembling':
    'The per-segment pass is done; local ffmpeg is assembling the track now. There are no more API calls and no more cost, but it can no longer be stopped either — stopping it would throw away the finished segments. That is why this step has no cancel button; the track arrives when it completes.',
  'voice.run.noteDone': 'The voice track is assembled; finishing up.',
  'voice.run.noteLocal':
    'Cancel only stops later segments. The segment being spoken finishes first; it costs nothing, but it cannot be skipped.',
  'voice.run.noteCloud':
    'Cancel only stops later segments. The request already in flight was sent and already paid for.',

  // ResultCard
  'voice.result.trackLine': 'Voice track {duration} · {bytes}',
  'voice.result.noDuration': '(total duration unread)',
  'voice.result.longer': 'The original timeline ends at {end}; this track is longer ({drift})',
  'voice.result.notLonger': 'The original timeline ends at {end}; this track is no longer ({drift})',
  'voice.result.plainTextNote':
    'Plain text is read continuously, segments joined head to tail, with no subtitle timeline',
  'voice.result.axisMoved':
    'The subtitle timeline changed after this track was made: it was laid out to {original}, the current timeline runs to {now} ({drift}). Run it again to lay it out to the new timeline; only segments whose text changed will call the API.',
  'voice.result.pushed':
    '{count} segments run longer than their subtitle slots and were pushed back — this track drifts further from the video the later it goes',
  'voice.result.estimated':
    '{count} segments decoded to empty audio (not a single sample); their positions are estimated from the subtitle slots',
  'voice.result.successCount': '{count} segments succeeded',
  'voice.result.reusedNote': '({reused} reused without API calls, {fresh} newly voiced)',
  'voice.result.skippedNote': ' · {count} empty segments skipped',
  'voice.result.canceledLocal': '(you canceled; later segments were not spoken)',
  'voice.result.canceledCloud': '(you canceled; later segments were not requested)',
  'voice.result.failuresTitle': '{count} segments failed:',
  'voice.result.failureLine': 'Segment {index}: {error}',
  'voice.result.moreFailures': '{count} more segments, same cause as the ones above',
  'voice.result.scopeNote': 'Subtitles and the timeline are unchanged; this is a separate audio track.',
  'voice.result.emptyError': 'No segment synthesized successfully, so there is no audio to assemble.',
  'voice.result.rawLocal': 'What the local engine replied:',
  'voice.result.rawApi': 'What the API replied:',
  'voice.result.scopeLocalFail':
    'Local mode never looks at address or key. If the engine binary, the model, or the voice id is wrong, this is what you see.',
  'voice.result.scopeCloudFail':
    'If the vendor, address, key, or model is wrong, this is what you see. "{vendor}" also rejects an empty voice: no voice means the run is blocked before any call, and a voice this vendor does not know looks the same.',
  'voice.result.scopeCloudFailOptional':
    'If the vendor, address, key, or model is wrong, this is what you see. The voice is optional here, but one this model does not know shows the same message.',
  'voice.result.noSaveNote': 'Without saving, clearing or starting a new batch deletes this output.',

  // form column
  'voice.form.content': 'Text to voice',
  'voice.form.sourceText': 'Plain text',
  'voice.form.sourceSubtitle': 'From transcript',
  'voice.form.subtitleDisabledTip': 'Transcribe a script first, then it can be laid out on the subtitle timeline',
  'voice.form.countBadge': '{count} segments',
  'voice.form.textPlaceholder':
    'Type or paste the text to read aloud. Long text is split into several calls by sentence breaks.',
  'voice.form.charCount': '{count} characters',
  'voice.form.noInput': 'Nothing entered yet',
  'voice.form.willCall': ' · splits into {count} calls',
  'voice.form.readyCounts': '{count} segments ready to voice, about {chars} characters',
  'voice.form.emptySegments': 'The other {count} segments are empty and will be skipped.',
  'voice.form.readonlyHint':
    'To change the text, edit it on the transcription page; this page reads the current segments as they are.',
  // The per-segment voice row (collapsed by default)
  'voice.form.segVoiceLabel': 'Set a voice per segment ({count} named)',
  'voice.form.segVoiceFollow': 'Follow the voice above',
  'voice.form.segVoiceStale': ' (not in the current list)',
  'voice.form.segVoiceNote':
    'A named segment is synthesized with that voice; the rest follow the field above. Like that field, this only applies to this run and never writes back to the voice profile.',
  'voice.form.segVoiceNoLocal':
    'This local model has not reported how many voices it has (nobody knows until the engine loads it), so there is no per-segment picker yet. Run one preview, or download the model under Settings → Voice, and this row appears.',
  'voice.form.segVoiceNoCloud':
    'This provider\'s voice list has not come back (the endpoint, the key, or the provider simply has no list endpoint), so there is no per-segment picker: making people type an id per segment with nothing to pick from just buys you silent, wasted clips.',
  'voice.form.modelLabel': 'Voice model',
  'voice.form.voiceLabel': 'Voice',
  'voice.form.speedLabel': 'Speed',

  // voice box
  'voice.voice.requiredPlaceholder': '{vendor} requires a voice, for example {example}',
  'voice.voice.emptyPlaceholder': 'Leave empty to omit this field',
  'voice.voice.cloneTag': ' (self-cloned)',

  // voice hints
  'voice.hint.localVoices':
    'This engine has {count} voices, numbered from 1. The upstream gives no names, so preview them one by one to tell them apart.',
  'voice.hint.localUnknown': 'This engine has not reported its voice count yet, so only the default voice is listed.',
  'voice.hint.voiceRequired':
    '{vendor} needs a voice before it produces sound. Enter a voice id (for example {example}).',
  'voice.hint.voiceOptional':
    'Which voices can be read is up to the provider; type one here (the six common OpenAI-compatible ones: alloy, echo, fable, onyx, nova, shimmer).',
  'voice.hint.vendorCandidates':
    'Type to filter: {count} candidates were just fetched from {vendor}. Ones tagged "self-cloned" are in your own account.',
  'voice.hint.vendorListFailed': 'The voice list was not fetched this time: {reason}.',
  'voice.hint.listSee': 'See the',
  'voice.hint.listLink': 'system voice list',
  'voice.hint.listEnd': '.',
  'voice.hint.emptyBlockedPlain': 'Leaving it empty: clicking "Start voiceover" is blocked on the spot.',
  'voice.hint.emptyBlockedOther':
    'Leaving it empty: clicking "Start voiceover" is blocked on the spot (the saved "{voice}" is a name from another vendor).',
  'voice.hint.emptyUsesSaved':
    'Leaving it empty uses the "{voice}" saved in settings (this batch only, nothing is written back).',
  'voice.hint.emptyOmits': 'Leaving it empty omits this field from the request; some models never take one.',
  'voice.hint.previewLocal':
    'Listen to one line before running the whole batch: the wrong id means redoing tens of minutes of local work.',
  'voice.hint.previewCloud':
    'Listen to one line before running the whole batch: a wrong voice spends your quota on the full script.',

  // voice cloning
  'voice.clone.title': 'Voice cloning',
  'voice.clone.busy': 'Cloning in progress…',
  'voice.clone.startBtn': 'Build a voice from your own recording',
  'voice.clone.busyHint':
    'The request is already running on their side; closing this window will not cancel it. When it is done, the new voice id goes into the "Voice" box above and is not written back to settings.',
  'voice.clone.idleHint': 'The cloned voice fills the "Voice" box above; nothing is written back to settings.',
  'voice.clone.pickFile': 'Pick a recording',
  'voice.clone.changeFile': 'Choose another file',
  'voice.clone.pickFileHint': 'Click "Pick a recording" and choose a file first.',
  'voice.clone.startNextHint': 'Click "Start cloning" at the bottom right; the recording is only sent then.',
  'voice.clone.step1Hint': 'This step only picks the file; nothing has been sent. Audio requirement: {rule}.',
  'voice.clone.step2Hint':
    'Once step 1 has a recording, a name is filled in here automatically; change it if you like. {rule}.',
  'voice.clone.runningOneStep':
    'Building this voice at {vendor}; the recording is sent along with the request. This can take tens of seconds, up to 2 minutes. Closing this window will not cancel it.',
  'voice.clone.runningTwoStep':
    'Building this voice at {vendor}: first the recording is uploaded to get a file id, then the voice is built from it. This can take tens of seconds, up to 2 minutes. Closing this window will not cancel it.',
  'voice.clone.doneLabel': 'Done. The voice id is',
  'voice.clone.doneHint': 'It is already in the "Voice" box on the voiceover page; just use it.',
  'voice.clone.targetsLabel': 'This run targets',
  'voice.clone.noTargets': 'No endpoint was derived yet; add the API address in the voiceover settings',
  'voice.clone.endpointNone': 'Wrong address? Change it',
  'voice.clone.endpointEdit': 'Change address',
  'voice.clone.endpointPlaceholder': 'Cloning endpoint; leaving it empty uses the line above',
  'voice.clone.endpointHint':
    'By default the domain root from the voiceover profile gets the cloning path appended. When the gateway only forwards the voiceover route, or that box is empty, fill one in here; it applies to this run only and is not written back to settings.',
  'voice.clone.accountNote':
    'The cloned voice stays in your account at {vendor}. This app cannot delete it; remove it in the vendor console.',
  'voice.clone.runningBtn': 'Cloning…',
  'voice.clone.pickFileFirst':
    'Click "Pick a recording" and choose a file first — that step only picks locally, nothing has been sent',
  'voice.clone.fillNameField': 'Fill in the "{label}" box first',
  'voice.clone.nameFieldFallback': 'New voice ID',
  'voice.clone.noReason': 'The clone did not succeed, and no reason came back',
  'voice.clone.doneToast': 'Clone done. The "Voice" box now holds {id}',

  // config summary
  'voice.cfg.profileLabel': 'Voiceover profile',
  'voice.cfg.engineLocal': 'Engine: local (runs on this computer, no API calls)',
  'voice.cfg.engineCloud': 'Engine: cloud API',
  'voice.cfg.vendorLabel': 'Vendor',
  'voice.cfg.modelLabel': 'Model',
  'voice.cfg.notFilled': 'not set',
  'voice.cfg.blocked': '(starting now would be blocked)',
  'voice.cfg.goConfig': 'Voiceover settings',

  'voice.cost.local':
    'Local synthesis will run {count} segments (one after another, no API calls, no cost). The first run adds a few seconds: the engine starts up and the model loads into memory.',
  'voice.cost.cloud':
    'This will make {count} API calls (one after another, billed by the provider). Whether the speed takes effect is up to the API; some providers only accept fixed steps.',

  'voice.idle.title': 'After synthesis, play and export here',
  'voice.idle.hint': 'One batch at a time: this output stays playable until you clear it or start a new batch.',

  'voice.link.openFailed': 'Failed to open the link: {error}',

  'voice.toast.settingsReadFailed':
    'The voiceover settings could not be read; this page shows cloud mode for now. Save them again in settings to recover.',
  'voice.toast.costLine': '{reused} reused, {fresh} newly synthesized',
  'voice.toast.canceled': 'Canceled. The {count} finished segments were assembled into one track',
  'voice.toast.canceledCost': 'Canceled. The {count} finished segments were assembled into one track ({cost})',
  'voice.toast.done': 'Voiceover complete: {count} segments',
  'voice.toast.doneCost': 'Voiceover complete: {count} segments — {cost}',

  'voice.preview.noText': 'Give it some text first',
  'voice.preview.done': 'Preview ready, {seconds} seconds',
  'voice.preview.doneNoDuration': 'Preview ready (the duration was unread; playback is fine)',
  'voice.preview.failed': 'Preview failed',

  'voice.start.noSegments': 'There are no non-empty segments, so there is nothing to voice',
  'voice.start.noText': 'Enter the text to voice first',
  'voice.start.failed': 'The voiceover run did not finish',

  'voice.cancel.failed': 'The cancel did not go through: {reason}',
  'voice.cancel.requested': 'Cancellation requested; wrapping up',
  'voice.cancel.late':
    'The per-segment pass has already finished; local ffmpeg is assembling the track now. There are no more API calls and no more cost, but it cannot be stopped either. Let it finish and the track is yours anyway (throwing away the finished segments would waste them).',
  'voice.cancel.gone': 'This batch is already gone',

  'voice.save.saved': 'Saved {name}',
  'voice.save.failed': 'Save failed',

  // timelineEdit
  'voice.timeline.noSubtitles': 'There are no subtitles yet, so there is nothing on the timeline to shift',
  'voice.timeline.offsetNotNumber':
    'The offset must be a number (unit: seconds), like 0.2 or -1.5. You entered "{value}"',
  'voice.timeline.offsetZero':
    'The offset is 0, so the timeline will not change. Enter a negative number to move earlier.',
  'voice.timeline.shiftMax':
    'You can move earlier by at most {max}s: the earliest segment now starts at {max}s, and any earlier falls below 0',
  'voice.timeline.shiftSummary':
    'All {count} segments shifted {direction} by {offset}s; the timeline now runs {start}–{end}s',
  'voice.timeline.directionLater': 'later',
  'voice.timeline.directionEarlier': 'earlier',
  'voice.timeline.startNotNumber': 'The start must be a number (unit: seconds), like 12.5. You entered "{value}"',
  'voice.timeline.endNotNumber': 'The end must be a number (unit: seconds), like 15.3. You entered "{value}"',
  'voice.timeline.startBeforeZero': 'The start cannot be earlier than 0 seconds (you entered {value}s)',
  'voice.timeline.timesEqual':
    'The end must be after the start: both boxes have {value}s, so this segment is 0 long',
  'voice.timeline.timesReversed':
    'The end must be after the start: you entered {start} → {end}s, so this segment runs backwards',
  'voice.timeline.overlapsPrev':
    'The start cannot be earlier than the previous segment end at {time}s: when two segments overlap, the player highlights only the first hit and the voiceover layout shifts with it. To move there, change the previous segment first.',
  'voice.timeline.overlapsNext':
    'The end cannot be later than the next segment start at {time}s: when two segments overlap, the player highlights only the first hit and the voiceover layout shifts with it. To move there, change the next segment first.',
  'voice.timeline.segmentUpdated': 'This segment now runs {start} → {end}s',
  'voice.timeline.notFound': 'This segment was not found; the list may have changed. Click the row again and retry',
  'voice.timeline.cutEmpty':
    'The text cut has to land between characters: right now the {side} half comes out empty. Put the cursor between the two characters you want to split, then right-click the row',
  'voice.timeline.sideHead': 'front',
  'voice.timeline.sideTail': 'back',
  'voice.timeline.splitTooShort':
    'This segment is only {start}–{end}s long, too short to give both halves bounds that hold. Move the end later (or the start earlier) before splitting',
  'voice.timeline.splitSummary':
    'Split into two segments: {start}–{cut}s and {cut}–{end}s (time shared by {headChars}/{tailChars} characters; if the cut lands wrong, adjust these two bounds)',
  'voice.timeline.mergeLast':
    'This is already the last row; there is no segment below to merge with. To merge the one above into it, right-click that row',
  'voice.timeline.mergeSummary': 'Merged into one segment: {start}–{end}s, {chars} characters',
  'voice.timeline.mergeSummaryGap':
    'Merged into one segment: {start}–{end}s, {chars} characters; the {gapStart}–{gapEnd}s stretch in between was blank',
  'voice.timeline.deleteLast':
    'This is the last segment; deleting it leaves no subtitles to export and cannot be undone. To redo the whole script, use the back button to return to the upload page',
  'voice.timeline.deleteSummary': 'Segment deleted, {count} left',
  'voice.timeline.deleteSummaryGap': 'Segment deleted, {count} left; {gapStart}–{gapEnd}s is now blank space',
}
