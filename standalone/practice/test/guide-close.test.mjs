import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

test('玩法标题只显示一个公共关闭图标，按钮可按“关闭”找到',()=>{
  const page=readFileSync(new URL('../index.html',import.meta.url),'utf8')
  const title=page.match(/<h2\b[^>]*\bid="help"[^>]*>([\s\S]*?)<\/h2>/)?.[1]
  assert.ok(title)
  const buttons=[...title.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)]
  assert.equal(buttons.length,1)
  const [,attributes,label]=buttons[0]
  assert.match(attributes,/\baria-label="关闭"/)
  assert.match(attributes,/\bclass="[^"]*\barcade-guide-close\b/)
  assert.equal(label.trim(),'','公共玩法样式已画出叉号，按钮里不能再印一个')
})
