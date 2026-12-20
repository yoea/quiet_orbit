import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { projectRoot, stripComments } from './class-attrs'
import { ENTRY_TEMPLATES, applyTemplateToText, templateApplied } from '../lib/client/entry-templates'

const EDITOR = 'components/DiaryEditor.tsx'
const DIALOG = 'components/PrefsDialog.tsx'
const PREFS = 'lib/client/prefs.ts'
const TEMPLATES = 'lib/client/entry-templates.ts'

function code(rel: string): string {
  return stripComments(readFileSync(join(projectRoot, rel), 'utf8'))
}

describe('写作模板', () => {
  it('T1 预设模板含「每周回顾」及五个维度，标题带日期', () => {
    const tpl = ENTRY_TEMPLATES.find((t) => t.name === '每周回顾')
    expect(tpl, '缺少「每周回顾」模板').toBeTruthy()
    const body = tpl!.build(new Date(2026, 11, 20))
    expect(body.split('\n')[0]).toBe('2026-12-20 每周回顾')
    for (const heading of ['## 身体', '## 社交', '## 兴趣', '## 成长', '## 情绪']) {
      expect(body, `模板缺少 ${heading}`).toContain(heading)
    }
  })

  it('T2 空正文直接填入；已有正文追加而不覆盖；重复应用是幂等的', () => {
    const tpl = ENTRY_TEMPLATES[0]
    const now = new Date(2026, 11, 20)
    expect(applyTemplateToText('', tpl, now)).toBe(tpl.build(now))
    const first = applyTemplateToText('', tpl, now)
    expect(applyTemplateToText(first, tpl, now), '同一模板不应重复追加').toBe(first)
    expect(templateApplied(first, tpl, now)).toBe(true)
    const next = applyTemplateToText('已经写了一半', tpl, now)
    expect(next.startsWith('已经写了一半\n\n')).toBe(true)
    expect(next).toContain('2026-12-20 每周回顾')
    expect(next).toContain('已经写了一半')
  })

  it('T3 模板按钮与提示在同一 isPromptVisible 块内，标签取模板 name', () => {
    const src = code(EDITOR)
    const start = src.indexOf('{isPromptVisible && (')
    const end = start >= 0 ? src.indexOf('\n      )}', start) : -1
    expect(start, '找不到 isPromptVisible 渲染块').toBeGreaterThan(-1)
    expect(end, '找不到 isPromptVisible 渲染块的结尾').toBeGreaterThan(start)
    const block = src.slice(start, end)
    expect(block, '模板按钮必须放在提示旁（同一个 isPromptVisible 块内）').toContain('ENTRY_TEMPLATES.map')
    expect(block, '按钮文案必须取模板名称').toContain('tpl.name')
    expect(block, '点击要写入模板').toContain('insertTemplate(tpl)')
    expect(block.indexOf('setPromptIdx'), '提示按钮应排在模板前').toBeLessThan(block.indexOf('ENTRY_TEMPLATES.map'))
    // 不得为模板单开偏好键：显示与否必须跟随 PROMPT_KEY
    expect(code(PREFS), '模板不应新增独立偏好键').not.toContain('TEMPLATE')
  })

  it('T4 设置文案改为「显示每日提示及模板」，备注含模板且不超过 16 字', () => {
    const dlg = code(DIALOG)
    expect(dlg, '缺少新标签').toContain("label: '显示每日提示及模板'")
    const m = dlg.match(/PROMPT_KEY,[^\n]*hint: '([^']*)'/)
    expect(m, '找不到 PROMPT_KEY 的 hint').not.toBeNull()
    expect(m![1], '备注要提到模板').toContain('模板')
    expect(m![1].length, `备注 ${m![1].length} 字，超过 16 字会折行`).toBeLessThanOrEqual(16)
    expect(code(TEMPLATES).length).toBeGreaterThan(200)
  })

  it('T5 已插入后按钮变「已插入」并禁用，处理函数对重复点击直接返回', () => {
    const src = code(EDITOR)
    expect(src, '按钮状态必须按 templateApplied 判定').toContain('templateApplied(text, tpl, now)')
    expect(src, '已插入后按钮必须禁用').toContain("disabled={status === 'saving' || applied}")
    expect(src, '已插入后要给出状态反馈').toContain("applied ? '已插入' : tpl.name")
    const hStart = src.indexOf('function insertTemplate')
    expect(hStart, '找不到 insertTemplate').toBeGreaterThan(-1)
    const handler = src.slice(hStart, src.indexOf('const now = new Date()', hStart))
    expect(handler, '重复点击必须直接返回、不能再次追加').toContain('if (next === textRef.current) return')
  })
})
