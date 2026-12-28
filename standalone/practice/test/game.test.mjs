import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
test('选角后进入训练，不能重复选角',()=>{
 const a=start('A',12)
 const b=step(a,'pick',2)
 assert.equal(b.hero,2)
 assert.equal(b.phase,'draft')
 assert.throws(()=>step(b,'pick',0))
 assert.equal(a.phase,'pick')
})
test('两次三选一后开打，自动拍与手动拍交替',()=>{
 let s=step(start('B',1),'pick',0)
 assert.equal(new Set(s.offers).size,3)
 s=step(step(s,'draft',0),'draft',1)
 assert.equal(s.phase,'skill')
 s=step(s,'skill',0)
 assert.equal(s.phase,'auto')
 assert.ok(s.enemy<100)
 assert.equal(step(s,'auto').beat,2)
})
test('首场超时淘汰，结算后拒绝出招',()=>{
 let s=step(start('x',10),'pick',0)
 s=step(step(s,'draft',0),'draft',0)
 for(let j=0;j<6;j++)s=step(s,s.phase,s.phase==='skill'?2:0)
 assert.equal(s.phase,'end')
 assert.throws(()=>step(s,'skill'))
})
import {history} from '../rules.mjs'
test('三造型通关，持久化逐步还原并拒绝断步、串局和坏版本',()=>{
 for(let hero=0;hero<3;hero++){
  let s=step(start('a',1),'pick',hero)
  const states=[]
  while(s.phase!=='end'){
   states.push(s)
   const priority=s.offers.map(x=>[5,4,7,2,1,3,8,4,3,2,6,9,6,3,3][x])
   s=step(s,s.phase,s.phase==='draft'?priority.indexOf(Math.max(...priority)):s.phase==='skill'&&s.hp<46?2:0)
  }
  assert.equal(s.enemy,0)
  assert.equal(s.round,4)
  assert.ok(s.score>=1451)
  const restored=history(JSON.parse(JSON.stringify(s)))
  assert.deepEqual(restored,[...states,s])
  assert.throws(()=>history({...s,id:'b'}))
  assert.throws(()=>history({...s,v:2}))
  assert.throws(()=>history({...s,log:s.log.slice(1)}))
  assert.throws(()=>history({...s,log:s.log.slice(0,-1)}))
 }
})
test('首场后外景只奖励一次，跳过仍能继续',()=>{
 let s=step(start('spot',1),'pick',1)
 s=step(step(s,'draft',0),'draft',0)
 while(['skill','auto'].includes(s.phase))s=step(s,s.phase)
 assert.equal(s.phase,'clear')
 s=step(s,'clear')
 assert.equal(s.phase,'location')
 assert.equal(step(s,'location',0).score,s.score)
 const found=step(s,'location',1)
 assert.equal(found.score,s.score+250)
 assert.equal(found.phase,'draft')
 assert.throws(()=>step(found,'location',1))
})
