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
test('记录缺字段、矛盾赢家、空操作及损坏裁决全部拒绝',()=>{
 const log=RailLog.start(79,1)
 for(let i=0;i<110&&!log.result;i++)RailLog.act(log,RailLog.read(log).state.suggest)
 for(const change of [
 a=>delete a.initial.cash,a=>delete a.seats,a=>delete a.seed,
 a=>delete a.steps.find(e=>e.after.phase==='report').after.routes,
 a=>delete a.steps.find(e=>e.after.phase==='report'&&e.after.t===1).after.bids,
 a=>a.steps[0].action={},a=>delete a.result.reason,
 a=>a.result.winners=[(a.result.winners[0]+1)%4]
 ]){const a=structuredClone(log);change(a);assert.throws(()=>RailLog.read(a))}
})
test('续局历史漂移时拒绝提交且不改存档',()=>{
 const log=RailLog.start(79,1)
 RailLog.act(log,RailLog.read(log).state.suggest)
 const before=JSON.stringify(log),original=Rail.run
 Rail.run=(...a)=>{const s=original(...a);s.cash[0]++;return s}
 try{assert.throws(()=>RailLog.act(log,true));assert.equal(JSON.stringify(log),before)}finally{Rail.run=original}
})
test('旧版完整记录可迁移，损坏旧版被拒绝，保留局号和结果',()=>{
 const a=RailLog.lesson()
 const inputs=[{0:3},4,{c:1,p:15},{0:9},true,{c:1,p:23},{1:13},1,{}, {sell:{c:0,p:5}},{1:11},true]
 for(const x of inputs)RailLog.act(a,x)
 const legacy=JSON.parse(JSON.stringify(a));legacy.version=1;delete legacy.stamp
 const fixed=RailLog.migrate(legacy)
 assert.equal(fixed.id,a.id);assert.deepEqual(fixed.result,a.result)
 assert.deepEqual(RailLog.frames(fixed),RailLog.frames(a))
 for(const change of [b=>delete b.seed,b=>delete b.steps[2].after.bids,b=>b.steps[0].action={}]){const bad=structuredClone(legacy);change(bad);assert.throws(()=>RailLog.migrate(bad))}
})
test('大厅与规则标明联机人数',()=>{
 const fs=require('node:fs')
 assert.match(fs.readFileSync(require.resolve('../release/public/index.html'),'utf8'),/2–4 人联机/)
})
test('联机适配器按座位隔离，2至4人完成八轮并独立还原日志',()=>{
 const spec=require('../release/online-rail.cjs')
 assert.equal(spec.requirePresent,true);assert.equal(spec.onlineOnly,true)
 assert.equal(spec.localGame,undefined)
 for(let n=2;n<=4;n++){
  const d=spec.create({},4,n)
  for(let i=0;i<120&&!d.frame().finish;i++){
   const f=d.frame(),s=f.view(f.turn).rail
   const other=f.view((f.turn+1)%n).rail
   assert.equal(other.suggest,undefined);assert.equal(other.options,undefined)
   if(s.phase==='bid')assert.equal(other.bids,null)
   assert.throws(()=>f.answer({key:'old',action:s.suggest},f.turn))
   assert.throws(()=>f.answer({key:s.key,action:s.suggest},(f.turn+1)%n))
   f.answer({key:s.key,action:s.suggest},f.turn)
  }
  assert.ok(d.frame().finish)
  const log=JSON.parse(JSON.stringify(d.archiveAnswer()))
  assert.equal(log.mode,'联机')
  const run=Rail.run;Rail.run=()=>{throw Error('不能重跑电脑')}
  try{assert.deepEqual(RailLog.read(log).state.end,d.frame().scores)}finally{Rail.run=run}
 }
})
