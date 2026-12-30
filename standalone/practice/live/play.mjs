import {createLiveScore} from './score.mjs'
import {hitCell} from './stage.mjs'

const idle=()=>({duration:0,remaining:0})

// 由游戏负责推进规则与存档，本控制器只播放已落盘的一拍。秒数永远相对该拍，
// 返回给游戏的两个时长为受倍速影响的毫秒数。
export function createPlayer(makeArena,makeHUD,{onProject,onError,onFrame,onPaint,onProgress,preloaded}={},env=globalThis){
  const {document}=env
  const preference=env.matchMedia('(prefers-reduced-motion: reduce)')
  const now=()=>env.performance.now()
  let host=null,arena=null,hud=null,clip=null,cells=null,frame=null
  let width=0,height=0,disposed=false,revision=0
  function layer(name){
    const canvas=document.createElement('canvas')
    canvas.className=name
    canvas.setAttribute('aria-hidden','true')
    Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none'})
    return canvas
  }
  const court=layer('live-court'),overlay=layer('live-hud')
  function ensure(){
    if(disposed)throw Error('球场已关闭')
    if(!arena)arena=makeArena(court)
    if(!hud)hud=makeHUD({canvas:overlay,arena})
  }
  function attach(container){
    if(host===container)return
    observer.disconnect()
    host=container
    cells=null
    if(!host){
      // 半拍切到 2D：保留时间、已发声标记与分镜，卸下画布，停止 WebGL 绘制。
      court.remove()
      overlay.remove()
      return
    }
    host.replaceChildren(court,overlay)
    observer.observe(host)
    measure()
  }
  function measure(){
    width=host.clientWidth
    height=host.clientHeight
    arena.resize(width,height)
  }
  function timing(){
    if(!clip)return idle()
    const {score,time,options}=clip
    return {duration:score.duration*1000/options.speed,remaining:(score.duration-time)*1000/options.speed}
  }
  function active(){
    return clip?.ready&&!clip.options.paused&&!document.hidden&&width&&height&&clip.time<clip.score.duration
  }
  function advance(at){
    if(clip?.stamp==null)return
    const elapsed=Math.max(0,at-clip.stamp)*.001*clip.options.speed
    clip.time=Math.min(clip.time+elapsed,clip.score.duration)
    clip.stamp=Math.max(clip.stamp,at)
  }
  function cancel(){
    if(frame!=null)env.cancelAnimationFrame(frame)
    frame=null
  }
  function enqueue(){
    if(frame!=null||!clip?.ready||document.hidden||!width||!height)return
    const request=env.requestAnimationFrame(at=>{
      if(frame===request)tick(at)
    })
    frame=request
  }
  function paint(){
    if(!clip?.ready||!width||!height||document.hidden)return
    const {options,state,score,time}=clip
    const detail=options.detail??(preference.matches?'quiet':'focus')
    const ctx=score.at(time,detail==='quiet')
    if(host){
      const projected=arena.draw(ctx,options)
      hud.update(ctx,{...options,state,detail,width,height})
      if(cells!==projected){
        cells=projected
        onProject?.(cells,host)
      }
    }
    // 暂停重绘也可能恰好跨过命中点。可见状态跟画面走，不受音效是否已消费影响。
    onPaint?.(ctx)
    if(!options.paused&&clip.sent<time){
      const previous=clip.sent
      clip.sent=time
      onFrame?.(ctx,previous,options.speed)
    }
  }
  function fail(error){
    hide()
    if(!onError)throw error
    onError(error)
    return {...idle(),error}
  }
  function tick(at){
    frame=null
    try{
      if(host&&active()&&clip.stamp!=null)arena.frameInterval?.(at-clip.stamp)
      advance(at)
      paint()
      if(active())enqueue()
    }catch(error){fail(error)}
  }
  // 浏览器可能仍在跑定时器却推迟了 rAF。沿用同一绘制与发声路径，取消迟到的请求。
  function flush(){
    if(!clip?.ready||document.hidden)return false
    // 半拍转到二维后没有画布，仍需按原分镜送出命中与结束通知。
    if(host&&(width!==host.clientWidth||height!==host.clientHeight)){
      try{
        measure()
        clip.stamp=active()?now():null
      }catch(error){fail(error);return false}
    }
    if(!width||!height)return false
    cancel()
    tick(now())
    return true
  }
  const observer=new env.ResizeObserver(()=>{
    if(!host)return
    if(width===host.clientWidth&&height===host.clientHeight)return
    advance(now())
    measure()
    if(clip)clip.stamp=active()?now():null
    enqueue()
  })
  function visibility(){
    if(!clip)return
    if(document.hidden){
      advance(now())
      clip.stamp=null
      cancel()
    }else{
      clip.stamp=active()?now():null
      enqueue()
    }
  }
  function lost(event){
    event.preventDefault()
    fail(Error('球场图形上下文已中断'))
  }
  function leave(e){if(!e.persisted)dispose()}
  court.addEventListener('webglcontextlost',lost)
  document.addEventListener('visibilitychange',visibility)
  preference.addEventListener('change',enqueue)
  env.addEventListener?.('pagehide',leave)

  function configure(changes){
    const at=now()
    advance(at)
    const options=Object.assign(clip.options,changes)
    if(!Number.isFinite(options.speed)||options.speed<=0)options.speed=1
    if(changes.instant)clip.sent=clip.time=clip.score.duration
    clip.stamp=active()?at:null
  }
  async function show(container,previous,current,options={}){
    const request=++revision
    let entry=clip
    try{
      ensure()
      attach(container)
      cancel()
      if(clip?.state!==current){
        clip?.stop()
        const score=createLiveScore(options.instant?null:previous,current)
        entry=clip={state:current,score,time:0,stamp:null,sent:score.duration>0?-1:0,
          options:{speed:1,paused:false,selected:null,hover:null},ready:false}
        const stopped=new Promise(resolve=>{entry.stop=resolve})
        const progress=phase=>{if(clip===entry)onProgress?.(phase)}
        clip.loading=Promise.race([arena.prepare(score,progress,preloaded),stopped])
      }
      configure(options)
      if(!entry.ready){
        await entry.loading
        if(request!==revision||entry!==clip)return idle()
        entry.ready=true
        // 联机下拍由服务器推送。扣除本拍资源准备时间并留出绘制余量，短拍仍按原速。
        const opts=entry.options
        if(Number.isFinite(opts.beatDeadline)&&!opts.instant&&!opts.paused){
          const budget=Math.max(100,opts.beatDeadline-now()-60)
          opts.speed=Math.max(opts.speed,entry.score.duration*1000/budget)
        }
      }
      paint()
      if(request!==revision||entry!==clip)return idle()
      entry.stamp=active()?now():null
      if(active())enqueue()
      return timing()
    }catch(error){
      if(request!==revision||entry!==clip)return idle()
      return fail(error)
    }
  }
  function update(options={}){
    if(!clip)return idle()
    configure(options)
    enqueue()
    return timing()
  }
  function pointAt(clientX,clientY,withFaces=false){
    if(!host||!cells||!clip?.ready)return null
    const rect=host.getBoundingClientRect()
    const x=(clientX-rect.left)*width/rect.width,y=(clientY-rect.top)*height/rect.height
    if(withFaces&&clip.state.phase!=='plan')return arena.actorAt?.(x,y)??hitCell(cells,x,y)
    return hitCell(cells,x,y,withFaces)
  }
  function hide(){
    revision++
    clip?.stop()
    cancel()
    arena?.cancel()
    observer.disconnect()
    court.remove()
    overlay.remove()
    host=clip=cells=null
  }
  function dispose(){
    if(disposed)return
    disposed=true
    hide()
    court.removeEventListener('webglcontextlost',lost)
    document.removeEventListener('visibilitychange',visibility)
    preference.removeEventListener('change',enqueue)
    env.removeEventListener?.('pagehide',leave)
    hud?.dispose()
    arena?.dispose()
    arena=hud=null
  }
  async function warm(ids){
    ensure()
    await arena.warm(ids)
  }
  return {show,update,flush,warm,pointAt,hide,dispose}
}
