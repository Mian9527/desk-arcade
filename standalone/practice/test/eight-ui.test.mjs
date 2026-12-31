import test from 'node:test'
import assert from 'node:assert/strict'
import { start, step } from '../rules.mjs'
import { table, synergyInfo, teamInfo } from '../table.mjs'
import { album } from '../ui.mjs'
import { traits } from '../roster.mjs'

const plan=()=>step(start('eight-ui',1325,'studio'),'pick',0)
test('排练保留六个常规阵容，四个八人阵容能直接切换并显示当前选项',()=>{
  const s=plan(), home=table(s,{})
  assert.equal(home.match(/data-act="band:/g)?.length,6)
  for(const [tag,title] of Object.entries({球场:'篮球风暴',鸡群:'机甲继承',唱跳:'连续演出',背带:'断带狂暴'})){
    assert.ok(home.includes('data-act="eight:'+tag+'"'))
    const body=table(step(s,'eight',tag),{})
    assert.ok(body.includes(title))
    assert.ok(body.match(/<button[^>]*aria-pressed="true"/g).some(line=>line.includes('eight:'+tag)))
  }
})

test('羁绊区分主力与特招，七人不亮八人档，图鉴只为四项显示八档',()=>{
  const s=step(plan(),'eight','鸡群')
  const info=synergyInfo(s,'鸡群')
  assert.ok(info.includes('7 名鸡群主力')&&info.includes('特招 +1')&&info.includes('机甲继承'))
  assert.ok(table(s,{}).includes('8/8'))
  const short=step(s,'move',[s.squad.find(u=>u.id===30).pos,48])
  assert.ok(table(short,{}).includes('7/8'))
  assert.ok(!table(short,{}).includes('>8/8<'))
  const eight=traits.filter((tag,entry)=>{
    const [cards,detail]=album({tab:1,entry,earned:new Set()}).split('<aside')
    assert.doesNotMatch(cards,/2 \/ 4 \/ 6/)
    return detail.includes('2 / 4 / 6 / 8 人')
  })
  assert.deepEqual(eight,['球场','鸡群','唱跳','背带'])
})

test('赛程 7 位鸡群主力可定向特招，买后不再提供购买或返金提示',()=>{
  const cast=step(plan(),'eight','鸡群')
  assert.ok(!synergyInfo(cast,'鸡群').includes('data-act="scout:'))
  const s={...cast,mode:'tour',perks:[],gold:8}
  assert.ok(synergyInfo(s,'鸡群').includes('data-act="scout:鸡群"'))
  const hired=step(s,'scout','鸡群')
  assert.ok(!synergyInfo(hired,'鸡群').includes('data-act="scout:'))
  assert.ok(!teamInfo(hired,{}).includes('立得 3 金'))
})
