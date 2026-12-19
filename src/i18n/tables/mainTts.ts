/**
 * 主进程回传给界面的句子——**配音与厂商兼容那一路**（#256 第②步的切片之一）
 *
 * 口径整份跟 `./main.ts` 的头部一致（只抽会流到界面的句子、日志句保留中文、中文一个字不改写、
 * 只放对象字面量、主进程按相对路径引 `src/i18n/core`）。这里补三条这一片特有的：
 * - 键一律带 `main.tts.` 前缀，别用 `main.conn.`／`main.comp.`（那两块住在 `./main.ts`）。
 * - **被正则或 `===` 回读的那句不要抽**：拿中文句子当契约的写法（`message.includes('指纹')`
 *   这一类）翻了它，判断在英文档下会静默失效。遇到就留在源码里并写明原因，报告里点名。
 * - 每加一条中文，同一个键的英文也一并填进 `mainTtsEn`：占位符名必须与中文那条完全一致。
 */
export const mainTtsZh = {
  // —— 配音 IPC 通道（ipc/ttsHandlers） ——
  'main.tts.untitled': '未命名',
  'main.tts.noSegments': '没有可以配音的段落',
  'main.tts.nothingToAssemble': '一段都没合成成功，没有可以拼接的音频',
  'main.tts.assembleFail': '配音轨拼接失败',
  'main.tts.trackGone': '配音轨已经不在了，请重新合成',
  'main.tts.mp3Filter': 'MP3 音频',
  'main.tts.clonePickAudio': '先选一段要拿去复刻的音频',
  'main.tts.cloneNameNeeded': '先把要建的那把音色名填上',
  'main.tts.cloneAudioFilter': '{vendor} 复刻音频',
  'main.tts.restartCloudOnly': '当前配音引擎是「云端接口」，本地配音引擎没在使用中，无需启动',
  'main.tts.stopWhileBusy': '有一批配音正在逐段合成，等它跑完（或先取消这一批）再停引擎',

  // —— 厂商兼容层（services/ttsVendor） ——
  // 这几条是拼在大句尾巴上的片段：原句已经带了「（POST 最终地址）」，再套一层括号读不动
  'main.tts.hint401': '，{name} 的 Key 不对、已过期，或没有调用该模型的权限',
  'main.tts.hint404Openai': '，这个服务商可能没有 OpenAI 标准的音频接口，或 API Base 少/多层路径',
  'main.tts.hint404Vendor':
    '，{name} 的接口路径由应用接上——地址填到域名根为止就行；照对方文档粘完整端点也认，那种情况下打的就是上面这一条',
  'main.tts.detailSep': '：{detail}',
  'main.tts.noDetail': '（没有附带说明）',
  'main.tts.emptyBody': '空 body',
  'main.tts.parenNote': '（{value}）',
  'main.tts.periodSep': '。{value}',
  // 「回的不是 JSON」那一句里「没读出 X」那一小段：原先靠 `.replace()` 在主进程里换词，改成参数由调用点给
  'main.tts.whatAudio': '没读出音频',
  'main.tts.whatVoiceList': '没读出音色名单',
  'main.tts.whatUpload': '没读出上传回执',
  'main.tts.whatClone': '没读出复刻回执',
  'main.tts.speechHttp': '配音接口返回 {status}（POST {url}）',
  'main.tts.speechJsonBody': '配音接口没返回音频，返回的是 JSON（POST {url}）：{detail}',
  'main.tts.minimaxCode':
    '{name} 回了错误码 {code}{detail}。模型名与音色 id 都以对方文档为准，改完可以先用「测试连接」验一次',
  'main.tts.minimaxEmptyAudio': '{name} 回了成功但音频是空的（模型名或音色 id 很可能不被这家支持）',
  'main.tts.minimaxNoHexBytes': '{name} 回的音频解不出一个字节（返回的不是十六进制）',
  'main.tts.volcLineUnparsable':
    '{name} 的回包按行拆不出 JSON（POST {url}）：{snippet}。这一家的正常回包是一行一帧，出现这一句多半是地址指到了非接口的那一层',
  'main.tts.volcZeroBytes':
    '{name} 回了成功但一个音频字节都没给。这一家对「音色与资源编号不匹配」也会走到这一步——先看配音页的音色那一格，再看设置里的资源编号是不是同一版服务',
  'main.tts.dashscopeNoUrl': '{name} 回了 200 但没给音频地址{code}{detail}。模型名与音色 id 都以对方文档为准',
  'main.tts.dashscopeFetchFail': '{name} 给了音频地址，但取它这一步没成功：{reason}',
  'main.tts.dashscopeUrlStatus':
    '{name} 给的音频地址取回来是 {status}（这个地址只在 24 小时内有效，刚拿到就失败通常是那一家网关的问题，可以重试一次）',
  'main.tts.notJson':
    '{name} 回的不是 JSON，{what}（POST {url}）：{snippet}。API Base URL 那格填错了层级时会出现这一句',
  'main.tts.volcResourceMismatch':
    '{name} 回了错误码 {code}{detail}。这一句说的是「这个资源编号下没有这个音色」：资源编号在设置的这一套配音方案里，音色在配音页那一格，两边得是同一版服务（系统音色配 seed-tts-2.0，复刻音色配 seed-icl-2.0）',
  'main.tts.volcCode': '{name} 回了错误码 {code}{detail}{hint}',
  'main.tts.volcHint45000000': '请求体没被对方解开；超并发、体积过大、音色没授权也走这一码',
  'main.tts.volcHint45000001':
    '模型名、音色或资源编号里有一项它不认。「配音模型」那一格只对复刻音色有用，用系统音色时留空即可',
  'main.tts.volcHint45002000': '音色那一格是空的，或这一家没有这个音色——去配音页的「音色」重填一个',
  'main.tts.volcHint45002001': '这一段文本里没有可念的字',
  'main.tts.volcHint40402003': '这一段的文本超过了它单次收的长度',
  'main.tts.volcHint55000000': '这一家的服务端报错，稍后重试一次即可',
  'main.tts.voiceListNoPath': '{name} 没有「列出音色」这一条接口，音色只能手输',
  'main.tts.voiceListHttp': '{name} 取音色名单失败：HTTP {status}（POST {url}）{detail}',
  'main.tts.voiceListCode': '{name} 取音色名单回了错误码 {code}{detail}',
  'main.tts.cloneNameEmpty': '先把「{label}」那一格填上',
  'main.tts.cloneNameBad': '「{label}」不合这一家的规矩：{rule}（现在填的是 {name}）',
  'main.tts.cloneFormat': '这一家复刻只收 {formats}，你选的是 {picked}',
  'main.tts.unknownExtFile': '一个认不出后缀的文件',
  'main.tts.cloneZeroBytes': '这个音频文件是空的（0 字节），换一个',
  'main.tts.cloneTooBig': '这段音频 {size}，超过这一家复刻收的 {limit}，换一段短一点或先压一压',
  'main.tts.cloneNoUpload': '{name} 的复刻不用先上传音频',
  'main.tts.cloneNoFileId': '{name} 的复刻要先上传音频换 file_id，这一步没做',
  'main.tts.cloneNoAudio': '{name} 的复刻要把音频本身递过去，这一步没拿到文件',
  'main.tts.cloneNoTargetModel':
    '{name} 复刻要求「配音模型」与之后合成用的是同一个，而这一套方案的模型那格是空的：先去设置里把配音模型填上',
  'main.tts.uploadHttp': '{name} 上传复刻音频失败：HTTP {status}（POST {url}）{detail}',
  'main.tts.uploadCode': '{name} 上传复刻音频回了错误码 {code}{detail}',
  'main.tts.uploadNoFileId': '{name} 上传成功了但没给 file_id，下一步复刻拿不到这段音频',
  'main.tts.cloneHttp': '{name} 复刻音色失败：HTTP {status}（POST {url}）{detail}',
  'main.tts.cloneCode':
    '{name} 复刻音色回了错误码 {code}{detail}。音色 id 与已有的重复、或那段音频不合这一家的规矩时都会走到这一步',
  'main.tts.cloneFailCode': '{name} 复刻音色失败（{code}）{detail}',
  'main.tts.cloneNoVoiceId':
    '{name} 回了成功但没给 voice_id{detail}。这一家的音色名是它自己拼的，读不到就等于没复刻成，别拿前缀当音色用',
} as const satisfies Record<string, string>

export const mainTtsEn: Partial<Record<keyof typeof mainTtsZh, string>> = {
  'main.tts.untitled': 'Untitled',
  'main.tts.noSegments': 'There are no segments to dub.',
  'main.tts.nothingToAssemble': 'No segment synthesized successfully, so there is nothing to assemble.',
  'main.tts.assembleFail': 'Voice-track assembly failed',
  'main.tts.trackGone': 'The voice track is no longer there. Synthesize it again.',
  'main.tts.mp3Filter': 'MP3 audio',
  'main.tts.clonePickAudio': 'Pick the audio to clone from first.',
  'main.tts.cloneNameNeeded': 'Fill in the name of the voice you are creating first.',
  'main.tts.cloneAudioFilter': '{vendor} clone audio',
  'main.tts.restartCloudOnly':
    'The dubbing engine is set to "Cloud API", so the local dubbing engine is not running and has nothing to start.',
  'main.tts.stopWhileBusy':
    'A dubbing batch is synthesizing segment by segment. Wait for it to finish (or cancel it) before stopping the engine.',

  'main.tts.hint401': ', the {name} key is wrong, expired, or has no permission to call this model',
  'main.tts.hint404Openai':
    ', this provider may have no OpenAI-standard audio endpoint, or the API Base is missing a path segment or has one too many',
  'main.tts.hint404Vendor':
    ', the app attaches the {name} endpoint path itself — the domain root is enough in the address field; pasting the full endpoint from their docs works too, and then the request above is what was sent',
  'main.tts.detailSep': ': {detail}',
  'main.tts.noDetail': '(no explanation came back)',
  'main.tts.emptyBody': 'empty body',
  'main.tts.parenNote': ' ({value})',
  'main.tts.periodSep': '. {value}',
  'main.tts.whatAudio': 'the audio could not be read',
  'main.tts.whatVoiceList': 'the voice list could not be read',
  'main.tts.whatUpload': 'the upload receipt could not be read',
  'main.tts.whatClone': 'the clone receipt could not be read',
  'main.tts.speechHttp': 'The dubbing endpoint returned {status} (POST {url})',
  'main.tts.speechJsonBody': 'The dubbing endpoint sent back JSON instead of audio (POST {url}): {detail}',
  'main.tts.minimaxCode':
    '{name} returned error code {code}{detail}. Model names and voice ids follow the vendor docs; after changing one, run "Test connection" first.',
  'main.tts.minimaxEmptyAudio':
    '{name} reported success but the audio was empty (this vendor likely does not support that model name or voice id).',
  'main.tts.minimaxNoHexBytes': 'The audio from {name} decodes to zero bytes (it is not hexadecimal).',
  'main.tts.volcLineUnparsable':
    'No JSON could be split out of the {name} reply line by line (POST {url}): {snippet}. Its normal reply is one frame per line, so this usually means the address points below the API layer.',
  'main.tts.volcZeroBytes':
    '{name} reported success but gave no audio bytes at all. A voice and resource id that do not match also land here — first check the voice field on the dubbing page, then whether the resource id in Settings belongs to the same service version.',
  'main.tts.dashscopeNoUrl':
    '{name} answered 200 but gave no audio address{code}{detail}. Model names and voice ids follow the vendor docs.',
  'main.tts.dashscopeFetchFail': '{name} gave an audio address, but fetching it failed: {reason}',
  'main.tts.dashscopeUrlStatus':
    'Fetching the audio address from {name} came back {status} (that address is valid for 24 hours; failing right after receiving it is usually the vendor gateway, so one retry is reasonable).',
  'main.tts.notJson':
    '{name} did not answer with JSON, so {what} (POST {url}): {snippet}. This is what you get when the API Base URL field has the wrong path depth.',
  'main.tts.volcResourceMismatch':
    '{name} returned error code {code}{detail}. It means "this voice does not exist under this resource id": the resource id lives in the dubbing plan in Settings, the voice lives in the field on the dubbing page, and both must belong to the same service version (system voices pair with seed-tts-2.0, cloned voices with seed-icl-2.0).',
  'main.tts.volcCode': '{name} returned error code {code}{detail}{hint}',
  'main.tts.volcHint45000000':
    'The vendor could not parse the request body; too much concurrency, a body that is too large, and an unauthorized voice all come back with this code',
  'main.tts.volcHint45000001':
    'It does not accept one of the model name, voice, or resource id. The "Dubbing model" field only matters for cloned voices — leave it empty for a system voice.',
  'main.tts.volcHint45002000':
    'The voice field is empty, or this vendor has no such voice — enter a different one on the dubbing page',
  'main.tts.volcHint45002001': 'This segment has no readable characters in it',
  'main.tts.volcHint40402003': 'This segment is longer than the text the vendor accepts in one call',
  'main.tts.volcHint55000000': 'The vendor service errored; just retry it once later',
  'main.tts.voiceListNoPath': '{name} has no "list voices" endpoint, so voices can only be typed in by hand',
  'main.tts.voiceListHttp': '{name} failed to list voices: HTTP {status} (POST {url}){detail}',
  'main.tts.voiceListCode': '{name} returned error code {code}{detail} while listing voices',
  'main.tts.cloneNameEmpty': 'Fill in the "{label}" field first',
  'main.tts.cloneNameBad': 'The "{label}" breaks this vendor\'s rule: {rule} (you entered {name})',
  'main.tts.cloneFormat': 'Cloning with this vendor takes only {formats}; you picked {picked}',
  'main.tts.unknownExtFile': 'a file with an unrecognizable extension',
  'main.tts.cloneZeroBytes': 'This audio file is empty (0 bytes); choose another one',
  'main.tts.cloneTooBig':
    'This audio is {size}, above the {limit} this vendor takes for cloning — use a shorter clip or compress it first',
  'main.tts.cloneNoUpload': 'Cloning with {name} does not upload the audio beforehand',
  'main.tts.cloneNoFileId': 'Cloning with {name} needs an upload first to obtain a file_id, and that step did not run',
  'main.tts.cloneNoAudio': 'Cloning with {name} needs the audio itself, and no file came through',
  'main.tts.cloneNoTargetModel':
    '{name} requires the "Dubbing model" used for cloning to be the same one used for synthesis later, and this plan has an empty model field: fill in the dubbing model in Settings first',
  'main.tts.uploadHttp': '{name} failed to upload the clone audio: HTTP {status} (POST {url}){detail}',
  'main.tts.uploadCode': '{name} returned error code {code}{detail} while uploading the clone audio',
  'main.tts.uploadNoFileId':
    '{name} uploaded successfully but gave no file_id, so the cloning step has nothing to work with',
  'main.tts.cloneHttp': '{name} failed to clone the voice: HTTP {status} (POST {url}){detail}',
  'main.tts.cloneCode':
    '{name} returned error code {code}{detail}. A voice id that repeats one you already have, or audio that breaks this vendor\'s rules, both land here.',
  'main.tts.cloneFailCode': '{name} failed to clone the voice ({code}){detail}',
  'main.tts.cloneNoVoiceId':
    '{name} reported success but gave no voice_id{detail}. This vendor assembles the voice name itself, so not reading it back means nothing was cloned — do not use the prefix as a voice id.',
}
