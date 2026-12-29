import * as THREE from '../three.js'
import {openRecording} from './record.mjs'
import {createScore} from './score.mjs'
import {createPlayback} from './playback.mjs'
import {createMotion} from './motion.mjs'
import {createArena} from './scene.mjs'
import {createEffects} from './effects.mjs'
import {createHUD} from './hud.mjs'
import {renderReplay} from './replay.mjs'
import {connectControls} from './controls.mjs'

const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const requested=params.get('sandbox')||''
const sandbox=/^qa-[a-z0-9-]{1,44}$/.test(requested)?requested:''
const capture=!!sandbox&&params.get('capture')==='1'
const venue=$('venue'),canvas=$('court')
const preference=matchMedia('(prefers-reduced-motion: reduce)')

async function open(temporary=false){
  let store
  if(!temporary)try{store=localStorage}catch{}
  const {match,saved,replayed}=openRecording(store,sandbox)
  const score=createScore(match)
  const play=createPlayback(score)
  const arena=await createArena(THREE,{canvas,match,score})
  const motion=createMotion(THREE,arena)
  const effects=createEffects(THREE,arena)
  const hud=createHUD({canvas:$('hud'),arena,match,score})
  let reduced=!capture&&preference.matches,renderId=0,then=null
  let controls
  function draw(){
    const ctx=score.at(play.time,reduced&&!play.preview)
    const info=renderReplay(ctx,arena,motion,effects,hud)
    controls?.update(info)
    return info
  }
  function enqueue(){
    if(!renderId&&!document.hidden)renderId=requestAnimationFrame(frame)
  }
  function frame(now){
    renderId=0
    if(document.hidden)return
    if(then!==null)play.advance((now-then)/1000)
    then=play.playing?now:null
    draw()
    if(play.playing)enqueue()
  }
  function redraw(){
    then=null
    enqueue()
  }
  function visibility(){
    if(document.hidden){
      cancelAnimationFrame(renderId)
      renderId=0
    }else redraw()
    then=null
  }
  function changed(){
    reduced=preference.matches
    redraw()
  }

  // 仅隔离采集页开放时间定位。同步渲染后即可在本轮读取两层画布。
  if(capture){
    const seek=value=>{
      if(!Number.isFinite(value))throw new TypeError('请输入秒数')
      play.seek(value)
      return draw()
    }
    window.arenaReplay=Object.freeze({duration:score.duration,seek})
    seek(Number(params.get('at'))||0)
  }else{
    controls=connectControls({venue,play,preference,redraw,setReduced:value=>{reduced=value}})
    preference.addEventListener('change',changed)
    $('warning').hidden=saved
    draw()
    $('controls').hidden=false
  }
  venue.dataset.record=saved?(replayed?'restored':'saved'):'temporary'
  venue.dataset.ready='true'
  $('loading').hidden=true
  const observer=new ResizeObserver(()=>{arena.resize();redraw()})
  observer.observe(venue)
  document.addEventListener('visibilitychange',visibility)
  window.addEventListener('pagehide',e=>{
    if(e.persisted)return
    cancelAnimationFrame(renderId)
    observer.disconnect()
    document.removeEventListener('visibilitychange',visibility)
    preference.removeEventListener('change',changed)
    hud.dispose()
    effects.dispose()
    motion.dispose()
    arena.dispose()
  })
}

function failed(error){
  const tape=error.message.includes('录像')
  $('message').textContent=tape?error.message:'球场未能加载，请检查浏览器的图形加速后刷新。'
  if(tape){
    $('recover').hidden=false
    $('recover').onclick=()=>{
      $('recover').hidden=true
      $('message').textContent='双方入场中…'
      open(true).catch(failed)
    }
  }else console.error(error)
}
open().catch(failed)
