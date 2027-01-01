const assert=require('node:assert/strict'),test=require('node:test')
require('../release/public/rail/engine.js')
require('../release/public/rail/journal.js')
test('四人封标隐藏与非法操作',()=>{
 let s=Rail.run(8,4,{});assert.equal(s.phase,'build')
 assert.throws(()=>Rail.run(8,4,{[s.key]:{0:80}}))
 let m={};while(s.phase!=='bid'){m[s.key]=s.suggest;s=Rail.run(8,4,m)}
 assert.throws(()=>Rail.run(8,4,{...m,[s.key]:{c:0,p:999}}))
 m[s.key]={c:0,p:20};s=Rail.run(8,4,m)
 assert.equal(s.player,1);assert.equal(s.bids,null);assert.deepEqual(s.deals,[])
})
test('1到4人完整八轮，恢复、分红及资产',()=>{
 for(let n=1;n<=4;n++)for(let seed=1;seed<=5;seed++){
 let m={},s
 for(let j=0;j<110;j++){
 s=Rail.run(seed,n,m)
 if(s.phase==='final')break
 if(s.phase==='report')for(let i=0;i<4;i++){
 const amount=s.h[i].reduce((v,k,c)=>v+k*s.last[c]/9,0)
 assert.ok(Math.abs(amount-s.dividend[i])<1e-6)
 }
 m[s.key]=s.suggest
 }
 assert.equal(s.phase,'final');assert.equal(s.history.length,8)
 assert.deepEqual(s,Rail.run(seed,n,JSON.parse(JSON.stringify(m))))
 assert.deepEqual(s.end,s.history.at(-1).scores)
 }
})
test('同屏转卖实际成交并转移股份和现金',()=>{
 let m={},s
 for(let j=0;j<60;j++){
 s=Rail.run(8,4,m)
 if(s.t===3&&s.phase==='trade')break
 m[s.key]=s.phase==='bid'?{}:s.suggest
 }
 assert.equal(s.player,0);assert.ok(s.sell.includes(0))
 m[s.key]={sell:{c:0,p:s.floor[0]}}
 let z=Rail.run(8,4,m);assert.equal(z.player,1)
 m[z.key]={buy:{c:0,p:s.floor[0]+2}}
 for(let i=2;i<=3;i++){z=Rail.run(8,4,m);m[z.key]={}}
 z=Rail.run(8,4,m)
 assert.deepEqual(z.deals,[[0,0,1,s.floor[0]+1]])
 assert.equal(z.boss[0],1)
 assert.equal(z.h[0][0],0)
 assert.equal(z.h[1][0],1)
})

test('重开隔离，持久化逐步还原不调用电脑或随机数，拒绝缺步、乱序与未知版本',()=>{
 for(let n=1;n<=4;n++){
  const log=RailLog.start(79,n)
  assert.notEqual(log.id,RailLog.start(79,n).id)
  const expected=[]
  for(let j=0;j<110;j++){
   const s=RailLog.read(log).state
   expected.push(JSON.stringify(s))
   if(s.phase==='final')break
   RailLog.act(log,s.suggest)
  }
  assert.equal(log.result.reason,'八轮结束')
  const saved=JSON.stringify(log),fn=Rail.run
  Rail.run=()=>{throw Error('不能重新模拟')}
  try{
   const restored=JSON.parse(saved)
   assert.deepEqual(RailLog.frames(restored).map(s=>JSON.stringify(s)),expected)
   for(const change of [l=>l.steps.splice(2,1),l=>l.steps.reverse(),l=>l.version++,l=>l.steps.pop(),l=>l.steps[1].action=null]){
    const bad=JSON.parse(saved);change(bad);assert.throws(()=>RailLog.read(bad))
   }
  }finally{Rail.run=fn}
 }
})
test('教学关实际竞股、夺权、转卖和快线，错答不前进，整局独立可回放',()=>{
 const normal=RailLog.start(310,1),baseline=JSON.stringify(normal)
 let log=RailLog.lesson()
 const inputs=[{0:3},4,{c:1,p:15},{0:9},true,{c:1,p:23},{1:13},1,{}, {sell:{c:0,p:5}},{1:11},true]
 for(const [j,input] of inputs.entries()){
  const prior=JSON.stringify(log)
  assert.throws(()=>RailLog.act(log,{0:-1}))
  assert.equal(JSON.stringify(log),prior)
  if(j===1)assert.throws(()=>RailLog.act(log,36))
  if(j===7)assert.throws(()=>RailLog.act(log,0))
  RailLog.act(log,input)
  log=JSON.parse(JSON.stringify(log))
  const s=RailLog.read(log).state
  if(j===0)assert.equal(s.dividend[0],4)
  if(j===5){assert.equal(s.boss[1],0);assert.equal(s.boss[0],2);assert.deepEqual(s.bids[1].map(b=>b.bid),[23,21])}
  if(j===9)assert.ok(s.deals.some(d=>d.join()==='0,0,1,11'))
  if(j===10)assert.ok(s.fast[1]&(1<<11))
 }
 assert.equal(log.result.reason,'教学完成')
 assert.deepEqual(log.result.winners,[])
 assert.equal(log.result.scores[0],98)
 assert.equal(RailLog.frames(log).length,13)
 assert.equal(JSON.stringify(normal),baseline)
 assert.throws(()=>RailLog.act(log,true))
})
