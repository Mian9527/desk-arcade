import test from 'node:test'
import assert from 'node:assert/strict'
import {start,step} from '../rules.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createPlayer} from '../live/play.mjs'
import {connectLive} from '../live/connect.mjs'

const practice=()=>step(step(start('wiring',23,'studio'),'pick',0),'setBoss',1)

// 使用真实分镜和播放器，只代替浏览器画布、时钟及音频输出。
function runtime(custom={}){
  const timers=new Map(),frames=new Map(),renders=[],sounds=[],errors=[],projections=[]
  let now=0,id=0
  const document=Object.assign(new EventTarget(),{hidden:false,
    createElement:()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})})
  const env={document,performance:{now:()=>now},matchMedia:()=>new EventTarget(),
    requestAnimationFrame(fn){frames.set(++id,fn);return id},
    cancelAnimationFrame(n){frames.delete(n)},
    setTimeout(fn,ms){timers.set(++id,{at:now+ms,fn});return id},
    clearTimeout(n){timers.delete(n)},
    ResizeObserver:class{observe(){}disconnect(){}}
  }
  const host=()=>({clientWidth:1200,clientHeight:810,replaceChildren(){}})
  const arena={resize(){},prepare:async()=>{},draw(ctx){renders.push(ctx);return []},
    cancel(){},dispose(){},...custom.arena}
  const createLiveView=options=>createPlayer(()=>arena,()=>({update(){},dispose(){}}),options,env)
  const live=connectLive({load:custom.load??(async()=>({createLiveView})),
    sound:(...args)=>sounds.push(args),onError:e=>errors.push(e.message),
    onProject:(_,container)=>projections.push(container)},env)
  function advance(ms,render=true){
    now+=ms
    if(render)for(const [key,fn] of [...frames])if(frames.delete(key))fn(now)
    for(const [key,{at,fn}] of [...timers])if(now>=at&&timers.delete(key))fn()
  }
  return {live,host,advance,renders,sounds,errors,projections,env}
}

test('选人只预载当前队长与模块，首屏不启动 WebGL，开场复用预载数据',async()=>{
  let imports=0,contexts=0,selection
  const photos=[]
  const {env,host}=runtime()
  env.Image=class{async decode(){photos.push(this.src)}}
  const live=connectLive({load:async()=>{
    imports++
    return {createLiveView:options=>createPlayer(()=>{
      contexts++
      return {resize(){},cancel(){},warm:async()=>{},draw:()=>[],
        async prepare(score,progress,images){selection=await images.get(0)}}
    },()=>({update(){}}),options,env)}
  },onError:assert.fail,onProject(){},sound(){}},env)
  assert.equal(imports,0)
  live.preload(0)
  live.preload(0)
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(imports,1)
  assert.equal(photos.length,1)
  assert.ok(photos[0].endsWith('/player/standee-print.png'))
  assert.equal(contexts,0)
  await live.show(host(),null,practice(),{instant:true})
  assert.equal(contexts,1)
  assert.equal(imports,1)
  assert.equal(selection.src,photos[0])
  live.hide()
})

test('冷启动模块耗时 15 秒，首批立牌还需 18 秒时继续三维绘制，期间不提前推进',async()=>{
  const module=Promise.withResolvers(),images=Promise.withResolvers()
  const {live,env,host,advance,errors}=runtime({load:()=>module.promise})
  const plan=practice(),current=step(plan,'fight')
  let draws=0,ticks=0
  const mounted=live.show(host(),plan,current)
  live.schedule(()=>ticks++,690)
  advance(15056)
  assert.deepEqual(errors,[])
  module.resolve({createLiveView:options=>createPlayer(()=>({
    resize(){},cancel(){},dispose(){},
    prepare(score,progress){progress('download');return images.promise},
    draw(){draws++;return []}
  }),()=>({update(){},dispose(){}}),options,env)})
  await new Promise(resolve=>setImmediate(resolve))
  advance(18000)
  assert.deepEqual(errors,[])
  assert.equal(ticks,0)
  images.resolve()
  await mounted
  assert.equal(draws,1)
  advance(3000)
  assert.equal(ticks,1)
  assert.deepEqual(errors,[])
})

test('首次模块或原稿一直无响应仍会超时，迟到的结果不会切回三维',async()=>{
  for(const phase of ['module','image']){
    const pending=Promise.withResolvers()
    const {live,host,advance,errors,renders}=runtime(phase==='module'?{load:()=>pending.promise}:{
      arena:{prepare(score,progress){progress('download');return pending.promise}}
    })
    const mounted=live.show(host(),null,practice())
    await new Promise(resolve=>setImmediate(resolve))
    advance(30000)
    assert.deepEqual(errors,['球场载入超时'])
    pending.reject(Error('过期'))
    await mounted
    advance(1000)
    assert.equal(errors.length,1)
    assert.deepEqual(renders,[])
  }
})

test('冷启动超过 6.5 秒但解码在推进，隐藏标签不耗加载预算，第一拍从零播放且只推进一次',async()=>{
  let progress
  const ready=Promise.withResolvers()
  const {live,host,env,advance,errors,renders}=runtime({arena:{
    prepare(score,onProgress){progress=onProgress;return ready.promise}
  }})
  const plan=practice(),current=step(plan,'fight')
  let ticks=0
  const mounted=live.show(host(),plan,current)
  live.schedule(()=>ticks++,510)
  await new Promise(resolve=>setImmediate(resolve))
  advance(7000)
  assert.deepEqual(errors,[])
  progress()
  advance(7000)
  env.document.hidden=true
  env.document.dispatchEvent(new Event('visibilitychange'))
  advance(120000)
  env.document.hidden=false
  env.document.dispatchEvent(new Event('visibilitychange'))
  advance(800)
  assert.deepEqual(errors,[])
  progress()
  advance(6800)
  assert.equal(ticks,0)
  assert.deepEqual(renders,[])
  ready.resolve()
  await mounted
  assert.equal(renders[0].time,0)
  assert.equal(ticks,0)
  advance(2000)
  advance(2000)
  assert.equal(ticks,1)
  assert.deepEqual(errors,[])
})

test('挂起的模块或图稿中途退出就结束等待，超时可重试，旧请求不能在新局发声或绘制',async()=>{
  const settle=()=>new Promise(resolve=>setImmediate(resolve))
  const plan=practice(),current=step(plan,'fight')
  for(const kind of ['module','art','timeout']){
    const old=Promise.withResolvers()
    let first=true
    const options=kind==='module'?{load:()=>old.promise}:{arena:{prepare(){
      if(first){first=false;return old.promise}
    }}}
    const {live,host,advance,renders,sounds,errors}=runtime(options)
    let settled=false
    const firstJob=live.show(host(),plan,current).then(()=>{settled=true})
    await settle()
    if(kind==='timeout')advance(30000)
    else live.hide()
    await settle()
    assert.equal(settled,true,kind+' 等待应立即解除')
    await firstJob
    assert.equal(errors.length,kind==='timeout'?1:0)
    if(kind!=='module')await live.show(host(),null,plan,{instant:true})
    old.reject(Error('过期'))
    await settle()
    assert.equal(renders.length,kind==='module'?0:1)
    assert.equal(sounds.length,0)
    assert.equal(errors.length,kind==='timeout'?1:0)
  }
})

test('六种单机模式从备战接入真实对局，等最后一帧画完才推进一次',async()=>{
  for(const mode of ['tour','rush','daily','endless','studio','brawl']){
    const plan=step(start('wired',23,mode),'pick',0)
    const current=step(plan,'fight')
    const {live,host,renders,advance}=runtime()
    let ticks=0
    const mounted=live.show(host(),plan,current,{speed:2})
    live.schedule(()=>ticks++,345)
    advance(500)
    assert.equal(ticks,0)
    await mounted
    const ms=createLiveScore(plan,current).duration*500
    assert.equal(renders[0].frame.after,current.fight)
    advance(ms-5)
    assert.equal(ticks,0)
    advance(10,false)
    assert.equal(ticks,0)
    advance(20)
    assert.equal(renders.at(-1).time,renders.at(-1).duration)
    assert.equal(ticks,1)
    advance(4000)
    assert.equal(ticks,1)
  }
})

test('暂停、换挂载点、切极简、倍速都保留当前暴扣进度和唯一音效',async()=>{
  const {live,host,advance,renders,sounds,projections}=runtime()
  const prev=step(step(step(practice(),'fight'),'tick'),'tick')
  const current=step(prev,'tick')
  const score=createLiveScore(prev,current)
  const dunk=score.beats[0].actions.find(a=>a.dunk)
  let ticks=0
  const advanceGame=()=>ticks++
  await live.show(host(),prev,current)
  live.schedule(advanceGame,690)
  advance(dunk.peak*1000)
  assert.ok(sounds.some(([type])=>type==='skill'))
  live.schedule(null,0,{paused:true})
  const count=sounds.length
  advance(10000)
  const second=host()
  await live.show(second,prev,current,{paused:true,detail:'quiet'})
  assert.equal(projections.at(-1),second)
  assert.equal(sounds.length,count)
  assert.equal(renders.at(-1).reduced,true)
  assert.ok(Math.abs(renders.at(-1).time-dunk.peak)<1e-6)
  assert.equal(ticks,0)
  live.schedule(advanceGame,345,{paused:false,speed:2})
  advance((dunk.impact-dunk.peak)*500+1)
  assert.equal(sounds.filter(([type,,clip])=>type==='ball'&&clip==='basket').length,1)
  await live.show(host(),prev,current,{speed:2})
  advance((score.duration-dunk.impact)*500-5)
  assert.equal(ticks,0)
  advance(10)
  assert.equal(ticks,1)
  // 此拍双方各有一次暴扣，换挂载点不能多放或漏放任何一方。
  assert.equal(sounds.filter(([type,,clip])=>type==='ball'&&clip==='basket').length,
    score.beats[0].actions.filter(a=>a.dunk).length)
})

test('同拍救场按真实记录发声，静音、静态跳转均不补播',async()=>{
  const {live,host,advance,sounds}=runtime()
  let prev=step(practice(),'fight')
  for(let i=0;i<3;i++)prev=step(prev,'tick')
  const current=step(prev,'cue')
  await live.show(host(),prev,current,{mute:true})
  advance(10000)
  assert.deepEqual(sounds,[])
  await live.show(host(),null,prev,{instant:true})
  advance(1000)
  assert.deepEqual(sounds,[])
  await live.show(host(),prev,current)
  advance(1000)
  assert.equal(sounds.filter(([type])=>type==='cue').length,1)
  assert.ok(sounds.some(([type])=>type==='ball'||type==='hit'))
})

test('二维接播当拍时不绘制三维，已播音效不重放，暴扣声只在命中时响一次',async()=>{
  const {live,host,advance,renders,sounds,errors}=runtime()
  const before=step(step(step(practice(),'fight'),'tick'),'tick')
  const after=step(before,'tick')
  await live.show(host(),before,after)
  advance(530)
  const frozen=renders.at(-1),count=renders.length
  assert.ok(frozen.focus?.dunk)
  await live.show(null,before,after,{paused:true})
  advance(5000)
  assert.deepEqual(sounds.map(([type])=>type),['skill'])
  await live.show(null,before,after,{paused:false})
  advance(400)
  assert.deepEqual(sounds.map(([type])=>type),['skill'])
  advance(40)
  assert.deepEqual(sounds.map(([type])=>type),['skill','ball'])
  assert.equal(renders.length,count)
  await live.show(host(),before,after,{paused:true})
  assert.ok(Math.abs(renders.at(-1).time-.97)<1e-9)
  await live.show(host(),before,after,{paused:false})
  advance(30)
  assert.deepEqual(sounds.map(([type])=>type),['skill','ball'])
  assert.deepEqual(errors,[])
})

test('导入失败、图形设备失败或画稿超时只退回二维一次，旧请求不抢回新棋盘',async()=>{
  const plan=practice(),current=step(plan,'fight')
  for(const kind of ['module','graphics','slow']){
    const pending=Promise.withResolvers()
    const {live,host,advance,errors,renders}=runtime(
      kind==='module'?{load:async()=>{throw Error('无法载入')}}:
      kind==='graphics'?{arena:{prepare(){throw Error('设备不可用')}}}:
      {arena:{prepare(){return pending.promise}}})
    let ticks=0
    const mounted=live.show(host(),plan,current)
    live.schedule(()=>ticks++,500)
    if(kind==='slow'){
      await Promise.resolve()
      advance(10000)
      assert.equal(errors.length,1)
      pending.resolve()
    }
    await mounted
    assert.equal(errors.length,1)
    assert.equal(ticks,0)
    live.schedule(()=>ticks++,500)
    advance(500)
    advance(10000)
    assert.equal(ticks,1)
    assert.equal(errors.length,1)
    assert.deepEqual(renders,[])
  }
})

test('跳过或离场不等下载，旧快照、旧计时器和旧音效都不会回来',async()=>{
  const pending=Promise.withResolvers()
  const {live,host,advance,errors,renders,sounds}=runtime({load:()=>pending.promise})
  const plan=practice()
  let count=0
  const initial=live.show(host(),plan,step(plan,'fight'))
  live.schedule(()=>count++,690)
  live.hide()
  live.schedule(()=>count++,12)
  advance(12)
  pending.reject(Error('已离开'))
  await initial
  advance(10000)
  assert.equal(count,1)
  assert.deepEqual([errors,renders,sounds],[[],[],[]])
})

test('浏览器暂缓动画帧时补绘已落盘的末帧，恢复后不重复切拍或发声',async()=>{
  const {live,host,advance,errors,renders,sounds}=runtime()
  const prev=step(step(step(practice(),'fight'),'tick'),'tick')
  const current=step(prev,'tick')
  const score=createLiveScore(prev,current)
  const end=score.duration*1000
  let ticks=0
  await live.show(host(),prev,current)
  live.schedule(()=>ticks++,690)
  advance(end+1,false)
  assert.equal(ticks,0)
  advance(3500,false)
  assert.deepEqual(errors,[])
  assert.equal(renders.at(-1).time,score.duration)
  const soundCount=sounds.length
  assert.ok(soundCount>0)
  advance(20)
  advance(3500)
  assert.equal(ticks,1)
  assert.equal(sounds.length,soundCount)
  assert.deepEqual(errors,[])
})

test('迟到的旧画布回调不会覆盖重挂载时排队的新帧',async()=>{
  const {live,host,advance,errors,renders,env}=runtime()
  const plan=practice(),current=step(plan,'fight')
  const request=env.requestAnimationFrame
  let late
  env.requestAnimationFrame=fn=>{late??=fn;return request(fn)}
  await live.show(host(),plan,current)
  live.hide()
  await live.show(host(),plan,current)
  const count=renders.length
  late(200)
  assert.equal(renders.length,count)
  advance(100)
  assert.equal(renders.length,count+1)
  assert.equal(renders.at(-1).time,.1)
  assert.deepEqual(errors,[])
})

test('画布尺寸已恢复但浏览器还没回调尺寸观察器时，首拍仍从零开始',async()=>{
  const plan=practice()
  const {live,host,advance,errors,renders}=runtime()
  const board={...host(),clientWidth:0}
  let ticks=0
  await live.show(board,plan,step(plan,'fight'))
  live.schedule(()=>ticks++,690)
  assert.equal(renders.length,0)
  board.clientWidth=1200
  advance(10000,false)
  assert.deepEqual(errors,[])
  assert.equal(renders[0].time,0)
  assert.equal(ticks,0)
  advance(2000)
  assert.equal(ticks,1)
})

test('球场长时间没有绘制尺寸也会退回二维，不会原地无限等待',async()=>{
  const plan=practice()
  const {live,host,advance,errors}=runtime()
  await live.show({...host(),clientWidth:0},plan,step(plan,'fight'))
  live.schedule(()=>assert.fail('无画面时不能先推进规则'),690)
  advance(10000)
  advance(10000)
  assert.equal(errors.length,1)
})

test('共用一块画布时试招只把投影和故障交给自己的面板，正赛仍使用主棋盘',async()=>{
  const plan=practice()
  const {live,host,projections,errors}=runtime()
  const panel=host(),board=host(),assigned=[],rejected=[]
  const preview={onProject:(_,el)=>assigned.push(el),onError:e=>rejected.push(e.message)}
  await live.show(panel,null,plan,preview)
  assert.deepEqual(assigned,[panel])
  assert.deepEqual(projections,[])
  live.hide()
  await live.show(board,null,plan)
  assert.deepEqual(assigned,[panel])
  assert.deepEqual(projections,[board])
  const broken=runtime({load:async()=>{throw Error('球场未就绪')}})
  await broken.live.show(panel,null,plan,preview)
  assert.deepEqual(rejected,['球场未就绪'])
  assert.deepEqual(broken.errors,[])
  assert.deepEqual(errors,[])
})

test('衔接下一拍时保持上一幅三维画面，不在新立牌加载中短暂闪回二维',async()=>{
  const pending=Promise.withResolvers()
  let mounted=false
  const {live,host,projections,renders}=runtime({arena:{prepare:()=>{
    if(mounted)return pending.promise
    mounted=true
    return Promise.resolve()
  }}})
  const plan=practice(),first=step(plan,'fight'),next=step(first,'tick')
  await live.show(host(),null,first,{instant:true})
  const target=host(),loading=live.show(target,first,next)
  assert.equal(projections.at(-1),target)
  assert.equal(renders.at(-1).frame.after,first.fight)
  pending.resolve()
  await loading
  assert.equal(renders.at(-1).frame.after,next.fight)
  assert.equal(renders.at(-1).time,0)
})

test('加载完成前重新挂载同一画面，只在最后一个球场绘制一次',async()=>{
  const ready=Promise.withResolvers()
  const {live,host,renders,projections,errors}=runtime({arena:{prepare:()=>ready.promise}})
  const plan=practice(),target=host()
  const first=live.show(host(),null,plan)
  await new Promise(resolve=>setImmediate(resolve))
  const latest=live.show(target,null,plan)
  ready.resolve()
  await Promise.all([first,latest])
  assert.deepEqual(errors,[])
  assert.deepEqual(projections,[target])
  assert.equal(renders.length,1)
})

test('离开标签页期间完成加载，回到前台才绘制和开始第一拍',async()=>{
  const ready=Promise.withResolvers()
  const {live,host,env,advance,renders,errors}=runtime({arena:{prepare:()=>ready.promise}})
  const plan=practice(),current=step(plan,'fight')
  const job=live.show(host(),plan,current)
  let ticks=0
  live.schedule(()=>ticks++,500)
  env.document.hidden=true
  env.document.dispatchEvent(new Event('visibilitychange'))
  ready.resolve()
  await job
  advance(120000)
  assert.deepEqual(errors,[])
  assert.equal(ticks,0)
  assert.equal(renders.length,0)
  env.document.hidden=false
  env.document.dispatchEvent(new Event('visibilitychange'))
  advance(0)
  assert.equal(renders[0].time,0)
  advance(3000)
  assert.equal(ticks,1)
  assert.deepEqual(errors,[])
})
