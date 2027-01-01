import {popEvents} from './popcorn-return.mjs'
import {harvestEvents,harvestPose} from './harvest.mjs'
import {feedEvents,feedPose} from './feed-shot.mjs'
import {airPose} from './air-burst.mjs'
import {chiliPose} from './chili-rain.mjs'
import {roastPose} from './soul-grill.mjs'
import {flatNight,cutSkewer} from './night-market.mjs'
import {cuts,contacts,takes} from './retake.mjs'
import {cheerPrint,shoulder as rainShoulder} from './chicken-rain.mjs'
import {barrageLean} from './barrage.mjs'
import {sleepyPose,sleepCarry,iceShell} from './snooze.mjs'
import {capPose} from './director-clock.mjs'
import {postponePose} from './postpone.mjs'
import {flatGrill,batonPainter,recordSwing} from './grill-duet.mjs'
import {orderTime,orderImpact,orderPose} from './song-order.mjs'
import {reveal} from './glossy-hair.mjs'
import {salvoTime,salvoPose} from './mech-salvo.mjs'
import {palmContact} from './national-team.mjs'
import {bombTime,bombPose,newborn} from './egg-bomb.mjs'
import {flatDeck} from './lobster-deck.mjs'
import {channels,stereoPose} from './stereo-shot.mjs'
import {trapPose} from './pear-trap.mjs'
import {kettlePose,boundaryPose} from './kettle-burst.mjs'
import {snapAt} from './stunt-blast.mjs'
import {boutLength,boutPose,boutArt} from './grass-boxing.mjs'
import {ripeLean,ripeTime,ripeImpact,ripeCues} from './ripe-shot.mjs'
import {loopSounds,loopPose} from './whistle-loop.mjs'
import {flatRewind,tapeTime,tapePose,tapeCues} from './rewind-shot.mjs'
import {rulingPose,rulingCues,mechPose,hatchBeat} from './first-chicken.mjs'
import {verdictPose,whistleAt} from './red-card.mjs'
import {ramPose,meadowPose,heavenPose,returnBeat,returnPose} from './ram-shot.mjs'
import {descentEvents,descentPrint} from './descent.mjs'
import {gridPrint} from './grid-scene.mjs'
import {powerHit,powerPose} from './borrow-power.mjs'
import {signalHit} from './signal-loss.mjs'
import {sandReveal,sandLift} from './time-sand.mjs'
import {flatWeighTime,scanner,slapAt} from './weigh-stage.mjs'
import {flatPriceTime,pricePose} from './price-stage.mjs'
import {bandPose,flatBandTime,bandPings} from './band-stage.mjs'
import {voicePose,flatVoiceTime,voiceHits} from './voice-stage.mjs'
import {phonePose} from './phone-shot.mjs'
import {letterPose} from './weapons.mjs'
import {wigPose} from './weapons.mjs'
import {flatFilm} from './film-cut.mjs'
import {flatCat} from './cat-triple.mjs'
import {followPose} from './cat-dance.mjs'
import {electricSpot} from './electric-duet.mjs'
import {flatDash} from './shiba-dash.mjs'
import {bindShadows,shadowPair,shadowPose} from './shadow-pair.mjs'
import {bindParting} from './parting.mjs'
import {rhymePose,pitchTime,pitchCues,pitchPose,bottlePose,replyDelay,vocalPose,concertPaint,encorePaint} from './sing-shot.mjs'
import {reinforcements,approach,descent,emperorPaint,chickPaint,clearEgg} from './royal.mjs'
import {spaPose} from './panda-spa.mjs'
import {serving,cookPose,eggTargets} from './egg-spa.mjs'
import {riceCut} from './attack-art.mjs'
import {bathHit} from './spring-bath.mjs'
import {springPaint} from './spring-water.mjs'
import {horsePrint,horsePaint} from './counter-pass.mjs'
import {flatWhipEnd} from './whip-shot.mjs'
import {snapPose,flatSnapEnd,snapDuration} from './snap-shot.mjs'
import {teacherPaint,flatStormEnd,stormDuration} from './storm-pass.mjs'
import {guardEnd} from './guard-shot.mjs'
import {taps,biteAt,shareRolls,shareImpacts} from './melon-shot.mjs'
import {imageURL} from './ui.mjs'
import {cutArms} from './jump-shot.mjs'
// 棋子使用静态卡面。另在透明画布上画道具、轨迹与命中反馈。
import {accent} from './commentary.mjs'

import {effectPlan} from './effects.mjs'
import {contact} from './hatch-shot.mjs'
import {boardAt,keepPose,flatSlate,ngPose,ngSnap,ngEvents,ngHit} from './keep-take.mjs'
import {courtDance,claps,bloomAt} from './peony-stage.mjs'
import {drawBeat} from './bursts.mjs'
import {vitalTracks} from './flat.mjs'
import {token} from './table.mjs'
import {pinch,rocketRam,mechCombo,sleeveDance,shellSway} from './weapons.mjs'
import {contact as gateAt,gatePose as pinchPose,sounds as gateSounds} from './gate-ball.mjs'
import {flatImpact as passImpact,passSounds} from './tiger-pass.mjs'
import {upperPose,contact as upperAt} from './red-uppercut.mjs'
import {pearHit} from './pear-burst.mjs'
import {pearArt} from './attack-art.mjs'
import {ironArt} from './double-iron.mjs'
import {producerPrint} from './reject-shot.mjs'
import {drillPaint} from './attack-art.mjs'
import {bootPaint,bootTuck,lidLift,kettleFrame,gesture,gatePaint,buckleArt,slateClap,slateBeat,penaltyBeat} from './attack-art.mjs'
import {pincers,mechFists,wingPods,printPath} from './live/prints.mjs'

const reduced=matchMedia('(prefers-reduced-motion: reduce)')
let frame=0,expiry=0,active=null,audio,output,noise,playing
const clips=new Map()
const effects={keepTake:'sfx/keep-take.wav',basket:'sfx/basket.wav',goose:'sfx/goose.wav',chickens:'sfx/chickens.wav'}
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
  amp.gain.value=key==='keepTake'?.58:key==='basket'?.55:.33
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
function vowel(pitch,end,delay=0,pan=0,span=.14){
  const t=audio.currentTime+delay,voice=audio.createOscillator()
  voice.type='sawtooth'
  voice.frequency.setValueAtTime(pitch,t)
  voice.frequency.exponentialRampToValueAtTime(end,t+span-.015)
  const gain=audio.createGain(),side=audio.createStereoPanner()
  side.pan.value=pan
  gain.gain.setValueAtTime(.001,t)
  gain.gain.exponentialRampToValueAtTime(.19,t+.012)
  if(span>.14)gain.gain.exponentialRampToValueAtTime(.13,t+span*.61)
  gain.gain.exponentialRampToValueAtTime(.001,t+span)
  gain.connect(side).connect(output)
  for(const frequency of [820,1210,2540]){
    const band=audio.createBiquadFilter()
    band.type='bandpass';band.frequency.value=frequency;band.Q.value=6
    voice.connect(band).connect(gain)
  }
  voice.start(t);voice.stop(t+span+.005)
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
      case 'courtClap':
        hiss(2700,.081,.073);synth(960,420,.061,.032,'triangle')
        synth(320,90,.052,.037);break
      case 'bandPing':
        synth(1120,1190,.104,.062)
        synth(2240,2220,.075,.018)
        break
      case 'chime':
        hiss(3300,.028,.044)
        for(const [freq,len,amp] of [[417,.68,.085],[903,.46,.038],[1386,.24,.017]])synth(freq,freq*.997,len,amp,'sine')
        break
      case 'ringBell':
        synth(835,813,.39,.084,'sine');synth(1675,1641,.23,.04,'sine');break
      case 'jab':case 'hook':case 'uppercut':{
        const i=['jab','hook','uppercut'].indexOf(type)
        vowel([184,233,134][i],[122,148,77][i],0,0,i===2?.26:.14)
        synth([234,181,133][i],47,i===2?.21:.135,.145,'triangle')
        hiss(1400-i*290,.088,.068);break
      }
      case 'softLanding':
        synth(167,55,.117,.11,'triangle');hiss(420,.066,.028);break
      case 'heaven':
        vowel(101,194,0,0,Math.min(.86,Math.max(.26,ms*.00043)))
        hiss(1880,.24,.024);break
      case 'meadow':
        vowel(148,94,0,0,Math.min(.68,Math.max(.2,ms*.00056)))
        hiss(920,.16,.026);break
      case 'roar':
        vowel(112,82);vowel(95,71,.074);vowel(88,63,.15)
        synth(112,49,.32,.075,'triangle');hiss(580,.25,.053);break
      case 'filmWind':hiss(2800,.16,.048);synth(1650,380,.18,.029,'triangle');break
      case 'slateSnap':hiss(3650,.034,.1);synth(920,286,.062,.078,'triangle');break
      case 'tapeBack':synth(235,1250,.116,.048,'triangle');hiss(1830,.088,.034);break
      case 'palmClap':hiss(2300,.062,.12);synth(198,55,.11,.096);synth(740,410,.077,.032,'triangle');break
      case 'fingerSnap':hiss(4300,.028,.13);synth(880,390,.043,.057,'triangle');break
      case 'stuntPop':hiss(980,.094,.047);synth(175,47,.14,.07);break
      case 'stuntCrash':hiss(1600,.18,.075);synth(126,33,.23,.11,'triangle');break
      case 'duang':synth(310,48,.19,.095,'triangle');synth(93,176,.21,.07,'sine',.055);hiss(1200,.045,.08);break
      case 'spit':hiss(2200,.056,.10);synth(510,118,.086,.072,'triangle');break
      case 'melonThud':hiss(780,.09,.08);synth(155,49,.13,.13);break
      case 'melonBite':hiss(3400,.09,.13);synth(820,310,.05,.05,'triangle');synth(547,130,.07,.055,'triangle',.06);break
      case 'melonTap':synth(285,110,.115,.14);synth(530,190,.054,.045,'triangle');break
      case 'crackMelon':hiss(1600,.112,.16);synth(245,65,.17,.14);synth(490,107,.095,.06,'triangle',.047);break
      case 'dub':vowel(190,305);break
      case 'dubReply':vowel(310,128);break
      case 'pitchUp':vowel(225,495);break
      case 'pitchDown':vowel(275,86);break
      case 'pitchPop':vowel(158,355);hiss(2100,.085,.05);break
      case 'dubSnap':hiss(2600,.047,.086);vowel(215,135);break
      case 'tapeStop':hiss(930,.045,.048);synth(690,110,.068,.055,'triangle');break
      case 'tapePlay':hiss(2100,.035,.04);synth(300,830,.115,.048,'triangle');break
      case 'rewind':synth(1550,260,.24,.04,'triangle');synth(960,170,.24,.03,'triangle',.10);break
      case 'leftVoice':case 'rightVoice':case 'bothVoices':{
        const span=Math.min(.42,Math.max(.085,ms*.001))
        if(type!=='rightVoice')vowel(205,327,0,-.88,span)
        if(type!=='leftVoice')vowel(171,98,0,.88,span)
        break
      }
      case 'ripeCall':vowel(215,420);break
      case 'ripeStamp':hiss(780,.068,.065);synth(187,62,.09,.068,'triangle');break
      case 'ripeHit':synth(380,75,.19,.12);hiss(1890,.14,.036);break
      case 'popcorn':
        synth(295,1130,.076,.062);synth(385,1320,.067,.056,'sine',.083)
        hiss(3100,.072,.03);break
      case 'liveTweet':synth(1580,2270,.118,.03);hiss(2850,.075,.014);break
      case 'echoOne':synth(1580,2270,.097,.022);break
      case 'echoTwo':synth(1580,2270,.109,.031);break
      case 'echoThree':synth(1580,2270,.135,.041);hiss(2850,.085,.017);break
      case 'stampEgg':synth(219,55,.16,.11,'triangle');hiss(1250,.062,.046);break
      case 'crackShell':hiss(3600,.14,.055);synth(380,1350,.19,.031,'triangle');break
      case 'steelFeet':synth(139,41,.2,.096);hiss(810,.085,.048);break
      case 'refereeWhistle':synth(1580,2270,.235,.038);hiss(2850,.13,.018);break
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
import {buzzerHit} from './street-pass.mjs'
import {peckShake} from './goose-peck.mjs'
function bindVitals(arena,f,plan,points){
  const farm=!plan.still&&plan.main.farmCell!=null
  const ship=farm&&points[plan.main.origin]
  const alien=farm&&plan.main.face===35&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  if(alien){
    ship.farmImage=new Image()
    ship.farmImage.src=imageURL(printPath(35))
    ship.farmPrint=document.createElement('canvas')
    ship.farmPrint.width=320;ship.farmPrint.height=424
    ship.printSize=alien.clientHeight||ship.h
  }
  const pods=farm?plan.main.events.filter(e=>newborn(e)&&e.source===plan.main.source)
    .map(e=>arena.querySelector('[data-pos="'+e.to+'"] .token .face')).filter(Boolean):[]
  const overloaded=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===30&&plan.main.face===30
  const pilot=overloaded&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const rocket=f.fx.find(e=>e.overload)
  const core=pilot||rocket?points[pilot?plan.main.origin:rocket.from]:null
  if(core){
    core.overImage=new Image()
    core.overImage.src=imageURL(printPath(30))
    if(pilot)core.printSize=pilot.clientHeight||core.h
  }
  const buzzer=plan.main.type==='skill'&&plan.main.face===24&&plan.main.moveId===24
  const streetPos=buzzer?plan.main.origin:plan.main.partner
  const street=!plan.still&&(buzzer||plan.main.type==='duet'&&plan.main.face===18&&plan.main.mate===24)&&
    arena.querySelector('[data-pos="'+streetPos+'"] .token .face')
  if(street){
    const mate=points[streetPos]
    mate.streetImage=new Image()
    mate.streetImage.src=imageURL(printPath(24))
    mate.streetSheet=document.createElement('canvas')
    mate.streetSheet.width=320;mate.streetSheet.height=440
    mate.printSize=street.clientHeight||mate.h
  }
  for(const u of f.units)if(u.id===11&&points[u.pos])points[u.pos].gooseStar=u.star
  const pecks=plan.main.pecks,goose=points[plan.main.origin]
  const pecker=pecks&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  if(pecker){
    goose.peckArt=new Image()
    goose.peckArt.src=imageURL(printPath(11,goose.gooseStar))
    goose.printSize=pecker.clientHeight||goose.h
  }
  const ruling=plan.main.ruling
  const stand=pos=>arena.querySelector('[data-pos="'+pos+'"] .token')
  const dancers38=plan.main.electric&&[plan.main.origin,plan.main.partner].map(pos=>stand(pos)?.querySelector('.face'))
  if(dancers38){
    const cat=points[plan.main.origin]
    cat.danceImage=new Image()
    cat.danceImage.src=imageURL(printPath(37))
    cat.printSize=dancers38[0]?.clientHeight||cat.h
  }
  const followers=plan.main.catDance?.team.map(u=>{
    const token=stand(u.pos),point=points[u.pos]
    const el=token?.querySelector('.face')??token
    point.printSize=el?.clientHeight||point.h
    if(plan.main.catDance.roles.some(r=>r.uid===u.uid)){
      point.danceImage=new Image()
      point.danceImage.src=imageURL(printPath(u.id,u.star))
    }
    return {u,token,el,z:point.printSize}
  })
  const popcornPair=!plan.still&&plan.main.type==='duet'&&plan.main.face===36&&plan.main.mate===39
  const pop=popcornPair?popEvents(plan.main.events,plan.main.source):null
  const popActors=pop&&[plan.main.origin,plan.main.partner].map((pos,i)=>{
    const el=stand(pos)?.querySelector('.face'),image=new Image()
    image.src=imageURL(printPath(i?39:36))
    if(el)points[pos].printSize=el.clientHeight||points[pos].h
    points[pos].popPrint=image
    return {el,image}
  })
  const harvest=!plan.still&&plan.main.type==='cue'&&plan.main.face===36
  const feed=harvest?harvestEvents(plan.main.events,plan.main.source):
    !plan.still&&plan.main.type==='skill'&&plan.main.moveId===36?
    feedEvents(plan.main.events,plan.main.source):null
  const farmer=feed&&stand(plan.main.origin)?.querySelector('.face')
  if(farmer)points[plan.main.origin].printSize=farmer.clientHeight||points[plan.main.origin].h
  const hatchlings=feed?.eggs.map(({event,end})=>({el:stand(event.to),end}))
  const clockCast=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===26
    ?descentEvents(plan.main.events,plan.main.source):null
  const frozen=clockCast?clockCast.stops.map(h=>({end:h.end,el:stand(h.event.to)?.querySelector('.face')})):[]
  const monarch=clockCast&&plan.main.face===26&&stand(plan.main.origin)?.querySelector('.face')
  const throne=points[plan.main.origin]
  if(monarch){
    throne.printSize=monarch.clientHeight||throne.h
    throne.clockPrint=new Image()
    throne.clockPrint.src=imageURL(printPath(26))
    throne.clockSheet=document.createElement('canvas')
    throne.clockSheet.width=320;throne.clockSheet.height=440
  }
  const rain=plan.main.rain
  const fans=rain&&stand(plan.main.origin)?.querySelector('.face')
  const dancer=rain&&stand(plan.main.partner)?.querySelector('.face')
  const rainChicks=rain?.births.map(b=>stand(b.pos))
  const fanArt=fans&&new Image()
  if(fans){
    fanArt.src=imageURL(printPath(34))
    points[plan.main.origin].printSize=fans.clientHeight||points[plan.main.origin].h
  }
  const barrageFace=plan.main.barrage&&stand(plan.main.origin)?.querySelector('.face')
  if(barrageFace)points[plan.main.origin].printSize=barrageFace.clientHeight||points[plan.main.origin].h
  const borrow=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===38
  const gridFace=plan.main.grid?.owner&&stand(plan.main.origin)?.querySelector('.face')
  const gridOwner=points[plan.main.origin]
  if(gridFace){
    gridOwner.printSize=gridFace.clientHeight||gridOwner.h
    gridOwner.gridImage=new Image()
    gridOwner.gridImage.src=imageURL(printPath(38))
  }
  const batteryFace=borrow&&stand(plan.main.origin)?.querySelector('.face')
  if(batteryFace)points[plan.main.origin].printSize=batteryFace.clientHeight||points[plan.main.origin].h
  const signal=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===28
  const air=plan.main.airHits&&plan.main.face===27&&stand(plan.main.origin)?.querySelector('.face')
  if(air)points[plan.main.origin].printSize=air.clientHeight||points[plan.main.origin].h
  const receivers=[]
  if(signal){
    for(const pos of [plan.main.origin,...plan.main.events.filter(e=>e.type==='bolt'&&e.source===plan.main.source).map(e=>e.to)]){
      const face=stand(pos)?.querySelector('.face')
      if(!face)continue
      points[pos].printSize=face.clientHeight||points[pos].h
      if(pos!==plan.main.origin)receivers.push(face)
    }
  }
  const sand=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===22
  const sage=(sand||plan.main.timeDuet)&&stand(plan.main.origin)?.querySelector('.face')
  const orbiter=plan.main.timeDuet&&stand(plan.main.partner)?.querySelector('.face')
  const player=orbiter&&points[plan.main.partner]
  if(player){
    player.sandPrint=new Image()
    player.sandPrint.src=imageURL(printPath(26))
    player.sandSheet=document.createElement('canvas')
    player.sandSheet.width=320;player.sandSheet.height=440
    player.printSize=orbiter.clientHeight||player.h
  }
  const renewal=sand&&plan.main.events.find(e=>e.type==='revive'&&e.source===plan.main.source)
  const restored=renewal&&stand(renewal.to)
  const fusion=!plan.still&&plan.main.type==='duet'&&plan.main.face===17&&plan.main.mate===30
  const pilots=fusion&&[plan.main.origin,plan.main.partner].map(pos=>stand(pos)?.querySelector('.face'))
  const assembly=fusion&&[17,30].map(id=>{
    const image=new Image()
    image.src=imageURL(printPath(id))
    return image
  })
  const shadows=!plan.still&&plan.main.type==='duet'&&plan.main.face===37&&plan.main.mate===23?
    bindShadows(plan.main,f.units,stand,points,id=>imageURL(printPath(id))):null
  const parting=!plan.still&&plan.main.type==='duet'&&plan.main.face===16&&plan.main.mate===23?
    bindParting(plan.main,stand,points,id=>imageURL(printPath(id))):null
  const editor=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===23&&stand(plan.main.origin)
  const cat=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===37&&stand(plan.main.origin)
  const shiba=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===16&&stand(plan.main.origin)
  const hair=shiba&&shiba.querySelector('[data-wig]')
  const parents=ruling&&[plan.main.origin,plan.main.partner].map(pos=>stand(pos)?.querySelector('.face'))
  const chicks=ruling?.map(e=>stand(f.units.find(u=>u.uid===e.target)?.pos??e.to))
  const referee=plan.main.verdict&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  if(referee)points[plan.main.origin].refHeight=referee.clientHeight
  const bout=!!plan.main.boxing?.length
  const fighter=bout&&arena.querySelector('[data-pos="'+plan.main.partner+'"] .token .face')
  const coach=bout&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const fightImage=fighter&&new Image()
  if(fightImage)fightImage.src=imageURL(printPath(25))
  const ringside=bout?plan.main.boxing.map(h=>arena.querySelector('[data-pos="'+h.event.to+'"] .token .face')):[]
  const heaven=!plan.still&&plan.main.type==='cue'&&plan.main.face===7
  const ramSinger=heaven&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const revived=heaven&&plan.main.events.find(e=>e.type==='revive'&&e.source===plan.main.source)
  const guest=revived&&arena.querySelector('[data-pos="'+revived.to+'"] .token')
  const mailActor=plan.main.postpone&&stand(plan.main.origin)?.querySelector('.face')
  const bellActor=plan.main.postpone&&stand(plan.main.partner)?.querySelector('.face')
  const letter=mailActor?.querySelector?.('[data-letter]')
  const alarm=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===33&&stand(plan.main.origin)?.querySelector('.face')
  const director=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===13&&
    arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const meadow=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===7&&
    arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const keynote=!plan.still&&plan.motif==='voice'
  const giveaway=plan.main.band
  const weighing=plan.main.weigh
  const sale=plan.main.price
  const tv=sale&&arena.querySelector('[data-pos="'+plan.main.partner+'"] .token .face')
  const pushes=[]
  const boost=plan.main.boost
  const pear=plan.main.pear
  const pearFace=(pear&&plan.main.face===41||plan.main.pearCaptain)&&stand(plan.main.origin)?.querySelector('.face')
  const pearImage=pearFace&&new Image()
  if(pearImage){
    pearImage.src=imageURL(printPath(41))
    points[plan.main.origin].printSize=pearFace.clientHeight||points[plan.main.origin].h
  }
  const wall=plan.main.boundary
  const caster=wall&&stand(plan.main.origin)?.querySelector('.face')
  const retreats=wall?.moves.map(e=>({card:stand(e.to),from:points[wall.starts?.get(e.target)],to:points[e.to]}))
  const stunned=wall?.stuns.map(e=>stand(e.to)?.querySelector('.face'))
  const upper=plan.main.upper
  const hitter=upper&&plan.main.face===25&&stand(plan.main.origin)?.querySelector('.face')
  const redImage=hitter&&new Image()
  if(redImage)redImage.src=imageURL(printPath(25))
  const fistActors=plan.main.fistPair?.map((v,k)=>{
    const pos=k?plan.main.partner:plan.main.origin,face=stand(pos)?.querySelector('.face')
    const image=new Image()
    image.src=imageURL(printPath(k?25:41))
    return {face,image,point:points[pos],split:k?boutArt:pearArt}
  })
  const trap=plan.main.trap
  const boxer=trap&&stand(plan.main.partner)?.querySelector('.face')
  const gloves=boxer&&new Image()
  const chased=trap&&stand(trap.end)
  if(gloves)gloves.src=imageURL(printPath(41))
  const jets=plan.main.kettle
  const kettle=(jets||trap)&&plan.main.face===40&&stand(plan.main.origin)?.querySelector('.face')
  const hot=kettle&&new Image(),lids=[],original=kettle?.style.background
  if(hot)hot.src=imageURL(printPath(40))
  let activeLid
  const launchers=boost&&[plan.main.origin,plan.main.partner].map(pos=>stand(pos)?.querySelector('.face'))
  if(launchers?.every(Boolean)){
    const pot=new Image(),goose=new Image()
    pot.src=imageURL(printPath(40));goose.src=imageURL(printPath(11,points[plan.main.partner]?.gooseStar))
    points[plan.main.origin].boostArt={pot,goose,height:launchers[1].clientHeight}
  }
  const knockbacks=boost?.hits||weighing||sale||plan.main.gateBall||plan.main.airHits||plan.main.blast
  if(knockbacks)for(const hit of knockbacks){
    if(hit.crash)continue
    const {target,to}=hit.event,unit=f.units.find(u=>u.uid===target)
    if(!unit?.hp||unit.pos===to)continue
    const card=arena.querySelector('[data-pos="'+unit.pos+'"] .token')
    const a=points[to],b=points[unit.pos]
    const crash=knockbacks.find(h=>h.crash&&h.event.target===target)
    if(card&&a&&b)pushes.push({card,dx:a.x-b.x,dy:a.y-b.y,start:hit.end,end:crash?.end??hit.end+.12})
  }
  const waiting=giveaway?.rivals.map(({unit})=>arena.querySelector('[data-pos="'+unit.pos+'"] .token .face')).filter(Boolean)
  const speaker=(keynote||giveaway||sale||weighing)&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const handset=speaker&&speaker.querySelector('[data-handset]')?.ownerSVGElement
  const vocals=new Map()
  const held=[],heads=new Map(),claws=new Map(),wigs=new Map(),wings=new Map(),dancers=new Map()
  const saved=plan.main.keepTake
  const board=saved&&stand(plan.main.partner)?.querySelector('.face')
  const slate=board&&flatSlate(board,imageURL(printPath(32)))
  const directorSlate=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===32&&plan.main.face===32&&stand(plan.main.origin)?.querySelector('.face')
  const clapNG=directorSlate&&flatSlate(directorSlate,imageURL(printPath(32)),t=>ngPose(t).clap)
  const returned=saved?.find(e=>e.type==='revive')
  const returning=returned&&stand(returned.to)
  const lead=(plan.main.peonies||saved)&&stand(plan.main.origin)?.querySelector('.dancer svg')
  if(lead)dancers.set(lead,{sleeves:[...lead.querySelectorAll('[data-sleeve]')],paths:[]})
  const performers=new Map(),shooters=new Map(),interference=new Map()
  const royal=[]
  const looping=[]
  if(!plan.still&&plan.main.type==='duet'&&plan.main.title==='哨声循环'){
    const m=plan.main
    const add=(pos,role)=>{
      const el=arena.querySelector('[data-pos="'+pos+'"] .token .face')
      if(el)looping.push({el,role})
    }
    add(m.origin,m.face===5?'singer':'ref')
    add(m.partner,m.mate===5?'singer':'ref')
    for(const e of m.events)if(e.type==='stun')add(e.to,'dizzy')
  }
  const tape=[]
  if(!plan.still&&plan.main.type==='cue'&&plan.main.face===5){
    for(const e of plan.main.events){
      if(e.type!=='energy'||e.source!==plan.main.source)continue
      const u=f.units.find(u=>u.uid===e.target&&u.pos===e.to)
      const el=arena.querySelector('[data-pos="'+e.to+'"] .token .face')
      if(!el||!u||!points[e.to])continue
      const image=new Image()
      image.src=imageURL(printPath(u.id,u.star))
      points[e.to].tapeImage=image
      points[e.to].headphones=u.id===5
      tape.push(el)
    }
  }
  const pitch=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===5
  const voice=pitch&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const wave=pitch&&plan.main.events.find(e=>e.type==='wave'&&e.n>0&&e.source===plan.main.source)
  const dubbed=wave&&arena.querySelector('[data-pos="'+wave.to+'"] .token .face')
  const share=plan.main.type==='cue'&&plan.main.face===6&&f.units.some(u=>u.uid===plan.main.source&&u.id===6)
  const choir=[]
  if(!plan.still&&plan.main.type==='duet'&&plan.main.title==='左右声道'){
    const m=plan.main,dir=Math.sign(points[m.partner].x-points[m.origin].x)||(m.side?-1:1)
    for(const e of m.events)if(e.type==='energy'){
      const el=arena.querySelector('[data-pos="'+e.to+'"] .token .face')
      const role=e.to===m.origin?'leftVoice':e.to===m.partner?'rightVoice':'team'
      if(el)choir.push({el,role,dir:role==='team'?1:dir})
    }
  }
  const tasting=!plan.still&&plan.main.type==='duet'&&plan.main.title==='听声辨瓜'
  const listener=tasting&&arena.querySelector('[data-pos="'+plan.main.partner+'"] .token .face')
  for(const u of f.units)if(u.id===10&&!u.chick&&!u.summon&&points[u.pos])points[u.pos].shellStar=u.star
  for(const u of f.units)if(u.id===9&&points[u.pos])points[u.pos].refStar=u.star
  for(const u of f.units)if(u.id===8&&points[u.pos])points[u.pos].dragonStar=u.star
  for(const u of f.units)if(u.id===7&&points[u.pos])points[u.pos].ramStar=u.star
  for(const u of f.units)if(u.id===6&&points[u.pos])points[u.pos].melonStar=u.star
  const sellerPos=weighing?plan.main.partner:plan.main.origin
  const seller=!plan.still&&(weighing||tasting||share||plan.main.type==='skill'&&plan.main.moveId===6&&plan.main.face===6)&&
    arena.querySelector('[data-pos="'+sellerPos+'"] .token .face')
  let sellerImage
  if(seller){
    sellerImage=new Image()
    sellerImage.src=imageURL(printPath(6,points[sellerPos].melonStar))
  }
  for(const u of f.units)if(u.id===2&&points[u.pos])points[u.pos].singerStar=u.star
  const solo=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===2&&plan.main.face===2
  const encore=!plan.still&&plan.main.type==='cue'&&plan.main.face===2&&f.units.some(u=>u.uid===plan.main.source&&u.id===2)
  const triple=!plan.still&&plan.main.type==='duet'&&plan.main.face===2&&plan.main.mate===21
  const partnerFace=triple&&arena.querySelector('[data-pos="'+plan.main.partner+'"] .token .face')
  const soloist=(solo||encore||triple)&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token')
  let soloImage,soloSheet,paintSolo
  const audience=[]
  if(soloist){
    soloImage=new Image()
    soloImage.src=imageURL(printPath(2,points[plan.main.origin].singerStar))
    soloSheet=document.createElement('canvas')
    soloSheet.width=encore||triple?640:320;soloSheet.height=triple?544:416
    const row=triple?[]:plan.main.events.filter(e=>e.type==='wave')
    row.forEach((e,i)=>{
      const at=.685+i*Math.min(.115,.245/Math.max(1,row.length-1))
      const el=arena.querySelector('[data-pos="'+e.to+'"] .token .face')
      if(el)audience.push({el,at,dir:e.side?-1:1})
    })
  }
  for(const u of f.units)if(u.id===0&&points[u.pos])points[u.pos].rookieStar=u.star
  for(const u of f.units)if(u.id===1&&points[u.pos])points[u.pos].royalStar=u.star
  const penalty=!plan.still&&plan.main.type==='duet'&&plan.main.face===1&&plan.main.mate===9
  const popcorn=!plan.still&&plan.main.type==='duet'&&plan.main.face===36&&plan.main.mate===1
  const corn=popcorn&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token')
  const rescue=!plan.still&&plan.main.type==='cue'&&plan.main.face===1
  if(penalty||popcorn){
    // 合拍的同拍普攻须在破壳后开始，血条和攻击轨迹共用该时钟。
    const chicks=new Set(plan.main.events.filter(e=>e.type==='egg').map(e=>e.target))
    for(const path of plan.attacks)if(chicks.has(path.source)){
      for(const key of ['start','end','finish'])path[key]=.76+.23*path[key]
    }
  }
  const arrivals=[]
  if(rescue){
    const drops=reinforcements(plan.main.events)
    drops.forEach((at,i)=>{
      if(at==null)return
      const pos=plan.main.events[i].to,el=arena.querySelector('[data-pos="'+pos+'"] .token')
      if(el)arrivals.push({el,at,p:points[pos],angle:approach(plan.main.origin,pos)})
    })
    for(const u of f.units)if(u.hp&&u.chick&&u.side===plan.main.side)points[u.pos].boost=true
  }
  if(popcorn||penalty||rescue||!plan.still&&plan.main.type==='skill'&&plan.main.moveId===1&&plan.main.face===1){
    const add=(pos,chick)=>{
      const el=arena.querySelector('[data-pos="'+pos+'"] .token')
      const face=el?.querySelector('.face')
      if(!face||!points[pos])return
      const image=new Image()
      image.src=imageURL(printPath(chick?10:1,points[pos].royalStar))
      royal.push({p:points[pos],el,face,chick,image})
    }
    if(popcorn){
      add(plan.main.partner,false)
      for(const e of plan.main.events)if(e.type==='shield'){
        const pos=f.units.find(u=>u.uid===e.target)?.pos??e.to
        points[e.to].guard=points[pos]
      }
    }else if(!rescue||f.units.some(u=>u.uid===plan.main.source&&u.id===1))add(plan.main.origin,false)
    if(!rescue)for(const e of plan.main.events)if(e.type==='egg'){
      const pos=penalty||popcorn?f.units.find(u=>u.uid===e.target)?.pos??e.to:e.to
      add(pos,true)
      if(penalty||popcorn)points[e.to].guard=points[pos]
    }
  }
  const brood=[]
  const launcher=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===17&&
    arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .winged')
  const bomb=!plan.still&&plan.main.bombCell!=null
  const thrower=bomb&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  if(bomb)for(const e of plan.main.events)if(newborn(e)&&e.source===plan.main.source){
    const el=arena.querySelector('[data-pos="'+e.to+'"] .token .face')
    if(el)brood.push({el,from:points[plan.main.bombCell],to:points[e.to],start:.74,duration:1})
  }
  const hatch=!plan.still&&plan.motif==='hatchBall'
  if(hatch){
    let index=-1,from
    for(const e of plan.main.events){
      if(e.type==='ball'&&e.source===plan.main.source){index++;from=points[e.to]}
      if(e.type==='egg'&&e.source!==plan.main.source&&from){
        const el=arena.querySelector('[data-pos="'+e.to+'"] .token .face')
        if(el)brood.push({el,from,to:points[e.to],start:contact(index)})
      }
    }
    for(const chick of brood)chick.duration=contact(index)+.38
  }
  const song=!plan.still&&plan.main.type==='duet'&&plan.main.title==='唱跳篮球'
  const singer=song&&arena.querySelector('[data-pos="'+plan.main.partner+'"] .token .face')
  const counter=!plan.still&&plan.main.type==='duet'&&plan.main.title==='接化发球'
  const horse=counter&&arena.querySelector('[data-pos="'+plan.main.partner+'"] .token .face')
  const springs=new Map(),boxers=new Map(),geese=new Map()
  const horsePos=plan.storm?plan.main.partner:plan.main.origin
  // 棋盘模板已经是拍末状态，紫鱼、白鱼命中前分别隐藏对应的新眩晕。
  const stormMarks=[]
  for(const h of clockCast?.stops??[]){
    const cell=arena.querySelector('[data-pos="'+h.event.to+'"].frozen'),ice=cell?.querySelector('.ice')
    if(ice)stormMarks.push({cell,ice,contact:h.end})
  }
  if(boost?.stun){
    const cell=arena.querySelector('[data-pos="'+boost.hits[1].event.to+'"].frozen')
    const ice=cell?.querySelector('.ice')
    if(ice)stormMarks.push({cell,ice,contact:boost.hits[1].end})
  }
  const pinch=plan.main.gateBall
  const ballFace=pinch&&stand(plan.main.partner)?.querySelector('.face')
  if(pinch)for(const h of pinch)if(h.stun){
    const cell=arena.querySelector('[data-pos="'+h.event.to+'"].frozen'),ice=cell?.querySelector('.ice')
    if(ice)stormMarks.push({cell,ice,contact:h.end})
  }
  const pass=(pinch||plan.main.passMax)&&points[plan.main.origin]
  const rhymeFace=plan.rhyme&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const ordering=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===29
  const orderFace=ordering&&plan.main.face===29&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const paintOrder=orderFace&&batonPainter(orderFace,imageURL(printPath(29)))
  const guardFace=pass&&plan.main.face===20&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  if(guardFace){
    pass.image=new Image()
    pass.image.src=imageURL(printPath(20))
  }
  let passShield
  if(pass){
    let gain=0
    for(const e of plan.main.events){
      if(e.source!==plan.main.source)continue
      if(e.type==='shield'&&e.target===e.source)gain+=e.n
      if(e.type!=='stun')continue
      const cell=arena.querySelector('[data-pos="'+e.to+'"].frozen'),ice=cell?.querySelector('.ice')
      if(ice)stormMarks.push({cell,ice,contact:passImpact})
    }
    if(gain&&gain===f.units.find(u=>u.uid===plan.main.source)?.shield)
      passShield=arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .ward')
  }
  for(const {event,at,stun} of plan.storm??[]){
    if(!stun)continue
    const cell=arena.querySelector('[data-pos="'+event.to+'"].frozen')
    const ice=cell?.querySelector('.ice')
    if(ice)stormMarks.push({cell,ice,contact:flatStormEnd*at/stormDuration})
  }
  const master=(plan.storm||plan.snap||plan.whip||plan.guard?.horse)&&arena.querySelector('[data-pos="'+horsePos+'"] .token .face')
  const spa=!plan.still&&plan.motif==='taiSpring'
  const cooking=!plan.still&&plan.main.type==='duet'&&plan.main.face===14&&plan.main.mate===31
  const capyPos=cooking?plan.main.origin:plan.main.partner
  const rice=cooking&&arena.querySelector('[data-pos="'+plan.main.partner+'"] [data-meal]')
  const lunch=!plan.still&&plan.main.type==='skill'&&plan.main.moveId===31
  const boxMeal=lunch&&arena.querySelector('[data-pos="'+plan.main.origin+'"] [data-meal]')
  const fullMeal=boxMeal?.style?.clipPath
  const eggWards=[]
  if(cooking)for(const guest of eggTargets(plan.main,plan.main.events)){
    const unit=f.units.find(u=>u.uid===guest.uid)
    if(guest.shield&&unit?.shield===guest.shield){
      const ward=arena.querySelector('[data-pos="'+unit.pos+'"] .token .ward')
      if(ward)eggWards.push(ward)
    }
  }
  if(spa||cooking){
    const el=arena.querySelector('[data-pos="'+capyPos+'"] .token .face')
    if(el){
      const image=new Image()
      image.src=imageURL(printPath(14))
      springs.set(el,{a:points[capyPos],image,background:el.style.backgroundImage,paths:[]})
    }
  }
  const teacher=(plan.storm||plan.main.ward||spa)&&arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .face')
  const palms=new Map()
  const panda=(teacher||!plan.still&&plan.attacks.some(p=>p.weapon.shape==='bamboo'&&!p.bounce))&&new Image()
  if(panda)panda.src=imageURL(printPath(12))
  const voiceMate=plan.snap&&arena.querySelector('[data-pos="'+plan.main.partner+'"] .token .face')
  const printsByTier=new Map()
  for(const u of f.units)if(u.id===5&&points[u.pos])points[u.pos].bottleStar=u.star
  for(const u of f.units)if(u.id===4&&points[u.pos])points[u.pos].leiStar=u.star
  for(const u of f.units)if(u.id===3&&points[u.pos])points[u.pos].horseStar=u.star
  function horseImage(star){
    if(!printsByTier.has(star)){
      const image=new Image()
      image.src=imageURL(printPath(3,star))
      printsByTier.set(star,image)
    }
    return printsByTier.get(star)
  }
  if(counter||song||hatch||!plan.still&&plan.main.type==='duet'&&plan.main.title==='鹅来运转'){
    const pos=plan.main.origin,img=arena.querySelector('[data-pos="'+pos+'"] [data-shooter]')
    if(img)shooters.set(img,{a:points[pos],paths:[{start:0,finish:1}]})
  }
  const shoulder=!plan.still&&plan.main.type==='cue'&&plan.main.face===0
  const shaken=shoulder?[plan.main.origin,...plan.marks.map(m=>m.pos)].map(pos=>
    arena.querySelector('[data-pos="'+pos+'"] .token .face')):[]
  if(!plan.still)for(const path of plan.attacks){
    if(['ladle','halberd','weight'].includes(path.weapon.shape)&&!path.bounce){
      const el=arena.querySelector('[data-pos="'+path.from+'"] .token .face')
      if(el){
        const a=points[path.from]
        if(!springs.has(el)){
          const image=new Image()
          image.src=imageURL(printPath(path.weapon.shape==='weight'?52:path.weapon.id))
          a.printSize=el.clientHeight||Math.min(a.w,a.h)
          springs.set(el,{a,image,background:el.style.backgroundImage,paths:[]})
        }
        springs.get(el).paths.push(path)
      }
    }
    if(path.weapon.shape==='duang'&&!path.bounce){
      const a=points[path.from]
      a.dragonArt??=new Image()
      a.dragonArt.src=imageURL(printPath(8,a.dragonStar))
      a.printSize=arena.querySelector('[data-pos="'+path.from+'"] .token .face')?.clientHeight||a.h
    }
    if(path.weapon.shape==='bamboo'&&!path.bounce){
      const el=arena.querySelector('[data-pos="'+path.from+'"] .token .face')
      if(el){
        const a=points[path.from]
        a.printSize=el.clientHeight||Math.min(a.w,a.h)
        if(!palms.has(el))palms.set(el,{a,paths:[]})
        palms.get(el).paths.push(path)
      }
    }
    if(path.weapon.shape==='rake'&&!path.bounce){
      const el=arena.querySelector('[data-pos="'+path.from+'"] .token .face')
      if(el){
        const a=points[path.from]
        if(!geese.has(el)){
          a.printSize=el.clientHeight||Math.min(a.w,a.h)
          a.goose=new Image()
          a.goose.src=imageURL(printPath(11,a.gooseStar))
          geese.set(el,{a,paths:[]})
        }
        geese.get(el).paths.push(path)
      }
    }
    if(path.weapon.shape==='thunderFists'&&!path.bounce){
      const el=arena.querySelector('[data-pos="'+path.from+'"] .token .face')
      if(el){
        const a=points[path.from]
        a.printSize=el.clientHeight||Math.min(a.w,a.h)
        if(!boxers.has(el))boxers.set(el,{a,paths:[]})
        boxers.get(el).paths.push(path)
      }
    }
    if((path.weapon.shot==='mail'||['mic','ram','bottle','phone','thunderFists','eggshell','rake','halberd','glove','orbit','weight'].includes(path.weapon.shape))&&!path.bounce){
      for(const pos of [path.from,path.to]){
        if(pos===path.from&&['thunderFists','eggshell','rake','halberd','glove','orbit','weight'].includes(path.weapon.shape))continue
        const face=arena.querySelector('[data-pos="'+pos+'"] .token .face')
        if(!face)continue
        if(!vocals.has(face))vocals.set(face,{pos,paths:[]})
        vocals.get(face).paths.push(path)
      }
    }
    if(path.weapon.id===0&&!path.bounce){
      const img=arena.querySelector('[data-pos="'+path.from+'"] [data-shooter]')
      if(img){
        if(!shooters.has(img))shooters.set(img,{a:points[path.from],paths:[]})
        shooters.get(img).paths.push(path)
      }
    }
    if(path.weapon.shape!=='piston'&&(path.weapon.id>=20||path.weapon.shape==='card'||path.weapon.shot==='pip')&&!path.bounce){
      const el=arena.querySelector('[data-pos="'+path.from+'"] .token .face')
      if(el){
        const a=points[path.from]
        a.printSize=el.clientHeight||a.h
        if(path.weapon.shape==='beak'&&!a.chickImage){
          a.chickImage=new Image()
          a.chickImage.src=imageURL(printPath(10))
        }
        if(path.weapon.shape==='skewer'&&!a.skewerImage){
          a.skewerImage=new Image()
          a.skewerImage.src=imageURL(printPath(39))
        }
        if(path.weapon.shape==='stamp'&&!a.producerImage){
          a.producerImage=new Image()
          a.producerImage.src=imageURL(printPath(44))
        }
        if(path.weapon.shape==='barbell'&&!a.ironImage){
          a.ironImage=new Image()
          a.ironImage.src=imageURL(printPath(43))
        }
        if(path.weapon.shape==='pear'&&!a.pearImage){
          a.pearImage=new Image()
          a.pearImage.src=imageURL(printPath(41))
        }
        if(path.weapon.shape==='bulldozer'&&!a.drillImage){
          a.drillImage=new Image()
          a.drillImage.src=imageURL(printPath(42))
        }
        if(path.weapon.shape==='buckle'&&!a.mechImage){
          a.mechImage=new Image()
          a.mechImage.src=imageURL(printPath(30))
        }
        if(path.weapon.shape==='glove'&&!a.boxImage){
          a.boxImage=new Image()
          a.boxImage.src=imageURL(printPath(25))
        }
        if(['hoop','orbit','mirror','rocket'].includes(path.weapon.shape)&&!a.passImage){
          const mirror=path.weapon.shape==='mirror'
          a.passImage=new Image()
          a.passImage.src=imageURL(printPath(mirror?53:path.weapon.id))
          a.passSheet=document.createElement('canvas')
          a.passSheet.width=mirror?394:320;a.passSheet.height=mirror?432:440
        }
        if(path.weapon.shape==='teapot'&&!a.kettle){
          const image=new Image(),frames=[],background=el.style.background
          image.src=imageURL(printPath(40))
          let active
          a.kettle=q=>{
            if(!image.naturalWidth)return
            const i=lidLift(q)
            const next=i?(frames[i]??=kettleFrame(image,i)):null
            if(next===active)return
            active?.remove()
            active=next
            el.style.background=next?'none':background
            if(next){
              next.style.cssText='display:block;width:100%;height:100%;object-fit:contain'
              el.append(next)
            }
          }
        }
        if(path.weapon.shape==='slate')a.clapper??=flatSlate(el,imageURL(printPath(32)),slateClap)
        if(!performers.has(el))performers.set(el,{a,meal:el.querySelector('[data-meal]'),paths:[]})
        if(path.weapon.shot==='vinyl')a.baton??=batonPainter(el,imageURL(printPath(29)))
        performers.get(el).paths.push(path)
      }
    }
    if(path.weapon.shape==='antenna'&&!path.bounce&&path.damage>0){
      const face=arena.querySelector('[data-pos="'+path.to+'"] .token .face')
      if(face){
        if(!interference.has(face))interference.set(face,[])
        interference.get(face).push(path)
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
    if(['drill','piston'].includes(path.weapon.shape)&&!path.bounce){
      const card=arena.querySelector('[data-pos="'+path.from+'"] .token')
      if(card&&!wings.has(card))wings.set(card,{pods:[...card.querySelectorAll('[data-wing]')],hands:[...card.querySelectorAll('[data-fist]')],paths:[],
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
    const mail=path.weapon.shot==='mail'
    const royalEgg=path.weapon.shape==='scepter'
    if(!mail&&!royalEgg&&path.weapon.shape!=='phone'||path.bounce)continue
    const item=arena.querySelector('[data-pos="'+path.from+'"] '+(mail?'[data-letter]':royalEgg?'[data-royal-egg]':'[data-handset]'))
    if(item&&path.weapon.shape==='phone'){
      // 只在开场量取 SVG 手机与头像中心，逐帧随头像转动，不再读取布局。
      const rect=item.getBoundingClientRect(),face=item.ownerSVGElement.getBoundingClientRect()
      const box=arena.getBoundingClientRect()
      points[path.from].phoneGrip={x:face.left+face.width/2-box.left,y:face.top+face.height/2-box.top,
        dx:rect.left+rect.width/2-face.left-face.width/2,dy:rect.top+rect.height/2-face.top-face.height/2,
        size:Math.min(face.width,face.height)}
    }
    if(item)held.push({item,mail,path,start:path.start+(mail?23/60:royalEgg?.38:0)*(path.end-path.start),end:path.finish})
  }
  const bars=[]
  const deck=plan.main.chili&&f.units.some(u=>u.uid===plan.main.source&&u.id===39)?
    flatNight(arena,plan.main,null,imageURL(printPath(39)),chiliPose):
    plan.main.roast&&plan.main.face===39?flatNight(arena,plan.main,null,imageURL(printPath(39)),roastPose):
    plan.night?flatNight(arena,plan.main,plan.night,imageURL(printPath(39))):
    plan.grill?flatGrill(arena,plan.main,plan.grill,imageURL(printPath(29))):plan.deck&&flatDeck(arena,plan.main,plan.deck)
  const bath=plan.main.type==='skill'&&plan.main.moveId===14
  const bathShield=bath&&!plan.still&&plan.main.events.find(e=>e.type==='shield'&&e.target===plan.main.source)
  const newWard=bathShield&&f.units.find(u=>u.uid===plan.main.source)?.shield===bathShield.n&&
    arena.querySelector('[data-pos="'+plan.main.origin+'"] .token .ward')
  const impacts=pop?plan.attacks.concat(pop.tracks):feed?plan.attacks.concat(feed.heals):plan.main.airHits?plan.attacks.concat(plan.main.airHits):ordering?plan.attacks.concat(plan.main.events.filter(e=>e.type==='wave'&&e.source===plan.main.source)
    .map(event=>({event,end:orderImpact,damage:event.n}))):buzzer?plan.attacks.concat(plan.main.events.filter(e=>e.type==='ball'&&e.source===plan.main.source)
    .map(event=>({event,end:buzzerHit,damage:event.n}))):plan.rhyme?plan.attacks.concat(plan.rhyme):boost?plan.attacks.concat(boost.hits):saved?plan.attacks.concat(saved.map(event=>({event,end:bloomAt,damage:event.n}))):
    lunch?plan.attacks.concat(plan.main.events.filter(e=>e.type==='heal').map(event=>({event,end:bathHit,damage:event.n}))):
    plan.main.peonies?plan.attacks.concat(plan.main.events.filter(e=>e.type==='heal').map(event=>({event,end:bloomAt,damage:event.n}))):
    pecks?plan.attacks.concat(pecks.flatMap(h=>h.impacts)):(bath||cooking)?plan.attacks.concat(plan.main.events.filter(e=>e.type==='heal').map(event=>({event,end:bathHit,damage:event.n}))):
    plan.night||plan.grill||plan.deck?plan.attacks.concat(plan.night??plan.grill??plan.deck):pinch||plan.main.blast?plan.attacks.concat(pinch||plan.main.blast):plan.main.type==='cue'&&plan.main.face===6?plan.attacks.concat(shareImpacts(plan.main.events)):
    weighing?plan.attacks.concat(weighing):sale?plan.attacks.concat(sale):keynote?plan.attacks.concat(voiceHits(plan.main)):
    plan.storm?plan.attacks.concat(plan.storm.map(({event,at})=>({event,end:flatStormEnd*at/stormDuration,damage:event.n}))):
    plan.snap?plan.attacks.concat(plan.snap.hits.map(({event,at})=>({event,end:flatSnapEnd*at/snapDuration,damage:event.n}))):
    plan.whip?plan.attacks.concat(plan.whip.map(({event,at})=>({event,end:flatWhipEnd*at,damage:event.n}))):plan.attacks
  const signalHits=signal||borrow?plan.main.events.filter(e=>e.type==='bolt'&&e.source===plan.main.source)
    .map(event=>({event,end:borrow?powerHit:signalHit,damage:event.n})):[]
  const shadowHits=shadows?shadowPair(plan.main.events,plan.main.source,plan.main.partnerUid)
    .filter(role=>role.hit).map(role=>({event:role.hit,end:shadowPose(role,0).contact,damage:role.hit.n})):[]
  const pearDamage=trap?.hits??(pear?.hit?[{event:pear.hit,end:pearHit,damage:pear.hit.n}]:[])
  if(upper?.hit)pearDamage.push({event:upper.hit,end:upperAt,damage:upper.hit.n})
  if(plan.main.fistPair)for(const h of plan.main.fistPair){
    if(h.event)pearDamage.push({event:h.event,end:h.end,damage:h.event.n})
    pearDamage.push(...h.heals)
  }
  if(plan.main.pearCheer)for(const {heal} of plan.main.pearCheer)
    if(heal)pearDamage.push({event:heal,end:pearHit,damage:heal.n})
  if(!plan.still)for(const track of vitalTracks(f,impacts.concat(pearDamage,shadowHits,signalHits,clockCast?.balls??[],plan.main.barrage??[],rain?.hits??[],plan.main.roast?.hits??[],jets??[]))){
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
  const rocketHits=plan.attacks.filter(p=>['buckle','piston'].includes(p.weapon?.shape)&&!p.bounce&&p.damage>0)
    .map(p=>[p,arena.querySelector('[data-pos="'+p.to+'"] .token .face')])
  const pearHits=plan.attacks.filter(p=>p.weapon?.shape==='pear'&&!p.bounce&&p.damage>0)
    .map(p=>[p,arena.querySelector('[data-pos="'+p.to+'"] .token .face')])
  const airborne=upper?.hit&&stand(upper.hit.to)?.querySelector('.face')
  const bitten=pecks?.map(h=>arena.querySelector('[data-pos="'+h.event.to+'"] .token .face'))
  return t=>{
    if(alien)alien.style.visibility=ship.farmImage.naturalWidth&&t>0&&t<1?'hidden':''
    for(const pod of pods){
      const u=Math.min(1,Math.max(0,(t-.71)/.29))
      pod.style.visibility=t<.71?'hidden':''
      pod.style.transform=t<1?'translateY('+(-110*(1-u))+'%)':''
    }
    if(core){
      core.overArt??=buckleArt(core.overImage)
      if(pilot)pilot.style.visibility=core.overArt&&t<.48?'hidden':''
    }
    if(popActors){
      const hide=t>0&&t<1&&popActors.every(p=>p.image.naturalWidth&&p.el)
      for(const {el} of popActors)if(el)el.style.visibility=hide?'hidden':''
      points[plan.main.origin].popHidden=hide
    }
    if(feed){
      const pose=harvest?harvestPose(t):feedPose(t)
      if(farmer){
        farmer.style.translate=t>=1?'':'0 '+(-100*pose.lift)+'%'
        farmer.style.rotate=t>=1?'':(plan.main.side?1:-1)*pose.tilt+'rad'
      }
      for(const {el,end} of hatchlings)if(el){
        el.style.visibility=t<end?'hidden':''
        el.style.translate=t>=end&&t<end+.18?'0 '+(-22*Math.sin(Math.PI*(t-end)/.18))+'%':''
      }
    }
    if(fusion){
      const active=t>0&&t<1&&assembly.every(image=>image.naturalWidth)&&pilots.every(Boolean)
      for(const face of pilots)if(face)face.style.visibility=active?'hidden':''
      points[plan.main.origin].assembly=active?{chicken:assembly[0],mech:assembly[1]}:null
    }
    if(street){
      const mate=points[streetPos]
      mate.streetDone=t>=1
      mate.streetActive=!mate.streetDone&&!!mate.streetImage.naturalWidth
      street.style.visibility=mate.streetActive?'hidden':''
    }
    if(air){
      const {fill,sx,sy}=airPose(t)
      air.style.scale=t>=1?'':(sx+.23*fill)+' '+(sy+.19*fill)
      air.style.translate=t>=1?'':'0 '+((1-sy-.19*fill)*50)+'%'
    }
    if(ballFace){
      const pose=pinchPose(t/gateAt)
      ballFace.style.scale=t>=1?'':pose.sx+' '+pose.sy
      ballFace.style.translate=t>=1?'':'0 '+(-100*pose.lift)+'%'
    }
    if(passShield)passShield.style.visibility=t<passImpact?'hidden':''
    if(rain){
      const p=points[plan.main.origin]
      if(fans&&fanArt.naturalWidth){
        p.cheer??=cheerPrint(fanArt)
        p.cheer.paint(t)
        fans.style.visibility=t<.78?'hidden':''
      }
      if(dancer){
        const {lean,turn}=rainShoulder(t),dir=plan.main.side?-1:1
        dancer.style.transform=t>=1?'':'rotate('+(-lean*dir)+'rad) rotateY('+turn*dir+'rad)'
      }
      for(const el of rainChicks)if(el)el.style.visibility=t<.96?'hidden':''
    }
    if(barrageFace)barrageFace.style.rotate=t>=1?'':-barrageLean(t,plan.main.side)+'rad'
    if(rhymeFace){
      const p=points[plan.main.origin],h=p.printSize||Math.min(p.w,p.h)
      const {lean,sway}=rhymePose(t,plan.rhyme)
      const angle=lean*(plan.main.side?-1:1)+.07*sway
      rhymeFace.style.rotate=t>=1?'':angle+'rad'
      p.rhymeMic={x:p.x+h*(-.14*Math.cos(angle)+.175*Math.sin(angle)),
        y:p.y-h*(.14*Math.sin(angle)+.175*Math.cos(angle))}
    }
    if(guardFace){
      if(!pass.passPaint&&pass.image.naturalWidth){
        pass.passSheet=document.createElement('canvas')
        pass.passSheet.width=400;pass.passSheet.height=424
        pass.passPaint=gatePaint(pass.passSheet.getContext('2d'),pass.image)
      }
      guardFace.style.visibility=pass.passPaint&&t<1?'hidden':''
    }
    if(launchers){
      const art=points[plan.main.origin].boostArt
      if(art)for(const el of launchers)el.style.visibility=t<1&&art.pot.naturalWidth&&art.goose.naturalWidth?'hidden':''
    }
    if(pecker)pecker.style.visibility=goose.peckArt.naturalWidth&&t<1?'hidden':''
    if(pecks)pecks.forEach((h,i)=>{
      if(bitten[i])bitten[i].style.rotate=t<1&&h.event.n?(plan.main.side?-1:1)*peckShake(t-h.end)+'rad':''
    })
    for(const {cell,ice,contact} of stormMarks){
      cell.classList.toggle('frozen',t>=contact)
      ice.style.visibility=t<contact?'hidden':''
    }
    deck?.(t)
    if(paintOrder)paintOrder(t>=1?null:orderPose(orderTime(t,0,orderImpact,1),plan.main.side))
    shadows?.(t)
    if(dancers38){
      const cat=points[plan.main.origin],bat=points[plan.main.partner]
      dancers38.forEach((el,i)=>{
        if(!el)return
        const home=i?bat:cat
        const p=electricSpot(home,i?cat:bat,t,!i,plan.main.side?-1:1,cat.printSize)
        el.style.translate=t>=1?'':(p.x-home.x)+'px '+(p.y-home.y)+'px'
        el.style.rotate=t>=1?'':p.lean+'rad'
        el.style.scale=t>=1?'':'1 '+p.scale
      })
    }
    if(followers)for(const {u,token,el,z} of followers){
      if(!el)continue
      if(u.birth)token.style.visibility=t<u.birth?'hidden':''
      const p=followPose(t,u.lead,plan.main.side?-1:1)
      el.style.translate=t>=1?'':p.dx*z+'px '+(-p.lift*z)+'px'
      el.style.rotate=t>=1?'':p.lean+'rad'
    }
    parting?.(t)
    if(cat){
      const frame=flatCat(plan.main,points,t)
      if(frame){
        const {cuts,p,dir,x,y}=frame
        cat.style.translate=t>=1?'':x+'px '+y+'px'
        cat.style.rotate=t>=1?'':dir*p.lean+'rad'
        cat.style.scale=t>=1?'':'1 '+(1-.14*p.load)
        cat.style.zIndex=t>=1?'':'5'
        const clone=cuts.copy&&stand(f.units.find(u=>u.uid===cuts.copy.target)?.pos??cuts.copy.to)
        if(clone)clone.style.opacity=t>=1?'':String(Math.min(1,Math.max(0,(t-cuts.birth)/.12)))
      }
    }
    if(editor){
      const frame=flatFilm(plan.main,points,t)
      if(frame){
        editor.style.translate=t>=1?'':frame.x+'px '+frame.y+'px'
        editor.style.rotate=t>=1?'':frame.dir*frame.p.lean+'rad'
        editor.style.zIndex=t>=1?'':'5'
      }
    }
    if(shiba){
      const frame=flatDash(plan.main,points,t)
      if(frame){
        const {p,dir,x,y}=frame
        shiba.style.translate=t>=1?'':x+'px '+y+'px'
        shiba.style.rotate=t>=1?'':dir*p.lean+'rad'
        shiba.style.scale=t>=1?'':'1 '+(1-.15*p.load)
        shiba.style.zIndex=t>=1?'':'5'
        if(hair){
          if(t>=1)hair.removeAttribute('transform')
          else hair.setAttribute('transform',`translate(${-dir*36*p.stretch} ${-21*p.stretch-96*p.toss}) rotate(${dir*(18*p.stretch-11*p.toss)} 157 69)`)
        }
      }
    }
    if(weighing){
      const {lift,scan,lean,surprise}=scanner(flatWeighTime(t))
      if(speaker)speaker.style.rotate=t>=1?'':(plan.main.side?-1:1)*lean+'rad'
      if(handset){
        handset.style.translate=t>=1?'':(lift*4)+'% '+((scan*13-11)*lift-5*surprise)+'%'
        handset.style.rotate=t>=1?'':(.46*scan-.24)*lift+'rad'
      }
    }else if(sale){
      const {shake,lift,point,recoil,nod}=pricePose(flatPriceTime(t)),dir=plan.main.side?-1:1
      if(speaker){
        speaker.style.rotate=t>=1?'':dir*(.14*point-.11*shake)+'rad'
        speaker.style.translate=t>=1?'':(shake*5)+'% '+(nod*5)+'%'
      }
      if(handset){
        handset.style.translate=t>=1?'':(-3*lift)+'% '+(-8*lift)+'%'
        handset.style.rotate=t>=1?'':(-.21*lift)+'rad'
      }
      if(tv)tv.style.rotate=t>=1?'':-dir*.12*recoil+'rad'
    }
    if(upper){
      const p=upperPose(t,upper),home=points[plan.main.origin]
      if(redImage){
        home.upperArt??=boutArt(redImage)
        home.printSize=hitter.clientHeight||home.h
        hitter.style.visibility=t<1&&home.upperArt?'hidden':''
      }
      if(upper.hit){
        arena.style.translate=p.shake?'0 '+p.shake*4+'px':''
        if(airborne){
          const dir=Math.sign(points[upper.hit.to].x-home.x)||(plan.main.side?-1:1)
          airborne.style.translate=p.air?dir*14*p.air+'% '+(-100*p.height)+'%':''
          airborne.style.rotate=p.air?dir*p.spin+'rad':''
          airborne.style.scale=p.smash?'1 '+(1-.17*p.smash):''
        }
      }
    }
    if(fistActors)for(const a of fistActors)if(a.face&&a.point){
      a.art??=a.split(a.image)
      a.point.pairArt=t<1&&a.art
      a.point.printSize=a.face.clientHeight||a.point.h
      a.face.style.visibility=a.point.pairArt?'hidden':''
    }
    if(pearImage){
      const point=points[plan.main.origin]
      point.rushArt=t<1&&pearArt(pearImage)
      pearFace.style.visibility=point.rushArt?'hidden':''
    }
    if(wall){
      const {travel,lean,lift,stamp,shock}=boundaryPose(t)
      if(caster){
        caster.style.rotate=t>=1?'':lean*(plan.main.side?-1:1)+'rad'
        caster.style.translate=t>=1?'':'0 '+(-100*lift)+'%'
        caster.style.scale=t>=1?'':'1 '+(1-.10*stamp)
      }
      for(const {card,from,to} of retreats)if(card&&from&&to){
        card.style.translate=travel>=1?'':(from.x-to.x)*(1-travel)+'px '+(from.y-to.y)*(1-travel)+'px'
      }
      for(const face of stunned)if(face)face.style.rotate=shock?.09*shock*Math.sin(t*115)+'rad':''
    }
    if(trap){
      const {slide}=trapPose(trap,t),a=points[trap.start],b=points[trap.end]
      if(chased&&a&&b)chased.style.translate=slide===1?'':(a.x-b.x)*(1-slide)+'px '+(a.y-b.y)*(1-slide)+'px'
      if(gloves){
        const home=points[plan.main.partner]
        home.trapArt=t<1&&pearArt(gloves)
        boxer.style.visibility=home.trapArt?'hidden':''
      }
    }
    if(jets||trap){
      if(kettle){
        const {lean,tilt,lid,heat}=trap?trapPose(trap,t):kettlePose(jets,t)
        kettle.style.rotate=t>=1?'':(tilt??lean*(plan.main.side?-1:1))+'rad'
        kettle.style.filter=t>=1?'':'drop-shadow(0 0 '+heat*6+'px #ff4e1a)'
        const next=lid&&hot.naturalWidth?(lids[lid]??=kettleFrame(hot,lid)):null
        if(next!==activeLid){
          activeLid?.remove()
          activeLid=next
          kettle.style.background=next?'none':original
          if(next){
            next.style.cssText='display:block;width:100%;height:100%;object-fit:contain'
            kettle.append(next)
          }
        }
      }
      if(jets)for(const target of new Set(jets.map(h=>h.event.target))){
        const u=f.units.find(v=>v.uid===target),card=u&&stand(u.pos)
        if(!card)continue
        const steps=jets.filter(h=>!h.crash&&h.event.target===target)
        const i=Math.max(0,steps.findLastIndex(h=>t>=h.end))
        const a=points[steps[i].event.to],b=points[steps[i+1]?.event.to??u.pos],end=points[u.pos]
        if(!a||!b||!end)continue
        const q=Math.min(1,Math.max(0,(t-steps[i].end)/.105)),k=q*q*(3-2*q)
        card.style.translate=t>=1?'':(a.x+(b.x-a.x)*k-end.x)+'px '+(a.y+(b.y-a.y)*k-end.y)+'px'
      }
    }
    if(knockbacks){
      for(const {card,dx,dy,start,end} of pushes){
        const q=Math.max(0,Math.min(1,(t-start)/(end-start)))
        const back=1-q*q*(3-2*q)
        card.style.translate=t>=end?'':dx*back+'px '+(dy*back-9*Math.sin(Math.PI*q))+'px'
      }
    }else if(giveaway){
      const {lean,lift,look,reach,launch}=bandPose(flatBandTime(t)),dir=plan.main.side?-1:1
      if(speaker){
        speaker.style.rotate=t>=1?'':-dir*lean+'rad'
        speaker.style.translate=t>=1?'':'0 '+(look*5-launch*4)+'%'
      }
      if(handset){
        handset.style.translate=t>=1?'':(-4*lift)+'% '+(-13*lift)+'%'
        handset.style.rotate=t>=1?'':(-.21*lift+.14*look)+'rad'
      }
      for(const face of waiting){
        face.style.rotate=t>=1?'':-dir*.16*reach+'rad'
        face.style.translate=t>=1?'':-dir*8*reach+'% 0'
      }
    }else if(speaker){
      const {lean,nod,lift,wrist}=voicePose(flatVoiceTime(t))
      speaker.style.rotate=t>=1?'':(plan.main.side?1:-1)*lean+'rad'
      speaker.style.translate=t>=1?'':'0 '+nod*4+'%'
      if(handset){
        handset.style.translate=t>=1?'':(-3*lift)+'% '+(-10*lift)+'%'
        handset.style.rotate=t>=1?'':(-.11*lift-wrist*.4)+'rad'
      }
    }
    for(const {el,role} of looping){
      el.style.rotate=t>=1?'':(plan.main.side?1:-1)*loopPose(t,role)+'rad'
    }
    if(tape.length){
      const {lean,stretch}=tapePose(tapeTime(t),plan.main.side?-1:1)
      for(const el of tape){
        el.style.rotate=t>=1?'':-lean+'rad'
        el.style.scale=t>=1?'':'1 '+stretch
      }
    }
    if(pitch){
      const {lean,tilt,stretch}=pitchPose(pitchTime(t,0,.61,1)),dir=plan.main.side?-1:1
      if(voice)voice.style.rotate=t>=1?'':-dir*lean+'rad'
      if(dubbed){
        dubbed.style.rotate=t>=1?'':dir*tilt+'rad'
        dubbed.style.scale=t>=1?'':'1 '+(1+stretch)
      }
    }
    if(ruling){
      parents.forEach((el,i)=>{
        if(!el)return
        const {lean,lift}=rulingPose(t,!i)
        el.style.rotate=t>=1?'':(plan.main.side?1:-1)*lean+'rad'
        el.style.translate=t>=1?'':'0 '+(-100*lift)+'%'
      })
      chicks.forEach((el,i)=>{
        if(!el)return
        const {size,lift,press}=mechPose(t)
        el.style.visibility=t<hatchBeat?'hidden':''
        el.style.scale=t>=1||i?'':size+' '+size*(1-.15*press)
        el.style.translate=t>=1||i?'':'0 '+(-100*lift)+'%'
      })
    }
    if(rice)rice.setAttribute('visibility',serving(t)?'hidden':'visible')
    if(boxMeal)boxMeal.style.clipPath=serving(t)?"path('"+riceCut+"')":fullMeal
    for(const ward of eggWards)ward.style.visibility=t<bathHit?'hidden':''
    if(newWard)newWard.style.visibility=t<bathHit?'hidden':''
    if(referee)referee.style.rotate=t>=1?'':(plan.main.side?1:-1)*verdictPose(t).lean+'rad'
    if(bout){
      const time=t*boutLength,dir=plan.main.side?-1:1
      const pos=points[plan.main.partner]
      if(fighter&&fightImage.complete&&fightImage.naturalWidth){
        pos.boxingArt??=boutArt(fightImage)
        fighter.style.visibility=t>0&&t<1&&pos.boxingArt?'hidden':''
      }
      if(coach)coach.style.rotate=t<1?dir*.15*boutPose(time,plan.main.boxing).shout+'rad':''
      for(const face of ringside)if(face)face.style.rotate=face.style.translate=''
      for(const [i,h] of plan.main.boxing.entries()){
        const face=ringside[i],age=(time-h.at)/.203
        if(!face||age<0||age>=1||!h.event.n)continue
        const recoil=Math.sin(Math.PI*age)
        face.style.rotate=dir*[.14,.34,.21][i]*recoil+'rad'
        if(i===2)face.style.translate='0 '+(-32*recoil)+'%'
      }
    }
    if(monarch){
      throne.clockActive=t<1&&!!throne.clockPrint.naturalWidth
      monarch.style.visibility=throne.clockActive?'hidden':''
      if(throne.clockActive)descentPrint(throne.clockSheet.getContext('2d'),throne.clockPrint,plan.main.side?-1:1,t)
    }
    for(const {el,end} of frozen)if(el)el.style.filter=t>=end&&t<1?'grayscale(1) brightness(1.4)':''
    if(gridFace){
      if(gridOwner.gridImage.naturalWidth)gridOwner.gridArt??=gridPrint(gridOwner.gridImage)
      gridFace.style.visibility=gridOwner.gridArt&&t<1?'hidden':''
    }
    if(batteryFace)batteryFace.style.rotate=t<1?(plan.main.side?-1:1)*powerPose(t).lean+'rad':''
    for(const face of receivers)face.style.filter=t>=signalHit&&t<1?'grayscale(1)':''
    if(sage)sage.style.rotate=t<1?(.09*sandLift(t))+'rad':''
    if(player)orbiter.style.visibility=t<1&&player.sandPrint.naturalWidth?'hidden':''
    if(restored)restored.style.clipPath=t<.85?'inset('+100*(1-sandReveal(t))+'% 0 0 0)':''
    if(ramSinger)ramSinger.style.rotate=t<1?(plan.main.side?1:-1)*heavenPose(t).lean+'rad':''
    if(slate)slate(t)
    if(clapNG){
      clapNG(t)
      if(t<1)directorSlate.style.rotate=ngPose(t).lean+'rad'
    }
    if(returning){
      returning.style.visibility=t<bloomAt?'hidden':''
      returning.style.scale=t>=bloomAt&&t<.84?String(.09+.91*Math.min(1,(t-bloomAt)/.17)):''
    }
    if(guest){
      const {lift,press,tilt}=returnPose(t),p=points[revived.to]
      guest.style.visibility=t<returnBeat?'hidden':''
      guest.style.translate=t<1?'0 '+(-lift*Math.min(p.w,p.h))+'px':''
      guest.style.scale=t<1?(1+.082*press)+' '+(1-.18*press):''
      guest.style.rotate=t<1?-tilt+'rad':''
    }
    if(mailActor&&bellActor){
      const {lean,shake,bump,reach,lift}=postponePose(t)
      const dir=Math.sign(points[plan.main.partner].x-points[plan.main.origin].x)||(plan.main.side?-1:1)
      mailActor.style.rotate=t<1?-dir*lean+'rad':''
      bellActor.style.rotate=t<1?(-.095*shake+.16*dir*bump)+'rad':''
      if(letter){
        letter.style.visibility=reach?'hidden':''
        letter.setAttribute('transform',`rotate(${-17-15*lift} 275 120)`)
      }
    }
    if(alarm){
      const {lean,nod}=sleepyPose(t)
      alarm.style.rotate=t<1?(plan.main.side?lean:-lean)+'rad':''
      alarm.style.translate=t<1?'0 '+nod*12+'%':''
    }
    if(director){
      const {pitch,lean}=capPose(t)
      director.style.rotate=t<1?(plan.main.side?lean:-lean)+'rad':''
      director.style.translate=t<1?'0 '+pitch*21+'%':''
    }
    if(meadow){
      const {lean,lift}=meadowPose(t)
      meadow.style.rotate=t<1?(plan.main.side?lean:-lean)+'rad':''
      meadow.style.translate=t<1?'0 '+(-lift*100)+'%':''
    }
    for(const {el,role,dir} of choir)el.style.rotate=t>=1?'':-dir*stereoPose(t,role).lean+'rad'
    if(listener){
      const dir=Math.sign(points[plan.main.partner].x-points[plan.main.origin].x)||(plan.main.side?-1:1)
      listener.style.rotate=t>=1?'':-dir*ripeLean(ripeTime(t),true)+'rad'
    }
    if(seller){
      const on=sellerImage.complete&&sellerImage.naturalWidth&&t<1
      points[sellerPos].seller=on?sellerImage:null
      seller.style.opacity=on?'0':''
    }
    if(soloist){
      const age=t*1.27
      if(!paintSolo&&soloImage.complete&&soloImage.naturalWidth)paintSolo=(encore||triple?encorePaint:concertPaint)(soloSheet.getContext('2d'),soloImage,points[plan.main.origin].singerStar)
      const on=paintSolo&&t<1
      if(on)paintSolo(age,triple)
      if(partnerFace){
        const snap=Math.sin(Math.PI*Math.min(1,age/.21))
        const toss=Math.sin(Math.PI*Math.max(0,Math.min(1,(age-.39)/.295)))
        partnerFace.style.rotate=t<1?(-9*snap+14*toss)+'deg':''
        partnerFace.style.translate=t<1?'0 '+(-10*snap-8*toss)+'%':''
      }
      points[plan.main.origin].solo=on?soloSheet:null
      soloist.style.opacity=on?'0':''
      for(const {el,at,dir} of audience){
        const r=(age-at)/.145
        el.style.rotate=r>0&&r<1?dir*.24*Math.sin(Math.PI*r)+'rad':''
      }
    }
    if(corn){
      const phase=Math.min(1,t*1.27/.38)
      corn.style.rotate=phase<1?11*Math.sin(6*Math.PI*phase)*Math.sin(Math.PI*phase)+'deg':''
      corn.style.translate=phase<1?'0 '+(-10*Math.sin(Math.PI*phase))+'%':''
    }
    for(const part of royal){
      const {image,p,el,face,chick}=part,age=penalty?(chick?t*1.27-.85:Math.max(0,(t*1.27-.375)*1.42)):t*1.27-(chick?(popcorn?.58:.73):0)
      if(!part.paint&&image.complete&&image.naturalWidth){
        const src=document.createElement('canvas')
        src.width=src.height=627
        const pen=src.getContext('2d')
        pen.drawImage(image,0,0,627,627)
        if(!chick&&!(p.royalStar>1)){pen.globalCompositeOperation='destination-out';clearEgg(pen,src)}
        part.sheet=document.createElement('canvas')
        part.sheet.width=part.sheet.height=800
        part.paint=(chick?chickPaint:emperorPaint)(part.sheet.getContext('2d'),src,p.royalStar)
      }
      if(chick)el.style.visibility=age<0?'hidden':''
      const active=t<1&&age>=0&&part.paint&&(!chick||age<.31)
      if(active)part.paint(age)
      p.royal=active?part.sheet:null
      face.style.visibility=active?'hidden':''
      if(penalty||popcorn)el.style.opacity=active?'0':''
    }
    if(singer){
      const beat=Math.sin(Math.PI*Math.min(1,t*6))
      singer.style.transform=t>=1?'':'translateY('+-10*beat+'%) rotate('+-7*beat+'deg)'
    }
    if(thrower){
      const {load,toss}=bombPose(bombTime({start:0,impact:.61,finish:1},t))
      thrower.style.transform=t>=1?'':'translateY('+(-9*toss)+'%) rotate('+((plan.main.side?-1:1)*(10*toss-7*load))+'deg) scaleY('+(1-.13*load)+')'
    }
    for(const {el,from,to,start,duration} of brood){
      const u=Math.min(1,Math.max(0,(t*duration-start)/(bomb?.26:.28)))
      const x=(from.x-to.x)*(1-u),y=(from.y-to.y-to.h*.55)*(1-u)-to.h*.5*Math.sin(Math.PI*u)
      el.style.transform=u===1?'':'translate('+x+'px,'+y+'px) scale('+u+') rotate('+(10*Math.sin(10*Math.PI*u))+'deg)'
    }
    for(const [i,el] of shaken.entries()){
      if(!el)continue
      const pulse=(a,b)=>Math.sin(Math.PI*Math.max(0,Math.min(1,(t-a)/(b-a))))
      const dir=plan.main.side?-1:1
      el.style.transform=t>=1?'':i?'translateY('+-38*pulse(.65,.96)+'%)':
        'translateX('+dir*29*pulse(.51,.83)+'%) rotate('+dir*(10*pulse(.18,.34)-10*pulse(.34,.5)+16*pulse(.51,.83))+'deg)'
    }
    for(const [img,{a,paths}] of shooters){
      if(!a.body&&img.complete&&img.naturalWidth){
        const c=document.createElement('canvas')
        c.width=470;c.height=564
        c.getContext('2d').drawImage(img,0,0,c.width,c.height)
        cutArms(c,Number(img.dataset.tier))
        a.body=c
        a.shotSize=img.clientHeight*.84||a.h
      }
      a.shooting=a.body&&t<1&&paths.some(p=>t>=p.start&&t<=p.finish)
      img.style.visibility=a.shooting?'hidden':''
    }
    function prepareHorse(b){
      const art=horseImage(b.horseStar??1)
      if(!b.paint&&art.complete&&art.naturalWidth){
        const source=document.createElement('canvas')
        source.width=source.height=627
        const pen=source.getContext('2d')
        pen.drawImage(art,0,0,627,627);pen.globalCompositeOperation='destination-out'
        if(!(b.horseStar>1))horsePrint(pen,source)
        b.paper=document.createElement('canvas')
        b.paper.width=b.paper.height=800
        b.paint=horsePaint(b.paper.getContext('2d'),source,b.horseStar)
      }
    }
    for(const [el,{a,paths}] of geese){
      a.elbowing=a.goose.naturalWidth&&t<1&&paths.some(p=>t>=p.start&&t<=p.finish)
      el.style.visibility=a.elbowing?'hidden':''
    }
    for(const [el,{a,image,paths,background}] of springs){
      const gate=paths[0]?.weapon.shape==='halberd',boots=paths[0]?.weapon.shape==='weight'
      if(!a.springPaint&&image.complete&&image.naturalWidth){
        a.springSheet=document.createElement('canvas')
        a.springSheet.width=boots?412:gate?400:317;a.springSheet.height=boots?439:gate?424:430
        a.springSheet.style.cssText='width:100%;height:100%;object-fit:contain;display:block'
        a.springPaint=(boots?bootPaint:gate?gatePaint:springPaint)(a.springSheet.getContext('2d'),image)
      }
      const bathing=(spa||cooking)&&a===points[capyPos]
      a.springActive=a.springPaint&&t<1&&(bathing&&!gate||paths.some(p=>t>=p.start&&t<(gate?p.finish:p.end)))
      if(boots&&a.springActive){
        const p=paths.find(p=>t>=p.start&&t<p.end)
        const tuck=p?bootTuck((t-p.start)/(p.end-p.start)):0
        a.springActive=tuck>0
        if(tuck)a.springPaint(0,tuck)
      }
      if(bathing&&!gate&&a.springActive)a.springPaint(plan.main.side?-1:1,cooking?cookPose(t):spaPose(t))
      if(a.springActive&&!a.springSheet.parentNode){
        el.style.backgroundImage='none'
        el.append(a.springSheet)
      }else if(!a.springActive&&a.springSheet?.parentNode){
        a.springSheet.remove()
        el.style.backgroundImage=background
      }
    }
    for(const [el,{a,paths}] of boxers){
      prepareHorse(a)
      a.punching=a.paint&&t<1&&paths.some(p=>t>=p.start&&t<=p.finish)
      el.style.visibility=a.punching?'hidden':''
    }
    if(voiceMate){
      const lean=snapPose(t*snapDuration/flatSnapEnd,plan.snap)
      voiceMate.style.rotate=t>=flatSnapEnd?'':(plan.main.side?lean:-lean)+'rad'
    }
    function preparePanda(a){
      if(!a.teacherPaint&&panda?.complete&&panda.naturalWidth){
        a.teacherSheet=document.createElement('canvas')
        a.teacherSheet.width=a.teacherSheet.height=800
        a.teacherPaint=teacherPaint(a.teacherSheet.getContext('2d'),panda)
      }
    }
    for(const [el,{a,paths}] of palms){
      preparePanda(a)
      a.palming=!!a.teacherPaint&&t<1&&paths.some(p=>t>=p.start&&t<p.finish)
      el.style.visibility=a.palming?'hidden':''
    }
    if(teacher){
      const a=points[plan.main.origin]
      preparePanda(a)
      a.teaching=!!a.teacherPaint&&t<(plan.main.ward||spa?1:flatStormEnd)
      teacher.style.visibility=a.teaching?'hidden':''
    }
    if(master){
      const a=points[horsePos]
      prepareHorse(a)
      a.horseActive=!!a.paint&&t<(plan.storm?flatStormEnd:plan.snap?flatSnapEnd:plan.guard?guardEnd:flatWhipEnd)
      master.style.visibility=a.horseActive?'hidden':''
    }
    if(horse){
      const b=points[plan.main.partner]
      prepareHorse(b)
      horse.style.visibility=b.paint&&t<1&&points[plan.main.origin].shooting?'hidden':''
    }
    for(const [face,paths] of interference){
      const p=paths.find(p=>t>=p.end&&t<p.finish)
      const r=p?(t-p.end)/(p.finish-p.end):1
      const d=p?face.clientHeight*.048*(1-r):0
      face.style.translate=d?d*Math.cos(14*r)+'px':''
      face.style.filter=d?'drop-shadow('+d+'px 0 #ff264d99) drop-shadow('+-d+'px 0 #187bff99)':''
    }
    for(const [p,face] of rocketHits)if(face){
      const r=(t-p.end)/(p.finish-p.end),dir=Math.sign(points[p.to].x-points[p.from].x)||(p.side?-1:1)
      if(p.weapon.shape==='piston'){
        face.style.rotate=r>0&&r<1?dir*.36*rocketRam(1,r).kick+'rad':''
      }else face.style.rotate=r>.14&&r<.95?dir*.43*Math.sin(Math.PI*(r-.14)/.81)+'rad':''
    }
    for(const [p,face] of pearHits)if(face){
      const r=(t-p.end)/(p.finish-p.end)
      face.style.scale=r>0&&r<.62?'1 '+(1-.12*Math.sin(Math.PI*r/.62)):''
    }
    for(const [el,{a,meal,paths}] of performers){
      const p=paths.find(p=>t>=p.start&&t<p.finish&&t<1)
      const swing=p?.weapon.shot==='vinyl'&&t<p.end
      if(a.chickImage?.naturalWidth){
        if(!a.peckPaint){
          a.peckSheet=document.createElement('canvas')
          a.peckSheet.width=a.peckSheet.height=400
          a.peckPaint=chickPaint(a.peckSheet.getContext('2d'),a.chickImage)
        }
        el.style.visibility=p?'hidden':''
      }
      a.kettle?.(p?(t-p.start)/(p.end-p.start):1)
      a.clapper?.(p?(t-p.start)/(p.end-p.start):1)
      a.baton?.(swing?{lean:0,nod:0,turn:recordSwing((t-p.start)/(p.end-p.start))}:null)
      if(a.skewerImage?.naturalWidth){
        a.skewerArt??=cutSkewer(a.skewerImage)
        el.style.visibility=p?'hidden':''
      }
      if(a.producerImage){
        a.producerArt??=producerPrint(a.producerImage)
        el.style.visibility=p&&a.producerArt?'hidden':''
      }
      if(a.ironImage){
        a.ironArt??=ironArt(a.ironImage)
        el.style.visibility=p&&a.ironArt?'hidden':''
      }
      if(a.pearImage){
        a.pearArt=p&&pearArt(a.pearImage)
        el.style.visibility=a.pearArt?'hidden':''
      }
      if(a.drillImage?.naturalWidth){
        if(!a.drillPaint){
          const sheet=a.drillSheet=document.createElement('canvas')
          sheet.width=332;sheet.height=427
          a.drillPaint=drillPaint(sheet.getContext('2d'),a.drillImage)
        }
        el.style.visibility=p?'hidden':''
      }
      if(a.mechImage){
        a.buckleArt??=buckleArt(a.mechImage)
        el.style.visibility=p&&a.buckleArt?'hidden':''
      }
      if(a.boxImage){
        a.hookArt??=boutArt(a.boxImage)
        el.style.visibility=p&&a.hookArt?'hidden':''
      }
      if(a.passImage){
        a.passing=!!p&&!!a.passImage.naturalWidth
        el.style.visibility=a.passing?'hidden':''
      }
      if(!p){
        el.style.transform='';a.source=null
        meal?.removeAttribute('visibility')
        continue
      }
      const q=Math.min(1,(t-p.start)/(p.end-p.start)),rest=Math.max(0,(t-p.end)/(p.finish-p.end))
      const [reach,lift,lean,turn,squeeze]=gesture(p.weapon.shape,q,rest)
      const dir=Math.sign(points[p.to].x-a.x)||(p.side?-1:1)
      const pivot=p.weapon.shot==='pip'||p.weapon.shot==='shell'?.5:0
      const x=a.printSize*(reach+pivot*Math.sin(lean))*dir,y=a.printSize*(pivot*(1-Math.cos(lean))-lift)
      el.style.transform=`translate(${x}px,${y}px) rotate(${lean*dir}rad) rotateY(${turn*dir}rad)`
      if(p.weapon.shape==='feather')el.style.transform+=' scaleY('+(1-.085*squeeze)+')'
        if(['sickle','weight','beak'].includes(p.weapon.shape))el.style.transform+=' scaleY('+(1-.13*squeeze)+')'
      if(p.weapon.shape==='pump'){
        el.style.transform+=' scale('+(1+.043*squeeze)+','+(1-.091*squeeze)+')'
      }
      const [ox,oy]=p.weapon.origin,angle=lean*dir
      a.source={x:a.x+x+a.printSize*(ox*(Math.cos(angle)*Math.cos(turn)-1)-(.5-oy)*Math.sin(angle)),
        y:a.y+y+a.printSize*(ox*Math.sin(angle)*Math.cos(turn)+(.5-oy)*(Math.cos(angle)-1))}
      meal?.setAttribute('visibility',rest<.67?'hidden':'visible')
    }
    for(const [face,{paths,sleeves}] of dancers){
      const p=paths.find(a=>t>=a.start&&t<a.end&&t<1)
      const solo=face===lead&&t<1
      const {angle,turn=0,bow=0}=solo?(saved?keepPose(t):courtDance(t)):sleeveDance(p?(t-p.start)/(p.end-p.start):0)
      face.style.transform=solo?`rotateX(${bow}rad) rotateY(${(plan.main.side?-1:1)*360*turn}deg)`:p?`rotateY(${(p.side?-1:1)*360*turn}deg)`:''
      sleeves.forEach((el,i)=>solo||p?el.setAttribute('transform',`rotate(${(i?-1:1)*angle*180/Math.PI} 139 205)`):el.removeAttribute('transform'))
    }
    for(const [card,{paths,pods,hands,scale}] of wings){
      const p=paths.find(a=>t>=a.start&&t<a.finish&&t<1)
      card.style.zIndex=p?'5':''
      const q=p?Math.min(1,(t-p.start)/(p.end-p.start)):0
      const rest=p?Math.max(0,(t-p.end)/(p.finish-p.end)):0
      if(paths[0].weapon.shape==='piston'){
        const {guard,spread,lean,load,travel,lift}=rocketRam(q,rest,p?.kind==='miss')
        const a=p&&points[p.from],b=p&&points[p.to]
        const dir=p?(Math.sign(b.x-a.x)||(p.side?-1:1)):1
        const face=card.querySelector('.winged')
        if(face){
          face.style.translate=p?((b.x-a.x)*travel)+'px '+((b.y-a.y)*travel-lift*scale*426)+'px':''
          face.style.rotate=p?(-dir*lean)+'rad':''
          face.style.scale=p?'1 '+(1-.13*load):''
        }
        hands.forEach((hand,i)=>{
          const s=i?1:-1,{x,y}=mechFists[i],pod=wingPods[i]
          const u=x+guard*dir*(s===dir?20:5),v=y-guard*(s===dir?34:24)
          pods[i].setAttribute('transform','translate('+(-dir*guard*(s===dir?200:5))+' '+(-guard*(s===dir?51:-15))+') rotate('+dir*spread*(s===dir?88:47)+' '+pod.x+' '+pod.y+')')
          hand.setAttribute('transform','translate('+u+' '+v+') rotate('+(-dir*guard*70)+') scale('+(1+.41*guard)+') translate('+-x+' '+-y+')')
        })
        continue
      }
      const {load,reach,heavy,flutter,lean}=mechCombo(q,rest)
      const a=p&&points[p.from],b=p&&points[p.to]
      card.style.rotate=p?(-lean*Math.sign(b.x-a.x))+'rad':''
      hands.forEach((hand,i)=>{
        const {x,y}=mechFists[i],s=i?1:-1,k=reach[i],pod=wingPods[i]
        pods[i].setAttribute('transform','rotate('+s*7*flutter+' '+pod.x+' '+pod.y+')')
        let u=x+s*14*load,v=y-15*load
        if(k&&scale){
          u+=(192+(b.x-a.x)/scale-u)*k*(.88+.12*heavy)
          v+=(213+(b.y-a.y)/scale+(p.kind==='miss'?-245:s*16)-v)*k*(.88+.12*heavy)
        }
        const d=k>.015?'M'+x+' 217 L'+u+' '+v:''
        for(const rail of hand.parentNode.querySelectorAll('path'))rail.setAttribute('d',d)
        const angle=k*Math.atan2(x-u,v-217)*180/Math.PI
        hand.setAttribute('transform','translate('+u+' '+v+') rotate('+angle+') scale('+(1+.25*k+.24*heavy*k)+') translate('+-x+' '+-y+')')
      })
    }
    if(launcher){
      const {grip,angle,recoil}=salvoPose(salvoTime({start:0,impact:.61,finish:1},t))
      launcher.querySelectorAll('[data-wing]').forEach((wing,i)=>{
        const {x,y}=wingPods[i],s=i?1:-1
        wing.setAttribute('transform','rotate('+s*angle*180/Math.PI+' '+x+' '+y+')')
      })
      launcher.querySelectorAll('[data-fist]').forEach((hand,i)=>{
        const {x,y}=mechFists[i]
        hand.setAttribute('transform','translate(0 '+(-22*grip+9*recoil)+') rotate('+((i?-24:24)*grip)+' '+x+' '+y+')')
      })
    }
    for(const [wig,{paths,scale}] of wigs){
      const p=paths.find(a=>t>=a.start&&t<a.finish&&t<1)
      const token=wig.closest('.token')
      token.style.zIndex=p?'5':''
      if(!p){wig.removeAttribute('transform');token.style.rotate='';continue}
      const q=Math.min(1,(t-p.start)/(p.end-p.start)),rest=Math.max(0,(t-p.end)/(p.finish-p.end))
      const {travel:u,turn,lean,arc,press}=wigPose(q,rest,p.kind==='miss')
      const a=points[p.from],b=points[p.to],dir=a.x>b.x?-1:1
      token.style.rotate=dir*lean*(1-u)+'rad'
      const x=(b.x-a.x)*scale*u,y=((b.y-a.y)*scale-40)*u-420*arc
      wig.setAttribute('transform',`translate(${157+x} ${69+y}) rotate(${turn*360*dir}) scale(${1+.1*press} ${1-.17*press}) translate(-157 -69)`)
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
    for(const [face,{pos,paths}] of vocals){
      const p=paths.find(p=>t<1&&t>=p.start&&t<p.finish&&(pos===p.from||t>=p.end&&p.kind!=='miss'&&!p.blocked))
      if(!p){face.style.rotate=face.style.translate='';continue}
      const q=Math.min(1,(t-p.start)/(p.end-p.start)),r=Math.max(0,(t-p.end)/(p.finish-p.end))
      const {lean,reach=0,lift=0}=p.weapon.shot==='mail'?letterPose(q,r):p.weapon.shape==='phone'?phonePose(q,r):(p.weapon.shape==='bottle'?bottlePose:p.weapon.shape==='ram'?ramPose:vocalPose)(q,r),dir=Math.sign(points[p.to].x-points[p.from].x)||1
      if(p.weapon.shape==='weight'){
        face.style.rotate=.15*Math.sin(23*r)*(1-r)**2+'rad'
        face.style.translate=''
        continue
      }
      if(p.weapon.shape==='orbit'){
        face.style.rotate=dir*.39*Math.sin(Math.PI*Math.max(0,(r-.13)/.87))+'rad'
        face.style.translate=''
        continue
      }
      face.style.rotate=dir*(pos===p.from?-lean:p.weapon.shape==='ram'?.17*Math.sin(14*r)*(1-r):.22*Math.sin(Math.PI*r))+'rad'
      face.style.translate=pos===p.from?dir*reach*100+'% '+(-lift*100)+'%':''
    }
    for(const [card,paths] of heads){
      const a=paths.find(p=>t>=p.start&&t<p.finish&&t<1)
      if(!a){
        card.style.translate=card.style.rotate=card.style.scale=card.style.filter=''
        continue
      }
      const q=Math.min(1,(t-a.start)/(a.end-a.start)),r=Math.max(0,(t-a.end)/(a.finish-a.end))
      const load=Math.sin(Math.PI*Math.min(1,q/.8))
      const rush=Math.max(0,(q-.44)/.56)**2*(1-Math.min(1,r/.68))**2
      const spring=Math.sin(Math.PI*r)
      const dx=a.to%8-a.from%8,dy=Math.floor(a.to/8)-Math.floor(a.from/8)
      const shift=55*rush-9*load-7*spring
      card.style.filter=load>0?'drop-shadow(0 -3px 5px rgba(255,212,78,'+load+'))':''
      card.style.translate=dx*shift+'% '+(dy*shift+6*load-5*spring)+'%'
      card.style.rotate=dx*(.28*load+.79*rush-shellSway(r))+'rad'
      card.style.scale='1 '+(1-.14*load)
    }
    for(const {item,mail,path,start,end} of held){
      item.style.visibility=t<1&&t>start&&t<end?'hidden':''
      if(mail){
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
    for(const {el,p,at,angle} of arrivals){
      const age=t*1.27-at,drop=descent(age,angle),z=Math.min(p.w,p.h)
      el.style.visibility=drop.shown?'':'hidden'
      el.style.translate=age<0?drop.drift*z+'px '+(-drop.lift*z)+'px':''
      el.style.scale=age<0?String(drop.size):''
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

export function playEffects(f,ms,mute,{arena=document.querySelector('#arena'),canvas=document.querySelector('#fx'),detail='focus',hold=false,elapsed,guardMembers,previousFight}={}){
  clearEffects()
  if(!arena||!canvas||!f?.fx?.length||document.hidden)return
  const grid=geometry(arena)
  if(!grid)return
  const {r,points}=grid
  const plan=effectPlan(f,detail,ms,detail!=='full'&&reduced.matches,guardMembers)
  const sleeping=sleepCarry(previousFight,f)
  if(plan.main?.fistPair&&previousFight)for(const h of plan.main.fistPair){
    const u=previousFight.units.find(v=>v.uid===h.uid)
    if(u)h.power=1-u.hp/u.max
  }
  if(plan.main?.pearCheer&&previousFight)for(const v of plan.main.pearCheer)
    v.stunned=previousFight.units.some(u=>u.uid===v.uid&&u.stun>0)
  if(plan.main?.boundary&&previousFight)plan.main.boundary.starts=new Map(previousFight.units.map(u=>[u.uid,u.pos]))
  plan.sleepPreview=!!elapsed
  const {main}=plan
  if(!main)return
  const layer=canvas.id==='fx'?null:canvas.parentElement
  const origin=layer?.getBoundingClientRect()
  const d=main.pecks||main.boost?2:Math.min(devicePixelRatio||1,2)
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
  if(main.type==='duet'&&main.face===1&&main.mate===9)sound('whistle',mute)
  if(!main.band&&main.title!=='左右声道'&&(main.type!=='hit'||ms>280))sound(main.type,mute,accent(f.fx),ms)
  const start=performance.now()
  const duration=Math.max(80,ms*.96)
  let last=-1
  const draw=now=>{
    if(active!==target)return
    if(!canvas.isConnected||!arena.isConnected||document.hidden){clearEffects();return}
    const t=(elapsed?elapsed(now):Math.max(0,now-start))/duration
    if(t>=1&&!hold){clearEffects();return}
    const done=plan.still||hold&&t>=.81
    ctx.setTransform(1,0,0,1,0,0)
    ctx.clearRect(0,0,w,h)
    ctx.setTransform(d,0,0,d,0,0)
    if(!done&&!mute){
      if(main.gateBall)for(const [u,key] of gateSounds){
        if(last<u*gateAt&&t>=u*gateAt)sound(key,false)
      }
      if(main.passMax)for(const [u,key] of passSounds){
        if(last<u*passImpact&&t>=u*passImpact)sound(key,false)
      }
      if(main.type==='duet'&&main.face===8&&main.mate===32){
        const count=takes(main.events,main.source).length
        for(let i=0;i<count;i++){
          if(last<cuts[i]&&t>=cuts[i])sound('slateSnap',false)
          if(last<contacts[i]&&t>=contacts[i])sound(i?'duang':'palmClap',false)
        }
        if(count===2&&last<.469&&t>=.469)sound('tapeBack',false)
      }
      if(main.type==='duet'&&main.face===8&&main.mate===16&&last<reveal&&t>=reveal)sound('duang',false)
      if(main.type==='duet'&&main.face===8&&main.mate===12&&last<palmContact&&t>=palmContact)sound('palmClap',false)
      if(main.blast){
        if(last<snapAt&&t>=snapAt)sound('fingerSnap',false)
        for(const h of main.blast)if(last<h.end&&t>=h.end)sound(h.crash?'stuntCrash':'stuntPop',false)
      }
      if(main.weigh){
        const q=flatWeighTime(t),prev=flatWeighTime(last)
        if(prev<.486&&q>=.486)sound('coin',false)
        if(prev<slapAt&&q>=slapAt)sound('melonThud',false)
        const crash=main.weigh.find(h=>h.crash)
        if(crash&&last<crash.end&&t>=crash.end)sound('crackMelon',false)
      }
      if(main.band)for(const beat of bandPings){
        if(flatBandTime(last)<beat&&flatBandTime(t)>=beat)sound('bandPing',false)
      }
      if(main.face===2&&main.mate===21&&last<.485/1.27&&t>=.485/1.27)sound('coin',false)
      if(main.ruling)for(const [q,key] of rulingCues){
        if((q<hatchBeat||main.ruling.length)&&last<q&&t>=q)sound(key,false)
      }
      if(main.verdict&&last<whistleAt&&t>=whistleAt)sound('refereeWhistle',false)
      if(main.upper?.hit&&last<upperAt&&t>=upperAt)sound('uppercut',false)
      if(main.boxing){
        if(last<.07&&t>=.07)sound('ringBell',false)
        for(const h of main.boxing)if(last<h.at/boutLength&&t>=h.at/boutLength)sound(['jab','hook','uppercut'][h.index],false)
      }
      if(main.type==='cue'&&main.face===7){
        if(last<.2&&t>=.2)sound('heaven',false,null,duration)
        if(last<.802&&t>=.802&&main.events.some(e=>e.type==='revive'))sound('softLanding',false)
      }
      if(main.type==='skill'&&main.moveId===7&&last<.32&&t>=.32)sound('meadow',false,null,duration)
      if(main.type==='skill'&&main.moveId===32){
        if(last<ngSnap&&t>=ngSnap)sound('slateSnap',false)
        if(last<ngHit&&t>=ngHit){
          const {hit,gift}=ngEvents(main.events,main.source)
          if(hit)sound('stampEgg',false)
          if(gift)sound('filmWind',false)
        }
      }
      if(main.keepTake){
        if(last<boardAt&&t>=boardAt)sound('slateSnap',false)
        if(last<.52&&t>=.52)sound('filmWind',false)
      }
      if(main.peonies)for(const q of claps)if(last<q&&t>=q)sound('courtClap',false)
      if(plan.snap)for(const {at} of plan.snap.voices){
        const q=flatSnapEnd*at/snapDuration
        if(last<q&&t>=q)sound('dubSnap',false)
      }
      if(main.type==='duet'&&main.title==='左右声道')for(const [q,end,key] of channels){
        if(last<q&&t>=q)sound(key,false,null,duration*(end-q))
      }
      if(main.type==='duet'&&main.title==='听声辨瓜')for(const [q,key] of ripeCues){
        if(last<ripeImpact*q&&t>=ripeImpact*q)sound(key,false)
      }
      if(main.type==='duet'&&main.title==='哨声循环')for(const [q,key] of loopSounds){
        if(last<q&&t>=q)sound(key,false)
      }
      if(main.type==='cue'&&main.face===5)for(const [q,key] of tapeCues){
        if(last<flatRewind*q&&t>=flatRewind*q)sound(key,false)
      }
      if(main.type==='skill'&&main.moveId===5)for(const [q,key] of pitchCues){
        if(last<.61*q&&t>=.61*q)sound(key,false)
      }
      if(main.type==='cue'&&main.face===6){
        if(last<.135&&t>=.135)sound('melonTap',false)
        for(const r of shareRolls(main.events))if(last<r.hit&&t>=r.hit)sound('melonThud',false)
        if(last<biteAt&&t>=biteAt)sound('melonBite',false)
      }
      if(main.type==='skill'&&main.moveId===6){
        for(const q of taps)if(last<.45*q&&t>=.45*q)sound('melonTap',false)
        if(last<.61&&t>=.61)sound('crackMelon',false)
      }
      if(main.face===36&&main.mate===1&&main.events.some(e=>e.type==='egg')&&last<.58/1.27&&t>=.58/1.27)sound('popcorn',false)
      for(const path of plan.attacks||[]){
        if(path.weapon.shape==='whistle'&&!path.bounce){
          const blow=path.start+(path.end-path.start)*penaltyBeat
          if(last<blow&&t>=blow)sound('refereeWhistle',false)
        }
        if(path.weapon.shape==='slate'&&!path.bounce){
          const snap=path.start+(path.end-path.start)*slateBeat
          if(last<snap&&t>=snap)sound('slateSnap',false)
        }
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
        const reply=path.end+(path.finish-path.end)*replyDelay
        if(last<reply&&t>=reply&&path.damage>0&&!path.blocked)sound('dubReply',false)
      }
      last=t
    }
    target.vitals(done?1:t)
    drawBeat(ctx,plan,points,done?(main.rain||main.farmCell!=null||main.chili||main.burns||main.type==='duet'&&main.face===36&&main.mate===39?1:.81):t)
    if(!done)for(const {pos,wake} of sleeping){
      const p=points[pos]
      if(!p)continue
      const z=Math.min(p.w,p.h)
      iceShell(ctx,{x:p.x,y:p.y+.45*z},z,1+t,wake?(t-.8)/.2:0)
    }
    if(!done)frame=requestAnimationFrame(draw)
    else if(!hold)expiry=setTimeout(clearEffects,duration)
  }
  draw(start)
}
