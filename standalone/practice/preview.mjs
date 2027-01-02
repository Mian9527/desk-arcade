import {step} from './rules.mjs'
import { owners } from './attack-preview.mjs'
import { cues, heroes } from './roster.mjs'
import { duets } from './duets.mjs'
import { sample } from './showcase.mjs'
import { samplePanel } from './ui.mjs'
import { sampleArena } from './table.mjs'
import { playEffects, clearEffects, sound } from './fx.mjs'

let stop=null
const rates=[1,1.5,2,.5]

// 独立于对局存档。禁用本地存储时，仍在本页记住各角色的选项。
export function previewPreferences(sandbox='',storage){
  const memory=new Map()
  const key=id=>'practice-preview'+sandbox+':'+id
  function read(id){
    let value=memory.get(id)
    if(!value)try{value=JSON.parse((storage??globalThis.localStorage).getItem(key(id)))}catch{}
    const {rate,loop,star,kind,pairId}=value??{}
    const pair=Number.isInteger(pairId)&&duets[pairId]
    const duet=kind==='duet'&&pair&&(pair.a===id||pair.b===id)
    return {
      rate:rates.includes(rate)?rate:1,loop:typeof loop==='boolean'?loop:true,
      star:[1,2,3].includes(star)?star:1,
      kind:duet?'duet':kind==='cue'&&cues[id]?'cue':kind==='attack'||!heroes[id]?'attack':'skill',
      pairId:duet?pairId:null
    }
  }
  function save(id,changes){
    const value={...read(id),...changes}
    memory.set(id,value)
    try{(storage??globalThis.localStorage).setItem(key(id),JSON.stringify(value))}catch{}
  }
  return {read,save}
}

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
export function preview(sheet,showSheet,id,kind,pairId,mute,view,live,prefs){
  const saved=prefs?.read(id)
  if(!kind){
    kind=saved?.kind??'skill'
    pairId=saved?.pairId??null
  }
  return playTake(sheet,showSheet,id,kind,pairId,mute,view,live,prefs,saved)
}

const movesFor=id=>[['attack',null],['skill',null],['cue',null],
  ...duets.filter(d=>d.a===id||d.b===id).map(d=>['duet',d.id])]

function playTake(sheet,showSheet,key,kind,pairId,mute,view,live,prefs,{loop=true,rate=1,star=1,playlist=-1}={}){
  stopPreview()
  const id=key,moves=movesFor(id)
  const take=sample(id,kind,pairId)
  take.playingAll=playlist>=0
  // 仅覆盖试招画面，保持原有陪练血量、命中顺序和时长。
  const featured=take.before.fight.units.filter(u=>!u.side&&!u.summon&&(u.id===0||u.id===1||u.id===2||u.id===3||u.id===4||u.id===5||u.id===6||u.id===7||u.id===8||u.id===9||u.id===10&&!u.chick||u.id===11))
  if(featured.length){
    take.previewStar=star
    take.starName=featured.length>1?'合拍双方':featured[0].id===11?'大鹅中锋':featured[0].id===10?'蛋壳仔':featured[0].id===9?'黑哨鸡':featured[0].id===8?'橙龙':featured[0].id===7?'藤歌儿':featured[0].id===6?'瓜保熟':featured[0].id===5?'歌瓶':featured[0].id===4?'雷菌':featured[0].id===3?'马抱锅':featured[0].id===2?'赛博主唱':featured[0].id===1?'鸡皇':'篮球练习生'
    for(const state of [take.before,take.after]){
      for(const u of [...state.squad,...state.fight.units])if(featured.some(p=>p.uid===u.uid))u.star=star
    }
  }
  const royal=(kind==='skill'||kind==='cue')&&[1,2,3].includes(id)||kind==='duet'&&[1,2,3,25,36].includes(pairId)
  const court=view==='3d'&&live
  const stage=court?'<div class="sampleStage" aria-hidden="true"></div>':sampleArena(take.before,royal)
  showSheet(owners[id].name+' · 试招',samplePanel(take,stage,loop,rate),'sample')
  const panel=sheet.querySelector('.showcase')
  const canvas=panel.querySelector('canvas')
  let timer,repeat,retime,ended=false
  stop=()=>{
    clearTimeout(timer)
    if(court)live.hide()
    clearEffects()
    sound('toggle',true)
  }
  const play=(next,pair=null,who=key)=>playTake(sheet,showSheet,who,next,pair,mute,view,live,prefs,
    who===key?{loop,rate,star}:prefs?.read(who)??{loop,rate,star})
  const playAll=index=>playTake(sheet,showSheet,key,...moves[index],mute,view,live,prefs,{loop,rate,star,playlist:index})
  function select(next,pair=null){
    prefs?.save(key,{kind:next,pairId:pair})
    play(next,pair)
  }
  const rain=kind==='duet'&&pairId===24
  const chili=kind==='cue'&&id===39
  let burns=0,flatView=!court
  function finish(){
    if(chili&&burns<3&&sheet.open&&panel.isConnected){
      burns++
      take.before=take.after
      take.after=step(take.before,'tick')
      if(flatView)return flat()
      render(take.after,false)
      return resume()
    }
    ended=true
    if(playlist>=0&&sheet.open&&panel.isConnected){
      if(playlist+1<moves.length)return playAll(playlist+1)
      if(loop)return playAll(0)
      playlist=-1
      const control=panel.querySelector('[data-act="allSample"]')
      control.textContent='全部连播'
      control.setAttribute('aria-pressed','false')
    }
    if(loop&&sheet.open&&panel.isConnected){
      if(repeat)repeat()
      else play(kind,pairId)
    }
  }
  panel.addEventListener('click',e=>{
    const button=e.target.closest('button[data-act]')
    if(!button)return
    e.stopPropagation()
    const [action,value]=button.dataset.act.split(':')
    if(action==='fullSample')return toggleSampleSize(sheet)
    if(action==='allSample'&&(id===0||id===1||id===2||id===3||id===6||id===7||id===8)){
      if(playlist<0)return playAll(0)
      playlist=-1
      button.textContent='全部连播'
      button.setAttribute('aria-pressed','false')
      return
    }
    if(action==='starSample'){
      star=star%3+1
      prefs?.save(key,{star})
      return play(kind,pairId)
    }
    if(action==='speedSample'){
      const previous=rate
      rate=rates[(rates.indexOf(rate)+1)%rates.length]
      prefs?.save(key,{rate})
      button.textContent=rate+'×'
      button.title='切换试招速度，当前 '+rate+'×'
      button.setAttribute('aria-label',button.title)
      if(!ended)retime?.(previous)
      return
    }
    if(action==='loopSample'){
      loop=!loop
      prefs?.save(key,{loop})
      button.setAttribute('aria-pressed',String(loop))
      if(loop&&ended)play(kind,pairId)
      return
    }
    if(action==='tryAttack')select('attack')
    if(action==='prevAttack')play('attack',null,(id+owners.length-1)%owners.length)
    if(action==='nextAttack')play('attack',null,(id+1)%owners.length)
    if(action==='trySkill')select('skill')
    if(action==='tryCue')select('cue')
    if(action==='tryDuo')select('duet',Number(value))
    if(action==='replaySample')play(kind,pairId)
  })
  function start(run){
    clearTimeout(timer)
    timer=setTimeout(()=>{
      if(sheet.open&&panel.isConnected)run()
    },190)
  }
  const weighing=kind==='duet'&&pairId===12
  const sale=kind==='duet'&&pairId===4
  const giveaway=kind==='cue'&&id===4
  const ruling=kind==='duet'&&pairId===14
  const verdict=kind==='skill'&&id===9
  const boxing=kind==='duet'&&pairId===7
  const heaven=kind==='cue'&&id===7
  const spa=kind==='duet'&&pairId===37
  const ward=kind==='skill'&&id===12
  const meadow=kind==='skill'&&id===7
  function flat(){
    flatView=true
    panel.querySelector('.sampleArena').outerHTML=sampleArena(take.after,royal)
    const arena=panel.querySelector('.sampleArena')
    // 画面和循环共用同一段虚拟时间，切速前已播的部分不重新计算。
    const duration=kind==='skill'&&id===25?2400:kind==='duet'&&pairId===30?4100:kind==='cue'&&id===41?3600:kind==='duet'&&pairId===27?4200:rain?4850:kind==='duet'&&pairId===32?3400:kind==='skill'&&id===30?3850:kind==='cue'&&id===38?3850:chili?(burns?930:3100):kind==='skill'&&id===33?3350:kind==='skill'&&id===31?3200:kind==='skill'&&id===32?3200:kind==='skill'&&id===39?3400:kind==='skill'&&id===38?3400:kind==='skill'&&id===34?3600:kind==='skill'&&id===26?3650:kind==='skill'&&id===27?2760:kind==='skill'&&id===29?3200:kind==='duet'&&pairId===23?3800:kind==='duet'&&pairId===26?3910:kind==='skill'&&id===22?3000:kind==='skill'&&id===21?2950:kind==='skill'&&id===24?3100:kind==='skill'&&id===23?3020:kind==='duet'&&pairId===15?3720:kind==='duet'&&pairId===22?3970:kind==='duet'&&pairId===19?3800:kind==='duet'&&pairId===29?3650:kind==='duet'&&pairId===20?3828:kind==='skill'&&id===13?2940:kind==='duet'&&pairId===21?3580:kind==='duet'&&pairId===18?3600:kind==='duet'&&pairId===16?3550:kind==='duet'&&pairId===35?3800:kind==='skill'&&id===20?3360:kind==='skill'&&id===19?3250:kind==='skill'&&id===11?2980:kind==='skill'&&id===16?2760:kind==='skill'&&id===14?2760:kind==='duet'&&(pairId===17||pairId===28)?3500:kind==='skill'&&id===15?2685:kind==='duet'&&(pairId===8||pairId===34)?3340:kind==='duet'&&pairId===13?3500:weighing?3980:kind==='cue'&&id===8?3490:kind==='duet'&&pairId===6?2940:ruling?3660:kind==='cue'&&id===6?3650:sale?3640:giveaway?3160:verdict?2900:boxing?4550:heaven?4100:spa?3810:ward?3100:meadow?3200:kind==='skill'&&id===4?2480:royal?3360:kind==='duet'&&(pairId===10||pairId===11)?3420:1550
    let stamp=performance.now(),played=0
    const elapsed=now=>played+Math.max(0,now-stamp)*rate
    retime=previous=>{
      const now=performance.now()
      played+=(now-stamp)*previous
      stamp=now
      clearTimeout(timer)
      timer=setTimeout(finish,Math.max(0,duration-played)/rate)
    }
    playEffects(take.after.fight,duration,mute,{arena,canvas,detail:'full',elapsed,previousFight:kind==='duet'&&pairId===30||kind==='cue'&&(id===40||id===41)?take.before.fight:undefined})
    retime(rate)
  }
  if(!court)return start(flat)
  // 选人、图鉴与对局互斥。借用同一台播放器，首帧可见后再开始计时。
  const host=panel.querySelector('.sampleStage')
  const attackSpeed=[0,1,2,3,4,5,6,9,16,17,18,19,20,25,31].includes(id)?.21:id>=20?.29:.46
  const baseSpeed=kind==='skill'&&id===25?.5:kind==='duet'&&pairId===30?.32:kind==='cue'&&id===41?.33:kind==='duet'&&pairId===27?.29:kind==='duet'&&pairId===33?.4:kind==='skill'&&id===35?.29:rain?.295:kind==='duet'&&pairId===32?.35:kind==='skill'&&id===30?.36:kind==='skill'&&id===41?.33:kind==='cue'&&id===38?.31:kind==='cue'&&id===40?.39:chili?.385:kind==='skill'&&id===33?.28:kind==='skill'&&id===31?.29:kind==='skill'&&id===32?.29:kind==='skill'&&id===40?.36:kind==='skill'&&id===39?.275:kind==='skill'&&id===38?.245:kind==='skill'&&id===34?.305:kind==='skill'&&id===26?.255:kind==='skill'&&id===27?.34:kind==='skill'&&id===28?.31:kind==='skill'&&id===29?.29:kind==='duet'&&pairId===23?.31:kind==='duet'&&pairId===26?.31:kind==='skill'&&id===22?.31:kind==='skill'&&id===21?.32:kind==='skill'&&id===24?.31:kind==='skill'&&id===23?.31:kind==='duet'&&pairId===15?.32:kind==='duet'&&pairId===22?.30:kind==='duet'&&pairId===19?.31:kind==='duet'&&pairId===29?.32:kind==='duet'&&pairId===20?.32:kind==='skill'&&id===13?.32:kind==='duet'&&pairId===21?.34:kind==='duet'&&pairId===18?.32:kind==='duet'&&pairId===16?.335:kind==='duet'&&pairId===35?.30:kind==='skill'&&id===20?.28:kind==='skill'&&id===19?.30:kind==='skill'&&id===11?.31:kind==='skill'&&id===16?.34:kind==='skill'&&id===14?.34:kind==='duet'&&(pairId===17||pairId===28)?.34:kind==='skill'&&id===17?.32:kind==='skill'&&id===18?.32:kind==='skill'&&id===10?.32:kind==='duet'&&(pairId===8||pairId===34)?.37:kind==='skill'&&id===15?.35:kind==='attack'?attackSpeed:kind==='duet'&&pairId===13?.35:weighing?.31:kind==='cue'&&id===8?.43:ruling?.32:kind==='duet'&&pairId===6?.42:sale?.34:kind==='duet'&&pairId===5?.42:kind==='skill'&&id===8?.32:giveaway?.39:kind==='cue'&&id===6?.32:kind==='cue'&&id===5?.42:verdict?.33:boxing?.26:heaven?.28:spa?.31:ward?.30:meadow?.29:kind==='skill'&&id===4?.38:kind==='skill'&&id===6?.29:kind==='skill'&&id===5?.4:kind==='duet'&&(pairId===1||pairId===2||pairId===25)?.45:royal?.39:kind==='duet'&&pairId===0?.48:kind==='duet'&&pairId===9?.56:kind==='duet'&&pairId===10?.62:kind==='duet'&&pairId===11?.40:.68
  const resume=()=>live.schedule(finish,0,{paused:false,speed:(burns?.60:baseSpeed)*rate})
  const render=(state,paused)=>live.show(host,take.before,state,{mute,deckPreview:kind==='duet'&&pairId===27||rain||kind==='skill'&&(id===33||id===34||id===27||id===29||id===15||id===11||id===24),teamPreview:kind==='skill'&&id===41||kind==='duet'&&(pairId===23||pairId===8||pairId===34||pairId===35),boostPreview:kind==='duet'&&pairId===33||kind==='skill'&&id===40||kind==='duet'&&(pairId===22||pairId===29),dragonPreview:kind==='skill'&&id===8,melonPreview:kind==='skill'&&id===35||kind==='skill'&&id===32||kind==='duet'&&pairId===26||kind==='skill'&&id===22||kind==='skill'&&id===21||kind==='skill'&&id===23||kind==='duet'&&pairId===18||kind==='skill'&&id===20||kind==='skill'&&id===16||kind==='duet'&&(pairId===17||pairId===28)||kind==='skill'&&id===10||(kind==='skill'||kind==='cue')&&id===6,verdictPreview:verdict||ruling,detail:'focus',speed:baseSpeed*rate,paused,
    onProject(){
      if(host.dataset.live)return
      host.dataset.live='ready'
      start(()=>{retime=resume;resume()})
    },
    onError(){
      if(!sheet.open||!panel.isConnected)return
      repeat=null
      retime=null
      host.outerHTML=sampleArena(take.before,royal)
      start(flat)
    }
  })
  // 连续普攻复用画布，换一次播放状态即可从头播放。
  if(kind==='attack'&&(id===0||id===1||id===2||id===3||id===6||id===7||id===8))repeat=()=>{
    ended=false
    render({...take.after},false)
    resume()
  }
  return render(take.after,true)
}
