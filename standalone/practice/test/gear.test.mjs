import test from 'node:test'
import assert from 'node:assert/strict'
import {gear, recipe, recipeOptions} from '../gear.mjs'
import {start,step} from '../rules.mjs'
import {workshop,tradeMenu} from '../table.mjs'
import {record,history} from '../archive.mjs'

test('道具箱配方只占用不同的散件，有货在前，选中一件后只列它能合成的十项',()=>{
  const parts=[2,0,1,0,45]
  const opts=recipeOptions(parts)
  assert.equal(opts.length,55)
  assert.equal(opts.filter(x=>x.slots).length,4)
  assert.ok(opts[0].slots)
  assert.ok(!opts.at(-1).slots)
  assert.equal(recipeOptions(parts,0).length,10)
  assert.equal(recipeOptions(parts,1).filter(x=>x.slots).length,2)
  for(const opt of opts.filter(x=>x.slots)){
    const [a,b]=opt.slots
    assert.notEqual(a,b)
    assert.equal(recipe(parts[a],parts[b]),opt.id)
    const s=step(start('recipe',1),'pick',0)
    s.bag=parts
    assert.equal(step(s,'craft',opt.slots).bag.at(-1),opt.id)
    assert.ok(gear[opt.id].parts.every(id=>id<10))
  }
})

const enter=(mode='tour')=>step(start('inventory',543,mode),'pick',0)

test('以旧换新只吃选中的两件散件或一件成品，可补齐指定配方，不产金、不占用下次抽卡',()=>{
  const s=enter()
  s.bag=[3,0,3,10,9]
  const parts=step(s,'trade',[2,0,7])
  assert.deepEqual(parts.bag,[0,10,9,7])
  assert.deepEqual(step(parts,'craft',[2,3]).bag,[0,10,61])
  const whole=step(s,'trade',[3,0])
  assert.deepEqual(whole.bag,[3,0,3,9,0])
  assert.equal(whole.gold,s.gold)
  assert.equal(whole.crafts,0)
  assert.deepEqual(step(whole,'reroll').shop,step(s,'reroll').shop)
  assert.throws(()=>step(whole,'trade',[0,1,2]),/本月/)
  assert.deepEqual(s.bag,[3,0,3,10,9])
})

test('换片场只换当月橙格效果，不能重复换当前片场或再换散件，下个月恢复额度',()=>{
  const s=enter()
  s.bag=[0,1,11]
  s.rival.spots=[17,25]
  s.rival.stage=0
  assert.throws(()=>step(s,'trade',[2,10]),/当前片场/)
  const next=step(s,'trade',[2,11])
  assert.deepEqual(next.rival,{...s.rival,stage:1})
  assert.deepEqual(next.bag,[0,1])
  assert.throws(()=>step(next,'trade',[0,1,3]),/本月/)
  let battle=step(next,'fight')
  const lead=battle.fight.units.find(u=>u.captain)
  assert.equal(lead.shield,Math.round(lead.max*.45))
  while(battle.phase==='battle')battle=step(battle,'tick')
  let follow=step(battle,'next')
  while(follow.phase!=='plan')follow=step(follow,({route:'route',event:'story',location:'spot',perk:'perk'})[follow.phase],0)
  assert.equal(step(follow,'trade',[0,1,4]).bag.at(-1),4)
})

test('已满装时一次换下指定装备并原位归还，排练也能换，非法格子不吞装备',()=>{
  for(const mode of ['tour','studio']){
    const s=enter(mode),pos=s.squad[0].pos
    s.squad[0].gear=[20,11]
    s.bag=[41,17,3]
    const next=step(s,'swapGear',[1,pos,0])
    assert.deepEqual(next.squad[0].gear,[17,11])
    assert.deepEqual(next.bag,[41,20,3])
    assert.deepEqual(step(next,'swapGear',[1,pos,1]).bag,[41,11,3])
    for(const args of [[-1,pos,1],[0,70,1],[0,pos,2],[1,pos,-1],[2,s.squad[1].pos,0],[0,pos,'0']])
      assert.throws(()=>step(s,'swapGear',args))
    assert.deepEqual(s.squad[0].gear,[20,11])
    assert.deepEqual(s.bag,[41,17,3])
  }
})

test('道具箱同款叠放，仍可区分两份同款合成或兑换，已穿满可以直接换装',()=>{
  const s=enter()
  s.bag=[0,1,0,0,3,18,18]
  s.squad[0].gear=[21,19]
  const render=(...ingredients)=>workshop(s,{wearer:s.squad[0].pos,ingredients})
  assert.equal((render().match(/class="part"/g)||[]).length,4)
  assert.match(render(),/篮球 ×3/)
  assert.match(render(0),/data-act="item:2"/)
  assert.match(render(0,2),/无限篮球/)
  assert.match(render(0,2),/data-act="craft"/)
  assert.match(render(0,2),/data-act="tradeMenu"/)
  assert.match(render(5),/data-act="tradeMenu"/)
  assert.match(render(5),/data-act="swapGear:1"/)
  assert.match(render(5),/换下/)
  assert.doesNotMatch(workshop(enter('studio'),{ingredients:[0,1]}),/以旧换新/)
})

test('以旧换新先显示消耗和 10 种散件、6 个片场，当前场地禁用，选择后才能确认',()=>{
  const s=enter()
  s.rival.stage=0
  const ui={ingredients:[0,1]}
  const html=tradeMenu(s,ui)
  assert.match(html,/篮球 ＋ 背带/)
  assert.match(html,/data-act="cancelTrade"/)
  assert.equal((html.match(/data-act="quote:/g)||[]).length,16)
  assert.match(html,/data-act="quote:10"[^>]*disabled/)
  assert.doesNotMatch(html,/data-act="trade:\d+"/)
  assert.match(tradeMenu(s,ui,0),/data-act="trade:0"/)
  const show=tradeMenu(s,ui,11)
  assert.match(show,/data-act="trade:11"/)
  assert.match(show,/开场 \+45% 护盾/)
  assert.deepEqual(s.bag,[0,1])
  const spent=step(s,'trade',[0,1,11])
  const done=workshop(spent,{ingredients:[]})
  assert.match(done,/本月已换到 伸缩舞台/)
  assert.doesNotMatch(done,/data-act="tradeMenu"/)
})

test('越界、重复、混用、排练、战斗均拒绝兑换，未穿装备和金币保持原样',()=>{
  const s=enter()
  s.bag=[0,1,11,17]
  for(const payment of [null,[],[0,1],[9,1],[99,0,1],[0,0,3],[2,3,4],[0,2,9],['2',0],[2,-1],[2,16],[2,3.2],[1,0,2,3]])
    assert.throws(()=>step(s,'trade',payment))
  assert.deepEqual(s.bag,[0,1,11,17])
  assert.equal(s.gold,10)
  assert.throws(()=>step(enter('studio'),'trade',[0,1,4]))
  assert.throws(()=>step(step(s,'fight'),'trade',[0,1,4]))
})

test('以旧换新从开局到结束保留完整日志，重拍仍保留片场及本月使用记录',()=>{
  let s=start('gear-tape',17)
  const path=[s],rows=[record(null,s,'start')]
  const act=(action,input=0)=>{
    const before=s
    s=step(s,action,input)
    rows.push(record(before,s,action,input))
    path.push(s)
  }
  act('pick',38)
  const stage=(s.rival.stage+1)%6
  act('trade',[0,1,10+stage])
  const beforeFight=s
  act('fight')
  while(s.phase==='battle')act('tick')
  act('retire')
  assert.deepEqual(history(JSON.parse(JSON.stringify(rows)),s.seq),JSON.parse(JSON.stringify(path)))
  assert.deepEqual(rows[2].input,[0,1,10+stage])
  const retaken=step({...s,phase:'result',fight:{won:false},retake:true,beforeFight},'retake')
  assert.equal(retaken.rival.stage,stage)
  assert.equal(retaken.traded,10+stage)
  assert.deepEqual(retaken.bag,[])
  assert.throws(()=>step(retaken,'trade',[0,1,3]),/本月/)
})
