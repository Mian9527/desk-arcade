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
  const cinematic=dunk?(final?[.60,.60,.31,.24,.25,.66]:[.44,.52,.19,.19,.30,.52]):
    duet?[.15,.78,.20,.28,.30,.34]:
    moveId===37?[.10,.62,.15,.27,.36,.30]:[.09,.57,.13,.20,.235,.285]
  const rhythm=!live?cinematic:dunk?(final?[.44,.52,.19,.19,.30,.52]:[.30,.36,.14,.16,.22,.38]):
    a.stunt==='retake'?[.09,.24,.08,.15,.39,.19]:
    a.dub==='snap'?[.09,.21,.08,.10,.64,.18]:
    duet||a.type==='cue'?[.09,.43,.10,.16,.17,.24]:[.06,.36,.08,.13,.13,.18]
  const scale=dunk||duet||a.type==='cue'||source.boss!=null?1:pace
  let time=start
  const [rise,peak,release,impact,returnAt,finish]=rhythm.map(span=>time=stamp(time+span*scale))
  const at=strikes(a.fx,release,impact,returnAt,live)
  if(a.stunt==='retake'){
    const second=a.fx.findIndex((e,i)=>i>1&&e.type==='burst'&&e.source===a.uid)
    if(second>0)for(let i=second;i<at.length;i++)at[i]=stamp(impact+.26)
  }
  return {...a,kind:dunk?'dunk':a.type,moveId,dunk,start,rise,peak,release,impact,returnAt,finish,at}
}

// 普攻交错推进，镜头一次只跟一记大招。所有时刻为全场绝对秒，跨拍回拖也无需累积 dt。
function arrange(frame,start,last,live){
  if(frame.still)return {frame,beat:frame.beat,start,end:start,duration:0,actions:[],events:[]}
  const units=mapUnits(frame.after.units)
  const clearAt=new Map(),crossings=new Map()
  // 实战同拍四人以上开招时压紧普通动作，保留每个独立的提醒与命中时间。
  const density=live?frame.actions.filter(big).length:0
  const pace=density<4?1:Math.max(.67,.84-.043*(density-4))
  // 实战同拍混有普通动作时，镜头与出手分开排。只有大招占镜头，事件依旧按战斗日志落地。
  const parallel=density>0&&frame.actions.some(a=>a.type==='attack'||a.type==='advance')
  const busy=new Map(),landed=new Map(),touched=new Map(),born=new Map()
  let camera=start,contact=start
  let cursor=!live&&frame.beat===1?1.26:start,until=cursor
  const actions=frame.actions.map(a=>{
    const u=units.get(a.uid)
    const ready=Math.max(busy.get(a.uid)??start,born.get(a.uid)??start,born.get(a.target)??start)
    // 确保受击时目标已走到记录的位置。致退场的伤害还须等对方完成自己的出手。
    let earliest=contact
    if(parallel)for(const e of a.fx){
      earliest=Math.max(earliest,landed.get(e.target)??start)
      if(e.type==='out')earliest=Math.max(earliest,busy.get(e.target)??start)
    }
    let out
    if(big(a)){
      if(parallel){
        const partner=a.type==='duet'?busy.get(a.target):null
        // 边线扣篮要在腾空前先拉开机位，普通动作不用等镜头。
        const dunk=a.type==='cast'&&(a.fx[0].moveId??u.id)===0
        const begin=Math.max(camera,ready,partner??start,dunk&&Math.min(a.from,a.to)<8?.07:0)
        out=cast(a,u,begin,last,live,pace)
        // 允许前一批普攻在升空时命中，但不能越过大招的首个事件。
        if(out.release<earliest)out=cast(a,u,stamp(begin+earliest-out.release),last,live,pace)
        camera=out.finish
        busy.set(a.uid,camera)
        if(a.type==='duet')busy.set(a.target,camera)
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
      if(parallel&&(hit||walk)){
        busy.set(a.uid,finish)
        if(walk){
          landed.set(a.uid,impact)
          clearAt.set(a.from,cursor)
        }
      }else if(parallel)camera=Math.max(camera,finish)
      if(hit||walk)cursor=stamp(cursor+(parallel?.052:live?.031:.052))
    }
    for(const [i,e] of a.fx.entries()){
      const time=out.at[i]
      if(e.type==='out')clearAt.set(e.to,stamp(time+.165))
      if(parallel){
        contact=time
        touched.set(e.target,time)
        if(e.type==='revive'||e.type==='egg'&&!damaging(e))born.set(e.target,time)
        if(a.pushed?.[i]!=null)landed.set(e.target,time)
        if(e.type==='slash')landed.set(e.source,time)
        // 吸能、扣能记的是当时的绝对余额，后续出手回能必须在该事件之后。
        for(const [uid] of e.mana??[])landed.set(uid,time)
      }
    }
    until=Math.max(until,out.finish)
    return {...out,id:u.id,side:u.side,mode:u.range===1?'melee':'ranged',beat:frame.beat}
  })
  const events=actions.flatMap(action=>action.fx.map((e,i)=>({
    ...e,action,i,time:action.at[i],damage:live?damaging(e):wounds.has(e.type)
  })))
  // 每一拍可单独暂停和回看，压缩节奏时仍留够 0.2 秒完成孵化和退场。
  const settle=live&&events.length?events.at(-1).time+.201:0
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
    }else if(e.type==='advance')units.set(uid,{...u,pos:e.to})
    else if(e.type==='attack')units.set(uid,{...u,mp:gain(u,30+(u.mods.charge||0))})
    else if(e.type==='skill'){
      const caster=units.get(e.source)
      if(e.i===0)units.set(e.source,{...caster,mp:0,casts:caster.casts+1})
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
  const allEvents=beats.flatMap(b=>b.events)
  function at(seconds,reduced=false){
    const time=Math.min(duration,Math.max(0,seconds))
    const b=beats.find(b=>time<b.end)??beats.at(-1)
    const {index,beat,frame,start,end}=b
    const t=end===start?1:(time-start)/(end-start)
    const units=states[index].findLast(s=>s.time<=time).units
    const alive=[0,0]
    for(const u of units.values())if(u.hp>0&&!u.summon)alive[u.side]++
    const actions=b.actions.filter(a=>time>=a.start&&time<a.finish)
    const focus=actions.find(big)??null
    const ended=time===duration&&(!match.live||typeof match.result?.won==='boolean')
    const phase=focus?pose[[focus.rise,focus.peak,focus.release,focus.impact,focus.returnAt,focus.finish].findIndex(v=>time<v)]:
      ended?'ended':match.phase==='plan'?'plan':time<beats[0].actions[0]?.start?'intro':'battle'
    const events=allEvents.filter(e=>e.time<=time&&e.time>time-.72)
    return {match,index,beat,frame,time,duration,t,ended,reduced,units,alive,actions,focus,phase,events,sheet:b}
  }
  return {duration,beats,events:allEvents,at}
}
