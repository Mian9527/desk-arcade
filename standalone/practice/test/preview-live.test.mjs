import test from 'node:test'
import assert from 'node:assert/strict'
import {connectLive} from '../live/connect.mjs'
import {createPlayer} from '../live/play.mjs'
import {heroes,leaders,cues} from '../roster.mjs'
import {duets} from '../duets.mjs'

// 复用正式的播放时钟和战斗分镜，仅替代 Node 没有的 DOM、图形设备与扬声器。
async function setup(t,{reduced=false,prepare=async()=>{}}={}){
  t.mock.timers.enable({apis:['setTimeout']})
  const frames=new Map(),renders=[],sounds=[]
  let now=0,id=0,dialog
  const sheet={open:false,querySelector:()=>dialog}
  function showSheet(title,html){
    if(dialog)dialog.isConnected=false
    sheet.open=true
    const host={dataset:{},clientWidth:810,clientHeight:530,replaceChildren(court){this.court=court}}
    const flat={getBoundingClientRect:()=>({width:0}),querySelector:()=>null}
    dialog={title,html,host,isConnected:true,
      flat,
      addEventListener(type,fn){if(type==='click')this.click=act=>fn({
        target:{closest:()=>({dataset:{act},setAttribute(){}})},stopPropagation(){}
      })},
      querySelector(key){return key==='.sampleStage'?host:key==='.sampleArena'?flat:{}}
    }
  }
  const env={performance:{now:()=>now},
    document:Object.assign(new EventTarget(),{hidden:false,
      createElement:()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})}),
    matchMedia:()=>Object.assign(new EventTarget(),{matches:reduced}),
    requestAnimationFrame(fn){frames.set(++id,fn);return id},
    cancelAnimationFrame(n){frames.delete(n)},
    setTimeout,clearTimeout,ResizeObserver:class{observe(){}disconnect(){}}
  }
  const arena={resize(){},prepare,draw(ctx){renders.push(ctx);return []},cancel(){},dispose(){}}
  const live=connectLive({
    load:async()=>({createLiveView:opts=>createPlayer(()=>arena,()=>({update(){},dispose(){}}),opts,env)}),
    sound:(...args)=>sounds.push(args),
    onProject:()=>assert.fail('试招不能给正式棋盘重新定位'),
    onError:()=>assert.fail('试招不能改动正式对局的视图')
  },env)
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  async function advance(ms){
    now+=ms
    t.mock.timers.tick(ms)
    for(const [n,fn] of [...frames])if(frames.delete(n))fn(now)
    await settle()
  }
  let close
  t.after(()=>close?.())
  for(const key of ['matchMedia','document','cancelAnimationFrame']){
    const prev=Object.getOwnPropertyDescriptor(globalThis,key)
    Object.defineProperty(globalThis,key,{configurable:true,value:env[key]})
    t.after(()=>prev?Object.defineProperty(globalThis,key,prev):delete globalThis[key])
  }
  const {preview,stopPreview}=await import('../preview.mjs')
  close=stopPreview
  async function play(id,kind='skill',pairId=null,view='3d',mute=false){
    preview(sheet,showSheet,id,kind,pairId,mute,view,live)
    await settle()
  }
  return {play,sheet,dialog:()=>dialog,advance,frames,renders,sounds,settle,close:stopPreview}
}

test('试招在独立三维球场演出第一招蓄力爆扣，音效随落筐发出',async t=>{
  const {play,dialog,advance,renders,sounds}=await setup(t)
  await play(0)
  assert.match(dialog().html,/只因引力/)
  assert.equal(dialog().host.dataset.live,'ready')
  assert.equal(renders[0].focus.dunk,true)
  await advance(200)
  await advance(650)
  assert.ok(renders.at(-1).focus.dunk)
  assert.ok(!sounds.some(([key])=>key==='ball'))
  await advance(1200)
  assert.equal(sounds.filter(([key,,clip])=>key==='ball'&&clip==='basket').length,1)
})

test('试招全屏跟随原生退出，受限时仍保留视口放大',async t=>{
  await setup(t)
  const {toggleSampleSize}=await import('../preview.mjs')
  const host={async requestFullscreen(){document.fullscreenElement=host}}
  const sheet={dataset:{},querySelector:()=>host}
  document.exitFullscreen=async()=>{document.fullscreenElement=null;host.onfullscreenchange()}
  toggleSampleSize(sheet)
  assert.equal(document.fullscreenElement,host)
  assert.equal(sheet.dataset.sampleFull,'true')
  await document.exitFullscreen()
  assert.equal(sheet.dataset.sampleFull,undefined)
  toggleSampleSize(sheet)
  toggleSampleSize(sheet)
  assert.equal(document.fullscreenElement,null)
  host.requestFullscreen=async()=>{throw Error('内嵌环境')}
  toggleSampleSize(sheet)
  await Promise.resolve()
  assert.equal(sheet.dataset.sampleFull,'true')
  toggleSampleSize(sheet)
  assert.equal(sheet.dataset.sampleFull,undefined)
})

test('循环可持续重放，切换保留，关掉后播完停止，关闭弹窗取消后续播放',async t=>{
  const {play,dialog,advance,close,settle}=await setup(t)
  await play(2,'attack')
  const run=async()=>{
    const current=dialog()
    await advance(200)
    await advance(5000)
    await advance(10)
    return dialog()!==current
  }
  assert.match(dialog().html,/loopSample"[^>]+aria-pressed="true"/)
  assert.equal(await run(),true)
  assert.equal(await run(),true)
  dialog().click('nextAttack')
  await settle()
  assert.match(dialog().html,/loopSample"[^>]+aria-pressed="true"/)
  assert.equal(await run(),true)
  dialog().click('loopSample')
  assert.equal(await run(),false)
  dialog().click('prevAttack')
  await settle()
  assert.match(dialog().html,/loopSample"[^>]+aria-pressed="false"/)
  assert.equal(await run(),false)
  dialog().click('loopSample')
  await settle()
  close()
  assert.equal(await run(),false)
  await play(1,'attack')
  assert.equal(await run(),true)
})

test('二维试招播完再循环，关掉弹窗后不再重播',async t=>{
  const {play,dialog,advance,close}=await setup(t)
  await play(1,'attack',null,'2d')
  const first=dialog()
  await advance(190)
  await advance(1549)
  assert.equal(dialog(),first)
  await advance(1)
  assert.notEqual(dialog(),first)
  const second=dialog()
  await advance(190)
  close()
  await advance(3000)
  assert.equal(dialog(),second)
})

test('试招切到救场、合拍及重播始终播放完整三维动画，使用同一块球场',async t=>{
  const {play,dialog,renders,sounds,advance,settle}=await setup(t,{reduced:true})
  await play(0,'skill',null,'3d',true)
  const court=dialog().host.court
  assert.ok(court)
  for(const [key,skill] of [['tryCue','全场起立'],['tryDuo:0','鹅来运转'],
    ['replaySample','鹅来运转'],['trySkill','只因引力']]){
    dialog().click(key)
    await settle()
    assert.equal(dialog().host.court,court)
    assert.equal(renders.at(-1).focus.fx[0].text,skill)
    assert.equal(renders.at(-1).reduced,false)
    assert.equal(renders.at(-1).time,0)
    await advance(190)
    await advance(380)
    assert.ok(renders.at(-1).time>0)
  }
  assert.deepEqual(sounds,[])
})

test('关闭试招即停止播放，延迟载入的上一个角色无法抢回画面和声音',async t=>{
  const loading=Promise.withResolvers()
  let first=true
  const {play,renders,sounds,frames,settle,advance,close}=await setup(t,{prepare(){
    if(first){first=false;return loading.promise}
  }})
  await play(0)
  close()
  loading.resolve()
  await settle()
  await advance(8000)
  assert.equal(renders.length,0)
  await play(2)
  await advance(200)
  await advance(200)
  const count=[renders.length,sounds.length]
  assert.ok(count[0]>0&&count[1]>0)
  close()
  assert.equal(frames.size,0)
  await advance(2000)
  assert.deepEqual([renders.length,sounds.length],count)
})

test('三维设备不可用时在原对话框播放二维试招，重试可以恢复三维',async t=>{
  let lost=true
  const {play,dialog,advance,renders,settle}=await setup(t,{prepare(){
    if(lost)throw Error('设备不可用')
  }})
  await play(0)
  assert.match(dialog().host.outerHTML,/sampleArena/)
  await advance(200)
  assert.match(dialog().flat.outerHTML,/sampleArena/)
  assert.equal(renders.length,0)
  lost=false
  dialog().click('replaySample')
  await settle()
  assert.equal(dialog().host.dataset.live,'ready')
  assert.ok(renders.at(-1).focus.dunk)
  await play(2,'skill',null,'2d')
  assert.match(dialog().html,/sampleArena/)
  assert.doesNotMatch(dialog().html,/sampleStage/)
  await advance(200)
  assert.match(dialog().flat.outerHTML,/sampleArena/)
})

test('鸽子导演切换普攻、绝招和合拍时保留同一组浏览按钮和招式顺序',async t=>{
  const {play,dialog,settle}=await setup(t)
  await play(13,'attack')
  for(const act of ['trySkill','tryDuo:15','tryAttack']){
    dialog().click(act)
    await settle()
    const html=dialog().html
    assert.ok(html.includes('14 / 58'))
    assert.deepEqual([...html.matchAll(/data-act="(prevAttack|nextAttack|try[^"]+)"/g)].map(m=>m[1]),
      ['prevAttack','nextAttack','tryAttack','trySkill','tryDuo:15'])
  }
})

test('42 个绝招、15 个救场和 38 种合拍均能在同一设备完整播完对应的一拍',async t=>{
  const {play,dialog,advance,renders,frames}=await setup(t)
  const list=[
    ...heroes.map(h=>[h.id,'skill',null,h.skill]),
    ...leaders.map(id=>[id,'cue',null,cues[id][0]]),
    ...duets.map(d=>[d.b,'duet',d.id,d.name])
  ]
  assert.equal(list.length,95)
  let court
  for(const [id,kind,pair,title] of list){
    await play(id,kind,pair)
    court??=dialog().host.court
    assert.equal(dialog().host.court,court)
    assert.equal(renders.at(-1).focus.fx[0].text,title)
    await advance(190)
    await advance(4000)
    const frame=renders.at(-1)
    assert.ok(frame.time>0&&frame.time===frame.duration,title)
    assert.deepEqual([...frame.units.values()],frame.frame.after.units,title)
    assert.equal(frames.size,0)
  }
})

test('普攻试招在同一播放器连续切换全部武器，可往返首尾并返回绝招',async t=>{
  const {play,dialog,settle,advance,renders,frames}=await setup(t)
  await play(0)
  const court=dialog().host.court
  for(let id=0;id<58;id++){
    dialog().click(id?'nextAttack':'tryAttack')
    await settle()
    assert.equal(dialog().host.court,court)
    assert.ok(dialog().html.includes('data-weapon="'+id+'"'))
    await advance(190)
    await advance(5000)
    const frame=renders.at(-1)
    assert.equal(frame.frame.after.demoAttack,true)
    assert.equal(frame.time,frame.duration)
    assert.ok(frame.duration>0)
    assert.equal(frames.size,0)
  }
  for(const [act,id] of [['nextAttack',0],['prevAttack',57],['nextAttack',0]]){
    dialog().click(act)
    await settle()
    assert.ok(dialog().html.includes('data-weapon="'+id+'"'))
  }
  dialog().click('trySkill')
  await settle()
  assert.ok(renders.at(-1).focus.dunk)
})

test('关闭试招在 10 毫秒内淡出残音和已排队的合成音，快速重开仍正常发声',async t=>{
  const {play,close}=await setup(t)
  const {sound}=await import('../fx.mjs')
  const sources=[]
  const param=()=>({value:1,setValueAtTime(){},exponentialRampToValueAtTime(){},
    linearRampToValueAtTime(value,time){if(value===0)this.silentAt=time}})
  const node=()=>({gain:param(),frequency:param(),connect(out){return this.out=out},
    start(){sources.push(this)},stop(time){this.stopAt=time}})
  class AudioContext{
    currentTime=0
    destination={}
    createGain=node
    createOscillator=node
  }
  const audibleAt=(source,at)=>{
    if(source.stopAt<=at)return false
    for(let n=source.out;n;n=n.out)if(n.gain?.silentAt<=at)return false
    return true
  }
  t.mock.method(globalThis,'fetch',async()=>{throw Error('使用合成音')})
  for(const [k,v] of Object.entries({window:{AudioContext},AudioContext})){
    const original=Object.getOwnPropertyDescriptor(globalThis,k)
    Object.defineProperty(globalThis,k,{value:v,configurable:true})
    t.after(()=>original?Object.defineProperty(globalThis,k,original):delete globalThis[k])
  }
  await play(0)
  sound('coin',false)
  assert.equal(sources.length,2)
  close()
  assert.ok(sources.every(s=>!audibleAt(s,.01)))
  await play(2)
  sound('hit',false)
  assert.ok(audibleAt(sources.at(-1),.01))
})
