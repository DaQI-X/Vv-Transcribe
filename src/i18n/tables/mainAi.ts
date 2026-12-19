/**
 * 主进程回传给界面的句子——**接口兼容层与校对那一路**（#256 第②步的切片之一）
 *
 * 口径整份跟 `./main.ts` 的头部一致（只抽会流到界面的句子、日志句保留中文、中文一个字不改写、
 * 只放对象字面量、主进程按相对路径引 `src/i18n/core`）。这里补四条这一片特有的：
 * - 键一律带 `main.ai.` 前缀。`main.conn.`／`main.comp.` 已经住在 `./main.ts`，那两块不要动。
 * - **被正则或 `===` 回读的那句不要抽**：遇到就留在源码里并写明原因，报告里点名。
 * - `simplifyChinese.ts` 与词典内容整片不进这份账：那是文本改写规则和匹配键，不是给人读的句子。
 * - 每加一条中文，同一个键的英文也一并填进 `mainAiEn`：占位符名必须与中文那条完全一致。
 */
export const mainAiZh = {
  // —— 校对／词典三条 IPC 通道的失败话（ipc/aiHandlers、ipc/proofreadHandlers） ——
  'main.ai.ipc.needKey': '未配置 AI 校对 API Key，请在「设置 → 校对配置」中填写',
  'main.ai.ipc.noKeyShort': '未配置 AI API Key',
  'main.ai.ipc.correctFail': 'AI 校对失败: {message}',
  'main.ai.ipc.explainFail': '解释失败: {message}',
  'main.ai.ipc.refFail': '参考稿 AI 分析失败: {message}',

  // —— 本地校对的行内说明（services/localProofread） ——
  // 三条类目名是 CATEGORY_LABEL 那张表的值：表按 asrErrorMap 的 category 取键，
  // 所以键名留在源码里，这里只存要给用户读的那句
  'main.ai.proof.catHomophone': '语音识别常见同音误听',
  'main.ai.proof.catIdiom': '成语固定写法',
  'main.ai.proof.catUsage': '用词规范',
  'main.ai.proof.entryNote': '{label}（{note}）',
  'main.ai.proof.ruleHit': '{label}：「{wrong}」应为「{correct}」',
  'main.ai.proof.distinction': '同音近义词，按语义判断：{note}',
  'main.ai.proof.refWins': '以参考稿为准',

  // —— OpenAI 兼容接口那一路抛给界面的（services/ai/openaiCompatible） ——
  // prompt 正文不进这里：它发给模型，不给用户读
  'main.ai.provider.correctHttpFail': 'AI 校对请求失败 ({status}): {detail}',
  'main.ai.provider.correctEmpty': 'AI 返回内容为空',
  'main.ai.provider.correctBadJson': 'AI 返回格式异常，已返回原始响应',
  'main.ai.provider.correctTimeout': 'AI 校对请求超时（60秒），请检查网络连接或 API 配置',
  'main.ai.provider.explainHttpFail': 'AI 解释请求失败 ({status}): {detail}',
  'main.ai.provider.explainEmpty': 'AI 解释返回为空',
  'main.ai.provider.explainBadJson': 'AI 返回格式异常',
  'main.ai.provider.explainTimeout': 'AI 解释请求超时（60秒），请检查网络连接或 API 配置',
  'main.ai.provider.refHttpFail': 'AI 参考文本分析请求失败 ({status}): {detail}',
  'main.ai.provider.refEmpty': 'AI 参考文本分析返回为空',
  'main.ai.provider.refTimeout': 'AI 参考文本分析请求超时（60秒），请检查网络连接或 API 配置',
} as const satisfies Record<string, string>

export const mainAiEn: Partial<Record<keyof typeof mainAiZh, string>> = {
  'main.ai.ipc.needKey': 'No API key for AI proofreading. Add one under "Settings > Proofreading config".',
  'main.ai.ipc.noKeyShort': 'No AI API key configured',
  'main.ai.ipc.correctFail': 'AI proofreading failed: {message}',
  'main.ai.ipc.explainFail': 'Explanation failed: {message}',
  'main.ai.ipc.refFail': 'AI analysis of the reference script failed: {message}',

  'main.ai.proof.catHomophone': 'A common speech-to-text mix-up of same-sound characters',
  'main.ai.proof.catIdiom': 'Fixed spelling of an idiom',
  'main.ai.proof.catUsage': 'Standard word usage',
  'main.ai.proof.entryNote': '{label} ({note})',
  'main.ai.proof.ruleHit': '{label}: "{correct}" is the right form here, not "{wrong}"',
  'main.ai.proof.distinction': 'Both words are valid; judge by meaning: {note}',
  'main.ai.proof.refWins': 'Follow the reference script',

  'main.ai.provider.correctHttpFail': 'AI proofreading request failed ({status}): {detail}',
  'main.ai.provider.correctEmpty': 'The AI returned no content',
  'main.ai.provider.correctBadJson': 'The AI reply was not in the expected format; the raw text was returned',
  'main.ai.provider.correctTimeout': 'The AI proofreading request timed out (60s). Check the network or the API config',
  'main.ai.provider.explainHttpFail': 'AI explanation request failed ({status}): {detail}',
  'main.ai.provider.explainEmpty': 'The AI returned no content for this explanation',
  'main.ai.provider.explainBadJson': 'The AI reply was not in the expected format',
  'main.ai.provider.explainTimeout': 'The AI explanation request timed out (60s). Check the network or the API config',
  'main.ai.provider.refHttpFail': 'AI reference-text analysis request failed ({status}): {detail}',
  'main.ai.provider.refEmpty': 'The AI returned no content for the reference text',
  'main.ai.provider.refTimeout':
    'The AI reference-text analysis request timed out (60s). Check the network or the API config',
}
