import test from 'node:test'
import assert from 'node:assert/strict'
import {createArchive} from '../archive.mjs'
import {start,step} from '../rules.mjs'
import {daySeed,dailyPlan} from '../roster.mjs'
import {pilot} from './pilot.mjs'

// Node 只提供页面事件和隔离的存储设备。使用游戏入口、规则及真实录像编解码。
const played=[]
async function setup(t,indexedDB,hash=''){
  played.length=0
  const entries=new Map()
  const storage={get length(){return entries.size},key:i=>[...entries.keys()][i],
    getItem:k=>entries.get(k)??null,setItem:(k,v)=>entries.set(k,v)}
  const main=Object.assign(new EventTarget(),{querySelector:()=>null,querySelectorAll:()=>[],
    insertAdjacentHTML(where,body){this.innerHTML+=body}})
  const dialog=()=>({open:false,querySelector:()=>null,showModal(){this.open=true},close(){this.open=false;this.onclose?.()}})
  const sheet=dialog(),guide=dialog(),toast={classList:{add(){},remove(){}}}
  const document=Object.assign(new EventTarget(),{hidden:false,
    querySelector:key=>({main,'#sheet':sheet,'#guide':guide,'#announce':toast})[key]})
  const tracks=[]
  class Audio {
    paused=true
    constructor(src){this.src=src;tracks.push(this)}
    async play(){this.paused=false;played.push(this.src)}
    pause(){this.paused=true}
  }
  const globals={document,Audio,indexedDB,CompressionStream:undefined,localStorage:storage,location:{search:'?sandbox=collect',hash,href:'http://localhost/?sandbox=collect'+hash},
    window:Object.assign(new EventTarget(),{scrollTo(){}}),matchMedia:()=>({matches:false}),cancelAnimationFrame(){}}
  for(const [key,value] of Object.entries(globals)){
    const old=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>old?Object.defineProperty(globalThis,key,old):delete globalThis[key])
  }
  const history=[]
  const navigate=url=>{globals.location.href=url.href;globals.location.hash=url.hash}
  globals.window.history={
    pushState(_,title,url){history.push(url.hash);navigate(url)},
    replaceState(_,title,url){history[history.length-1]=url.hash;navigate(url)}
  }
  const archive=createArchive('-test-collect',storage,async()=>null)
  let s=start('first',33)
  await archive.save(null,s,'start')
  async function play(action){
    const prev=s
    s=step(prev,action)
    await archive.save(prev,s,action)
  }
  await play('pick')
  await play('fight')
  while(s.phase==='battle')await play('tick')
  await play('retire')
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  await import('../game.mjs?collect='+t.name)
  await settle()
  async function click(act){
    const button={dataset:{act},closest:sel=>sel==='button[data-act]'?button:null}
    const event=new Event('click')
    Object.defineProperty(event,'target',{value:button})
    document.dispatchEvent(event)
    await settle()
  }
  return {archive,main,click,tracks,document,sheet,toast,history}
}

test('默认静音，开始练习不发声，手动开声后切换页面仍遵循声音开关',async t=>{
  const {click,tracks,document,main}=await setup(t)
  assert.match(main.innerHTML,/开启音乐与音效/)
  assert.equal(tracks.length,0)
  await click('new')
  assert.equal(tracks.length,0)
  await click('sound')
  const song=tracks.find(a=>a.loop)
  assert.ok(song)
  assert.equal(song.paused,false)
  function hide(hidden){
    document.hidden=hidden
    document.dispatchEvent(new Event('visibilitychange'))
  }
  hide(true)
  assert.equal(song.paused,true)
  hide(false)
  assert.equal(song.paused,false)
  await click('sound')
  hide(true)
  hide(false)
  assert.equal(song.paused,true)
})

test('首场两名队员解锁话筒，新局保存开局选择，复盘不重复发奖',async t=>{
  const {archive,main,click}=await setup(t)
  await click('new')
  assert.ok(main.innerHTML.includes('data-act="bonus:gear:2"'))
  await click('bonus:gear:2')
  await click('start')
  const second=(await archive.summaries()).find(r=>r.id!=='first')
  const {log,frames}=await archive.read(second.id)
  assert.deepEqual(log[0].input,{gear:2})
  assert.deepEqual(frames[1].bag,[0,2])
  await click('records')
  const before=await archive.summaries()
  await click('watch:'+second.id)
  await click('forward')
  assert.match(main.innerHTML,/退出复盘/)
  await click('records')
  assert.deepEqual(await archive.summaries(),before)
})

test('正式赛程中途续局购买合出三星，重读不再亮相，复盘下一步可重看',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {archive,main,click}=await setup(t)
  let prev=start('star',36,'rush')
  await archive.save(null,prev,'start')
  let current=step(prev,'pick',0)
  await archive.save(prev,current,'pick',0)
  for(const {state,action,input} of pilot(current,{talent:'strong'})){
    if(state.squad.some(u=>u.star===3))break
    await archive.save(current,state,action,input)
    current=state
  }
  assert.equal(current.seq,89)
  await click('resume:star')
  await click('buy:3')
  assert.ok(main.innerHTML.includes('三星加冕'))
  const saved=await archive.read('star')
  assert.equal(saved.frames[90].squad.find(u=>u.captain).star,3)
  await click('records')
  await click('resume:star')
  assert.ok(!main.innerHTML.includes('三星加冕'))
  await click('records')
  await click('watch:star')
  const scrub=new Event('change')
  Object.defineProperty(scrub,'target',{value:{id:'scrub',value:'89',matches:()=>false}})
  document.dispatchEvent(scrub)
  await click('forward')
  assert.ok(main.innerHTML.includes('三星加冕'))
  assert.deepEqual((await archive.read('star')).log,saved.log)
})

test('自由排练可在开战前切到极简，神话入场保留文字而不显示演出卡面',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {main,click,sheet,toast}=await setup(t)
  await click('new')
  await click('studio')
  await click('band:1')
  assert.match(main.innerHTML,/curtainCall/)
  await click('menu')
  assert.ok(sheet.innerHTML.includes('data-act="clarity"'))
  await click('clarity')
  await click('close')
  await click('band:2')
  assert.doesNotMatch(main.innerHTML,/curtainCall/)
  assert.match(toast.textContent,/神话/)
})

test('每日舞台从首页独立进入，限定队长，不携带常规赛自选、取消或未解锁的装备',async t=>{
  t.mock.method(Date,'now',()=>Date.UTC(2026,11,30,8))
  const {archive,main,click}=await setup(t)
  await click('new')
  assert.doesNotMatch(main.innerHTML,/mode:daily|每日舞台/)
  await click('bonus:gear:2')
  await click('bonus:gear:')
  await click('bonus:gear:9')
  await click('start')
  await click('home')
  await click('new')
  await click('bonus:gear:2')
  await click('home')
  assert.match(main.innerHTML,/data-act="daily"/)
  await click('daily')
  assert.doesNotMatch(main.innerHTML,/data-act="(?:bonus:|mode:|difficulty:|studio")/)
  const plan=dailyPlan(daySeed())
  assert.deepEqual([...main.innerHTML.matchAll(/data-act="leader:(\d+)"/g)].map(m=>Number(m[1])),plan.leaders)
  assert.ok(main.innerHTML.includes(plan.name))
  await click('leader:'+plan.leaders[2])
  await click('start')
  const rows=(await archive.summaries()).filter(r=>r.id!=='first')
  assert.deepEqual(rows.map(r=>r.mode).sort(),['daily','tour'])
  for(const row of rows){
    const saved=await archive.read(row.id)
    assert.equal(saved.log[0].input,0)
    assert.deepEqual(saved.frames[1].bag,[0,1])
    if(row.mode==='daily'){
      assert.equal(row.leader,plan.leaders[2])
      assert.deepEqual(saved.frames[0].daily,plan)
    }
  }
  await click('home')
  await click('new')
  assert.match(main.innerHTML,/data-act="mode:tour"/)
  assert.doesNotMatch(main.innerHTML,/mode:daily/)
})

test('每日舞台在北京时间零点跨日时先换签再开局，复盘使用当时的日签',async t=>{
  let now=Date.UTC(2026,11,29,15,59,59)
  t.mock.method(Date,'now',()=>now)
  const {archive,main,click}=await setup(t)
  await click('daily')
  assert.ok(main.innerHTML.includes(dailyPlan(20261229).name))
  now+=1000
  await click('start')
  assert.equal((await archive.summaries()).length,1)
  const plan=dailyPlan(20261230)
  assert.ok(main.innerHTML.includes(plan.name))
  await click('start')
  const row=(await archive.summaries()).find(r=>r.mode==='daily')
  assert.equal(row.initial,20261230)
  assert.ok(plan.leaders.includes(row.leader))
  now+=86400000
  await click('records')
  await click('watch:'+row.id)
  assert.ok(main.innerHTML.includes(plan.name))
  assert.ok(!main.innerHTML.includes(dailyPlan(20261231).name))
})

test('今日榜能打开真实通关录像，退出复盘回到日赛且不重复发票',async t=>{
  t.mock.method(Date,'now',()=>Date.UTC(2026,11,29,8))
  const {archive,main,click}=await setup(t)
  let s=start('day-rank',daySeed(),'daily')
  await archive.save(null,s,'start')
  const picked=step(s,'pick',1)
  await archive.save(s,picked,'pick',1)
  s=picked
  for(const {state,action,input} of pilot(picked,{talent:'strong'})){
    await archive.save(s,state,action,input)
    s=state
  }
  assert.equal(s.victory,true)
  const rows=await archive.summaries()
  await click('daily')
  assert.match(main.innerHTML,/data-act="watch:day-rank"/)
  assert.ok(main.innerHTML.includes(s.score+' 分'))
  assert.match(main.innerHTML,/今日纪念票已收藏/)
  await click('watch:day-rank')
  assert.match(main.innerHTML,/退出复盘/)
  assert.doesNotMatch(main.innerHTML,/本机今日榜|今日纪念票已收藏/)
  await click('records')
  assert.match(main.innerHTML,/本机今日榜/)
  assert.deepEqual(await archive.summaries(),rows)
})

test('逐步复盘到神话登台时静音亮相，回退不演出，连续播放留足读卡时间',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const {archive,main,click}=await setup(t)
  await click('sound')
  await click('new')
  await click('studio')
  await click('band:1')
  await click('band:2')
  await click('records')
  const before=await archive.summaries()
  const studio=before.find(r=>r.mode==='studio')
  await click('watch:'+studio.id)
  played.length=0
  await click('forward')
  await click('forward')
  assert.ok(main.innerHTML.includes('curtainCall'))
  assert.deepEqual(played,[])
  await click('prev')
  assert.ok(!main.innerHTML.includes('curtainCall'))
  await click('playback')
  t.mock.timers.tick(750)
  assert.ok(main.innerHTML.includes('curtainCall'))
  assert.ok(played.includes('sfx/spark.wav'))
  t.mock.timers.tick(1500)
  assert.ok(main.innerHTML.includes('2 / 3'))
  t.mock.timers.tick(1100)
  assert.ok(main.innerHTML.includes('3 / 3'))
  assert.deepEqual(await archive.summaries(),before)
})

async function finishOpen(request,saved){
  function getAll(){
    const read={result:[saved]}
    queueMicrotask(()=>read.onsuccess())
    return read
  }
  request.result={transaction:()=>({objectStore:()=>({getAll})})}
  request.onsuccess()
  await new Promise(resolve=>setImmediate(resolve))
}

for(const page of ['new','album:9'])test('数据库延迟时先用本地记录，迟到的收藏同步到 '+page,async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const request={}
  const {main,click}=await setup(t,{open:()=>request})
  t.mock.timers.tick(260)
  await click(page)
  if(page==='new'){
    assert.ok(main.innerHTML.includes('data-act="bonus:gear:2"'))
    await click('bonus:gear:2')
  }else{
    assert.ok(main.innerHTML.includes('星际联赛'))
    await click('variant:5:world')
    assert.ok(main.innerHTML.includes('<h3>水墨江湖</h3>'))
    assert.ok(!main.innerHTML.includes('听泉客'))
  }
  const saved={id:'late',mode:'rush',phase:'end',awards:['card:5:4','card:6:4','card:7:4','card:8:4']}
  await finishOpen(request,saved)
  if(page==='new'){
    assert.ok(main.innerHTML.includes('data-act="bonus:gear:3"'))
    assert.match(main.innerHTML.match(/<button [^>]*data-act="bonus:gear:2"[^>]*>/)[0],/aria-pressed="true"/)
  }else assert.ok(main.innerHTML.includes('听泉客'))
})

test('迟到的旧收藏在续局中补齐，结算不把相同的卡再报成新收录',async t=>{
  t.mock.timers.enable({apis:['setTimeout']})
  const request={}
  const {archive,main,click}=await setup(t,{open:()=>request})
  t.mock.timers.tick(260)
  let s=start('repeat',1,'rush')
  await archive.save(null,s,'start')
  async function play(action,input=0){
    const prev=s
    s=step(prev,action,input)
    await archive.save(prev,s,action,input)
  }
  await play('pick',5)
  await play('fight')
  while(s.phase==='battle')await play('tick')
  await click('resume:repeat')
  const saved={id:'prior',mode:'rush',phase:'end',awards:s.awards}
  await finishOpen(request,saved)
  await click('confirmRetire')
  assert.ok(main.innerHTML.includes('整局复盘'))
  assert.ok(!main.innerHTML.includes('新收藏'))
})

test('图鉴直达二级分类，换卡不堆叠历史，后退恢复详情并保留存档参数',async t=>{
  const {main,click,history}=await setup(t,undefined,'#/album/traits/1')
  assert.match(main.innerHTML,/阵容羁绊　›　鸡群/)
  await click('album:6:group')
  await click('entry:9')
  assert.deepEqual(history,['#/album/weapons/9'])
  assert.match(main.innerHTML,/专属武器　›　罚下红牌/)
  await click('album:9')
  await click('variant:5:world')
  assert.deepEqual(history,['#/album/weapons/9','#/album/variants/5'])
  location.hash=history[0]
  window.dispatchEvent(new Event('hashchange'))
  assert.match(main.innerHTML,/专属武器　›　罚下红牌/)
  await click('home')
  assert.equal(location.href,'http://localhost/?sandbox=collect')
})
