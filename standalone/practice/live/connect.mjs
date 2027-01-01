import {cuts,contacts} from '../retake.mjs'
import {reveal} from '../glossy-hair.mjs'
import {palmContact} from '../national-team.mjs'
import {channels,chorusAt} from '../stereo-shot.mjs'
import {ripeCues} from '../ripe-shot.mjs'
import {loopSounds} from '../whistle-loop.mjs'
import {tapeCues} from '../rewind-shot.mjs'
import {rulingCues,rulingTime,hatchBeat} from '../first-chicken.mjs'
import {whistleAt} from '../red-card.mjs'
import {slapAt} from '../weigh-stage.mjs'
import {bandPings} from '../band-stage.mjs'
import {taps,biteAt} from '../melon-shot.mjs'
import {replyDelay,pitchCues} from '../sing-shot.mjs'
import {accent} from '../commentary.mjs'
import {boardAt,ngHit,ngSnap,ngEvents} from '../keep-take.mjs'
import {claps,bloomAt} from '../peony-stage.mjs'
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
import {sounds as gateSounds} from '../gate-ball.mjs'
import {penaltyBeat,slateBeat} from '../attack-art.mjs'
import {passSounds} from '../tiger-pass.mjs'
function playFrame(sound,clip,{sheet,time},previous,speed=clip.options.speed??1){
  const {mute,paused}=clip.options
  if(mute||paused)return
  const crossed=t=>t>previous&&t<=time
  for(const a of sheet.actions){
    const ms=(a.finish-a.start)*1000/speed
    if(a.tigerPass||a.gateBall)for(const [u,key] of a.gateBall?gateSounds:passSounds){
      const at=a.start+u*(a.impact-a.start)
      if((a.cutAt==null||at<a.cutAt)&&crossed(at))sound(key,false)
    }
    if(a.type==='cast'&&a.moveId===32){
      const {hit,gift}=ngEvents(a.fx,a.uid)
      if(crossed(a.start+ngSnap/ngHit*(a.impact-a.start)))sound('slateSnap',false)
      if(hit&&crossed(a.impact))sound('stampEgg',false)
      if(gift&&crossed(a.impact))sound('filmWind',false)
    }
    if(a.keepTake){
      if(crossed(a.start+boardAt/bloomAt*(a.impact-a.start)))sound('slateSnap',false)
      if(crossed(a.release))sound('filmWind',false)
    }
    if(a.peonies)for(const q of claps){
      const at=q<bloomAt?a.start+q/bloomAt*(a.impact-a.start):a.impact+(q-bloomAt)/(1-bloomAt)*(a.finish-a.impact)
      if(crossed(at))sound('courtClap',false)
    }
    if(a.type==='attack'&&a.id===45&&crossed(a.start+penaltyBeat*(a.impact-a.start)))sound('refereeWhistle',false)
    if(a.type==='attack'&&a.id===32&&crossed(a.start+slateBeat*(a.impact-a.start)))sound('slateSnap',false)
    if(a.type==='attack'&&a.id===50&&crossed(a.start+.45*(a.impact-a.start)))sound('chime',false)
    if(a.type==='attack'&&a.id===8&&a.fx[0].n>0&&crossed(a.impact))sound('duang',false)
    if(a.stunt==='foam'&&crossed(a.start+(a.impact-a.start)*reveal/.72))sound('duang',false)
    if(a.nationalTeam&&crossed(a.start+(a.impact-a.start)*palmContact/.66))sound('palmClap',false)
    if(a.blast){
      if(crossed(a.release))sound('fingerSnap',false)
      for(const h of a.blast)if(crossed(a.at[h.i]))sound(h.crash?'stuntCrash':'stuntPop',false)
    }
    if(a.dragon&&crossed(a.impact))sound('duang',false)
    if(a.takes?.length){
      const first=a.at[a.takes[0].i]
      if(crossed(a.start+(first-a.start)*cuts[0]/contacts[0]))sound('slateSnap',false)
      if(crossed(first))sound('palmClap',false)
      if(a.takes[1]){
        const gap=a.at[a.takes[1].i]-first
        if(crossed(first+gap*.15))sound('tapeBack',false)
        if(crossed(first+gap*(cuts[1]-contacts[0])/(contacts[1]-contacts[0])))sound('slateSnap',false)
        if(crossed(first+gap))sound('duang',false)
      }
    }
    if(a.type==='attack'&&a.id===7&&crossed(a.start+(a.impact-a.start)*23/60))sound('roar',false)
    if(a.type==='attack'&&a.id===6&&crossed(a.release))sound('spit',false)
    if(a.market==='split')for(const q of taps){
      if(crossed(a.start+q*(a.release-a.start)))sound('melonTap',false)
    }
    if(a.market==='weigh'){
      if(crossed(a.start+.486*(a.impact-a.start)))sound('coin',false)
      if(crossed(a.start+slapAt*(a.impact-a.start)))sound('melonThud',false)
      const collision=a.fx.findIndex(e=>e.type==='burst'&&e.source===a.uid)
      if(collision>=0&&crossed(a.at[collision]))sound('crackMelon',false)
    }
    if(a.market==='split'&&crossed(a.impact))sound('crackMelon',false)
    if(a.market==='share'){
      if(crossed(a.start+.135*(a.finish-a.start)))sound('melonTap',false)
      a.fx.forEach((e,i)=>{if(e.type==='melon'&&crossed(a.at[i]))sound('melonThud',false)})
      if(crossed(a.start+biteAt*(a.finish-a.start)))sound('melonBite',false)
    }
    if(a.type==='attack'&&a.id===5){
      if(crossed(a.release))sound('dub',false)
      if(crossed(a.impact+(a.finish-a.impact)*replyDelay)&&a.fx[0].n>0&&a.fx[0].text!=='挡')sound('dubReply',false)
    }
    if(a.popcorn&&crossed(a.impact)&&a.fx.some(e=>e.type==='egg'))sound('popcorn',false)
    if(a.triple&&crossed(a.start+.485))sound('coin',false)
    if(a.ruling)for(const [q,key] of rulingCues){
      if((q<hatchBeat||a.ruling.length)&&rulingTime(a,previous)<q&&rulingTime(a,time)>=q)sound(key,false)
    }
    if(a.verdict&&crossed(a.start+(a.impact-a.start)*whistleAt/.65))sound('refereeWhistle',false)
    if(a.penalty&&crossed(a.rise))sound('whistle',false)
    if(a.dub==='snap'){
      for(let i=1;i<a.fx.length;i++)if(a.fx[i].source===a.speaker&&a.fx[i].type==='bolt'&&crossed(a.at[i]))sound('dubSnap',false)
    }else if(a.market==='tap'){
      for(const [q,key] of ripeCues)if(crossed(q===1?a.impact:a.start+q*(a.impact-a.start)))sound(key,false)
    }else if(a.dub==='whistle'){
      for(const [q,key] of loopSounds)if(crossed(a.start+q/.65*(a.impact-a.start)))sound(key,false)
    }else if(a.dub==='rewind'){
      for(const [q,key] of tapeCues)if(crossed(q===1?a.impact:a.start+q*(a.impact-a.start)))sound(key,false)
    }else if(a.dub==='pitch'){
      for(const [q,key] of pitchCues)if(crossed(q===1?a.impact:a.rise+q*(a.impact-a.rise)))sound(key,false)
    }else if(a.dub==='stereo'){
      for(const [start,end,key] of channels){
        const span=(a.impact-a.start)/chorusAt
        if(crossed(a.start+start*span))sound(key,false,null,1000*span*(end-start)/speed)
      }
    }
    if(a.upper?.hit&&crossed(a.impact))sound('uppercut',false)
    if(a.boxing){
      if(crossed(a.start+.083))sound('ringBell',false)
      for(const h of a.boxing)if(crossed(a.at[h.i]))sound(['jab','hook','uppercut'][h.index],false)
    }
    if(a.heaven){
      if(crossed(a.start+.36*(a.impact-a.start)))sound('heaven',false,null,ms)
      if(a.returning&&crossed(a.impact+.55*(a.finish-a.impact)))sound('softLanding',false)
    }
    if(a.type==='cast'&&a.moveId===7&&crossed((a.start+a.impact)/2))sound('meadow',false,null,ms)
    if(a.type==='cast'&&crossed(a.dunk?a.rise:a.start))sound('skill',false)
    if(a.phone==='band'){
      for(const beat of bandPings)if(crossed(a.start+beat*(a.impact-a.start)))sound('bandPing',false)
    }else if(a.dub!=='stereo'&&(a.type==='duet'||a.type==='cue'||a.type==='twist')&&crossed(a.start))
      sound(a.type,false,accent(a.fx),ms)
    if(a.dunk&&crossed(a.impact))sound('ball',false,'basket',ms)
  }
  if(time-clip.hit<.09*speed)return
  const e=sheet.events.find(e=>!e.action.dunk&&!e.action.blast&&crossed(e.time)&&
    (e.damage||e.type==='heal'||e.type==='shield'||e.type==='egg'||e.type==='out'))
  if(e){
    clip.hit=time
    sound(['ball','crit','bolt','heal','shield','egg','out'].includes(e.type)?e.type:'hit',false)
  }
}

