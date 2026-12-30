import {accent} from '../commentary.mjs'
import {loadPrint} from './prints.mjs'

// 游戏只在已保存这一拍后调用 show。时钟只发出一次推进通知，不接触规则或录像。
export function connectLive({load=()=>import('./view.mjs'),urls,onProject,onPaint,onError,sound},env=globalThis){
  let player=null,clip=null,timer=0,timeout=0,next=null,delay=0,after=false
  const idleLimit=10000
  // 首次导入及未缓存的原稿要等网络与解码，已到手的模型和编译仍按普通预算。
  const downloadLimit=25000
  const preloaded=new Map()
  let modules=null
  function getModules(){
    if(!modules){
      const request=modules=load()
      request.catch(()=>{if(modules===request)modules=null})
    }
    return modules
  }
  function preload(id){
    if(env.document.hidden)return
    if(player){
      player.warm([id]).catch(()=>{})
      return
    }
    // 只在选人后请求本次选中的一张图。模块和原稿并行，进入球场才创建 WebGL。
    getModules()
    if(!env.Image||preloaded.has(id))return
    preloaded.clear()
    const image=loadPrint(id,urls,env.Image)
    preloaded.set(id,image)
    image.catch(()=>{if(preloaded.get(id)===image)preloaded.delete(id)})
  }

  // 按加载阶段和实际进度续时。切标签不消耗前台等待预算。
  function suspend(entry){
    env.clearTimeout(timeout)
    if(entry?.since==null)return
    entry.budget=Math.max(0,entry.budget-(env.performance.now()-entry.since))
    entry.since=null
  }
  function monitor(entry){
    if(!entry?.loading||env.document.hidden)return
    entry.since=env.performance.now()
    timeout=env.setTimeout(()=>{
      if(entry===clip&&entry.loading&&!env.document.hidden)fail(Error('球场载入超时'))
    },entry.budget)
  }
  function progress(phase){
    if(!clip?.loading)return
    suspend(clip)
    clip.budget=phase==='download'?downloadLimit:idleLimit
    monitor(clip)
  }
  env.document.addEventListener('visibilitychange',()=>{
    if(env.document.hidden){
      suspend(clip)
      env.clearTimeout(timer)
    }else if(clip?.loading)monitor(clip)
    else if(next)arm(clip&&player?.update())
  })

  function fire(){
    const run=next
    next=null
    run?.()
  }
  function arm(timing){
    env.clearTimeout(timer)
    if(!next||clip?.loading||env.document.hidden)return
    if(!timing?.duration||clip.done||after){
      timer=env.setTimeout(fire,timing?.duration&&!after?0:delay)
      return
    }
    // 定时器可能先于最后一次绘制触发，未收到画面回调时不允许切拍。
    const entry=clip
    timer=env.setTimeout(()=>{
      if(entry!==clip||env.document.hidden)return
      if(timing.remaining>0){
        const fresh=player.update()
        if(fresh.remaining<timing.remaining)return arm(fresh)
      }
      // 帧或尺寸通知被浏览器延后时，主动确认当前尺寸并补画。只有 onFrame 能确认结拍。
      const flushed=player.flush()
      if(entry!==clip||entry.done)return
      if(flushed)return arm(player.update())
      fail(Error('球场未完成绘制'))
    },timing.remaining>0?Math.max(16,timing.remaining):2000)
  }
  function schedule(run,ms=0,options={},afterClip=false){
    next=run
    delay=ms
    after=afterClip
    if(clip)Object.assign(clip.options,options)
    arm(clip&&player?.update(options))
  }
  function onFrame(ctx,previousTime,speed){
    if(!clip)return
    playFrame(sound,clip,ctx,previousTime,speed)
    if(ctx.time===ctx.duration){
      clip.done=true
      arm(ctx)
    }
  }
  function painted(ctx){
    if(!clip)return
    clip.painted=true
    onPaint?.(ctx)
  }
  function fail(error){
    const active=clip
    hide()
    player?.dispose()
    player=null
    preloaded.clear()
    if(active)(active.options.onError??onError)(error)
  }
  function project(){
    if(clip?.cells)(clip.options.onProject??onProject)(clip.cells,clip.host)
  }
  function projected(cells,host){
    if(clip?.host!==host)return
    clip.cells=cells
    project()
  }
  function show(host,previous,current,options={}){
    env.clearTimeout(timer)
    const prior=clip,same=current===prior?.current
    suspend(prior)
    prior?.stop()
    const entry=clip={host,current,options:{...options},loading:true,hit:same?prior.hit:-Infinity,
      budget:same&&prior.loading?prior.budget:(player?idleLimit:downloadLimit),
      painted:same&&prior.painted,done:options.instant||same&&prior.done}
    const stopped=new Promise(resolve=>{entry.stop=resolve})
    monitor(entry)
    return Promise.race([present(entry,prior,previous,same),stopped])
  }
  async function present(entry,prior,previous,same){
    const {host,current}=entry
    try{
      if(!player){
        const {createLiveView}=await getModules()
        if(clip!==entry)return
        progress()
        player=createLiveView({onFrame,onPaint:painted,onError:fail,onProject:projected,onProgress:progress,urls,preloaded})
      }
      const ready=player.show(host,previous,current,entry.options)
      // 已挂回原画布。等当前拍的新立牌解码时，保留上一拍的最后一帧与场地投影。
      if(host&&clip===entry&&!entry.cells&&current.fight&&prior?.cells&&(same||previous===prior.current))
        projected(prior.cells,host)
      const timing=await ready
      if(clip!==entry)return
      if(timing.error)return fail(timing.error)
      suspend(entry)
      entry.loading=false
      arm(timing)
      if(current.phase==='plan'&&current.shop?.length)
        player.warm(current.shop.filter(id=>Number.isInteger(id)&&id>=0)).catch(()=>{})
    }catch(error){
      if(clip===entry)fail(error)
    }
  }
  function hide(){
    env.clearTimeout(timer)
    env.clearTimeout(timeout)
    clip?.stop()
    if(!player&&clip?.loading)modules=null
    next=clip=null
    player?.hide()
  }
  function pointAt(x,y,faces=false){
    return player?.pointAt(x,y,faces)??null
  }
  function hover(pos){
    if(!clip||clip.options.hover===pos)return
    clip.options.hover=pos
    player?.update({hover:pos})
  }
  function presenting(state,requirePaint=false){
    return !!clip&&clip.current===state&&!clip.done&&(!requirePaint||clip.painted)
  }
  return {show,schedule,hide,project,pointAt,hover,presenting,preload}
}

// 每一段只消费新跨过的标记。多段伤害按画面合并，同一记暴扣只有一次落筐声。
function playFrame(sound,clip,{sheet,time},previous,speed=clip.options.speed??1){
  const {mute,paused}=clip.options
  if(mute||paused)return
  const crossed=t=>t>previous&&t<=time
  for(const a of sheet.actions){
    const ms=(a.finish-a.start)*1000/speed
    if(a.type==='attack'&&a.id===50&&crossed(a.start+.45*(a.impact-a.start)))sound('chime',false)
    if(a.type==='attack'&&a.id===8&&a.fx[0].n>0&&crossed(a.impact))sound('duang',false)
    if(a.stunt==='retake')for(const [i,e] of a.fx.entries()){
      if(e.type==='burst'&&e.source===a.uid&&crossed(a.at[i]))sound('duang',false)
    }
    if(a.type==='attack'&&a.id===7&&crossed(a.start+(a.impact-a.start)*23/60))sound('roar',false)
    if(a.type==='attack'&&a.id===6&&crossed(a.release))sound('spit',false)
    if(a.market==='weigh'&&crossed(a.release))sound('coin',false)
    if((a.market==='split'||a.market==='share')&&crossed(a.impact))sound('crackMelon',false)
    if(a.type==='attack'&&a.id===5){
      if(crossed(a.release))sound('dub',false)
      if(crossed(a.impact)&&a.fx[0].n>0)sound('dubReply',false)
    }
    if(a.dub==='snap'){
      for(let i=1;i<a.fx.length;i++)if(a.fx[i].source===a.speaker&&a.fx[i].type==='bolt'&&crossed(a.at[i]))sound('dubSnap',false)
    }else if(a.dub){
      if(crossed(a.release))sound(a.dub,false)
      if(a.dub==='pitch'&&crossed(a.impact))sound('dubReply',false)
    }
    if(a.type==='cast'&&crossed(a.dunk?a.rise:a.start))sound('skill',false)
    if((a.type==='duet'||a.type==='cue'||a.type==='twist')&&crossed(a.start))
      sound(a.type,false,accent(a.fx),ms)
    if(a.dunk&&crossed(a.impact))sound('ball',false,'basket',ms)
  }
  if(time-clip.hit<.09*speed)return
  const e=sheet.events.find(e=>!e.action.dunk&&crossed(e.time)&&
    (e.damage||e.type==='heal'||e.type==='shield'||e.type==='egg'||e.type==='out'))
  if(e){
    clip.hit=time
    sound(['ball','crit','bolt','heal','shield','egg','out'].includes(e.type)?e.type:'hit',false)
  }
}

