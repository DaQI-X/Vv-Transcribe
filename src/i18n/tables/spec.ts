/**
 * 跨界面与命令行的判定表：字幕规范、就绪判定、ASR 语种的显示名（#256 全局文案的分片之一）
 *
 * 这一片管的文件：
 * - `src/utils/subtitleSpec.ts`
 * - `src/utils/readiness.ts`
 * - `src/utils/asrLanguage.ts`
 *
 * 四条口径，`src/i18n/zh.ts` 顶部与 `tests/i18n.test.ts` 钉着，动之前先看：
 * - 中文是底账、英文允许缺层：缺的那条界面退回中文，这是设计内的中间态，不是 bug。
 * - 英文值里不夹中文（原生语言名如 `settings.language.zh` 除外），且花括号占位符的集合必须与中文一致。
 * - 只有**界面会显示**的句子进这份账：日志句、CLI 的 stdout、送服务商的代码、用户的转写内容都不进。
 *   `subtitleSpec.ts` 里「给人看的排版」那一段（`renderReport`／`SCOPE_NOTE`／`LEVEL_MARK`／`knobText`）
 *   正是 `vv check` 打到自己标准输出的那份报告骨架，按这一条整段留在中文里，不进这份账。
 * - 键前缀按各自那一块取（`subtitle.`／`ready.`／`lang.`），一行一句；送服务商的语种代码与判定用的枚举值都不进字典。
 * 这一片只放对象字面量，**不要 import 别的东西**：`core.ts` 会顺着 `zh.ts` 把这里一起打进主进程与 CLI 的包，而那两个构建环境没有 DOM（`tsconfig.electron.json` 的 lib 只有 ES2023），沾 React 或 `document` 就直接编译失败。
 */
export const specZh = {
  // ——— subtitleSpec：六条规矩的名字（「判了／未判」那两行列的是它，L2 汇总句的开头也是它）———
  'subtitle.rule.linesPerCue': '每屏行数',
  'subtitle.rule.charsPerLine': '每行字数',
  'subtitle.rule.cueDuration': '停留时长',
  'subtitle.rule.readingSpeed': '阅读速度',
  'subtitle.rule.minGap': '相邻间隙',
  'subtitle.rule.frameGrid': '帧格对齐',

  // ——— subtitleSpec：档位装载校验（validatePreset 与 builtinPreset 的报错）———
  // 值里那对花括号是给用户照抄的 JSON 形状：`{ "schema"` 花括号后头跟的是空格，插值的正则认不出来，不会被当占位符吃掉
  'subtitle.preset.notObject': '{where}：档位要的是一个对象（形如 { "schema": 1, "rules": { ... } }）',
  'subtitle.preset.missingId': '{where}：缺 id（报告与 --json 都靠它点名用的哪一档）',
  'subtitle.preset.missingTitle': '{where}：缺 title（报告第一行念的是它）',
  'subtitle.preset.missingWhy': '{where}：缺 why（这档为什么这么取值，得跟数字一起留下）',
  'subtitle.preset.schema': '{where}：schema 要写 1，这里{detail}',
  'subtitle.preset.schemaUnset': '没写',
  'subtitle.preset.schemaIs': '写的是 {value}',
  'subtitle.preset.missingRules': '{where}：缺 rules 对象（六条规矩全在里面）',
  'subtitle.preset.unknownRule': '{where}：rules 里的「{key}」这一条本应用不判。能写的只有：{ids}。',
  'subtitle.preset.missingRule':
    '{where}：rules 里少了「{ruleId}」（{label}）。六条都得写——不想判某条就把它的 level 写成 off，' +
    '别整条删掉：删掉等于让「没判」和「判过」在报告里长得一样。',
  'subtitle.preset.ruleNotObject': '{where}：rules.{ruleId} 要的是一个对象（level / cite / source 加上数值旋钮）',
  'subtitle.preset.unknownKey': '{where}：rules.{ruleId} 里有不认识的键「{key}」（这条只认：{keys}）',
  'subtitle.preset.badLevel': '{where}：rules.{ruleId}.level 要写 error、warn、info 或 off，这里写的是 {value}',
  'subtitle.preset.missingCite': '{where}：rules.{ruleId} 缺 cite——报错文本里那个短出处，不许省',
  'subtitle.preset.missingSource': '{where}：rules.{ruleId} 缺 source——这条阈值的来路，不许省',
  'subtitle.preset.badCounting': '{where}：rules.{ruleId}.counting 是一句「怎么数字」的说明，得是文字',
  'subtitle.preset.knobNotNumber': '{where}：rules.{ruleId}.{knob} 要是一个数，这里写的是 {value}',
  'subtitle.preset.knobBound': '{where}：rules.{ruleId}.{knob} 要{bound}，这里是 {value}',
  'subtitle.preset.boundNonNegative': '不小于 0',
  'subtitle.preset.boundPositive': '大于 0',
  'subtitle.preset.knobNotInteger':
    '{where}：rules.{ruleId}.{knob} 要写整数（行数与字数没有半个），这里是 {value}',
  'subtitle.preset.durationOrder': '{where}：rules.cueDuration 的下限（{min} 秒）必须小于上限（{max} 秒）',
  'subtitle.preset.builtinWhere': '内置档位 {id}',
  'subtitle.preset.unknownBuiltin':
    '没有内置档位「{id}」。内置的有：{ids}。' + '要用自己那份就写路径：--preset ./我的档位.json',

  // ——— subtitleSpec：L1 结构层（{hits} 那句「第 3、7、12 条」由调用点拼好传进来）———
  'subtitle.cueItem': '第 {n} 条',
  'subtitle.cueItemMore': '{head}（共 {total} 条）',
  'subtitle.stampCommaInVtt': '{hits} 的毫秒用逗号分开——WebVTT 的时间戳只认点号，这几条在浏览器里整条丢掉',
  'subtitle.stampDotInSrt':
    '{hits} 把毫秒写在了小数点后面（写成 `00:00:01.999` 而不是逗号）——本应用与多数软件写逗号，' +
    '这几条跨软件时最容易被当成坏时间',
  'subtitle.stampMillisDigits':
    '{hits} 的毫秒位数不是三位（`1,2` 这种）——补齐的那几位按零算，`1,2` 是 200 毫秒不是 20 毫秒',
  'subtitle.stampNoMillis':
    '{hits} 没时间戳的毫秒部分（`00:00:01 --> 00:00:03`）——照样能播，但这条的边界最多少给一秒',
  'subtitle.counterJump': '第 {cue} 条从 {from} 跳到 {to}',
  'subtitle.counterMissing':
    '{hits} 没有时间行之前的序号——SRT 的写法是每条一个自增数字，个别按序号配对的软件会把这两条并成一条',
  'subtitle.counterGaps': '{hits} 的序号不连续（{jumps}{more}）',
  'subtitle.counterMore': '；共 {count} 处',
  'subtitle.timingReversed':
    '第 {cue} 条的止点比起点还早（差了 {seconds} 秒）——这一条谁都播不出来，而且后面每条的先后也不可信',
  'subtitle.timingZero': '第 {cue} 条的起点与止点是同一个时间——零时长的字幕一帧都不会上屏',
  'subtitle.orderReversed':
    '第 {cue} 条的开始（{start} 秒）比第 {prevCue} 条的开始（{prevStart} 秒）还早——' +
    '文件顺序和时间顺序反了；播放器按文件顺序显示，画面会来回跳',
  'subtitle.overlap':
    '第 {prevCue} 条要到 {prevEnd} 秒才结束，第 {cue} 条在 {start} 秒就出现了（叠了 {overlap} 秒）——' +
    '两屏同时上字，或者后一条把前一条顶掉',
  'subtitle.glyphReplacement':
    '{hits} 的台词里有替换符 ——文件在那一处有一段没被认出来的字节，多半它根本不是 UTF-8；这几条上屏是方框或问号',
  'subtitle.glyphSurrogate':
    '{hits} 的台词里有半个 emoji（落单代理项）——这种码位再往下走会被丢成 ?，屏幕上是残缺的字',
  'subtitle.glyphControl':
    '{hits} 的台词里有控制字符——台词里不该有 C0/C1 控制码；播放器把它当显示异常，有的直接截断这一行',
  'subtitle.glyphPrivateUse':
    '{hits} 的台词里有私有区码位——那是某个软件的图标字体，换个软件打开只剩空白；它不影响其余字幕上屏，所以只警告',
  'subtitle.emptyCue': '{hits} 没有时间行下面的台词——那一处是一段空档，不占屏但交付时会被问',

  // ——— subtitleSpec：这一档把某条关掉时给的理由（前四条同一句，只有后面两条分叉）———
  'subtitle.off.default': '这一档把 level 写成了 off。',
  'subtitle.off.minGap':
    '这一档把 level 写成了 off：应用的轴只保证「数组序＝时间序、相邻不重叠」，不保证留了间隙，判它会把自家合法产物报成红。',
  'subtitle.off.frameGrid':
    '这一档把 level 写成了 off：帧格那条是广电规范 9.3 引出来的，Netflix 口径没有对应条文；要判它还得显式给 --fps。',

  // ——— subtitleSpec：L2 排版层（读数已在调用点按越线的方向收好）———
  'subtitle.overLines': '第 {cue} 条上屏 {lines} 行，本档上限 {max} 行',
  'subtitle.overChars': '第 {cue} 条第 {line} 行 {count} 字，本档上限 {max} 字',
  'subtitle.shortCue': '第 {cue} 条只停留 {seconds} 秒，本档下限 {min} 秒',
  'subtitle.longCue': '第 {cue} 条停了 {seconds} 秒，本档上限 {max} 秒',
  'subtitle.fastReading': '第 {cue} 条 {chars} 字摊在 {seconds} 秒里是 {speed} 字每秒，本档上限 {max} 字每秒',
  'subtitle.smallGap': '第 {prevCue} 条结束到第 {cue} 条开始只隔 {gap} 秒，本档要求不小于 {min} 秒',
  'subtitle.offGrid':
    '{fps} fps 下有 {count} 个落点不在帧格上，最远差 {ms} 毫秒' +
    '（烧进画面时这些落点会被挪到最近的帧上，挪动不超过半帧）',
  'subtitle.moreExamples': '；其余 {count} 处同类',
  'subtitle.infoSummary':
    '{label}：{count} 处越线（{examples}{more}）——这一档按提示计，不拦路。依据：{cite}',
  'subtitle.withBasis': '{message} —— 依据：{cite}',
  'subtitle.noFpsSkip':
    '没给 --fps：字幕文件里没有帧率，这条跑不起来（规范那句「误差不大于三帧」是对着原片量的，离线判不了）',

  // ——— readiness：能不能开工的那几句拦截话术 ———
  'ready.key.unreadable':
    '这台机器读不出已保存的 API Key（可能换过电脑，或系统密钥库被清过）。重新填一次并保存即可',
  'ready.tab.asr': '转写配置',
  'ready.tab.ai': '校对配置',
  'ready.tab.tts': '配音配置',
  'ready.noProfile.none':
    '{lead}一条{activity}方案都还没有：在「{tab}」里点「新建API接入」，在弹窗里把{fields}填好，点弹窗底部的「保存」',
  'ready.noProfile.unset':
    '{lead}那 {count} 套方案里现在没有「当前使用」的那一套：在「{tab}」里点要用的那一行的「编辑」，' +
    '在弹窗里勾上「当前使用」再点「保存」',
  'ready.asr.cloudLead': '转写模式是「云端优先」，但',
  'ready.asr.cloudFields': '接口地址、API Key 和模型（讯飞那一家是 AppID、API Key 与 APISecret）',
  'ready.asr.cloudTail': '；或把模式改回「本地转写」',
  'ready.asr.fieldApiBase': '接口地址',
  'ready.asr.missingCredentials':
    '转写模式是「云端优先」，但这套{vendor}方案还缺 {missing}（都在讯飞开放平台那个应用的信息页里）。' +
    '请在「转写配置」里点它的「编辑」，在弹窗里补全并点「保存」；或把模式改回「本地转写」',
  'ready.asr.missingCloud':
    '转写模式是「云端优先」，但这套方案的 API Base 或 API Key 还没填。' +
    '请在「转写配置」里点它的「编辑」，在弹窗里把那几格补全并点「保存」；或把模式改回「本地转写」',
  'ready.ai.lead': 'AI 校对靠的是云端方案，',
  'ready.ai.fields': '服务商、接口地址、API Key 和模型',
  'ready.ai.tail': '；也可以关掉这一页改走不依赖 Key 的本地校对',
  'ready.ai.fallback':
    'AI 校对需要先配置 API Key：请在「校对配置」里点那一行的「编辑」，在弹窗里填一把 Key 并点「保存」',
  'ready.voice.localVoice':
    '本地配音的音色要选配音页「音色」里的那一项，当前是「{voice}」。' +
    '在这一格重选一个编号即可（这串值多半是从旧版本带上来的，不是这次填的）',
  'ready.voice.lead': '配音引擎是「云端接口」，',
  'ready.voice.fieldsModel': '接口地址、API Key 和配音模型',
  'ready.voice.fieldsKeyOnly': '接口地址和 API Key',
  'ready.voice.tail': '；也可以在「校对配置」里填一把 Key 供两边共用，或把「配音引擎」换成「本地配音」',
  'ready.voice.fallback':
    '字幕配音需要 API Key：请在「配音配置」里点那一行的「编辑」，在弹窗里填一把 Key 并点「保存」；' +
    '也可以在「校对配置」里填一把供两边共用',
  'ready.voice.missingModel':
    '字幕配音还缺「配音模型」：在「设置 → 配音配置」里点当前那一行的「编辑」，在弹窗里填模型 id 并点「保存」。' +
    '填错模型的代价是每次调用都白烧一次额度',

  // ——— asrLanguage：语种在界面上的显示名（送服务商的是 `value` 那串码，不进这份账）———
  'lang.zh': '中文（普通话）',
  'lang.en': '英语 English',
  'lang.ja': '日语 日本語',
  'lang.ko': '韩语 한국어',
  'lang.th': '泰语 ไทย',
  'lang.vi': '越南语 Tiếng Việt',
  'lang.id': '印尼语 Bahasa Indonesia',
  'lang.fr': '法语 Français',
  'lang.de': '德语 Deutsch',
  'lang.es': '西班牙语 Español',
  'lang.ru': '俄语 Русский',
  'lang.ar': '阿拉伯语 العربية',
} as const satisfies Record<string, string>

export const specEn: Partial<Record<keyof typeof specZh, string>> = {
  'subtitle.rule.linesPerCue': 'Lines per cue',
  'subtitle.rule.charsPerLine': 'Characters per line',
  'subtitle.rule.cueDuration': 'On-screen duration',
  'subtitle.rule.readingSpeed': 'Reading speed',
  'subtitle.rule.minGap': 'Gap between cues',
  'subtitle.rule.frameGrid': 'Frame grid alignment',

  'subtitle.preset.notObject':
    '{where}: a preset has to be an object (shaped like { "schema": 1, "rules": { ... } })',
  'subtitle.preset.missingId': '{where}: missing id (the report and --json both name the preset by it)',
  'subtitle.preset.missingTitle': '{where}: missing title (the first line of the report prints it)',
  'subtitle.preset.missingWhy': '{where}: missing why (keep the reason for these numbers next to the numbers)',
  'subtitle.preset.schema': '{where}: schema has to be 1; {detail}',
  'subtitle.preset.schemaUnset': 'you left it out',
  'subtitle.preset.schemaIs': 'it says {value}',
  'subtitle.preset.missingRules': '{where}: missing the rules object (all six rules live in it)',
  'subtitle.preset.unknownRule':
    '{where}: "{key}" in rules is not a rule this app checks. These are the only ones: {ids}.',
  'subtitle.preset.missingRule':
    '{where}: rules is missing "{ruleId}" ({label}). Write all six — to skip one, set its level to off. ' +
    'Deleting a rule would make "not checked" and "checked" read the same in the report.',
  'subtitle.preset.ruleNotObject':
    '{where}: rules.{ruleId} has to be an object (level / cite / source plus the numeric knobs)',
  'subtitle.preset.unknownKey':
    '{where}: rules.{ruleId} has a key this app does not know: "{key}" (this rule takes: {keys})',
  'subtitle.preset.badLevel': '{where}: rules.{ruleId}.level has to be error, warn, info or off; it says {value}',
  'subtitle.preset.missingCite':
    '{where}: rules.{ruleId} has no cite — that short source in the message is not optional',
  'subtitle.preset.missingSource':
    '{where}: rules.{ruleId} has no source — where this threshold came from is not optional either',
  'subtitle.preset.badCounting':
    '{where}: rules.{ruleId}.counting says how the characters are counted, so it has to be text',
  'subtitle.preset.knobNotNumber': '{where}: rules.{ruleId}.{knob} has to be a number; it says {value}',
  'subtitle.preset.knobBound': '{where}: rules.{ruleId}.{knob} has to be {bound}, but it is {value}',
  'subtitle.preset.boundNonNegative': 'at least 0',
  'subtitle.preset.boundPositive': 'greater than 0',
  'subtitle.preset.knobNotInteger':
    '{where}: rules.{ruleId}.{knob} has to be a whole number (lines and characters do not come in halves), but it is {value}',
  'subtitle.preset.durationOrder':
    '{where}: the lower bound of rules.cueDuration ({min} seconds) has to sit below the upper bound ({max} seconds)',
  'subtitle.preset.builtinWhere': 'built-in preset {id}',
  'subtitle.preset.unknownBuiltin':
    'There is no built-in preset "{id}". Built-in ones: {ids}. ' +
    'To use your own file, give its path: --preset ./my-preset.json',

  'subtitle.cueItem': 'cue {n}',
  'subtitle.cueItemMore': '{head} ({total} in total)',
  'subtitle.stampCommaInVtt':
    '{hits} put a comma before the milliseconds. WebVTT timestamps take a dot only, and a browser drops those cues',
  'subtitle.stampDotInSrt':
    '{hits} put the milliseconds after a dot (`00:00:01.999` instead of a comma) — this app and most players write a comma, ' +
    'so those cues are the first to look like broken time in other software',
  'subtitle.stampMillisDigits':
    '{hits} do not use three millisecond digits (`1,2` for example) — the missing digits count as zeros, ' +
    'so `1,2` is 200 milliseconds, not 20',
  'subtitle.stampNoMillis':
    '{hits} have no milliseconds in the timestamp (`00:00:01 --> 00:00:03`) — they still play, ' +
    'but that cue can lose up to a second at its edges',
  'subtitle.counterJump': 'cue {cue} jumps from {from} to {to}',
  'subtitle.counterMissing':
    '{hits} have no counter line before the timestamp — SRT numbers every cue in order, ' +
    'and software that pairs by number merges those cues',
  'subtitle.counterGaps': '{hits} have gaps in the numbering ({jumps}{more})',
  'subtitle.counterMore': '; {count} places in all',
  'subtitle.timingReversed':
    'cue {cue} ends {seconds} seconds before it starts — nothing can play that cue, ' +
    'and the order of every cue after it stops being trustworthy',
  'subtitle.timingZero': 'cue {cue} starts and ends at the same time — a cue with no duration never reaches the screen',
  'subtitle.orderReversed':
    'cue {cue} starts ({start} seconds) before cue {prevCue} starts ({prevStart} seconds) — ' +
    'the file order and the time order disagree, and a player follows the file order, so the picture jumps back and forth',
  'subtitle.overlap':
    'cue {prevCue} runs until {prevEnd} seconds while cue {cue} appears at {start} seconds ' +
    '({overlap} seconds on top of each other) — two cues share the screen, or the later one pushes the earlier out',
  'subtitle.glyphReplacement':
    '{hits} carry a replacement character in the text — some bytes there went unrecognised, ' +
    'so the file probably is not UTF-8; those cues show up as boxes or question marks',
  'subtitle.glyphSurrogate':
    '{hits} carry half an emoji (a lone surrogate) — the further this text travels the more of it turns into ?, ' +
    'and the screen shows broken characters',
  'subtitle.glyphControl':
    '{hits} carry control characters in the text — dialogue lines should not hold C0/C1 control codes; ' +
    'a player reads them as a display fault, and some cut the line there',
  'subtitle.glyphPrivateUse':
    '{hits} use private-use code points — that is one program icon font, and other programs show blank space. ' +
    'The rest of the subtitles are unaffected, so this stays a warning',
  'subtitle.emptyCue':
    '{hits} have no text under the timestamp — that stretch is empty. It takes no screen time, ' +
    'but whoever receives the file will ask about it',

  'subtitle.off.default': 'This preset writes the level of the rule as off.',
  'subtitle.off.minGap':
    'This preset writes the level of the rule as off: the app only guarantees "array order equals time order, ' +
    'no overlapping neighbours", not that a gap is left. Judging it would mark our own valid output as an error.',
  'subtitle.off.frameGrid':
    'This preset writes the level of the rule as off: the frame grid comes from broadcast standard 9.3, ' +
    'and the Netflix guidance has no matching clause. Judging it also needs an explicit --fps.',

  'subtitle.overLines': 'cue {cue} puts {lines} lines on screen, this preset allows {max}',
  'subtitle.overChars': 'cue {cue} line {line} has {count} characters, this preset allows {max}',
  'subtitle.shortCue': 'cue {cue} stays on screen {seconds} seconds, this preset asks for at least {min}',
  'subtitle.longCue': 'cue {cue} stays on screen {seconds} seconds, this preset allows at most {max}',
  'subtitle.fastReading':
    'cue {cue} spreads {chars} characters over {seconds} seconds, which is {speed} characters per second — ' +
    'this preset allows {max}',
  'subtitle.smallGap':
    'cue {prevCue} ends and cue {cue} starts {gap} seconds later, this preset asks for at least {min} seconds',
  'subtitle.offGrid':
    'at {fps} fps, {count} time points miss the frame grid, the furthest by {ms} milliseconds ' +
    '(burning the subtitles moves each of them to the nearest frame, never more than half a frame)',
  'subtitle.moreExamples': '; {count} more of the same kind',
  'subtitle.infoSummary':
    '{label}: {count} places over the limit ({examples}{more}) — this preset counts them as hints and lets the ' +
    'file through. Source: {cite}',
  'subtitle.withBasis': '{message} — source: {cite}',
  'subtitle.noFpsSkip':
    'No --fps given: a subtitle file carries no frame rate, so this rule cannot run ' +
    '(the "within three frames" clause is measured against the source footage, not offline)',

  'ready.key.unreadable':
    'This machine cannot read the saved API key (the computer may have changed, or the keychain was cleared). Enter it again and save.',
  'ready.tab.asr': 'Transcription',
  'ready.tab.ai': 'Proofreading',
  'ready.tab.tts': 'Voice',
  'ready.noProfile.none':
    '{lead}no {activity} profile exists yet: open {tab}, click New API profile, fill in {fields}, ' +
    'then click Save at the bottom of the dialog',
  'ready.noProfile.unset':
    '{lead}none of those {count} profiles is marked as the one in use: open {tab}, click Edit on the row you want, ' +
    'tick In use in the dialog, then click Save',
  'ready.asr.cloudLead': 'Transcription is set to cloud-first, but ',
  'ready.asr.cloudFields': 'the API base URL, API key and model (iFLYTEK asks for AppID, API key and APISecret)',
  'ready.asr.cloudTail': ', or switch the mode back to local transcription',
  'ready.asr.fieldApiBase': 'API base URL',
  'ready.asr.missingCredentials':
    'Transcription is set to cloud-first, but this {vendor} profile is missing {missing} ' +
    '(all of them are on the application page of the iFLYTEK open platform). Open Transcription, click Edit on ' +
    'that row, complete the fields and click Save; or switch the mode back to local transcription',
  'ready.asr.missingCloud':
    'Transcription is set to cloud-first, but this profile has no API base URL or API key. ' +
    'Open Transcription, click Edit on that row, fill those fields and click Save; ' +
    'or switch the mode back to local transcription',
  'ready.ai.lead': 'AI proofreading runs on a cloud profile, ',
  'ready.ai.fields': 'the provider, API base URL, API key and model',
  'ready.ai.tail': ', or leave this page and use local proofreading, which needs no key',
  'ready.ai.fallback':
    'AI proofreading needs an API key first: open Proofreading, click Edit on that row, enter a key and click Save',
  'ready.voice.localVoice':
    'The local voice has to be one of the voices listed on the dubbing page; it is currently "{voice}". ' +
    'Choose a number again in that field (that value most likely carried over from an older version, ' +
    'you probably did not type it this time)',
  'ready.voice.lead': 'The voice engine is set to cloud API, ',
  'ready.voice.fieldsModel': 'the API base URL, API key and voice model',
  'ready.voice.fieldsKeyOnly': 'the API base URL and API key',
  'ready.voice.tail':
    ', or enter a key under Proofreading for both to share, or change the voice engine to local dubbing',
  'ready.voice.fallback':
    'Subtitling needs an API key: open Voice, click Edit on that row, enter a key and click Save. ' +
    'A key under Proofreading can serve both',
  'ready.voice.missingModel':
    'Subtitling is also missing the voice model: open Settings, go to Voice, click Edit on the row in use, ' +
    'enter the model id and click Save. A wrong model id spends one call of quota every single time',

  'lang.zh': 'Chinese (Mandarin)',
  'lang.en': 'English',
  'lang.ja': 'Japanese',
  'lang.ko': 'Korean',
  'lang.th': 'Thai',
  'lang.vi': 'Vietnamese',
  'lang.id': 'Indonesian',
  'lang.fr': 'French',
  'lang.de': 'German',
  'lang.es': 'Spanish',
  'lang.ru': 'Russian',
  'lang.ar': 'Arabic',
}
