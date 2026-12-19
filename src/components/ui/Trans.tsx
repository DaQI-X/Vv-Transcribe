/**
 * 整句里要强调某几位时用这个组件（#256）
 *
 * 字典存的是**整句**，数字被写成 `{count}` 这样的占位符。以前那句是 JSX 里拼的
 * （`共 <strong>{n}</strong> 段`），抽成整句之后 `<strong>` 会跟着丢掉。
 * 不想为此把一句拆成 pre/mid/post 三格：中文的「共 3 段」在英文里是「3 segments」，
 * 拆段等于每加一种语言就重排一次语序，而且字典里再看不出这是一句话。
 * 所以按占位符分段渲染，`bold` 里点名哪几位要加粗。
 */
import { resolveMessage, splitMessage, useI18n, type MessageKey, type MessageVars } from '@/i18n'

export function Trans({
  k,
  vars,
  bold,
}: {
  k: MessageKey
  vars?: MessageVars
  /** 要加粗的占位符名字，如 `['count']` */
  bold?: string[]
}) {
  // 只为订阅：这句话是渲染期现取的，不订阅就不随语言重画
  useI18n()
  const names = new Set(bold ?? [])
  return (
    <>
      {splitMessage(resolveMessage(k), vars).map((part, i) =>
        part.name && names.has(part.name) ? <strong key={i}>{part.text}</strong> : part.text
      )}
    </>
  )
}
