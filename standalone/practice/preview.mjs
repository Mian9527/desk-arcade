import { owners } from './attack-preview.mjs'
import { sample } from './showcase.mjs'
import { samplePanel } from './ui.mjs'
import { sampleArena } from './table.mjs'
import { playEffects, clearEffects, sound } from './fx.mjs'

let stop=null

// 全屏宿主在重播时保持不变。内嵌浏览器限制原生全屏时仍可铺满当前视口。
export function toggleSampleSize(sheet){
  const host=sheet.querySelector('section')
  if(sheet.dataset.sampleFull){
    delete sheet.dataset.sampleFull
    if(document.fullscreenElement===host)document.exitFullscreen().catch(()=>{})
    return
  }
  sheet.dataset.sampleFull='true'
  sheet.scrollTop=0
  if(!document.fullscreenElement&&host.requestFullscreen){
    host.onfullscreenchange=()=>{
      if(document.fullscreenElement!==host){
        delete sheet.dataset.sampleFull
        host.onfullscreenchange=null
      }
    }
    host.requestFullscreen().catch(()=>{host.onfullscreenchange=null})
  }
}

export function stopPreview(){
  stop?.()
  stop=null
}

// 保留一小段起手画面。只重放独立练习局的一拍，不触碰正式局面或录像。
export function preview(sheet,showSheet,id,kind,pairId,mute,view,live,loop=true){
  stopPreview()
  const take=sample(id,kind,pairId)
  const court=view==='3d'&&live
  const stage=court?'<div class="sampleStage" aria-hidden="true"></div>':sampleArena(take.before)
  showSheet(owners[id].name+' · 试招',samplePanel(take,stage,loop),'sample')
  const panel=sheet.querySelector('.showcase')
  const canvas=panel.querySelector('canvas')
  let timer,ended=false
  stop=()=>{
    clearTimeout(timer)
    if(court)live.hide()
    clearEffects()
    sound('toggle',true)
  }
  const play=(next,pair=null,who=id)=>preview(sheet,showSheet,who,next,pair,mute,view,live,loop)
  function finish(){
    ended=true
    if(loop&&sheet.open&&panel.isConnected)play(kind,pairId)
  }
  panel.addEventListener('click',e=>{
    const button=e.target.closest('button[data-act]')
    if(!button)return
    e.stopPropagation()
    const [action,value]=button.dataset.act.split(':')
    if(action==='fullSample')return toggleSampleSize(sheet)
    if(action==='loopSample'){
      loop=!loop
      button.setAttribute('aria-pressed',String(loop))
      if(loop&&ended)play(kind,pairId)
      return
    }
    if(action==='tryAttack')play('attack')
    if(action==='prevAttack')play('attack',null,(id+owners.length-1)%owners.length)
    if(action==='nextAttack')play('attack',null,(id+1)%owners.length)
    if(action==='trySkill')play('skill')
    if(action==='tryCue')play('cue')
    if(action==='tryDuo')play('duet',Number(value))
    if(action==='replaySample')play(kind,pairId)
  })
  function start(run){
    clearTimeout(timer)
    timer=setTimeout(()=>{
      if(sheet.open&&panel.isConnected)run()
    },190)
  }
  function flat(){
    panel.querySelector('.sampleArena').outerHTML=sampleArena(take.after)
    const arena=panel.querySelector('.sampleArena')
    playEffects(take.after.fight,1550,mute,{arena,canvas,detail:'full'})
    timer=setTimeout(finish,1550)
  }
  if(!court)return start(flat)
  // 选人、图鉴与对局互斥。借用同一台播放器，首帧可见后再开始计时。
  const host=panel.querySelector('.sampleStage')
  const attackSpeed=[18,19,31].includes(id)?.21:id===17||id>=20?.29:.46
  return live.show(host,take.before,take.after,{mute,detail:'focus',speed:kind==='attack'?attackSpeed:.68,paused:true,
    onProject(){
      if(host.dataset.live)return
      host.dataset.live='ready'
      start(()=>live.schedule(finish,0,{paused:false}))
    },
    onError(){
      if(!sheet.open||!panel.isConnected)return
      host.outerHTML=sampleArena(take.before)
      start(flat)
    }
  })
}
