'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const root=path.resolve(__dirname,'../release/public/safari')
const read=name=>fs.readFileSync(path.join(root,name),'utf8')
const E=require('../release/public/safari/engine.js')
const reload=g=>E.restore(JSON.stringify(g))
const target=(l,id)=>{
 const a=E.subjects(l).find(a=>a.id===id)
 E.aim(l,a.x,a.y,Math.min(225/a.h,360/a.w))
 E.focus(l)
 return E.evaluate(l)
}
function trace(l){
 for(const m of E.tracks(l))if(!m.done)E.track(l,m.x,m.y)
 assert.equal(l.marks,3)
}
function waitFor(g,id,condition){
 for(let j=0;j<105&&g.phase==='live';j++){
  const v=target(g.leg,id)
  if(v.a.id===id&&condition(v))return E.shoot(g).photo
  E.tick(g,1)
 }
 assert.fail('no viable frame for '+id)
}
// Read field cues and the meter like a player. Never alter the deadline, scores,
// shutters or positions. For a sequence keep whichever action appears first.
function solveAssignment(g,r){
 const l=g.leg, wanted=E.species[r.target]
 if(r.kind==='rare')trace(l)
 const taken=new Set()
 while(g.phase==='live'){
  let v
  if(r.kind==='pair'){
   const e=E.encounter(l)
   if(e?.active){
    E.aim(l,e.x,e.y,1);E.focus(l);v=E.evaluate(l)
   }
  }else v=target(l,r.target)
  if(v&&v.score>=r.need&&!v.a.scared&&(r.kind==='pair'?v.story>=0:v.a.id===r.target)
   &&(r.kind!=='pose'||v.a.pose===wanted.pose)&&(r.kind!=='alt'||v.a.pose===wanted.alt)
   &&(r.kind!=='series'||v.a.special&&!taken.has(v.a.pose))
   &&(r.kind!=='light'||v.parts[4]>=r.light)){
   const p=E.shoot(g).photo
   assert.ok(E.validPhoto(p));taken.add(p.pose)
   if(E.progress(g).ok)return
  }
  E.tick(g,1)
 }
 assert.fail(JSON.stringify([g.seed,g.stage,l.gear,r.label,l.sky,...taken]))
}
test('开场对焦、裁切和构图，拍到两种获胜，同种不重复计分',()=>{
 const g=E.create(),l=g.leg
 const before=E.evaluate(l)
 assert.equal(before.a.name,'梅花鹿')
 assert.equal(E.focus(l),true)
 const after=E.evaluate(l)
 assert.equal(after.score-before.score,26)
 assert.equal(after.score,89)
 E.shoot(g);E.shoot(g)
 assert.equal(E.progress(g).portfolio,89)
 assert.equal(E.progress(g).ok,false)
 E.aim(l,822,419,2)
 assert.ok(E.evaluate(l).clip>0)
 waitFor(g,1,v=>v.score>=65)
 const p=E.progress(g)
 assert.equal(p.ok,true)
 E.finish(g);E.finish(g)
 assert.ok(E.won(g));assert.equal(g.history.length,1)
 assert.equal(E.advance(g),false)
 assert.deepEqual(E.create().leg.shots,[])
})
test('空镜耗片、计时结束与重开',()=>{
 const g=E.create()
 E.aim(g.leg,-2,-3,.2)
 assert.deepEqual(E.frame(g.leg),{x:0,y:0,w:500,h:312.5})
 assert.equal(E.focus(g.leg),false)
 for(let i=0;i<10;i++)assert.equal(E.shoot(g).photo,null)
 assert.equal(E.shoot(g),null);assert.equal(g.phase,'result');assert.equal(E.won(g),false)
 const h=E.create()
 E.tick(h,-1);E.tick(h,NaN);E.tick(h,89.9)
 assert.equal(h.phase,'live')
 E.tick(h,1);assert.equal(h.phase,'result');assert.equal(h.leg.t,90)
 assert.equal(h.film,10);assert.equal(E.won(h),false)
})
test('足迹按位置去重，追踪靴与向导的作用，稀有物种可拍',()=>{
 for(const place of [0,1]){
  const g=E.create(true,0)
  E.depart(g,place,0)
  const l=g.leg,m=E.tracks(l)[1]
  assert.equal(E.subjects(l).length,3)
  assert.equal(E.track(l,12,23),false)
  assert.equal(E.track(l,m.x,m.y),true)
  assert.equal(E.track(l,m.x,m.y),false)
  assert.equal(l.marks,place?3:2)
  trace(l)
  assert.ok(waitFor(g,4*place+3,v=>v.score>=76))
  assert.ok(E.progress(g).extra)
 }
 const g=E.create(true,0);E.depart(g,0,3)
 const m=E.tracks(g.leg)[0];E.track(g.leg,m.x,m.y)
 assert.equal(g.leg.marks,3)
})
test('遮挡影响分数，按下快门后才受惊，潜伏抑制噪声',()=>{
 const g=E.create(true,0)
 E.depart(g,0,1);const l=g.leg
 assert.ok(target(l,1).block>.2)
 E.aim(l,1300,740,9)
 assert.equal(l.z,3.2)
 target(l,0);const shot=E.shoot(g).photo
 assert.ok(E.validPhoto(shot));assert.equal(E.evaluate(shot).a.scared,false)
 assert.equal(E.subjects(l).find(a=>a.id===0).scared,true)
 E.tick(g,5)
 assert.equal(E.subjects(l).find(a=>a.id===0).scared,false)
 assert.ok(E.validPhoto(shot));assert.equal(E.validPhoto({...shot,score:1}),false)
 E.tick(g,5);l.blind=true;target(l,2)
 assert.equal(l.z,1.6)
 E.shoot(g)
 assert.ok(l.noise<40)
})
test('补给点、保留余片、相同委托不能重复结算，空手四站失败',()=>{
 const g=E.create(true,0)
 assert.ok(!E.depart(g,3,1));assert.ok(E.depart(g,0,1,true))
 assert.equal(g.credits,0);assert.equal(g.film,16)
 assert.ok(!E.depart(g,1,1))
 E.tick(g,110);assert.ok(E.advance(g))
 assert.ok(!E.depart(g,1,1,true))
 for(let i=1;i<=3;i++){
  const film=g.film
  E.depart(g,1,1);assert.ok(g.film>=film+2)
  E.finish(g);E.finish(g)
  assert.equal(E.advance(g),i!==3)
 }
 assert.equal(g.history.length,4);assert.equal(g.total,0);assert.ok(!E.won(g))
})
test('动态委托不能仅靠高分，错误姿态或光线不够时需等待',()=>{
 const g=E.create(true,0)
 E.depart(g,0,0);E.finish(g);E.advance(g)
 for(const place of [0,1]){
  const h=reload(g),r=E.routes(h)[place]
  E.depart(h,place,0)
  waitFor(h,r.target,v=>v.score>=r.need&&(place?!v.a.special:v.parts[4]<r.light))
  assert.equal(E.progress(h).ok,false)
 }
})
test('四站参考策略可胜，营地、拍摄中、结算均可往返存档',()=>{
 for(let seed=0;seed<12;seed++){
  let g=E.create(true,seed)
  for(let stage=0;stage<4;stage++){
   const place=stage%2,r=E.routes(g)[place]
   assert.deepEqual(reload(g),g)
   E.depart(g,place,r.kind==='light'?2:0)
   trace(g.leg)
   solveAssignment(g,r)
   assert.ok(E.progress(g).ok)
   E.tick(g,5)
   for(let i=0;i<2;i++)if(place*4+i!==r.target){
    waitFor(g,place*4+i,v=>v.score>=65)
    E.tick(g,5)
   }
   assert.deepEqual(reload(g),g)
   g=reload(g);E.finish(g)
   assert.deepEqual(reload(g),g)
   E.advance(g)
  }
  assert.equal(g.contracts,4)
  assert.ok(E.won(g));assert.ok(g.found.length>=4)
 }
})
test('两地四站所有委托组合均有可行帧，不依赖指定装备',()=>{
 const kinds=new Set()
 for(let seed=0;seed<12;seed++)for(let stage=0;stage<4;stage++)for(const place of [0,1])for(let gear=0;gear<4;gear++){
  const g=E.create(true,seed);g.stage=stage
  const r=E.routes(g)[place]
  kinds.add(r.kind)
  E.depart(g,place,gear)
  solveAssignment(g,r)
  assert.ok(E.progress(g).ok)
 }
 assert.deepEqual([...kinds].sort(),['alt','any','light','pair','pose','rare','series'])
})
test('不完整、错误或越界存档被拒绝',()=>{
 const g=E.create(true,2)
 E.depart(g,1,2)
 for(const raw of [null,'null','{','[]','true'])assert.equal(E.restore(raw),null)
 for(const patch of [{credits:-1},{found:[0,0]},{history:{}},{phase:'bad'},{film:0},{stage:4},{v:9},{contracts:1}])assert.equal(reload({...g,...patch}),null)
 for(const patch of [{gear:8},{event:null},{t:111},{z:0},{focus:42},{fear:[null,1,2,3]},{marks:9},{shots:[{}],spent:1}])assert.equal(reload({...g,leg:{...g.leg,...patch}}),null)
})
test('资源、脚本顺序、独立命名与页面控制绑定',()=>{
 const html=read('index.html'),app=read('app.js')
 assert.ok(html.includes('<title>林野镜头</title>')&&html.includes('href="/"'))
 assert.ok(html.includes('<script defer src="/chat.js" data-chat="public" data-collapse="all"></script><script defer src="/solo.js"></script>'))
 assert.doesNotMatch(html,/\son\w+=|<script(?! defer)|https?:|<style/)
 assert.doesNotMatch(app,/fetch\(|getUserMedia|XMLHttpRequest|WebSocket|KeyB/)
 for(const name of fs.readdirSync(root)){
  assert.match(name,/^[a-z]+\.(js|css|html|svg)$/)
  if(name.endsWith('.js'))new vm.Script(read(name))
 }
 for(const [,id] of app.matchAll(/(?:on|text|\$)\('([a-z]+)'/g))assert.ok((html+app).includes('id="'+id+'"'),id)
 assert.match(read('cover.svg'),/viewBox="0 0 1200 900"/)
 for(const [,src] of html.matchAll(/(?:src|href)="([a-z]+\.[a-z]+)"/g))assert.ok(fs.existsSync(path.join(root,src)))
})


// Minimal event and canvas doubles exercise script wiring without a browser or a server.
function harness(denied=false,seed=1){
 const store=new Map(), nodes=new Map(), activity=[]
 let paints=0,clock=0,frame
 const ctx=new Proxy({
  drawImage(){paints++},
  createLinearGradient(){return {addColorStop(){}}},
  createRadialGradient(){return {addColorStop(){}}}
 },{get:(o,k)=>o[k]??(()=>{})})
 class Element{
  constructor(){
   this.events={};this.dataset={};this.width=480;this.height=300
  }
  set innerHTML(v){
   this.html=v;this.buttons=Array.from(v.matchAll(/<button/g),()=>new Element())
   for(const [,id] of v.matchAll(/id="(\w+)"/g))nodes.set(id,new Element())
  }
  setAttribute(){}
  getBoundingClientRect(){return {left:0,top:0,width:1440,height:810}}
  setPointerCapture(){}
  getContext(){return ctx}
  addEventListener(name,fn){this.events[name]=fn}
  emit(name,e={}){this.events[name]?.(e)}
  closest(){return false}
  showModal(){this.open=true}
  close(){this.open=false}
  querySelectorAll(q){return q==='button'?this.buttons:q==='.routes button'?this.buttons.slice(0,2):this.buttons.slice(2,6)}
  querySelector(q){if(q==='canvas'||q==='.row')return new Element();return null}
  append(){}
 }
 const document=new Element(),window=new Element()
 document.innerHTML=read('index.html')
 document.getElementById=k=>nodes.get(k)
 document.createElement=()=>new Element()
 window.ArcadeSolo={active:b=>activity.push(b)}
 window.scrollTo=()=>{}
 const scope=vm.createContext({
  Math:Object.assign(Object.create(Math),{random:()=>(seed>>>0)/4294967296}),
  window,globalThis:window,document,performance:{now:()=>clock},requestAnimationFrame:cb=>{frame=cb},
  localStorage:{
   getItem(k){if(denied)throw Error('denied');return store.get(k)??null},
   setItem(k,v){if(denied)throw Error('denied');assert.match(k,/^safari\./);store.set(k,v)}
  },Path2D:class{constructor(d){assert.doesNotMatch(d,/NaN|undefined/)}}
 })
 for(const name of ['ecology','engine','wildlife','scene','app'])vm.runInContext(read(name+'.js'),scope)
 return {window,document,store,activity,get:id=>nodes.get(id),click:id=>nodes.get(id).emit('click'),
  tick:()=>{clock+=100;frame(clock)},paints:()=>paints}
}
test('脚本事件联动，短局拍摄、键盘、暂停、切后台与禁写环境',()=>{
 const h=harness(true),{get,click,tick,activity,window,document}=h
 assert.equal(get('notice').hidden,false)
 click('quick');tick()
 assert.equal(activity.at(-1),true)
 const press=code=>window.emit('keydown',{code,target:document,preventDefault(){}})
 press('KeyF');press('Space');tick()
 assert.equal(get('film').textContent,'余 9 张')
 window.emit('arcade-pause');assert.equal(activity.at(-1),false)
 press('Space');tick();assert.equal(get('film').textContent,'余 9 张')
 get('popup').buttons[0].onclick()
 assert.equal(activity.at(-1),true)
 document.hidden=true;document.emit('visibilitychange')
 assert.equal(activity.at(-1),false)
 document.hidden=false;get('popup').buttons[0].onclick()
 window.emit('blur');get('popup').buttons[2].onclick()
 assert.equal(get('safari').dataset.screen,'menu')
 click('album');click('return');click('book');click('return')
 click('quick');for(let i=0;i<10;i++)click('shoot')
 assert.equal(get('safari').dataset.screen,'result')
 click('again');assert.equal(get('film').textContent,'余 10 张')
 assert.ok(h.paints()>0)
})
test('营地选择、触控对焦、局中返回续玩与结算底片',()=>{
 const h=harness(),{get,click,tick,store}=h
 click('tour');get('camp').buttons[1].onclick();click('go');tick()
 const ev={pointerId:1,button:0,clientX:828,clientY:428}
 get('field').emit('pointerdown',ev)
 get('field').emit('pointerup',ev)
 click('shoot');tick()
 const g=E.restore(store.get('safari.trip'))
 assert.equal(g.leg.place,1);assert.equal(g.leg.shots.length,1)
 assert.equal(g.leg.shots[0].focus,0)
 click('pause');get('popup').buttons[2].onclick()
 click('resume');tick()
 assert.equal(get('film').textContent,'余 '+g.film+' 张')
 click('end')
 if(get('popup').open)get('popup').buttons[1].onclick()
 assert.equal(get('safari').dataset.screen,'result')
 click('reel');click('return');click('again')
 assert.equal(E.restore(store.get('safari.trip')).stage,1)
})
test('所有栖息地、天气、普通与珍稀动物绘制分支可执行',()=>{
 const {window,paints}=harness()
 for(let place=0;place<2;place++)for(let sky=0;sky<4;sky++){
  const l=E.create().leg
  l.place=place;l.sky=sky;trace(l)
  for(const t of [0,2.4,5.6,7.7]){
   l.t=t
   window.SafariScene.paint(l)
  }
 }
 assert.ok(paints()>=64)
})



const ecology=require('../release/public/safari/ecology.js')
function pairShot(g){
 const l=g.leg
 const e=E.encounter(l)
 assert.ok(e)
 E.tick(g,Math.max(0,e.until)+.6)
 E.aim(l,e.x,e.y,1)
 E.focus(l)
 return E.shoot(g).photo
}
test('两种动作均有预兆和可拍时段，步幅与存档采样独立',()=>{
 const seen=new Set(),signals=new Set(),plates=[]
 for(const place of [0,1]){
  const g=E.create(true,2017);E.depart(g,place,0)
  const l=g.leg
  trace(l)
  const other=reload(g)
  for(let j=0;j<208;j++){
   for(const a of E.subjects(l)){
    if(a.next)signals.add(a.id+a.next)
    if(!a.special||seen.has(a.id+a.pose))continue
    const v=target(l,a.id)
    if(v.a.id!==a.id||v.score<65)continue
    const copy=reload(g)
    const shot=E.shoot(copy).photo
    seen.add(a.id+a.pose);plates.push(shot)
   }
   E.tick(g,.5)
  }
  E.tick(other,104)
  assert.deepEqual(E.subjects(l),E.subjects(other.leg))
 }
 assert.equal(seen.size,16)
 for(const a of E.species)for(const pose of [a.pose,a.alt])assert.ok(signals.has(a.id+pose),a.name+pose)
 assert.ok(plates.every(p=>E.validPhoto(JSON.parse(JSON.stringify(p)))))
})
test('四个互动故事都可完整构图；窄框、失焦、惊扰不能冒充同框',()=>{
 const seen=new Set()
 for(const place of [0,1]){
  const g=E.create(true,36)
  E.depart(g,place,1);const l=g.leg
  for(let j=0;j<4;j++){
   const e=E.encounter(l)
   E.tick(g,e.until-2)
   assert.ok(E.encounter(l).warning&&!E.encounter(l).active)
   E.tick(g,2.3)
   E.aim(l,e.x,e.y,1);l.focus=-1
   assert.equal(E.evaluate(l).story,-1)
   E.focus(l)
   assert.equal(E.evaluate(l).story,e.id)
   E.aim(l,e.x,e.y,2)
   assert.equal(E.evaluate(l)?.story??-1,-1)
   const p=pairShot(g)
   assert.equal(p.story,e.id);assert.ok(p.score>=70)
   assert.equal(E.validPhoto(p),true)
   assert.equal(E.validPhoto({...p,story:(p.story+1)%4}),false)
   seen.add(p.story)
   assert.equal(E.progress(g).duo,true)
   if(l.event!==2){
    assert.equal(E.encounter(l).broken,true)
    assert.equal(E.evaluate(l)?.story??-1,-1)
   }
   E.tick(g,6)
  }
  const before=E.progress(g)
  E.finish(g)
  assert.equal(g.total,before.portfolio+(before.ok?100:0)+(before.extra?60:0)+50)
 }
 assert.equal(seen.size,4)
})
test('旅程种子改变位置、路线、相遇顺序，预报与实际站点一致',()=>{
 const routes=new Set(),visuals=new Set()
 for(const seed of [1,13,25,37,49,61,73,85,97,109,121,133,4294967295]){
  const g=E.create(true,seed)
  const plan=[0,1,2,3].map(stage=>E.routes(g,stage).map(r=>[r.label,r.sky,r.event]))
  routes.add(JSON.stringify(plan))
  for(let i=0;i<4;i++){
   assert.deepEqual(E.routes(g).map(r=>[r.label,r.sky,r.event]),plan[i])
   E.depart(g,i%2,0)
   E.tick(g,2)
   if(!i)visuals.add(JSON.stringify([E.tracks(g.leg),E.subjects(g.leg).map(a=>a.x),E.encounter(g.leg).x]))
   E.finish(g);E.advance(g)
  }
 }
 assert.equal(routes.size,13);assert.equal(visuals.size,13)
})
test('重复拍一个动作不算双动作委托，按不同动作补齐才完成',()=>{
 const g=E.create(true,0)
 for(let i=0;i<2;i++){E.depart(g,1,0);E.finish(g);E.advance(g)}
 const r=E.routes(g)[0]
 assert.equal(r.kind,'series')
 E.depart(g,0,0)
 const p=waitFor(g,r.target,v=>v.a.special&&v.score>=72)
 E.shoot(g)
 assert.equal(E.progress(g).ok,false)
 assert.equal(E.progress(g).missing.length,1)
 waitFor(g,r.target,v=>v.a.special&&v.a.pose!==p.pose&&v.score>=72)
 assert.ok(E.progress(g).ok)
})
test('安静回访与转场补给互斥，惊动后可换地点恢复',()=>{
 const explore=gear=>{
  const g=E.create(true,0)
  E.depart(g,0,gear)
  solveAssignment(g,E.routes(g)[0])
  E.finish(g);E.advance(g)
  return reload(g)
 }
 const quiet=explore(0),noisy=explore(1)
 assert.equal(E.routes(quiet)[0].trust,1)
 assert.equal(E.routes(noisy)[0].trust,-1)
 for(const g of [quiet,noisy]){
  const r=E.routes(g)[1]
  assert.equal(r.trust,0);assert.equal(r.move,true)
  assert.equal(E.prepare(g,1,0).film,g.film+3+(r.event===0?2:0))
  E.depart(g,0,0)
 }
 assert.ok(E.noiseCost(quiet.leg)<E.noiseCost(noisy.leg))
 assert.ok(E.encounter(quiet.leg).end>E.encounter(noisy.leg).end)
})
test('设施预览不扣款，升级跨站、双镜切换一次、快门免惊扰均可存档',()=>{
 const g=E.create(true,0),base=structuredClone(g)
 assert.equal(E.prepare(g,0,0,true,0),null)
 const pack=E.prepare(g,0,0,false,0)
 assert.deepEqual(g,base);assert.equal(pack.credits,0)
 const initial=E.prepare(g,0,0).leg
 assert.equal(E.encounter(pack.leg).end-E.encounter(initial).end,2)
 assert.equal(pack.leg.marks,1)
 E.depart(g,0,0)
 waitFor(g,0,v=>v.a.special&&v.score>=76)
 E.finish(g);E.advance(g)
 assert.equal(g.credits,4)
 assert.ok(E.depart(g,0,1,false,2))
 const l=g.leg
 E.aim(l,l.x,l.y,3.2);E.focus(l);E.shoot(g)
 assert.equal(E.switchGear(g,1),false)
 assert.ok(E.switchGear(g,0));assert.ok(l.z<=E.maxZoom(l))
 assert.equal(E.switchGear(g,3),false)
 E.tick(g,5);solveAssignment(g,E.routes(g)[0])
 waitFor(g,0,v=>v.a.special&&v.score>=76)
 assert.deepEqual(reload(g),g)
 E.finish(g);E.advance(g)
 assert.equal(E.prepare(g,0,1,false,2),null)
 assert.ok(E.depart(g,1,1,false,1))
 assert.equal(g.perks,6)
 for(let i=0;i<2;i++){
  assert.equal(E.noiseCost(g.leg),0);E.shoot(g)
  assert.equal(g.leg.noise,0)
 }
 assert.ok(E.noiseCost(g.leg)>0)
 assert.deepEqual(reload(g),g)
 E.finish(g);E.advance(g);E.depart(g,1,1)
 assert.equal(E.noiseCost(g.leg),0)
 assert.equal(E.switchGear(g,2),true)
})
function portraitShot(g,id){
 const l=g.leg
 l.blind=true
 while(g.phase==='live'){
  const v=target(l,id)
  if(v.a.id===id&&E.watchReady(l,v)&&v.score-v.parts[3]+18>=76){
   assert.ok(E.portrait(g))
   assert.equal(E.portrait(g),false)
   const p=E.shoot(g).photo
   assert.equal(p.pose,'对视')
   assert.ok(p.score>=76&&E.validPhoto(p))
   l.blind=false
   return p
  }
  E.tick(g,.25)
 }
 assert.fail('错过对视机会 '+id)
}
test('五项专题均可用正常拍摄完成，额外 160 分只记一次',()=>{
 assert.equal(E.projects.length,5)
 for(let project=0;project<E.projects.length;project++){
  let g=E.create(true,project+21),expected=0
  assert.equal(E.chooseProject(g,E.projects.length),false)
  assert.equal(E.chooseProject(g,project),true)
  for(let stage=0;stage<4;stage++){
   const place=stage%2,r=E.routes(g)[place]
   E.depart(g,place,0)
   assert.equal(E.chooseProject(g,0),false)
   trace(g.leg)
   solveAssignment(g,r)
   E.tick(g,5)
   if(stage<2){
    for(let i=0;i<2;i++){
     waitFor(g,place*4+i,v=>v.a.special&&v.score>=76)
     E.tick(g,5)
    }
    if(project===1)assert.ok(pairShot(g).story>=0)
    if(project===2)waitFor(g,place*4+3,v=>v.score>=80)
    if(project===4){
     portraitShot(g,place*4)
     if(!place)portraitShot(g,1)
     assert.equal(E.progress(g).faces,place?1<<4:3)
     assert.deepEqual(reload(g),g)
    }
   }
   const stats=E.progress(g)
   assert.ok(stats.ok)
   expected+=stats.portfolio+100+(stats.extra?60:0)+(stats.duo?50:0)
   const live=E.projectProgress(g,stats)
   E.finish(g)
   assert.deepEqual(E.projectProgress(g),live)
   g=reload(g);assert.ok(g)
   if(stage<3){E.advance(g);assert.equal(E.chooseProject(g,0),false)}
  }
  assert.ok(E.won(g));assert.ok(E.projectProgress(g).done)
  E.finish(g);assert.equal(g.total,expected+160)
 }
})
test('潜伏跟拍需要连续两秒，对视与常规动作独立收录，键盘和按钮均可触发',()=>{
 for(const keyboard of [false,true]){
  const {click,get,tick,store,window,document}=harness()
  const f=()=>keyboard?window.emit('keydown',{code:'KeyF',target:document,preventDefault(){}}):click('focus')
  click('quick');click('blind');f()
  for(let i=0;i<9;i++)tick()
  assert.equal(get('focus').textContent,'对焦')
  click('blind');click('blind')
  for(let i=0;i<15;i++)tick()
  assert.equal(get('focus').textContent,'对焦')
  for(let i=0;i<6;i++)tick()
  assert.equal(get('focus').textContent,'回望')
  f();tick()
  assert.match(get('subject').textContent,/对视/)
  click('shoot');tick()
  const {displays,photos}=JSON.parse(store.get('safari.archive'))
  assert.equal(photos[0].pose,'对视')
  assert.equal(E.validPhoto(photos[0]),true)
  assert.equal(displays[0],null)
  assert.deepEqual(displays[2*E.species.length],photos[0])
  assert.equal(get('focus').textContent,'对焦')
 }
})
test('旧版底片、拍摄进度和营地升级兼容，异常设施和错误故事拒绝续用',()=>{
 const old={v:1,long:true,stage:0,seed:0,phase:'live',film:11,credits:2,contracts:0,found:[],total:0,history:[]}
 const plate={place:0,sky:0,gear:0,target:0,event:0,t:0,x:822,y:419,z:1.2,focus:0,marks:0,startRare:0,fear:[-10,-10,-10,-10]}
 const p={...plate,id:0,pose:'行进',score:89}
 old.leg={...plate,limit:105,blind:false,noise:17.28,spent:1,shots:[p]}
 assert.ok(E.validPhoto(p))
 const g=reload(old)
 assert.deepEqual(g,old)
 E.tick(g,1);E.finish(g)
 assert.equal(g.contracts,1)
 E.advance(g);assert.equal(g.v,2)
 assert.deepEqual(reload(g),g)
 assert.ok(E.depart(g,1,0));assert.ok(reload(g))
 assert.equal(reload({...g,perks:8}),null)
 assert.equal(reload({...g,project:-1}),null)
 assert.equal(reload({...g,leg:{...g.leg,swapped:true}}),null)
 assert.equal(reload({...g,leg:{...g.leg,wild:22}}),null)
 const live=E.create()
 E.focus(live.leg)
 const photo=E.shoot(live).photo
 assert.equal(E.validPhoto({...photo,light:-1}),false)
})
