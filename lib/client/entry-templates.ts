// 写作页的预设模板（纯本地静态内容，不触网）。
// 按钮只显示 name；点击后 build() 生成正文，再走 DiaryEditor 现有的正文/草稿链路
// （加密、草稿、离线缓存全部沿用，模板本身不进任何外部请求）。

export interface EntryTemplate {
  id: string
  /** 按钮上显示的名称 */
  name: string
  /** 生成模板正文；日期由调用时传入（默认今天），便于列表里区分每一周 */
  build: (now?: Date) => string
}

function formatDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const ENTRY_TEMPLATES: readonly EntryTemplate[] = [
  {
    id: 'weekly-review',
    name: '每周回顾',
    build: (now = new Date()) => `${formatDate(now)} 每周回顾

## 身体
这周运动了吗？睡眠和精神状态怎么样？

## 社交
这周和谁进行了有意义的交流？

## 兴趣
这周做了什么真正喜欢的事情？

## 成长
这周有什么新的收获？

## 情绪
这周最开心和最难受的时刻是什么？`,
  },
]

/** 模板标题行（首行）是否已在正文里出现 —— 按整行精确匹配，避免正文里顺带提到名字被误判。 */
export function templateApplied(current: string, template: EntryTemplate, now: Date = new Date()): boolean {
  const title = template.build(now).split('\n')[0].trim()
  return current.split('\n').some((line) => line.trim() === title)
}

/** 空正文直接写入模板；已有内容追加到末尾；当天该模板已在正文里则不再重复插入。 */
export function applyTemplateToText(current: string, template: EntryTemplate, now?: Date): string {
  if (templateApplied(current, template, now)) return current
  const body = template.build(now)
  return current.trim() ? `${current.trimEnd()}\n\n${body}` : body
}
