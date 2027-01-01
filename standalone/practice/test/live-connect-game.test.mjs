import test from 'node:test'
import assert from 'node:assert/strict'
import {registerHooks} from 'node:module'
import {createArchive} from '../archive.mjs'
import {actor} from '../rivals.mjs'

let run=0
// 只替换不存在于 Node 的界面和图形设备。操作走入口事件与真实本机存档。
async function setup(t,{reduced=false,gpu=true,prepare=async()=>{}}={}){
  t.mock.timers.enable({apis:['setTimeout']})
  let now=0,id=0
  const frames=new Map(),saved=new Map(),renders=[]
  const storage={get length(){return saved.size},key:i=>[...saved.keys()][i],
    getItem:key=>saved.get(key)??null,setItem:(key,value)=>saved.set(key,value)}
  const dialog=()=>({open:false,showModal(){this.open=true},close(){this.open=false;this.onclose?.()},
    querySelector:()=>({focus(){}}),scrollTop:0})
  const sheet=dialog(),guide=dialog()
  const cell=pos=>({dataset:{act:'cell:'+pos,pos:String(pos),...(pos===18?{drag:'1'}:{})},
    classList:{contains:()=>false,add(){},remove(){},toggle(){}},setAttribute(k,v){this[k]=v},setPointerCapture(){},isConnected:true,
    matches:selector=>selector.includes('own')||pos===18})
  const main=Object.assign(new EventTarget(),{
    querySelector(sel){
      if(!this.innerHTML.includes('id="arena"'))return null
      if(sel.includes('.live-host'))return this.host
      if(sel==='#arena')return this.arena
      if(sel==='.fixture')return {append(){}}
      if(sel.includes('[data-pos='))return this.cells[Number(sel.match(/data-pos="?(\d+)/)[1])]
    },
    querySelectorAll(sel){return sel==='#arena .cell'?this.cells:[]},
    classList:{add(){},remove(){}}
  })
  Object.defineProperty(main,'innerHTML',{get(){return this.html},set(html){
    this.html=html
    this.cells=Array.from({length:48},(_,i)=>cell(i))
    this.arena={dataset:{},append:el=>{this.stamp=el.textContent}}
    this.host={parentElement:this.arena,clientWidth:1280,clientHeight:850,replaceChildren(){},
      closest:()=>this.arena,isConnected:true,getBoundingClientRect:()=>({left:0,top:0,width:1280,height:850})}
    this.stamp=null
  }})
  const document=Object.assign(new EventTarget(),{hidden:false,
    elementFromPoint:()=>({closest:()=>null}),
    querySelector:key=>({main,'#sheet':sheet,'#guide':guide,'#announce':{classList:{add(){},remove(){}}}})[key],
    createElement:()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})})
  const globals={document,localStorage:storage,location:{search:'?sandbox=wiring'},prepareCourt:prepare,
    window:Object.assign(new EventTarget(),{scrollTo(){}}),matchMedia:query=>Object.assign(new EventTarget(),{
      matches:query==='(min-width: 1024px)'||query==='(prefers-reduced-motion: reduce)'&&reduced}),
    ResizeObserver:class{observe(){}disconnect(){}},requestAnimationFrame:cb=>{frames.set(++id,cb);return id},
    cancelAnimationFrame:n=>frames.delete(n),renderCourt:ctx=>{
      if(!gpu)throw Error('无 WebGL 绘制设备')
      renders.push(ctx)
      return [{pos:10,points:[[0,0],[100,0],[100,80],[0,80]]},
        {pos:22,points:[[200,0],[300,0],[300,80],[200,80]]},
        {pos:18,face:[50,40],head:[50,20],points:[[0,80],[100,80],[100,160],[0,160]]}]
    }}
  for(const [key,value] of Object.entries(globals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{value,configurable:true})
    t.after(()=>original?Object.defineProperty(globalThis,key,original):delete globalThis[key])
  }
  t.mock.method(performance,'now',()=>now)
  const hooks=registerHooks({
    resolve(specifier,ctx,next){
      if(specifier==='./live/board.mjs')return {shortCircuit:true,url:'data:text/javascript,export function projectBoard(){}'}
      return next(specifier,ctx)
    },
    load(url,ctx,next){
      if(url.endsWith('/live/view.mjs'))return {shortCircuit:true,format:'module',source:`
        import {createPlayer} from './play.mjs'
        export function createLiveView(opts){
          return createPlayer(()=>({resize(){},draw:renderCourt,prepare:prepareCourt,async warm(){},cancel(){},dispose(){}}),
            ()=>({update(){},dispose(){}}),opts)
        }`}
      return next(url,ctx)
    }
  })
  t.after(()=>hooks.deregister())
  // 跨过第 32 步后会异步压缩或读取录像块。保留真实流处理，等本轮 I/O 完成再发下一次点击。
  const reads=['arrayBuffer','json'].map(key=>t.mock.method(Response.prototype,key).mock)
  const settle=async()=>{
    for(;;){
      await new Promise(resolve=>setImmediate(resolve))
      const pending=reads.flatMap(m=>m.calls.map(call=>call.result))
      if(!pending.length)return
      for(const m of reads)m.resetCalls()
      await Promise.all(pending)
    }
  }
  const archive=createArchive('-test-wiring',storage,async()=>null)
  await import('../game.mjs?test='+ ++run)
  await settle()
  async function click(act){
    const button={dataset:{act},closest:sel=>sel==='button[data-act]'?button:null}
    const e=new Event('click')
    Object.defineProperty(e,'target',{value:button})
    document.dispatchEvent(e)
    await settle()
  }
  async function advance(ms=30000){
    now+=ms
    for(const [key,cb] of [...frames])if(frames.delete(key))cb(now)
    t.mock.timers.tick(ms)
    await settle()
  }
  const read=async()=>archive.read((await archive.summaries())[0].id)
  async function pointer(type,x){
    const target={closest:sel=>sel.includes('#arena')?main.arena:null}
    const e=Object.assign(new Event(type),{clientX:x,clientY:40,pointerId:7,isPrimary:true,button:0})
    Object.defineProperty(e,'target',{value:target})
    const area=type==='pointerup'?document:main
    area.dispatchEvent(e)
    await settle()
  }
  return {click,advance,read,main,document,sheet,renders,pointer,settle}
}

for(const reduced of [false,true])test('系统减弱动态'+(reduced?'开启':'关闭')+'时，3D 战斗默认聚焦，可切到极简再切回',async t=>{
  const {click,main,renders}=await setup(t,{reduced})
  await click('new')
  await click('studio')
  await click('fight')
  assert.equal(renders.at(-1).reduced,false)
  assert.match(main.innerHTML,/>聚焦<\/button>/)
  await click('clarity')
  assert.equal(renders.at(-1).reduced,true)
  assert.match(main.innerHTML,/>极简<\/button>/)
  await click('clarity')
  assert.equal(renders.at(-1).reduced,false)
  assert.match(main.innerHTML,/>聚焦<\/button>/)
})

test('试招固定播放完整动画，重播和换招不覆盖正式对局偏好',async t=>{
  const {click,main,renders,sheet,settle,advance}=await setup(t,{reduced:true})
  let press
  sheet.querySelector=()=>({
    isConnected:true,
    querySelector:()=>({clientWidth:760,clientHeight:500,dataset:{},replaceChildren(){}}),
    addEventListener(type,fn){if(type==='click')press=async act=>{
      fn({target:{closest:()=>({dataset:{act}})},stopPropagation(){}})
      await settle()
    }}
  })
  await click('new')
  await click('clarity')
  await click('sample:0')
  assert.equal(renders.at(-1).reduced,false)
  assert.doesNotMatch(sheet.innerHTML,/sampleClarity|>聚焦<|>极简</)
  assert.match(sheet.innerHTML,/loopSample/)
  // 同步触发底层页面重绘，模拟试招打开后才返回的收藏数据。
  await click('sound')
  await advance(190)
  await advance(600)
  assert.ok(renders.at(-1).time>0&&renders.at(-1).focus.dunk)
  for(const act of ['tryCue','replaySample','trySkill']){
    await press(act)
    assert.equal(renders.at(-1).reduced,false)
    assert.equal(renders.at(-1).time,0)
  }
  await click('close')
  await click('studio')
  await click('fight')
  assert.equal(renders.at(-1).reduced,true)
  assert.match(main.innerHTML,/>极简<\/button>/)
})

test('首拍图稿未就绪时手动切回 2D，不等下载就继续，旧画稿完成不能改动这局',async t=>{
  const pending=Promise.withResolvers()
  const {click,advance,main,read,renders,settle}=await setup(t,{prepare:score=>{
    if(score.match.phase==='battle')return pending.promise
  }})
  await click('new')
  await click('studio')
  await click('fight')
  const first=await read()
  await advance(500)
  assert.deepEqual(await read(),first)
  await click('view')
  assert.match(main.innerHTML,/data-act="view"[^>]*>3D<\/button>/)
  await advance(3000)
  const after=await read()
  assert.equal(after.frames.at(-1).fight.beat,1)
  pending.resolve()
  await settle()
  assert.equal(renders.length,1)
  assert.deepEqual(await read(),after)
})

test('图形设备不可用时自动回退到 2D，单步、暂停和结算仍按同一份记录走',async t=>{
  const {click,advance,read,main,renders}=await setup(t,{gpu:false})
  await click('new')
  await click('studio')
  assert.match(main.innerHTML,/data-act="view"[^>]*>3D<\/button>/)
  await click('fight')
  await click('hold')
  await click('oneBeat')
  await advance()
  await advance()
  assert.equal((await read()).frames.at(-1).fight.beat,1)
  await click('view')
  assert.match(main.innerHTML,/data-act="view"[^>]*>3D<\/button>/)
  await click('hold')
  for(let i=0;i<52&&main.className==='battle';i++)await advance()
  assert.equal(main.className,'result')
  const saved=await read()
  assert.equal(saved.frames.at(-1).fight.beat,saved.log.filter(e=>e.action==='tick').length)
  assert.equal(renders.length,0)
})

test('战报、排行、角色详情只读屏幕上已发生的动作，暂停、恢复和切换不会读到下一招',async t=>{
  t.mock.method(crypto,'getRandomValues',bytes=>bytes.fill(23))
  const {click,advance,main,renders,sheet}=await setup(t)
  await click('new')
  await click('studio')
  await click('setBoss:1')
  await click('fight')
  await advance()
  let frame=renders.at(-1)
  assert.equal(frame.beat,1)
  assert.doesNotMatch(main.innerHTML,/<div class="moveReport|\d+ 伤害<\/p>/)
  const event=frame.sheet.events.find(e=>e.n>0)
  const target=frame.units.get(event.target)
  const hp=()=>Number(sheet.innerHTML.match(/title="体力">.*?<\/svg>(\d+)/)?.[1])
  await click('cell:'+target.pos)
  assert.equal(hp(),target.hp)
  await click('close')
  await advance(event.time*1000+1)
  await click('hold')
  await click('readBeat')
  assert.match(sheet.innerHTML,new RegExp(event.n+' 伤害'))
  assert.doesNotMatch(sheet.innerHTML,/退场|下一拍/)
  await click('close')
  await click('cell:'+target.pos)
  assert.equal(hp(),target.hp-event.n)
  await click('close')
  await click('hold')
  await advance()
  await advance()
  frame=renders.at(-1)
  assert.equal(frame.beat,3)
  assert.ok(frame.focus)
  await click('speed')
  await click('beatInfo')
  const shown=sheet.innerHTML.split('<details>')[0]
  assert.ok(shown.includes(frame.focus.fx[0].text))
  assert.doesNotMatch(shown,/伤害|退场/)
  await click('close')
  await advance(310)
  await click('hold')
  const snapshot=renders.at(-1)
  assert.equal(snapshot.focus.dunk,true)
  assert.ok(snapshot.time>0&&snapshot.time<snapshot.focus.impact)
  // 在切视图前取同一帧的战报。此时对方也已起跳，但双方都还没有命中。
  assert.equal(snapshot.casts.filter(a=>a.dunk).length,2)
  await click('readBeat')
  const pausedReport=sheet.innerHTML.split('<details>')[0]
  assert.match(pausedReport,/我方 · 绝招.*只因引力.*敌方 · 绝招.*只因引力/s)
  assert.doesNotMatch(pausedReport,/伤害|退场|禁区拧人/)
  await click('close')
  await click('view')
  await advance(5000)
  assert.match(main.innerHTML,/篮球练习生<\/b> 176</)
  assert.equal((main.innerHTML.match(/class="cell [^"]*taken/g)||[]).length,16)
  await click('readBeat')
  assert.equal(sheet.innerHTML.split('<details>')[0],pausedReport)
  await click('close')
  await click('view')
  assert.equal(renders.at(-1).duration,snapshot.duration)
  assert.equal(renders.at(-1).time,snapshot.time)
  assert.deepEqual(renders.at(-1).units,snapshot.units)
  await click('readBeat')
  assert.equal(sheet.innerHTML.split('<details>')[0],pausedReport)
  await click('close')
  await click('hold')
  await advance(180)
  await click('hold')
  await click('readBeat')
  assert.match(sheet.innerHTML.split('<details>')[0],/80 伤害/)
})

test('暂停中请求下一拍或救场，先播完现有出手，再且只再写一次指定操作',async t=>{
  t.mock.method(crypto,'getRandomValues',bytes=>bytes.fill(23))
  const {click,advance,read,renders}=await setup(t)
  await click('new')
  await click('studio')
  await click('setBoss:1')
  await click('fight')
  for(let i=0;i<3;i++)await advance()
  await advance(510)
  await click('hold')
  const start=await read()
  await click('cue')
  await click('cue')
  await advance(510)
  assert.deepEqual(await read(),start)
  assert.equal(renders.at(-1).units.get(1).damage,256)
  await advance()
  const saved=await read()
  assert.equal(saved.log.length,start.log.length+1)
  assert.equal(saved.log.at(-1).action,'cue')
  await advance(280)
  await click('hold')
  await click('view')
  await click('oneBeat')
  await click('oneBeat')
  await advance(300)
  assert.deepEqual(await read(),saved)
  await advance()
  await advance()
  await advance()
  const next=await read()
  assert.equal(next.log.length,saved.log.length+1)
  assert.equal(next.log.at(-1).action,'tick')
  assert.equal(next.frames.at(-1).fight.beat,4)
})

test('按下和抬手之间立牌换位，仍然查到按下时的那名队员',async t=>{
  t.mock.method(crypto,'getRandomValues',bytes=>bytes.fill(23))
  const {click,advance,pointer,sheet,renders}=await setup(t)
  await click('new')
  await click('studio')
  await click('setBoss:1')
  await click('fight')
  await advance()
  await advance(310)
  const at=()=>[...renders.at(-1).units.values()].find(u=>u.pos===22&&u.hp)
  const original=actor(at()).name
  await pointer('pointerdown',250)
  await advance(150)
  assert.notEqual(actor(at()).name,original)
  await pointer('pointerup',250)
  assert.ok(sheet.open&&sheet.innerHTML.includes('<h3>'+original+'</h3>'))
})

test('复盘在扣篮途中切视图、F 放大、读战报、恢复和跳步，保留时间与原始记录',async t=>{
  t.mock.method(crypto,'getRandomValues',bytes=>bytes.fill(23))
  const {click,advance,read,main,renders,document,sheet,settle}=await setup(t)
  const expand=async()=>{
    document.dispatchEvent(Object.assign(new Event('keydown'),{key:'f'}))
    await settle()
  }
  await click('new')
  await click('studio')
  await click('setBoss:1')
  await click('fight')
  await click('skipFight')
  for(let i=0;i<50&&main.className==='battle';i++)await advance()
  const saved=await read()
  await click('watch:'+saved.frames[0].id)
  await click('jump')
  await click('playback')
  for(let i=0;i<3;i++)await advance()
  await advance(490)
  await click('playback')
  const stop=renders.at(-1)
  assert.ok(stop.focus.dunk)
  await expand()
  assert.match(main.innerHTML,/data-act="expand"[^>]*>恢复布局<\/button>/)
  await click('readBeatReplay')
  assert.equal(sheet.open,true)
  assert.doesNotMatch(sheet.innerHTML.split('<details>')[0],/伤害/)
  await advance(12000)
  await click('close')
  assert.equal(sheet.open,false)
  await click('view')
  assert.doesNotMatch(main.innerHTML,/data-act="expand"/)
  assert.match(main.innerHTML,/篮球练习生<\/b> 176</)
  await advance()
  await click('view')
  assert.equal(renders.at(-1).time,stop.time)
  assert.deepEqual(renders.at(-1).units,stop.units)
  await click('playback')
  await click('readBeatReplay')
  await advance()
  assert.equal(renders.at(-1).time,stop.time)
  await click('close')
  await advance()
  assert.equal(renders.at(-1).beat,4)
  assert.match(main.innerHTML,/data-act="expand"[^>]*>恢复布局<\/button>/)
  await click('expand')
  assert.match(main.innerHTML,/data-act="expand"[^>]*>放大棋盘<\/button>/)
  await click('prev')
  assert.equal(renders.at(-1).duration,0)
  await click('view')
  await click('view')
  assert.equal(renders.at(-1).duration,0)
  assert.deepEqual(await read(),saved)
})

for(const seed of [1,875])test('从开局、暂停到最后一击、连续复盘和跳步，全部沿用同一份存档 '+seed,async t=>{
  t.mock.method(crypto,'getRandomValues',values=>values.fill(seed))
  const {click,advance,read,main,renders}=await setup(t)
  await click('new')
  await click('studio')
  assert.equal(renders.at(-1)?.phase,'plan')
  await click('fight')
  const opening=await read()
  assert.deepEqual(renders.at(-1).frame.after,opening.frames.at(-1).fight)
  await click('hold')
  await advance()
  assert.equal((await read()).log.length,opening.log.length)
  await click('oneBeat')
  await advance()
  await advance()
  assert.equal((await read()).log.length,opening.log.length+1)
  await click('hold')
  for(let n=0;n<50&&renders.at(-1).match.result==null;n++)await advance()
  const complete=await read()
  assert.equal(complete.log.length>32,seed===875)
  assert.equal(complete.frames.at(-1).phase,'result')
  assert.equal(main.className,'battle')
  assert.match(main.innerHTML,/0 胜 0 负/)
  assert.doesNotMatch(main.innerHTML,/本场结束/)
  assert.equal(main.stamp,null)
  await advance(20)
  assert.equal(main.stamp,null)
  await click('hold')
  const last=renders.at(-1)
  await click('view')
  await advance()
  assert.equal(main.stamp,null)
  await click('view')
  assert.equal(renders.at(-1).time,last.time)
  assert.deepEqual(renders.at(-1).units,last.units)
  await click('hold')
  await advance()
  assert.ok(main.stamp)
  await advance()
  assert.equal(main.className,'result')
  await click('watch:'+complete.frames[0].id)
  await click('jump')
  assert.equal(renders.at(-1).duration,0)
  await click('playback')
  await advance()
  assert.equal(renders.at(-1).frame.before.beat,0)
  assert.equal(renders.at(-1).frame.after.beat,1)
  await click('prev')
  assert.equal(renders.at(-1).duration,0)
  await click('playback')
  for(let n=0;n<50&&renders.at(-1).match.result==null;n++)await advance()
  assert.equal(main.className,'battle watching')
  assert.equal(main.stamp,null)
  await click('playback')
  await advance()
  assert.equal(main.stamp,null)
  await click('playback')
  await advance()
  assert.ok(main.stamp)
  await advance()
  assert.equal(main.className,'result watching')
  assert.deepEqual(await read(),complete)
})

test('直接抓住立牌头部，拖动落在头部后方地格，键盘点选仍按格号工作',async t=>{
  const {click,pointer,read}=await setup(t)
  await click('new')
  await click('studio')
  await pointer('pointerdown',50)
  await pointer('pointerup',50)
  assert.equal((await read()).log.at(-1).action,'pick')
  await pointer('pointerdown',50)
  await pointer('pointermove',65)
  await pointer('pointerup',65)
  assert.deepEqual((await read()).log.at(-1).input,[18,10])
  await click('cell:10')
  await click('cell:18')
  assert.deepEqual((await read()).log.at(-1).input,[10,18])
})

test('战报、隐藏、续局、同拍救场和跳过都不额外写拍，快进不再绘制球场',async t=>{
  const {click,advance,read,main,document,sheet,renders,settle}=await setup(t)
  await click('new')
  await click('studio')
  await click('fight')
  await advance(130)
  await click('readBeat')
  const frozen=renders.at(-1).time
  await advance()
  assert.equal(renders.at(-1).time,frozen)
  await click('close')
  await click('speed')
  await click('clarity')
  document.hidden=true
  document.dispatchEvent(new Event('visibilitychange'))
  await advance()
  assert.equal((await read()).frames.at(-1).fight.beat,0)
  document.hidden=false
  document.dispatchEvent(new Event('visibilitychange'))
  assert.equal(sheet.open,true)
  await click('close')
  for(let i=0;i<3;i++)await advance()
  const before=await read()
  assert.equal(before.frames.at(-1).fight.beat,3)
  const key=()=>document.dispatchEvent(Object.assign(new Event('keydown'),{key:'q'}))
  key()
  key()
  await settle()
  await advance()
  key()
  await settle()
  const after=await read()
  assert.equal(after.log.length,before.log.length+1)
  assert.equal(after.log.at(-1).action,'cue')
  assert.equal(renders.at(-1).frame.before.beat,3)
  assert.equal(renders.at(-1).frame.after.beat,3)
  await click('menu')
  await click('home')
  await click('resume:'+after.frames[0].id)
  assert.equal(sheet.open,true)
  assert.equal(renders.at(-1).duration,0)
  await click('close')
  await click('view')
  await click('view')
  assert.equal(renders.at(-1).duration,0)
  await click('skipFight')
  const count=renders.length
  for(let n=0;n<50&&main.className==='battle';n++)await advance()
  assert.equal(renders.length,count)
  assert.equal(main.className,'result')
  const saved=await read()
  assert.equal(saved.log.filter(e=>e.action==='cue').length,1)
  assert.equal(saved.log.filter(e=>e.action==='tick').length,saved.frames.at(-1).fight.beat)
  await click('again')
  assert.equal(renders.at(-1).phase,'plan')
  assert.equal(renders.at(-1).duration,0)
})

test('暂停后单步、救场、读战报、切换画面仍留在该拍，续局先停在菜单',async t=>{
  const {click,advance,read,main,sheet}=await setup(t)
  await click('new')
  await click('studio')
  await click('fight')
  await click('hold')
  for(let beat=1;beat<=3;beat++){
    await click('oneBeat')
    await advance()
    await advance()
    assert.equal((await read()).frames.at(-1).fight.beat,beat)
  }
  await click('cue')
  await advance()
  await advance()
  const saved=await read()
  assert.equal(saved.log.at(-1).action,'cue')
  assert.equal(saved.frames.at(-1).fight.beat,3)
  await click('beatInfo')
  assert.match(sheet.innerHTML,/第 3 拍/)
  assert.match(sheet.innerHTML,/救场/)
  await click('close')
  await click('view')
  await advance()
  await click('view')
  await advance()
  assert.deepEqual(await read(),saved)
  await click('menu')
  await click('home')
  await click('resume:'+saved.frames[0].id)
  await advance()
  assert.equal(sheet.open,true)
  assert.equal(main.className,'battle')
  assert.deepEqual(await read(),saved)
})
