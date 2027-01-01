import {leaders,heroes,cues,home,bench,standing,bonds,rank} from './roster.mjs'
import {guardRoster} from './guard-shot.mjs'
import {esc,face,cueIcon,item,tags,badge,icon,traitHint} from './ui.mjs'
import {cell,damage} from './table.mjs'
import {spotlight} from './broadcast.mjs'
import {sound,playEffects,clearEffects} from './fx.mjs'
import {connectLive} from './live/connect.mjs'
import {projectBoard} from './live/board.mjs'
import {gear,recipe} from './gear.mjs'
import {refund} from './rules.mjs'
import {opponents} from './rivals.mjs'

function button(act,body,cls='',disabled=false,title=''){
  return `<button type="button" class="${cls}" data-act="${act}"${disabled?' disabled':''} title="${esc(title)}">${body}</button>`
}
function captains(locked,countdown){
  return `<div class="netPick"><h2>选择队长 ${countdown}</h2><div>${leaders.map(id=>{
    const h=heroes[id],[name,text]=cues[id]
    return button('captain:'+id,face(id,'performer')+`<strong>${h.name}</strong><span>${tags(h)}</span><b>${cueIcon(id)}Q · ${name}</b>`,'minor',locked,text)
  }).join('')}</div></div>`
}

const coop=m=>m.mode==='coop'
const owns=(m,pos)=>bench(pos)||home(pos)&&(!coop(m)||(pos<24)===(m.players[0].seat===m.seat))
const ally=m=>coop(m)&&m.players.find(p=>p.seat!==m.seat)
function status(m,p){
  if(p.rank){
    const place=coop(m)?m.players.some(q=>q.left)?'合作中止':p.rank===1?'共同通过':'共同失败':'第 '+p.rank+' 名'
    return (p.left?'已离席 · ':'')+place+' · '+p.wins+' 胜'
  }
  if(p.leader==null)return '选队长'
  if(m.phase==='prepare'&&p.ready)return '已就绪'
  const last={win:'上轮胜',draw:'上轮平',lose:'上轮负'}[p.last]
  return (last?last+' · ':'')+p.wins+' 胜'
}
const roster=m=>m.players.toSorted((a,b)=>(a.rank??0)-(b.rank??0)).map(p=>`<div class="netPlayer ${p.seat===m.seat?'mine':''}">
  ${p.leader!=null?face(p.leader):'<span>?</span>'}<span><b>${esc(p.name)}</b> ${p.seat===m.seat?'我':coop(m)?'队友':''}
  <small>${status(m,p)}</small></span>
  <strong>${icon('heart')}${p.hp}</strong></div>`).join('')

function stage(m){
  const s=m.team
  const squad=[...s.squad,...(ally(m)?.squad||[]).map(u=>({...u,uid:100000+u.uid}))]
  return {...s,squad,phase:'plan',rival:s.rival??{line:[],spots:[],name:'等待配对'}}
}
function board(s,m,ui){
  const plan=!s.fight
  const units=plan?[...s.squad,...opponents(s).map(u=>({...u,side:1}))]:s.fight.units.filter(u=>u.hp>0)
  const tiles=Array.from({length:plan?56:48},(_,pos)=>{
    const html=cell(s,units.find(u=>u.pos===pos),pos,ui,plan)
    return plan&&home(pos)&&!owns(m,pos)?html.replace('class="cell','class="cell partner').replace('data-drag="1"',''):html
  })
  return `<div id="arena" class="arena ${plan?'planning':'fighting'}">${ui.view==='3d'?'<div class="live-host" aria-hidden="true"></div>':''}${tiles.slice(0,48).join('')}</div>
    ${plan?'<div class="bench" aria-label="候场席">'+tiles.slice(48).join('')+'</div>':''}`
}
const toggle=ui=>button('view',ui.view==='3d'?'2D':'3D','minor')
function shop(s,locked){
  return `<div class="netShop">${s.shop.map((id,i)=>{
    const h=heroes[id]
    return h?button('buy:'+i,face(id)+`<span>${h.name}<small>${tags(h)}</small></span><b>${h.cost}金</b>`,'minor',locked||s.gold<h.cost,h.skill+' · '+h.desc):
      '<span>已签约</span>'
  }).join('')}</div>`
}
function inventory(s,ui,locked){
  const u=s.squad.find(u=>u.pos===ui.selected),part=ui.part
  const bag=s.bag.map((id,i)=>button('part:'+i,item(id)+gear[id].name,i===part?'lime':'minor',locked,gear[id].text)).join('')
  const equipped=u?.gear.map((id,i)=>button((part!=null?'swapGear:':'remove:')+i,item(id)+(part!=null?' 替换':' 卸下')+gear[id].name,'minor',locked,gear[id].text)).join('')
  const recipes=part==null?'':s.bag.map((id,i)=>{
    const g=gear[recipe(s.bag[part],id)]
    return i!==part&&g?button('craft:'+i,item(id)+' → '+item(g.id)+g.name,'',locked,g.text):''
  }).join('')
  return `<h3>道具箱</h3><div class="netBag">${bag||'暂无道具'}</div>
    ${part!=null?`<p>${gear[s.bag[part]].text} · 点队员穿戴</p><div class="netBag">${recipes}</div>`:''}
    ${u?`<h3>${heroes[u.id].name} ${'★'.repeat(u.star)}</h3><p>${heroes[u.id].skill} · ${heroes[u.id].desc}</p>
    <div class="netBag">${equipped}${u.captain?'':button('sell:'+u.pos,'解约 +'+refund(u)+'金','sell',locked)}</div>`:''}`
}
function synergies(s){
  const counts=bonds(standing(s),s)
  return Object.entries(counts).filter(([,n])=>n).sort((a,b)=>b[1]-a[1]).map(([t,n])=>
    `<span class="${rank(n,t)?'active':''}" title="${esc(traitHint(t,n))}">${badge(t)} ${t} ${n}</span>`).join('')
}
function preparation(m,s,me,ui,locked,countdown){
  const team=m.team
  const half=coop(m)?(m.players[0]===me?'上三排':'下三排'):'左半场'
  return `<div class="netGrid">
    <div class="netPanel">${roster(m)}<h3>${coop(m)?'全队羁绊':'羁绊'}</h3><div class="netLinks">${synergies(s)}</div></div>
    <div class="netCourt"><div class="netBar"><b>第 ${m.round} / ${m.rounds} 轮</b><span>${half} · 上场 ${standing(team).length}/${team.cap}</span><span>${esc(s.rival.name)}</span>${countdown}${toggle(ui)}</div>
      ${board(s,m,ui)}</div>
    <div class="netPanel"><div class="netBar"><strong>${icon('coin')}${team.gold} 金</strong>${button('reroll','刷新 2金','minor',locked||team.gold<2)}</div>
      ${inventory(team,ui,locked)}</div>
    <div class="netMarket">${shop(team,locked)}${button('ready',me.ready?'已就绪':'就绪','lime primary',locked)}</div>
  </div>`
}
const mayCue=(f,me)=>!me.rank&&f?.cues>0&&f.beat>=3&&f.won==null
function fightScreen(m,s,me,ui,view){
  const f=s.fight,done=m.phase==='done',skip=view.players.find(p=>p.seat===m.seat)?.skip
  const rival=m.players.find(p=>p.seat===Math.abs(m.opponent))
  const against=rival?(m.opponent<0?'镜像 · ':'对手 · ')+rival.name:f.rival.name
  const locked=view.paused||view.replay
  const [name,hint]=cues[me.leader]||[]
  const active=m.players.filter(p=>!p.rank)
  const vote=active.filter(p=>view.players.some(v=>v.seat===p.seat&&v.skip)).length+'/'+active.length
  const cue=button('cue',cueIcon(me.leader)+(!f.cues?'已救场':f.beat<3?'第 3 拍可救场':'Q · '+name),'lime',locked||!mayCue(f,me),hint)
  const controls=done?`<h2>${esc(m.reason)}</h2>`:view.replay?'本轮回放':
    (me.rank?'观战中':cue)+button('skip',(skip?'已同意跳过 ':'全员跳过 ')+vote,'minor',locked||skip||me.rank)
  return `<div class="netGrid netShow">
    <div class="netPanel"><h3>${done?(coop(m)?'合作战绩':'最终排名'):'本轮战况'}</h3>${roster(m)}</div>
    <div class="netCourt"><div class="netBar"><b>第 ${m.round} 轮 · 第 ${f.beat} 拍</b><span>${esc(against)}</span>${toggle(ui)}</div>
      ${board(s,m,ui)}<div class="netCommands">${controls}</div></div>
    <div class="netPanel"><h3>本拍战报</h3>${spotlight(f)}<h3>伤害排行</h3>${damage(s)}</div>
  </div>`
}

// 单机演出按救场次数递减识别同拍插入的动作。联机用双方合计的演出次数，
// 操作按钮仍只读服务器下发的本人剩余次数。
export function arenaFrame(m,previous){
  const f=m.battle
  const prior=previous?.id===m.id&&previous.month===m.round?previous.fight:null
  const sameBeat=prior?.beat===f.beat
  const newCue=sameBeat&&f.turns.some(t=>t[1]==='cue')&&
    (JSON.stringify(f.turns)!==JSON.stringify(prior.turns)||JSON.stringify(f.fx)!==JSON.stringify(prior.fx))
  const cues=(prior?.cues??2)-Number(newCue)
  const guardMembers=guardRoster(f,m.team?.leader,prior&&prior.beat<=f.beat?previous.guardMembers:[])
  return {...m.team,id:m.id,month:m.round,seq:m.seq,phase:'battle',fight:{...f,cues},rival:f.rival,guardMembers}
}

// 重开仍使用同一块画布，避免多次建房耗尽图形上下文。
let live
function initLive(){live??=connectLive({sound,urls:typeof localArt==='undefined'?{}:localArt,
  onProject(cells,host){
    if(!host.isConnected)return
    projectBoard(cells,host)
    host.parentElement.dataset.live='ready'
  }})}
export function mountArena(root,send,muted=()=>false){
  const controller=new AbortController(),options={signal:controller.signal}
  let view,m,me,locked,previous,drag,ghost,marked,ignoreUntil=0,notice,deadline,timer
  const remaining=()=>Math.ceil(Math.max(0,view.paused?view.remainingMs:deadline-performance.now())/1000)
  function tick(){
    const time=root.querySelector('[data-countdown]')
    if(!time)return
    const seconds=remaining()
    time.textContent=seconds+' 秒'
    time.classList.toggle('urgent',seconds<=10)
    if(seconds>0&&!view.paused)timer=setTimeout(tick,250)
  }
  const ui={selected:null,part:null,view:'3d'}
  function reset(){ui.selected=ui.part=null}
  function submit(type,input){
    reset()
    send(input===undefined?{type}:{type,input})
  }
  function note(msg){
    const out=root.querySelector('[role=status]')
    if(!out)return
    out.textContent=msg
    clearTimeout(notice)
    notice=setTimeout(()=>{out.textContent=''},2200)
  }
  function act(action){
    const [type,key]=action.split(':'),n=Number(key)
    if(type==='view'){
      ui.view=ui.view==='3d'?'2d':'3d'
      return draw()
    }
    if(view.paused||view.replay||me.rank)return
    if(m.phase==='fight'){
      if(type==='cue'&&mayCue(m.battle,me))submit(type)
      if(type==='skip'&&!view.players.find(p=>p.seat===m.seat)?.skip)submit(type)
      return
    }
    if(m.phase!=='prepare')return
    if(locked)return
    const s=m.team
    if(!s){
      if(type==='captain'&&leaders.includes(n))send({type,id:n})
      return
    }
    if(type==='cell'){
      if(!owns(m,n))return note(home(n)?'队友的区域，请调整自己的三排':'只能在左半场布阵')
      const u=s.squad.find(u=>u.pos===n)
      if(ui.part!=null){
        if(!u)return note('请选择一位队员')
        if(u.gear.length>=2){
          ui.selected=n
          draw()
          return note('请选择要替换的装备')
        }
        return submit('equip',[ui.part,n])
      }
      if(ui.selected!=null&&ui.selected!==n)return submit('move',[ui.selected,n])
      ui.selected=u&&ui.selected!==n?n:null
    }else if(type==='part'){
      ui.part=ui.part===n?null:n
      ui.selected=null
    }else if(type==='craft')return submit(type,[ui.part,n])
    else if(type==='swapGear')return submit(type,[ui.part,ui.selected,n])
    else if(type==='remove')return submit(type,[ui.selected,n])
    else if(type==='sell'||type==='buy')return submit(type,n)
    else if(type==='ready'||type==='reroll')return submit(type)
    draw()
  }
  const doc=root.ownerDocument
  function pointerAction(e){
    const b=e.target.closest('[data-act]')
    if(e.detail!==0&&e.target.closest('#arena[data-live=ready]')){
      const pos=live.pointAt(e.clientX,e.clientY,ui.selected==null)
      if(pos!=null)return 'cell:'+pos
    }
    return b&&!b.disabled?b.dataset.act:''
  }
  function destination(e){
    const el=doc.elementFromPoint(e.clientX,e.clientY)
    if(el?.closest('#arena[data-live=ready]'))return live.pointAt(e.clientX,e.clientY,false)
    return Number(el?.closest('[data-pos]')?.dataset.pos)
  }
  function cancel(){
    ghost?.remove()
    marked?.classList.remove('drop','blocked')
    if(drag?.active)ignoreUntil=performance.now()+240
    drag=ghost=marked=null
  }
  root.addEventListener('pointerdown',e=>{
    if(locked||!m.team||m.phase!=='prepare'||e.button!==0||drag)return
    ignoreUntil=0
    const [type,index]=pointerAction(e).split(':'),from=Number(index)
    const id=type==='buy'?m.team.shop[from]:type==='cell'&&owns(m,from)?m.team.squad.find(u=>u.pos===from)?.id:null
    if(id==null)return
    drag={pointer:e.pointerId,x:e.clientX,y:e.clientY,id,from,type}
  },options)
  doc.addEventListener('pointermove',e=>{
    if(!drag||e.pointerId!==drag.pointer)return
    if(!drag.active){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return
      drag.active=true
      root.insertAdjacentHTML?.('beforeend','<div class="netGhost" aria-hidden="true">'+face(drag.id)+'</div>')
      ghost=root.querySelector('.netGhost')
    }
    if(ghost)ghost.style.transform='translate('+e.clientX+'px,'+e.clientY+'px)'
    const pos=destination(e)
    marked?.classList.remove('drop','blocked')
    marked=root.querySelector('[data-pos="'+pos+'"]')
    marked?.classList.add(owns(m,pos)?'drop':'blocked')
  },options)
  doc.addEventListener('pointerup',e=>{
    if(!drag||e.pointerId!==drag.pointer)return
    const {active,from,type}=drag
    cancel()
    if(!active||locked||m.phase!=='prepare')return
    const pos=destination(e)
    if(!owns(m,pos))return note('请放到自己的区域或候场席')
    if(type==='buy'||from!==pos)submit(type==='buy'?'deploy':'move',[from,pos])
  },options)
  doc.addEventListener('pointercancel',cancel,options)
  doc.defaultView?.addEventListener('blur',cancel,options)
  root.addEventListener('click',e=>{
    if(e.detail&&performance.now()<ignoreUntil)return
    const action=pointerAction(e)
    if(action)act(action)
  },options)
  root.ownerDocument.addEventListener('keydown',e=>{
    if(!m||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||doc.querySelector?.('dialog[open]')||
      e.target.matches?.('input,textarea,[contenteditable]'))return
    if(e.key.toLowerCase()==='q'&&m.phase==='fight')act('cue')
    if(e.key==='Escape'&&m.phase==='prepare'){cancel();reset();draw()}
  },options)
  function update(state){
    view=state
    m=view.match
    deadline=performance.now()+view.remainingMs
    me=m.players.find(p=>p.seat===m.seat)
    locked=view.paused||view.replay||me.ready||me.hp===0
    if(locked||m.phase!=='prepare'){cancel();reset()}
    if(drag?.active)return
    draw()
  }
  function draw(){
    clearTimeout(timer)
    const countdown=m.phase==='prepare'&&!view.replay&&Number.isFinite(view.remainingMs)
      ?`<span data-countdown>${remaining()} 秒</span>`:''
    const fight=m.phase!=='prepare'||view.replay?m.battle:null
    const s=fight?{...m.team,phase:'battle',fight,rival:fight.rival}:m.team?stage(m):null
    const content=fight?fightScreen(m,s,me,ui,view):m.phase==='done'?`<div class="netPanel netEnd"><h2>${esc(m.reason)}</h2>${roster(m)}</div>`:
      s?preparation(m,s,me,ui,locked,countdown):captains(locked,countdown)
    root.innerHTML=`<div class="netGame" data-round="${m.round}" data-phase="${m.phase}" data-ready="${!!me.ready}" data-rank="${me.rank??''}">${content}<output role="status"></output></div>`
    const host=root.querySelector('.live-host')
    if(countdown)tick()
    if(!s||!fight&&m.phase==='done')return live?.hide()
    const frame=fight?arenaFrame(m,previous):{...s,id:m.id,month:m.round,seq:m.seq}
    const changed=previous?.seq!==frame.seq&&(!fight||previous?.month!==m.round||
      previous?.fight?.beat!==fight.beat||previous.fight.cues!==frame.fight.cues)
    if(host){
      initLive()
      live.show(host,previous,frame,{mute:muted()||view.replay,paused:view.paused,selected:ui.selected,speed:1.6,
        beatDeadline:changed&&m.phase==='fight'&&!view.paused&&!view.replay?deadline:undefined,
        instant:!changed||!fight||view.replay,detail:'focus',onError(){
          ui.view='2d'
          draw()
          note('3D 球场暂不可用，已切换到 2D')
        }})
    }else{
      live?.hide()
      if(fight&&changed&&!view.paused&&!view.replay&&root.querySelector('#arena'))playEffects(fight,700,muted(),{
        guardMembers:frame.guardMembers,previousFight:fight.turns.some(([,kind,id])=>kind==='cue'&&id===40)?previous?.fight:undefined
      })
    }
    previous=frame
  }
  function destroy(){
    clearTimeout(timer)
    clearTimeout(notice)
    cancel()
    controller.abort()
    live?.hide()
    if(typeof cancelAnimationFrame==='function')clearEffects()
    root.innerHTML=''
  }
  return {update,destroy}
}

