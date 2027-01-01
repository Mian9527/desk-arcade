import {barrageHits} from '../../barrage.mjs'
import {rhythmHits} from '../../lobster-deck.mjs'
import {whipHits} from '../../whip-shot.mjs'
import {snapSequence} from '../../snap-shot.mjs'
import {stormHits} from '../../storm-pass.mjs'
import {tripleBeats,rhymeHits} from '../../sing-shot.mjs'
const mapUnits=list=>new Map(list.map(u=>[u.uid,u]))
const stamp=s=>Math.round(s*1000)/1000
const pose=['charge','rise','lock','release','impact','return']
const big=a=>a.type==='cast'||a.type==='duet'||a.type==='cue'||a.type==='twist'
const wounds=new Set(['hit','crit','reflect','ball','bolt','steam','slash','grill','burst'])
// 同一个特效编号也用于断电、孵化、传球等表现，只有实际伤害和格挡才计入受击。
const damaging=e=>e.text==='挡'||e.n>0&&!['heal','shield','revive','energy'].includes(e.type)

function strikes(fx,release,impact,returnAt,live){
  const direct=e=>e.type==='egg'||((live?damaging(e):wounds.has(e.type))&&e.type!=='reflect')
  const count=fx.filter(direct).length
  const spacing=Math.min(.115,(returnAt-impact-.025)/Math.max(1,count-1))
  let cursor=impact,ordinal=0
  return fx.map((e,i)=>{
    if(i===0)return release
    if(direct(e)){
      // 首次斩击靠近落点连出三下，留出复读横跨全场的时间。
      const delay=e.type==='slash'&&e.from===fx[1].from?Math.min(.042,spacing):spacing
      cursor=Math.max(cursor,stamp(impact+delay*ordinal++))
    }
    return cursor
  })
}

// 复读、反弹和连击仍是一招。扣篮只在首个 ball 扣中一次，其余落点沿原路径扩散。
function cast(a,source,start,final,live,pace){
  // 招式来自逐拍事件。出手人仍使用自己的立牌、姓名和普攻。
  const moveId=a.type==='cast'?(a.fx[0].moveId??source.id):null
  const dunk=moveId===0
  const duet=a.type==='duet'
  const ward=live&&moveId===12&&source.id===12&&source.boss==null
  const deck=live&&moveId===15&&source.id===15&&source.boss==null
  const rhyme=live&&moveId===21?rhymeHits(a.fx,a.uid):null
  const barrage=live&&moveId===34?barrageHits(a.fx,a.uid):null
  const concert=live&&moveId===2&&source.id===2
  const whip=live&&moveId===3&&source.id===3&&source.boss==null?whipHits(a.fx,a.uid):null
  const royal=live&&moveId===1&&source.id===1
  const cinematic=dunk?(final?[.60,.60,.31,.24,.25,.66]:[.44,.52,.19,.19,.30,.52]):
    duet?[.15,.78,.20,.28,.30,.34]:
    moveId===37?[.10,.62,.15,.27,.36,.30]:[.09,.57,.13,.20,.235,.285]
  // 复读共用原来一拍的时长，每轮在自己的前半段结束时打出第一爪。
  const rounds=a.cat?.length
  const rhythm=!live?cinematic:dunk?(final?[.44,.52,.19,.19,.30,.52]:[.30,.36,.14,.16,.22,.38]):
    rounds?[.06/rounds,.22/rounds,.08/rounds,.11/rounds,.82-.47/rounds,.12]:
    barrage?[.065,.105,.062,.19,.49,.23]:
    rhyme?[.045,.075,.04,.16,.44,.18]:
    deck?[.04,.08,.05,.065,.535,.17]:
    a.electric?[.055,.135,.24,.1174,.4526,.19]:
    a.upper?[.08,.22,.09,.186,.44,.184]:
    a.fistPair?[.08,.16,.08,.20,.42,.36]:
    a.boxing?[.06,.13,.065,.125,.58,.23]:
    a.night?[.065,.155,.073,.242,.498,.157]:
    a.grill?[.07,.16,.09,.263,.472,.135]:
    a.triple?[.05,.07,.06,.13,.705,.255]:
    a.boundary?[.09,.33,.05,.43,.13,.16]:
    a.trap?[.08,.12,.10,.21,.62,.37]:
    a.kettle?[.08,.105,.04,.175,.7,.15]:
    a.blast?[.075,.24,.09,.225,.585,.285]:
    a.encore?[.07,.21,.165,.345,.14,.34]:
    concert?[.10,.29,.105,.19,.27,.315]:
    whip?[.06,.085,.049,.079,.54,.127]:
    a.popcorn?[.07,.09,.10,.32,.34,.35]:
    a.penalty?[.06,.17,.10,.115,.405,.42]:
    a.reinforce?[.07,.14,.06,.32,.37,.31]:
    royal?[.07,.14,.06,.46,.23,.31]:
    a.counter?[.11,1.42,.23,.16,.09,.22]:
    a.song?[.12,1.07,.28,.36,.12,.21]:
    a.rain?[.11,.204,.128,.356,.195,.407]:
    a.hatchShot?[.09,.26,.10,.26,.08+.245*(a.hatchShot.length-1),.30]:
    a.stunt==='retake'?[.09,.24,.08,.15,.39,.19]:
    a.dub==='snap'?[.09,.21,.08,.10,.64,.18]:
    duet||a.type==='cue'?[.09,.43,.10,.16,.17,.24]:[.06,.36,.08,.13,.13,.18]
  // 接化发球在实战中以双倍动作速度播放，试招由播放器单独降速。
  const scale=a.counter?.5:concert||royal||dunk||duet||a.type==='cue'||source.boss!=null?1:pace
  let time=start
  const [rise,peak,release,impact,returnAt,finish]=rhythm.map(span=>time=stamp(time+span*scale))
  const at=strikes(a.fx,release,impact,returnAt,live)
  if(a.electric){
    let contact=release
    for(const i of a.fx.keys()){
      const h=a.electric.find(h=>h.i===i)
      if(h){
        contact=stamp(start+(finish-start)*h.at)
        h.at=(contact-start)/(finish-start)
      }
      at[i]=contact
    }
  }
  if(a.cat){
    let contact=release,group=0
    const span=(finish-start)/a.cat.length
    for(const [i,e] of a.fx.entries()){
      if(i&&e.type==='skill'&&e.source===a.uid&&group+1<a.cat.length){
        group++
        contact=stamp(start+span*group)
      }
      const cuts=a.cat[group],hit=cuts.hits.find(h=>h.i===i)
      if(hit){
        contact=stamp(start+(group+hit.at)*span)
        hit.at=(contact-start)/span-group
      }else if(e===cuts.copy){
        contact=stamp(start+(group+cuts.birth)*span)
        cuts.birth=(contact-start)/span-group
      }
      at[i]=contact
    }
  }
  if(live&&moveId===28){
    // 同一圈干扰波同时到达，随击触发的反伤等事件仍按日志顺序处理。
    for(let i=1;i<a.fx.length;i++)at[i]=impact
  }
  if(barrage||rhyme||deck||a.grill||a.night){
    const hits=barrage??rhyme??a.night??a.grill??rhythmHits(a.fx,a.uid)
    let contact=release,k=0
    for(const i of a.fx.keys()){
      if(i===hits[k]?.i)contact=stamp(start+(finish-start)*hits[k++].end)
      at[i]=contact
    }
  }
  if(a.fistPair){
    let contact=release
    for(const i of a.fx.keys()){
      const h=a.fistPair.find(v=>v.i===i||v.heals.some(x=>x.i===i))
      if(h)contact=stamp(start+(finish-start)*h.end)
      at[i]=contact
    }
  }
  if(a.blast||a.kettle||a.trap){
    let contact=release
    const hits=new Map((a.blast??a.kettle??a.trap.hits).map(h=>[h.i,h.end]))
    for(const i of a.fx.keys()){
      if(hits.has(i))contact=stamp(start+(finish-start)*hits.get(i))
      at[i]=contact
    }
  }
  if(a.boxing){
    // 反伤、吸血、退场和该拳的治疗都跟随触发它的那一拳。
    let time=release
    for(const i of a.fx.keys()){
      const hit=a.boxing.find(h=>h.i===i)
      if(hit)time=stamp(start+hit.at)
      at[i]=time
    }
  }
  if(a.triple){
    const beats=tripleBeats(a.fx,a.uid)
    let time=release
    a.fx.forEach((e,i)=>{
      if(beats[i])time=stamp(start+beats[i].at)
      at[i]=time
    })
  }
  if(whip){
    let contact=release,n=0
    a.fx.forEach((e,i)=>{
      if(whip[n]?.event===e){
        const hit=whip[n++]
        contact=stamp(start+(finish-start)*hit.at)
        hit.at=(contact-start)/(finish-start)
      }
      at[i]=contact
    })
  }
  if(a.popcorn){
    // 同一次爆开依次结算孵化和全队增益，保留每只小鸡护盾、回能的日志顺序。
    let time=release
    a.fx.forEach((e,i)=>{
      if(e.type==='egg')time=impact
      if(e.type==='shield'||e.type==='energy')time=returnAt
      at[i]=time
    })
  }
  if(a.penalty){
    let time=release
    a.fx.forEach((e,i)=>{
      if(e.type==='stun')time=impact
      if(e.type==='egg')time=returnAt
      at[i]=time
    })
  }
  if(a.reinforce){
    let time=release
    a.reinforce.forEach((offset,i)=>{
      if(offset!=null)time=stamp(start+offset)
      at[i]=time
    })
  }
  if(royal){
    // 破壳与点杖分开。召唤上限、增援数量和护盾对象均以日志为准。
    let time=release
    a.fx.forEach((e,i)=>{
      if(e.type==='egg')time=impact
      if(e.type==='shield')time=returnAt
      at[i]=time
    })
  }
  if(a.song){
    // 传球依次点亮队友，收球后再起跳。回能数值取自原始事件。
    at[0]=rise
    const {passes}=a.song
    for(let i=1;i<at.length;i++){
      const e=a.fx[i]
      at[i]=e.type==='energy'&&e.source===a.uid?
        stamp(start+.55+.64*(passes.indexOf(e)+1)/(passes.length+1)):impact
    }
  }
  if(a.rain){
    let contact=release,k=0
    for(const i of a.fx.keys()){
      if(i===a.rain.hits[k]?.i)contact=stamp(start+(finish-start)*a.rain.hits[k++].end)
      at[i]=contact
    }
  }
  if(a.hatchShot){
    let contact=impact
    for(let i=1;i<at.length;i++){
      const n=a.hatchShot.findIndex(h=>h.i===i)
      if(n>=0)contact=stamp(impact+n*.245)
      at[i]=contact
    }
  }
  if(a.stunt==='retake'){
    const second=a.fx.findIndex((e,i)=>i>1&&e.type==='burst'&&e.source===a.uid)
    if(second>0)for(let i=second;i<at.length;i++)at[i]=stamp(impact+.26)
  }
  const snap=a.dub==='snap'?snapSequence(a.fx,a.speaker,a.speaker===a.uid?a.target:a.uid,at.map(v=>v-start)):null
  const storm=a.taiji==='taiBolt'?stormHits(a.fx,a.uid,at.map(t=>t-start)):null
  return {...a,ward,deck,royal,rhyme,barrage,concert,whip,snap,storm,kind:dunk?'dunk':a.type,moveId,dunk,start,rise,peak,release,impact,returnAt,finish,at}
}

// 镜头只选一个主角，其他人的技能、普攻和走位仍各自推进。所有时刻为全场绝对秒。
function arrange(frame,start,last,live){
  if(frame.still)return {frame,beat:frame.beat,start,end:start,duration:0,actions:[],events:[]}
  const units=mapUnits(frame.after.units)
  const clearAt=new Map(),crossings=new Map()
  // 实战同拍四人以上开招时压紧普通动作，保留每个独立的提醒与命中时间。
  const density=live?frame.actions.filter(big).length:0
  const pace=density<4?1:Math.max(.67,.84-.043*(density-4))
  // 实战允许多人同时起手，命中仍按日志落地。独立样片继续使用原分镜。
  const parallel=density>0
  const busy=new Map(),landed=new Map(),touched=new Map(),born=new Map(),casting=new Map()
  let setup=start,contact=start
  let cursor=!live&&frame.beat===1?1.26:start,until=cursor
  const actions=frame.actions.map(a=>{
    const u=units.get(a.uid)
    const ready=Math.max(busy.get(a.uid)??start,born.get(a.uid)??start,born.get(a.target)??start)
    // 受击时目标应已到达记录的位置，致死伤害不等待大招收势。
    let earliest=contact
    // 仅演示局分开成盾、破盾和反击三帧。正式对局沿用同拍事件时序。
    const counter=frame.overloadPreview&&a.type==='attack'?a.fx.findIndex(e=>e.overload):-1
    if(counter>0)earliest+=.32
    if(parallel)for(const e of a.fx){
      earliest=Math.max(earliest,landed.get(e.target)??start)
    }
    let out
    if(big(a)){
      if(parallel){
        const partner=a.type==='duet'?Math.max(busy.get(a.target)??start,landed.get(a.target)??start):start
        // 边线扣篮要在腾空前先拉开机位，普通动作不用等镜头。
        const dunk=a.type==='cast'&&(a.fx[0].moveId??u.id)===0
        const begin=Math.max(setup,ready,partner,landed.get(a.uid)??start,dunk&&Math.min(a.from,a.to)<8?.07:0)
        out=cast(a,u,begin,last,live,pace)
        // 前一招只约束本招的释放，不必等对方收势；合拍只占用搭档双方。
        if(out.release<earliest)out=cast(a,u,stamp(begin+earliest-out.release),last,live,pace)
        // 赛制只有占位主持人，不能因该队员被击倒就中止全场效果。
        for(const uid of a.type==='duet'?[a.uid,a.target]:[a.uid]){
          busy.set(uid,out.finish)
          if(a.type!=='twist')casting.set(uid,out)
        }
        for(const {uid} of a.slides??[])landed.set(uid,out.impact)
        cursor=out.rise
      }else{
        out=cast(a,u,Math.max(until,cursor),last,live,pace)
        cursor=out.finish
      }
    }else{
      const walk=a.type==='advance',hit=a.type==='attack',melee=u.range===1
      // 给同拍其他人的挥击、投射留出可见的前摇，按命中点向前排进技能镜头。
      const windup=parallel?.42:.24*pace
      if(parallel&&(walk||hit)){
        cursor=Math.max(cursor,ready,landed.get(a.uid)??start,
          walk?touched.get(a.uid)??start:stamp(earliest-windup))
      }
      if(walk&&!a.leap){
        cursor=Math.max(cursor,clearAt.get(a.to)??0)
        // 棋格按行编码，单步对角线两端之和相同，代表穿越同一个交点。
        if([7,9].includes(Math.abs(a.to-a.from))){
          const key=a.from+a.to
          cursor=Math.max(cursor,crossings.get(key)??0)
          crossings.set(key,stamp(cursor+.23))
        }
      }
      if(live&&!walk&&!hit)cursor=parallel?earliest:Math.max(cursor,until)
      const release=stamp(cursor+(hit?(melee?.155:.080)*windup/.24:0))
      const impact=stamp(cursor+(hit?windup:(walk?.34:.025)*pace))
      const finish=stamp(cursor+(hit?windup+.145*pace:(walk?.36:.025)*pace))
      out={...a,kind:a.type,start:cursor,release,impact,finish,at:a.fx.map(()=>impact)}
      if(counter>0){
        for(let i=counter;i<out.at.length;i++)out.at[i]=stamp(impact+.25)
      }
      if(parallel&&(hit||walk)){
        busy.set(a.uid,finish)
        if(walk){
          landed.set(a.uid,impact)
          clearAt.set(a.from,cursor)
        }
      }else if(parallel)setup=Math.max(setup,finish)
      if(hit||walk)cursor=stamp(cursor+(parallel?.052:live?.031:.052))
    }
    for(const [i,e] of a.fx.entries()){
      const time=out.at[i]
      if(e.type==='out')clearAt.set(e.to,stamp(time+.165))
      if(parallel){
        // 龙虾按目标记日志，下一名目标会从第一拍开始。后续动作仍要等最晚一次命中。
        contact=out.deck||out.grill?Math.max(contact,time):time
        touched.set(e.target,time)
        // 装备复活与致死可能同帧，即使此刻血条已回升，也不能恢复上一条命的动作。
        if(e.type==='out'||e.type==='revive'){
          const active=casting.get(e.target)
          if(active&&time<active.finish&&active.cutAt==null){
            active.cutAt=time
            for(const uid of active.type==='duet'?[active.uid,active.target]:[active.uid]){
              busy.set(uid,time)
              casting.delete(uid)
            }
          }
        }
        if(e.type==='revive'||e.type==='egg'&&!damaging(e))born.set(e.target,time)
        // 机甲战鸡收翼后才能衔接同一拍的普攻，出生时刻和伤害日志保持不变。
        if(e.type==='egg'&&a.ruling?.[0]?.target===e.target)busy.set(e.target,out.finish)
        if(a.pushed?.[i]!=null)landed.set(e.target,time)
        if(e.type==='slash')landed.set(e.source,time)
        // 吸能、扣能记的是当时的绝对余额，后续出手回能必须在该事件之后。
        for(const [uid] of e.mana??[])landed.set(uid,time)
      }
    }
    until=Math.max(until,out.finish)
    return Object.assign(out,{id:u.id,side:u.side,mode:u.range===1?'melee':'ranged',beat:frame.beat})
  })
  if(parallel)until=Math.max(start,...actions.map(a=>a.cutAt??a.finish))
  const events=actions.flatMap(action=>action.fx.map((e,i)=>({
    ...e,action,i,time:action.at[i],damage:live?damaging(e):wounds.has(e.type)
  })))
  // 每一拍可单独暂停和回看，压缩节奏时仍留够 0.2 秒完成孵化和退场。
  const settle=live&&events.length?Math.max(...events.map(e=>e.time))+.201:0
  const rest=Math.max(until,start+(live?.52:.35))+(last?.55:live&&frame.beat===0?.27:.035)
  const end=stamp(Math.max(rest,settle))
  // 击退步数由下一次记录到的位置确定，不能假设每次蒸汽必然推走一格。
  for(const [i,e] of events.entries())if(live){
    if(e.action.pushed?.[e.i]!=null)e.pushedTo=e.action.pushed[e.i]
  }else if(e.type==='steam'){
    const next=events.slice(i+1).find(f=>f.action===e.action&&f.target===e.target)
    const advance=actions.find(a=>a.start>e.time&&a.type==='advance'&&a.uid===e.target)
    e.pushedTo=next?.to??advance?.from??units.get(e.target).pos
  }
  return {frame,beat:frame.beat,start,end,duration:stamp(end-start),actions,events}
}

// 只在可见事件点保存变化。伤害 n 是真实扣血数，护盾已经在原规则中抵扣。
// 旧录像完全格挡时没有抵扣值，沿用最近确定的盾量，直到破盾或本拍末再校准。
function snapshots(b){
  const after=mapUnits(b.frame.after.units)
  if(b.frame.still)return [{time:b.start,units:after}]
  let units=mapUnits(b.frame.before.units)
  const states=[{time:b.start,units}]
  const marks=b.actions.flatMap(a=>a.type==='advance'||a.type==='attack'?
    [{uid:a.uid,type:a.type,to:a.to,time:a.type==='advance'?a.impact:a.release}]:[])
  for(const a of b.actions){
    const head=a.fx?.[0]
    for(const v of a.pearCheer??[])if(v.stunned)marks.push({uid:v.uid,type:'cheerClear',time:a.impact})
    for(const guest of head?.eggGuests??(head?.bath?[head.bath]:[])){
      if(guest.stunned)marks.push({uid:guest.uid,type:'bathClear',time:a.impact})
    }
  }
  for(const a of b.actions)for(const {uid,to} of a.slides??[])marks.push({uid,to,type:'advance',time:a.impact})
  for(const e of [...marks,...b.events].sort((a,b)=>a.time-b.time)){
    if(states.at(-1).time!==e.time){
      units=new Map(units)
      states.push({time:e.time,units})
    }
    const uid=e.uid??e.target
    const u=units.get(uid)
    const gain=(u,n)=>Math.max(0,Math.min(100,u.mp+n))
    if(e.type==='egg'&&!u){
      const newborn=after.get(uid)
      // 增援可能当拍就出手或挨打，不能把拍末战绩带回登场时刻。
      units.set(uid,{...newborn,hp:newborn.max,pos:e.to,mp:0,shield:0,
        damage:0,taken:0,healing:0,kills:0,casts:0,stun:0})
    }else if((e.type==='bathClear'||e.type==='cheerClear')&&u)units.set(uid,{...u,stun:0})
    else if(e.type==='advance')units.set(uid,{...u,pos:e.to})
    else if(e.type==='attack')units.set(uid,{...u,mp:gain(u,30+(u.mods.charge||0))})
    else if(e.type==='skill'){
      const caster=units.get(e.source)
      if(e.i===0&&!e.action.echoDeck)units.set(e.source,{...caster,mp:0,casts:caster.casts+1})
    }else if(e.type==='revive')units.set(uid,{...u,hp:e.n,pos:e.pushedTo??e.to,revived:true})
    else if(e.type==='heal'){
      units.set(uid,{...u,hp:u.hp+e.n})
      // 自疗时施术者也是目标，取刚刚更新的生命值。
      const source=units.get(e.source)
      units.set(e.source,{...source,healing:source.healing+e.n})
    }else if(e.type==='shield')units.set(uid,{...u,shield:u.shield+e.n})
    else if(e.type==='energy')units.set(uid,{...u,mp:gain(u,e.n)})
    else if(e.type==='miss')units.set(uid,{...u,mp:gain(u,e.dodgeGain??(u.mods.dodge?25:0))})
    else if(e.type==='out'){
      units.set(uid,{...u,hp:0,pos:e.to})
      const source=units.get(e.source)
      units.set(e.source,{...source,kills:source.kills+1})
    }else if(e.damage){
      const drain=e.type==='bolt'&&e.action.moveId===38&&!e.mana
      const mp=drain?Math.max(0,u.mp-60):u.mp
      const shield=e.n>0?0:Math.max(0,u.shield-(e.blocked??0))
      units.set(uid,{...u,mp:Math.min(100,mp+8),hp:Math.max(0,u.hp-e.n),pos:e.pushedTo??e.to,shield,taken:u.taken+e.n})
      const source=units.get(e.source)
      units.set(e.source,{...source,damage:source.damage+e.n,pos:e.type==='slash'?e.from:source.pos})
    }
    if(e.mana)for(const [id,mp] of e.mana)units.set(id,{...units.get(id),mp})
  }
  states.push({time:b.end-.02,units:after})
  return states
}

// 输入只来自原对局的逐拍记录。回看直接定位这拍的起始快照，绝不重新结算。
export function createScore(match){
  let duration=0
  const beats=match.frames.map((frame,index)=>{
    const b=arrange(frame,duration,index===match.frames.length-1&&(!match.live||!!match.result),match.live)
    duration=b.end
    return {...b,index}
  })
  const states=beats.map(snapshots)
  // 原始日志按目标分组，播放器对外按发生时间给出事件，同帧保留结算顺序。
  const allEvents=beats.flatMap(b=>b.events).sort((a,b)=>a.time-b.time)
  function at(seconds,reduced=false){
    const time=Math.min(duration,Math.max(0,seconds))
    const b=beats.find(b=>time<b.end)??beats.at(-1)
    const {index,beat,frame,start,end}=b
    const t=end===start?1:(time-start)/(end-start)
    const units=states[index].findLast(s=>s.time<=time).units
    const alive=[0,0]
    for(const u of units.values())if(u.hp>0&&!u.summon)alive[u.side]++
    const actions=b.actions.filter(a=>time>=a.start&&time<(a.cutAt??a.finish)&&
      (!match.live||!big(a)||a.type==='twist'||units.get(a.uid)?.hp>0&&(a.type!=='duet'||units.get(a.target)?.hp>0)))
    const casts=actions.filter(big)
    const focus=casts[0]??null
    const ended=time===duration&&(!match.live||typeof match.result?.won==='boolean')
    const phase=focus?pose[[focus.rise,focus.peak,focus.release,focus.impact,focus.returnAt,focus.finish].findIndex(v=>time<v)]:
      ended?'ended':match.phase==='plan'?'plan':time<beats[0].actions[0]?.start?'intro':'battle'
    const events=allEvents.filter(e=>e.time<=time&&e.time>time-.72)
    return {match,index,beat,frame,time,duration,t,ended,reduced,units,alive,actions,casts,focus,phase,events,sheet:b}
  }
  return {duration,beats,events:allEvents,at}
}
