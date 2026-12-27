const test=require('node:test')
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const source=file=>readFileSync(require.resolve('../release/public/yacht/'+file),'utf8')

test('桌面双开局按钮不被本款样式限制在20px',()=>{
  assert.match(source('style.css'),/@media\s*\(min-width:761px\)\s*\{\s*#entry .row a.gold\s*\{[^}]*font-size:22px/)
})
test('全保留时重掷按钮说明解锁方式，首掷和次数用尽优先',()=>{
  const code=source('table.js').match(/function rollLabel\([^)]*\)\s*\{[^}]+\}/)
  assert.ok(code)
  const label=require('node:vm').runInNewContext('('+code[0]+')')
  assert.equal(label(0,false),'掷骰')
  assert.equal(label(1,true),'全保留 · 点骰取消')
  assert.equal(label(2,false),'重掷 · 余 1 次')
  assert.equal(label(3,true),'已掷三次')
})
