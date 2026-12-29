// 棋子使用静态卡面。另在透明画布上画道具、轨迹与命中反馈。
import {accent} from './commentary.mjs'

import {effectPlan} from './effects.mjs'
import {drawBeat} from './bursts.mjs'
import {vitalTracks} from './flat.mjs'
import {token} from './table.mjs'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let frame=0,expiry=0,active=null,audio,output,noise,playing
const clips=new Map()
const effects={basket:'sfx/basket.wav',goose:'sfx/goose.wav',chickens:'sfx/chickens.wav'}
function openAudio(){
  audio=new AudioContext()
  for(const [key,url] of Object.entries(effects)){
    fetch(url).then(response=>response.arrayBuffer()).then(bytes=>audio.decodeAudioData(bytes))
      .then(buffer=>clips.set(key,buffer)).catch(()=>{})
  }
}
function playClip(key,ms){
  if(!clips.has(key)||playing||ms<280)return false
  const source=audio.createBufferSource(),amp=audio.createGain()
  source.buffer=clips.get(key)
  source.playbackRate.value=ms<650?1.17:1
  amp.gain.value=key==='basket'?.55:.33
  source.connect(amp).connect(output)
  source.onended=()=>{if(playing===source)playing=null}
  source.start()
  playing=source
  return true
}
function synth(start,end,time,vol,type='sine',delay=0){
  const t=audio.currentTime+delay
  const a=audio.createGain(),o=audio.createOscillator()
  o.type=type
  o.frequency.setValueAtTime(start,t)
  o.frequency.exponentialRampToValueAtTime(end,t+time)
  a.gain.setValueAtTime(.001,t)
  a.gain.exponentialRampToValueAtTime(vol,t+.008)
  a.gain.exponentialRampToValueAtTime(.001,t+time)
  o.connect(a).connect(output);o.start(t);o.stop(t+time+.01)
}
function hiss(freq,duration,volume){
  if(!noise){
    noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate)
    const samples=noise.getChannelData(0)
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1
  }
  const n=audio.createBufferSource(),a=audio.createGain(),b=audio.createBiquadFilter()
  n.buffer=noise;b.frequency.value=freq;b.type='lowpass'
  a.gain.setValueAtTime(volume,audio.currentTime)
  a.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration)
  n.connect(b).connect(a).connect(output);n.start();n.stop(audio.currentTime+duration)
}
export function sound(type,mute,clip=null,ms=0){
  if(mute){
    if(type==='toggle'&&output){
      // 旧音效（含已排队的延迟音）一起淡出，下一次试招用新的输出节点。
      const now=audio.currentTime
      output.gain.setValueAtTime(1,now)
      output.gain.linearRampToValueAtTime(0,now+.008)
      playing?.stop(now+.008)
      playing=output=null
    }
    return
  }
  if(!window.AudioContext)return
  try{
    if(!audio)openAudio()
    if(!output){output=audio.createGain();output.connect(audio.destination)}
    if(audio.state==='suspended')audio.resume().catch(()=>{})
    if(clip&&playClip(clip,ms))return
    switch(type){
      case 'out': case 'lost': hiss(600,.28,.21);synth(200,43,.3,.09);break
      case 'ball':synth(157,48,.18,.11);synth(155,56,.135,.08,'sine',.15);hiss(1900,.06,.09);break
      case 'egg':synth(990,1590,.09,.05);synth(1200,740,.09,.04,'sine',.09);break
      case 'bolt':case 'crit': hiss(3800,.14,.07);synth(375,60,.12,.04,'triangle');break
      case 'heal':case 'shield':synth(400,1220,.22,.035);break
      case 'twist':hiss(2850,.23,.13);synth(1150,275,.2,.057,'triangle');synth(350,940,.17,.045,'triangle',.15);break
      case 'duet':hiss(2400,.26,.15);synth(220,46,.24,.15);synth(435,62,.2,.13,'triangle',.16);break
      case 'cue':case 'start':case 'merge':case 'win':hiss(1850,.44,.18);synth(128,45,.32,.15);synth(300,1400,.4,.048,'triangle');break
      case 'coin':case 'buy':synth(1300,1840,.16,.044);synth(2520,1880,.14,.018,'sine',.025);break
      case 'skill':hiss(2300,.18,.095);synth(480,120,.16,.055,'triangle');break
      case 'hit':synth(115,32,.075,.065);break
      case 'error':synth(144,88,.1,.032,'square');break
      case 'roll':hiss(1700,.17,.16);break
      default:synth(435,230,.074,.04)
    }
  }catch{/* 没有音频设备也能继续。 */}
}

// 一次读取棋盘的四边定位，后续帧只画画布。横版 8×6、竖版 6×8 共享同一套格号。
function geometry(arena){
  const r=arena.getBoundingClientRect()
  const get=i=>arena.querySelector('[data-pos="'+i+'"]')?.getBoundingClientRect()
  const first=get(0),last=get(7),bottom=get(40)
  if(!r.width||!first?.width||!last||!bottom)return null
  const points=Array.from({length:48},(_,p)=>{
    const x=(p%8)/7,y=Math.floor(p/8)/5
    return {x:first.left-r.left+first.width/2+(last.left-first.left)*x+(bottom.left-first.left)*y,
      y:first.top-r.top+first.height/2+(last.top-first.top)*x+(bottom.top-first.top)*y,
      w:first.width,h:first.height}
  })
  return {r,points}
}

// 只在已有的 2D 格子上更新血条。空位上的退场角色临时留到最后一次命中，
// 若格子已被其他队员占用，则保留新队员，不在他的血条上重演上一人的伤害。
function bindVitals(arena,f,plan){
  const phones=[]
  if(!plan.still)for(const path of plan.attacks){
    if(path.weapon.shape!=='phone'||path.bounce)continue
    const phone=arena.querySelector('[data-pos="'+path.from+'"] [data-handset]')
    if(phone)phones.push({phone,start:path.start+.38*(path.end-path.start),end:path.finish})
  }
  const bars=[]
  if(!plan.still)for(const track of vitalTracks(f,plan.attacks)){
    const {unit}=track
    const cell=arena.querySelector('[data-pos="'+unit.pos+'"]')
    if(!cell)continue
    let card=cell.querySelector('.token')
    if(!unit.hp){
      if(card)continue
      cell.insertAdjacentHTML('beforeend',token(unit,false))
      card=cell.querySelector('.token')
      card.setAttribute('aria-hidden','true')
    }
    const fill=card?.querySelector('.life i')
    if(fill)bars.push({track,card,fill,last:NaN})
  }
  return t=>{
    for(const {phone,start,end} of phones)phone.style.visibility=t<1&&t>start&&t<end?'hidden':''
    for(const bar of bars){
      const {track,card,fill}=bar
      const hp=track.value(t)
      if(t>=1&&!track.unit.hp){card.remove();continue}
      if(hp===bar.last)continue
      bar.last=hp
      card.style.visibility=hp?'':'hidden'
      fill.style.width=hp/track.unit.max*100+'%'
    }
  }
}

export function clearEffects(){
  cancelAnimationFrame(frame)
  clearTimeout(expiry)
  if(!active)return
  const {canvas,ctx}=active
  active.vitals(1)
  ctx.setTransform(1,0,0,1,0,0)
  ctx.clearRect(0,0,canvas.width,canvas.height)
  canvas.hidden=true
  active=null
}

export function playEffects(f,ms,mute,{arena=document.querySelector('#arena'),canvas=document.querySelector('#fx'),detail='focus',hold=false}={}){
  clearEffects()
  if(!arena||!canvas||!f?.fx?.length||document.hidden)return
  const grid=geometry(arena)
  if(!grid)return
  const {r,points}=grid
  const plan=effectPlan(f,detail,ms,detail!=='full'&&reduced.matches)
  const {main}=plan
  if(!main)return
  const layer=canvas.id==='fx'?null:canvas.parentElement
  const origin=layer?.getBoundingClientRect()
  const d=Math.min(devicePixelRatio||1,2)
  const w=Math.ceil(r.width*d),h=Math.ceil(r.height*d)
  const ctx=canvas.getContext('2d')
  if(!ctx)return
  if(canvas.width!==w)canvas.width=w
  if(canvas.height!==h)canvas.height=h
  const left=origin?r.left-origin.left-layer.clientLeft:r.left
  const top=origin?r.top-origin.top-layer.clientTop:r.top
  Object.assign(canvas.style,{width:r.width+'px',height:r.height+'px',left:left+'px',top:top+'px'})
  canvas.hidden=false
  const target={canvas,ctx,vitals:bindVitals(arena,f,plan)}
  active=target
  if(main.type!=='hit'||ms>280)sound(main.type,mute,accent(f.fx),ms)
  const start=performance.now()
  const duration=Math.max(80,ms*.96)
  const draw=now=>{
    if(active!==target)return
    if(!canvas.isConnected||!arena.isConnected||document.hidden){clearEffects();return}
    const t=Math.max(0,now-start)/duration
    if(t>=1&&!hold){clearEffects();return}
    const done=plan.still||hold&&t>=.81
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.setTransform(d,0,0,d,0,0)
    target.vitals(done?1:t)
    drawBeat(ctx,plan,points,done?.81:t)
    if(!done)frame=requestAnimationFrame(draw)
    else if(!hold)expiry=setTimeout(clearEffects,duration)
  }
  draw(start)
}
