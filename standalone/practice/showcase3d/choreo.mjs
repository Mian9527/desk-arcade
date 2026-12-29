const clamp=n=>Math.min(1,Math.max(0,n))
const ramp=(t,a,b)=>clamp((t-a)/(b-a))
const smooth=t=>t*t*(3-2*t)

const isCast=a=>a.type==='cast'||a.type==='duet'||a.type==='cue'
const strike=a=>a.type==='attack'||isCast(a)
const damage=new Set(['hit','crit','reflect','burst','ball','egg','bolt','steam','grill','slash','stun'])
const first=(map,uid,t)=>map.set(uid,Math.min(t,map.get(uid)??1))

// 每拍一次编排。所有时点都以本拍进度表示，控制器的倍速、暂停不影响攻防先后。
export function scoreFrame(frame){
  const units=new Map(frame.after.units.map(u=>[u.uid,u]))
  const existing=new Set(frame.before.units.map(u=>u.uid))
  const hits=new Map(),births=new Map(),birthCells=new Map(),deaths=new Map()
  const cleared=new Map()
  const paired=frame.actions.some(a=>a.type==='duet')
  const ordinary=frame.actions.filter(a=>strike(a)&&a.type!=='duet')
  let index=0,best=0,focus=null
  const actions=frame.actions.map(a=>{
    const src=units.get(a.uid),duet=a.type==='duet'
    const mode=src.range===1?'melee':'ranged'
    const lo=paired?.54:.38
    const impact=duet?.33:!strike(a)?.12:
      ordinary.length===1?.57:lo+(.78-lo)*(index++/(ordinary.length-1))
    const flight=duet?.16:isCast(a)?.19:mode==='ranged'?.15:.035
    const release=Math.max(0,impact-flight)
    const start=Math.max(0,release-(isCast(a)?.27:.19),births.get(a.uid)??0)
    const finish=Math.min(.97,release+(isCast(a)?.22:.2))
    // 同一发连击与合拍分次落下。每个 out 与触发它的最后一次伤害同时结算。
    const at=[]
    let when=impact,chain=0,landing,balls=0
    for(const e of a.fx){
      const born=e.type==='egg'&&!existing.has(e.target)&&!births.has(e.target)
      const hit=damage.has(e.type)&&units.get(e.target)?.side!==e.side
      if(born||hit){
        if(e.type==='slash')landing??=e.from
        const second=landing!=null&&e.type==='slash'&&e.from!==landing
        if(e.type==='ball')when=Math.min(.89,impact+balls++*.072)
        else if(duet&&born&&balls)when+=.022
        else if(second)when=Math.min(.89,impact+.19)
        else when=Math.max(when,impact+Math.min(chain++*.017,.065))
        if(born){
          when=Math.max(when,cleared.get(e.to)??0)
          births.set(e.target,when)
          birthCells.set(e.target,e.to)
        }
        else first(hits,e.target,when)
      }
      if(e.type==='out'){
        deaths.set(e.target,when)
        cleared.set(e.to,when)
      }
      at.push(e.type==='skill'||e.type==='duet'?release:when)
    }
    const action={...a,mode,start,release,impact,finish,at}
    const priority=(duet?4000:isCast(a)?3000:a.type==='attack'?1000:0)
    const weight=priority?priority+Number(!!src.captain)*50+Number(!src.summon)*20+a.fx.length:0
    if(weight>best){best=weight;focus=action}
    return action
  })
  return {actions,focus,hits,births,birthCells,deaths}
}


const pulse=t=>Math.sin(Math.PI*clamp(t))
const mix=(a,b,t)=>a+(b-a)*t
const facing=(side,x,z)=>{
  const base=side?-.69:.69
  return Math.max(-.98,Math.min(.98,.52*base+.53*x/(Math.hypot(x,z)||1)))
}

// 同格交接留出退场时间。对角线交叉时先后通过，突袭按每次斩击的真实起点落地。
function paths(frame,timeline,cells){
  const occupy=new Map(frame.before.units.filter(u=>u.hp>0).map(u=>[u.pos,u.uid]))
  const fallen=new Map(),replaceAt=new Map()
  const paths=new Map(),crossings=new Map(),pushes=new Map(),clearing=new Map()
  for(const u of frame.before.units)paths.set(u.uid,{pos:u.pos,steps:[]})
  for(const u of frame.after.units)if(!paths.has(u.uid))
    paths.set(u.uid,{pos:timeline.birthCells.get(u.uid)??u.pos,steps:[]})
  function add(uid,to,begin,stop,kind){
    const path=paths.get(uid)
    const p=path.pos
    if(p===to)return
    const walk=kind==='walk'
    const height=walk?0:kind==='push'?.115:1.52
    const start=cells[p],end=cells[to]
    const dx=end.x-start.x,dz=end.z-start.z
    const stride=Math.hypot(dx,dz)
    const prior=path.steps.at(-1)
    // 先行一步紧接击退时，要给下一段留出起跳时间。
    if(prior)prior.stop=Math.min(prior.stop,.94)
    begin=Math.max(begin,prior?.stop??timeline.births.get(uid)??0)
    if(walk){
      const previous=occupy.get(to)
      // 击退的终点稍后才补入路径，补位者仍须等这一击落下。
      begin=Math.max(begin,clearing.get(to)??0)
      const out=timeline.deaths.get(fallen.get(to))
      if(out!=null)begin=Math.max(begin,out+.07)
      const leaving=paths.get(previous)?.steps.findLast(s=>s.start===end)
      if(leaving)begin=Math.max(begin,leaving.begin+.05)
      if(Math.abs(dx)===1&&Math.abs(dz)===1){
        // 第一个行人也可能刚刚等过退场，错开两人实际经过交点的时刻。
        begin=Math.max(begin,crossings.get(p+to)??0)
        crossings.set(p+to,Math.max(.495,begin+.24))
      }
    }
    begin=Math.min(begin,.94)
    stop=Math.min(.99,Math.max(stop,begin+(walk?.45:.12)))
    // 多格击退沿弧线侧滑，给沿途突袭和退场者让出中线。
    const sway=kind==='push'&&stride>1.5?.38:0
    path.steps.push({start,end,begin,stop,height,walk,stride,sway})
    path.pos=to
    // 退场可以与下一位的起步相交，但要在其抵达前收完。
    const fallenId=fallen.get(to)
    if(fallenId!=null&&fallenId!==uid)first(replaceAt,fallenId,mix(begin,stop,walk?.55:.65))
    occupy.set(to,uid)
  }
  function push(uid,to){
    const when=pushes.get(uid)??timeline.hits.get(uid)??.48
    add(uid,to,when,when+.16,'push')
  }
  for(const a of timeline.actions){
    if(a.type==='advance'){
      push(a.uid,a.from)
      const begin=.025+(Math.abs(a.uid*7)%13)*.009
      add(a.uid,a.to,begin,begin+.61,'walk')
    }
    a.fx.forEach((e,i)=>{
      if(e.type==='out')fallen.set(e.to,e.target)
      if(e.type==='egg'&&timeline.births.get(e.target)===a.at[i]){
        const previous=fallen.get(e.to)
        if(previous!=null)first(replaceAt,previous,a.at[i])
        occupy.set(e.to,e.target)
      }
      if(e.type==='steam'){
        first(pushes,e.target,a.at[i])
        clearing.set(e.to,a.at[i])
      }
      if(e.type==='slash')add(e.source,e.from,a.at[i]-.26,a.at[i],'slash')
    })
  }
  for(const u of frame.after.units)push(u.uid,u.pos)
  // 减少动态时直接跳格。在全体击退路径编排完后，再按每格的离开时点安排补位。
  const departures=new Map()
  for(const {steps} of paths.values())for(const step of steps){
    step.snap=(step.begin+step.stop)/2
    if(!departures.has(step.start))departures.set(step.start,[])
    departures.get(step.start).push(step)
  }
  for(const {steps} of paths.values())for(const step of steps){
    for(const leaving of departures.get(step.end)??[]){
      if(leaving.begin<step.stop&&!steps.includes(leaving))step.snap=Math.max(step.snap,leaving.snap)
    }
  }
  // 新增援应当等被击退者离开原格后才破壳。
  for(const [uid,pos] of timeline.birthCells){
    const leaving=departures.get(cells[pos])?.findLast(s=>!paths.get(uid).steps.includes(s))
    if(!leaving)continue
    const born=timeline.births.get(uid)
    if(born>=leaving.snap)continue
    timeline.births.set(uid,leaving.snap)
    for(const a of timeline.actions)a.fx.forEach((e,i)=>{
      if(e.type==='egg'&&e.target===uid&&a.at[i]===born)a.at[i]=leaving.snap
    })
  }
  return {routes:paths,replaceAt}
}

// 面向前方斜侧，转到攻击方向时仍能看清表情。每个轨道只在换拍时生成。
function track(model,a,b,timeline,cells,steps,replaceAt){
  const uid=b.uid
  const actions=timeline.actions.filter(v=>v.uid===uid)
  const shots=actions.filter(strike)
  const duo=timeline.actions.find(v=>v.type==='duet'&&v.target===uid)
  if(duo)shots.unshift(duo)
  const hit=timeline.hits.get(uid)
  const birth=timeline.births.get(uid),death=timeline.deaths.get(uid)
  const exit=death==null?1:Math.min(1,death+.16,replaceAt??1)
  const mode=a.range===1?'melee':'ranged'
  const rest=b.side?-.68:.68
  const direction=shots.map(s=>{
    const aim=s.fx.find(e=>e.source===uid&&e.target!==uid&&damage.has(e.type))
    const cell=cells[aim?.to??s.to]
    const origin=cells[s.from]
    const x=cell.x-origin.x,z=cell.z-origin.z
    const len=Math.hypot(x,z)||1
    return {shot:s,x:x/len,z:z/len,angle:facing(b.side,x,z)}
  })
  for(const s of steps)s.angle=facing(b.side,s.end.x-s.start.x,s.end.z-s.start.z)
  function animate(t,time,reduced){
    const down=death==null?0:reduced||exit<=death?Number(t>=death):ramp(t,death,exit)
    model.visible=(birth==null||birth<=t)&&down<1
    if(!model.visible)return
    const rise=birth==null||reduced?1:ramp(t,birth,birth+.10)
    model.scale.setScalar(.08+.92*smooth(rise)+.11*pulse(rise))
    let walk=0,stride=0
    const hitPhase=hit==null||reduced?0:ramp(t,hit,hit+.14)
    model.position.copy(cells[a.pos])
    model.rotation.y=rest
    for(const step of steps){
      if(reduced){
        if(t<step.snap)break
        model.position.copy(step.end)
        continue
      }
      if(t<step.begin)break
      if(t>=step.stop){model.position.copy(step.end);continue}
      const phase=ramp(t,step.begin,step.stop)
      const progress=smooth(phase)
      model.position.lerpVectors(step.start,step.end,progress)
      model.position.y+=4*step.height*phase*(1-phase)
      if(step.sway){
        const shift=step.sway*pulse(phase)/step.stride
        model.position.x-=shift*(step.end.z-step.start.z)
        model.position.z+=shift*(step.end.x-step.start.x)
      }
      walk=step.walk?Math.min(1,pulse(phase)*2):0
      stride=progress*step.stride
      model.rotation.y=mix(rest,step.angle,walk)
      break
    }
    let attack=0,cast=0
    if(!reduced)for(const {shot:s,x,z,angle} of direction){
      if(t<s.start||t>=s.finish)continue
      const magic=isCast(s)
      const split=magic?.65:.54
      const p=t<s.release?split*ramp(t,s.start,s.release):mix(split,1,ramp(t,s.release,s.finish))
      if(magic)cast=p
      else attack=p
      const envelope=pulse(p)
      const forward=(mode==='melee'?.122:.045)*pulse((p-.26)/.67)-.05*pulse(p/.37)
      model.position.x+=x*forward
      model.position.z+=z*forward
      model.rotation.y=mix(model.rotation.y,angle,envelope)
    }
    model.userData.pose?.({time,walk,stride,attack,cast,hit:hitPhase,down,mode,reduced})
  }
  return animate
}

export function createChoreo(THREE,{models,point}){
  const cells=Array.from({length:48},(_,i)=>point(i))
  const media=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
  let previous,timeline,tracks
  return {
    update(ctx){
      const {frame,t}=ctx
      const reduced=ctx.reduced??media?.matches??false
      if(previous!==frame){
        timeline=scoreFrame(frame)
        previous=frame
        tracks=[]
        const initial=new Map(frame.before.units.map(u=>[u.uid,u]))
        const {routes,replaceAt}=paths(frame,timeline,cells)
        for(const [uid,model] of models){
          model.visible=false
          const a=initial.get(uid)
          const b=frame.after.units.find(u=>u.uid===uid)
          if(!b||a?.hp===0)continue
          const start=a??{...b,pos:timeline.birthCells.get(uid)??b.pos}
          tracks.push(track(model,start,b,timeline,cells,routes.get(uid).steps,replaceAt.get(uid)))
        }
      }
      ctx.timeline=timeline
      ctx.actions=timeline.actions
      ctx.focus=timeline.focus
      for(const animate of tracks)animate(t,ctx.time,reduced)
    },
    dispose(){previous=timeline=tracks=null}
  }
}
