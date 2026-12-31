import {letterPose} from './weapons.mjs'
// 棋子使用静态卡面。另在透明画布上画道具、轨迹与命中反馈。
import {accent} from './commentary.mjs'

import {effectPlan} from './effects.mjs'
import {drawBeat} from './bursts.mjs'
import {vitalTracks} from './flat.mjs'
import {token} from './table.mjs'
import {pinch,wingFlight,sleeveDance} from './weapons.mjs'
import {gesture} from './attack-art.mjs'
import {pincers,wingPods} from './live/prints.mjs'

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
// 用两组元音共振峰做短促的卡通喊声，原声与跟读分开触发，暂停时不排队。
function vowel(pitch,end,delay=0,pan=0){
  const t=audio.currentTime+delay,voice=audio.createOscillator()
  voice.type='sawtooth'
  voice.frequency.setValueAtTime(pitch,t)
  voice.frequency.exponentialRampToValueAtTime(end,t+.125)
  const gain=audio.createGain(),side=audio.createStereoPanner()
  side.pan.value=pan
  gain.gain.setValueAtTime(.001,t)
  gain.gain.exponentialRampToValueAtTime(.19,t+.012)
  gain.gain.exponentialRampToValueAtTime(.001,t+.14)
  gain.connect(side).connect(output)
  for(const frequency of [820,1210,2540]){
    const band=audio.createBiquadFilter()
    band.type='bandpass';band.frequency.value=frequency;band.Q.value=6
    voice.connect(band).connect(gain)
  }
  voice.start(t);voice.stop(t+.145)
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
      case 'chime':
        hiss(3300,.028,.044)
        for(const [freq,len,amp] of [[417,.68,.085],[903,.46,.038],[1386,.24,.017]])synth(freq,freq*.997,len,amp,'sine')
        break
      case 'roar':
        vowel(112,82);vowel(95,71,.074);vowel(88,63,.15)
        synth(112,49,.32,.075,'triangle');hiss(580,.25,.053);break
      case 'duang':synth(310,48,.19,.095,'triangle');synth(93,176,.21,.07,'sine',.055);hiss(1200,.045,.08);break
      case 'spit':hiss(2200,.056,.10);synth(510,118,.086,.072,'triangle');break
      case 'crackMelon':hiss(1600,.112,.16);synth(245,65,.17,.14);synth(490,107,.095,.06,'triangle',.047);break
      case 'dub':vowel(190,305);break
      case 'dubReply':vowel(310,128);break
      case 'pitch':vowel(165,340);vowel(340,180,.105);break
      case 'dubSnap':hiss(2600,.047,.086);vowel(215,135);break
      case 'rewind':synth(1550,260,.24,.04,'triangle');synth(960,170,.24,.03,'triangle',.10);break
      case 'stereo':vowel(190,280,0,-.85);vowel(230,165,.17,.85);break
      case 'knock':synth(320,96,.12,.13);synth(320,96,.17,.07,'sine',.14);break
      case 'whistle':synth(1600,2040,.12,.028);synth(1600,2040,.14,.015,'sine',.15);break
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
function bindVitals(arena,f,plan,points){
  const held=[],heads=new Map(),claws=new Map(),wigs=new Map(),wings=new Map(),dancers=new Map()
  const performers=new Map()
  if(!plan.still)for(const path of plan.attacks){
    if(path.weapon.id>=20&&!path.bounce){
      const el=arena.querySelector('[data-pos="'+path.from+'"] .token .face')
      if(el){
        const a=points[path.from]
        a.printSize=el.clientHeight||a.h
        if(!performers.has(el))performers.set(el,{a,meal:el.querySelector('[data-meal]'),paths:[]})
        performers.get(el).paths.push(path)
      }
    }
    if(path.weapon.shape==='silk'&&!path.bounce){
      const face=arena.querySelector('[data-pos="'+path.from+'"] .dancer svg')
      if(face){
        points[path.from].danceSize=face.getBoundingClientRect().height
        if(!dancers.has(face))dancers.set(face,{sleeves:[...face.querySelectorAll('[data-sleeve]')],paths:[]})
        dancers.get(face).paths.push(path)
      }
    }
    if(path.weapon.shape==='sword'&&!path.bounce){
      const face=arena.querySelector('[data-pos="'+path.from+'"] .token .face')
      if(face){
        const a=points[path.from],box=face.getBoundingClientRect(),r=arena.getBoundingClientRect()
        a.swordSize=face.clientWidth
        a.mouth={x:box.left-r.left+box.width/2+.417*a.swordSize,y:box.top-r.top+box.height/2+.41*a.swordSize}
      }
    }
    if(path.weapon.shape==='drill'&&!path.bounce){
      const card=arena.querySelector('[data-pos="'+path.from+'"] .token')
      if(card&&!wings.has(card))wings.set(card,{pods:[...card.querySelectorAll('[data-wing]')],paths:[],
        scale:(card.querySelector('svg')?.getBoundingClientRect().height||points[path.from].h)/426})
      if(card)wings.get(card).paths.push(path)
    }
    if(path.weapon.shape==='comb'&&!path.bounce){
      const wig=arena.querySelector('[data-pos="'+path.from+'"] [data-wig]')
      if(wig&&!wigs.has(wig))wigs.set(wig,{paths:[],scale:420/(wig.ownerSVGElement.getBoundingClientRect().height||points[path.from].h)})
      if(wig)wigs.get(wig).paths.push(path)
    }
    if(path.weapon.shape==='claw'&&!path.bounce){
      const card=arena.querySelector('[data-pos="'+path.from+'"] .token')
      if(card&&!claws.has(card))claws.set(card,{hands:[...card.querySelectorAll('[data-pincer]')],paths:[],
        scale:420/(card.querySelector('svg')?.getBoundingClientRect().height||points[path.from].h)})
      if(card)claws.get(card).paths.push(path)
    }
    if(path.weapon.shape==='eggshell'&&!path.bounce){
      const card=arena.querySelector('[data-pos="'+path.from+'"] .token')
      if(card){
        if(!heads.has(card))heads.set(card,[])
        heads.get(card).push(path)
      }
    }
    const ball=path.weapon.shape==='hoop'
    const mail=path.weapon.shot==='mail'
    if(!ball&&!mail&&path.weapon.shape!=='phone'||path.bounce)continue
    const item=arena.querySelector('[data-pos="'+path.from+'"] '+(ball?'[data-jersey]':mail?'[data-letter]':'[data-handset]'))
    if(item)held.push({item,ball,mail,path,start:path.start+(ball?1/3:mail?23/60:.38)*(path.end-path.start),end:path.finish})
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
    for(const [el,{a,meal,paths}] of performers){
      const p=paths.find(p=>t>=p.start&&t<p.finish&&t<1)
      if(!p){
        el.style.transform='';a.source=null
        meal?.removeAttribute('visibility')
        continue
      }
      const q=Math.min(1,(t-p.start)/(p.end-p.start)),rest=Math.max(0,(t-p.end)/(p.finish-p.end))
      const [reach,lift,lean,turn]=gesture(p.weapon.shape,q,rest)
      const dir=Math.sign(points[p.to].x-a.x)||(p.side?-1:1)
      const x=a.printSize*reach*dir,y=-a.printSize*lift
      el.style.transform=`translate(${x}px,${y}px) rotate(${lean*dir}rad) rotateY(${turn*dir}rad)`
      const [ox,oy]=p.weapon.origin,angle=lean*dir
      a.source={x:a.x+x+a.printSize*(ox*(Math.cos(angle)*Math.cos(turn)-1)-(.5-oy)*Math.sin(angle)),
        y:a.y+y+a.printSize*(ox*Math.sin(angle)*Math.cos(turn)+(.5-oy)*(Math.cos(angle)-1))}
      meal?.setAttribute('visibility',rest<.67?'hidden':'visible')
    }
    for(const [face,{paths,sleeves}] of dancers){
      const p=paths.find(a=>t>=a.start&&t<a.end&&t<1)
      const {angle,turn}=sleeveDance(p?(t-p.start)/(p.end-p.start):0)
      face.style.transform=p?`rotateY(${(p.side?-1:1)*360*turn}deg)`:''
      sleeves.forEach((el,i)=>p?el.setAttribute('transform',`rotate(${(i?-1:1)*angle*180/Math.PI} 139 205)`):el.removeAttribute('transform'))
    }
    for(const [card,{paths,pods,scale}] of wings){
      const p=paths.find(a=>t>=a.start&&t<a.finish&&t<1)
      card.style.zIndex=p?'5':''
      if(!p){for(const pod of pods)pod.removeAttribute('transform');continue}
      const a=points[p.from],b=points[p.to]
      const {lift,recoil}=wingFlight(Math.min(1,(t-p.start)/(p.end-p.start)),Math.max(0,(t-p.end)/(p.finish-p.end)))
      a.pods=pods.map((pod,i)=>{
        const {x,y}=wingPods[i],s=i?1:-1
        let u=x+s*55*Math.sin(Math.PI*lift),v=y-(i?150:205)*lift
        const aim=Math.atan2(b.y-a.y-(v-213)*scale,b.x-a.x-(u-192)*scale)
        u-=30*Math.cos(aim)*recoil;v-=30*Math.sin(aim)*recoil
        const turn=aim+Math.PI/2+s*.27
        pod.setAttribute('transform',`translate(${u} ${v}) rotate(${Math.atan2(Math.sin(turn),Math.cos(turn))*lift*180/Math.PI}) translate(${-x} ${-y})`)
        return {x:a.x+(u-192)*scale,y:a.y+(v-213)*scale}
      })
    }
    for(const [wig,{paths,scale}] of wigs){
      const p=paths.find(a=>t>=a.start&&t<a.finish&&t<1)
      const token=wig.closest('.token')
      token.style.zIndex=p?'5':''
      if(!p){wig.removeAttribute('transform');continue}
      const q=Math.min(1,(t-p.start)/(p.end-p.start)),rest=Math.max(0,(t-p.end)/(p.finish-p.end))
      const out=Math.max(0,(q-.27)/.73),back=Math.max(0,(rest-.2)/.8)
      const u=out-back,a=points[p.from],b=points[p.to]
      const x=(b.x-a.x)*scale*u,y=((b.y-a.y)*scale+(p.kind==='miss'?-146:4))*u-89*Math.sin(Math.PI*u)
      wig.setAttribute('transform',`translate(${x} ${y}) rotate(${(out+back)*360*(a.x>b.x?-1:1)} 157 69)`)
    }
    for(const [card,{hands,paths,scale}] of claws){
      const p=paths.find(a=>t>=a.start&&t<a.finish&&t<1)
      const u=!p?0:t<p.end?(t-p.start)/(p.end-p.start):1+.5*(t-p.end)/(p.finish-p.end)
      card.style.zIndex=p?'5':''
      for(const [i,hand] of hands.entries()){
        const {x,y}=pincers[i],{reach,open,snap}=pinch(i,u)
        const dx=p?(points[p.to].x-points[p.from].x)*scale:0
        const dy=p?(points[p.to].y-points[p.from].y)*scale:0
        const dir=Math.atan2(dy,dx),s=i?-1:1
        const rot=dir+(i?2.33:.81)
        const turn=Math.atan2(Math.sin(rot),Math.cos(rot))*reach*180/Math.PI
        const X=x+reach*(162-x+dx-84*Math.cos(dir))
        const Y=y+reach*(205-y+dy-84*Math.sin(dir)+(p?.kind==='miss'?-155:i?15:-34))
        hand.previousElementSibling.setAttribute('x2',X)
        hand.previousElementSibling.setAttribute('y2',Y)
        hand.setAttribute('transform',`translate(${X} ${Y}) rotate(${turn}) scale(${1+.36*reach}) translate(${-x} ${-y})`)
        hand.children[0].setAttribute('transform',`rotate(${s*(16*open-4*snap)} ${x} ${y})`)
        hand.children[1].setAttribute('transform',`rotate(${s*(-32*open+5*snap)} ${x} ${y})`)
      }
    }
    for(const [card,paths] of heads){
      const a=paths.find(p=>t>=p.start&&t<p.finish&&t<1)
      if(!a){
        card.style.translate=card.style.rotate=card.style.scale=''
        continue
      }
      const q=Math.min(1,(t-a.start)/(a.end-a.start)),r=Math.max(0,(t-a.end)/(a.finish-a.end))
      const load=Math.sin(Math.PI*Math.min(1,q/.8))
      const rush=Math.max(0,(q-.44)/.56)**2*(1-Math.min(1,r/.68))**2
      const spring=Math.sin(Math.PI*r)
      const dx=a.to%8-a.from%8,dy=Math.floor(a.to/8)-Math.floor(a.from/8)
      const shift=55*rush-9*load-7*spring
      card.style.translate=dx*shift+'% '+(dy*shift+6*load-5*spring)+'%'
      card.style.rotate=dx*(15*load+38*rush-9*spring)+'deg'
      card.style.scale='1 '+(1-.14*load)
    }
    for(const {item,ball,mail,path,start,end} of held){
      item.style.visibility=t<1&&t>start&&t<end?(ball?'visible':'hidden'):''
      if(mail){
        const face=item.closest?.('.face')
        if(face){
          const dir=Math.sign(points[path.to].x-points[path.from].x)||1
          face.style.rotate=t>=path.start&&t<path.end?-dir*letterPose((t-path.start)/(path.end-path.start)).lean+'rad':''
        }
        const wrist=t>=path.start&&t<=start?letterPose((t-path.start)/(path.end-path.start)).wrist:0
        item.setAttribute('transform',`rotate(${-17-wrist*180/Math.PI} 275 120)`)
      }
    }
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
  const target={canvas,ctx,vitals:bindVitals(arena,f,plan,points)}
  active=target
  if(main.type!=='hit'||ms>280)sound(main.type,mute,accent(f.fx),ms)
  const start=performance.now()
  const duration=Math.max(80,ms*.96)
  let last=-1
  const draw=now=>{
    if(active!==target)return
    if(!canvas.isConnected||!arena.isConnected||document.hidden){clearEffects();return}
    const t=Math.max(0,now-start)/duration
    if(t>=1&&!hold){clearEffects();return}
    const done=plan.still||hold&&t>=.81
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.setTransform(d,0,0,d,0,0)
    if(!done&&!mute){
      for(const path of plan.attacks||[]){
        if(path.weapon.shot==='roman'){
          const bell=path.start+(path.end-path.start)*.45
          if(last<bell&&t>=bell)sound('chime',false)
        }
        if(path.weapon.shape==='duang'&&last<path.end&&t>=path.end&&path.damage>0)sound('duang',false)
        if(path.weapon.shot==='roar'){
          const release=path.start+(path.end-path.start)*23/60
          if(last<release&&t>=release)sound('roar',false)
        }
        if(path.weapon.shot==='pip'){
          const spit=path.start+(path.end-path.start)/3
          if(last<spit&&t>=spit)sound('spit',false)
        }
        if(path.weapon.shape!=='bottle')continue
        const release=path.start+(path.end-path.start)*.33
        if(last<release&&t>=release)sound('dub',false)
        if(last<path.end&&t>=path.end&&path.damage>0)sound('dubReply',false)
      }
      last=t
    }
    target.vitals(done?1:t)
    drawBeat(ctx,plan,points,done?.81:t)
    if(!done)frame=requestAnimationFrame(draw)
    else if(!hold)expiry=setTimeout(clearEffects,duration)
  }
  draw(start)
}
