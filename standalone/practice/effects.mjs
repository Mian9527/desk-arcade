import { attackPaths } from './flat.mjs'
import { actor } from './rivals.mjs'
import { heroes } from './roster.mjs'
import { duets } from './duets.mjs'

const nameOf=u=>u?(u.summon?(u.chick?(u.id===17?'机甲鸡':'小鸡'):'分身·'+actor(u).name):actor(u).name):'舞台'
const signed=n=>n<0?'−'+Math.abs(n):'+'+n

function targetText(t){
  return [
    t.damage&&'−'+t.damage, t.heal&&'+'+t.heal, t.shield&&'盾 +'+t.shield,
    t.energy&&'能量 '+signed(t.energy), t.stun&&'眩晕', t.out&&'退场', t.revive&&'复活',
    t.note
  ].filter(Boolean).join(' · ')||'生效'
}

function summarize(targets){
  const sum=k=>targets.reduce((total,v)=>total+Number(v[k]||0),0)
  const parts=[]
  if(sum('damage'))parts.push(sum('damage')+' 伤害')
  if(sum('out'))parts.push('退场 '+sum('out')+' 人')
  if(sum('summon'))parts.push('召唤 '+sum('summon'))
  if(sum('revive'))parts.push('复活 '+sum('revive')+' 人')
  if(sum('stun'))parts.push('眩晕 '+sum('stun')+' 人')
  if(sum('heal'))parts.push('回复 '+sum('heal'))
  if(sum('shield'))parts.push('护盾 +'+sum('shield'))
  if(sum('energy'))parts.push('能量 '+signed(sum('energy')))
  if(!parts.length)parts.push(targets[0]?.text||'发动')
  const count=targets.filter(v=>v.damage).length
  if(count>1&&parts.length===1)parts.unshift(count+' 人')
  return parts.slice(0,2).join(' · ')
}

// 战报与画布共用同一次读招。先按招式切分，再以人物编号汇总，不能按格子合并击退和分身。
function focusAction(f,units,head,events){
  const targets=new Map()
  for(const e of events){
    if(e.text==='传球')continue
    const uid=e.text==='断电'?e.source:e.target
    const u=units.get(uid)
    if(!u)continue
    if(!targets.has(uid))targets.set(uid,{
      uid,pos:u.pos,name:nameOf(u),side:u.side,face:actor(u).id,at:e.to,
      damage:0,heal:0,shield:0,energy:0,out:false,stun:false,revive:false,summon:false
    })
    const t=targets.get(uid)
    if(['heal','shield','energy'].includes(e.type))t[e.type]+=e.n
    else if(['out','stun','revive'].includes(e.type)){
      t[e.type]=true
      if(e.type==='revive')t.heal+=e.n
    }else t.damage+=e.n
    if(e.type==='egg'&&u.summon&&e.text&&e.text!=='挡')t.summon=true
    if(e.text)t.note=e.text
  }
  const list=[...targets.values()]
  for(const t of list)t.text=targetText(t)
  const source=units.get(head.source),mate=head.type==='duet'?units.get(head.target):null
  const captain=head.type==='cue'?heroes[f.turns.find(t=>t[1]==='cue')?.[2]]:null
  const who=head.type==='challenge'?'规则挑战':head.type==='twist'?'临时赛制':captain?.name||nameOf(source)+(mate?' ＋ '+nameOf(mate):'')
  let summary=summarize(list)
  if(head.type==='scoreCall'&&f.scoreCall){
    if(head.scoreCall==='warning')summary='锁定 '+f.scoreCall.targets.length+' 人'
    if(head.scoreCall==='cancelled'||head.scoreCall==='countered')summary='第 '+f.scoreCall.due+' 拍不再追击'
  }
  return {beat:f.beat,type:head.type,side:head.side,source:head.source,from:head.from,
    actor:who,face:captain?.id??(source?actor(source).id:0),mate:mate?actor(mate).id:null,
    origin:source?.pos??head.from,partner:mate?.pos,boss:source?.boss,captain:source?.captain,
    summoned:source?.summon,moveId:head.moveId,title:head.text,summary,targets:list,events}
}

const tier={eight:7,cue:6,duet:5,twist:4,skill:3,scoreCall:2,challenge:2,hit:1}
const basic={hit:'普攻',crit:'暴击',reflect:'反伤',miss:'闪避',egg:'增援',heal:'治疗',shield:'护盾',grill:'灼烧',stun:'眩晕',revive:'复活'}
function priority(m){
  const total=m.targets.reduce((n,t)=>n+t.damage+t.heal+t.shield+t.energy,0)
  return tier[m.type]*10000+(m.boss!=null?1700:m.captain?1400:m.summoned?-850:0)
    +(m.targets.some(t=>t.out||t.revive)?1100:0)+Math.min(900,total)
}

// 同一拍的多招有完整边界。普攻和持续效果则按来源合并，让召唤群不挤掉队长或首领。
export function beatReport(f){
  if(!f?.fx.length)return []
  const units=new Map(f.units.map(u=>[u.uid,u]))
  const list=[],rest=new Map()
  // 羁绊、读谱中断和挑战规则都可能嵌在其他招式内。按事件边界拆开，避免同一命中重复记账。
  function report(head,start,end){
    const events=[]
    // 直播只传入已播放的事件，动作头上的 span 仍是整招长度。
    for(let j=start;j<end&&j<f.fx.length;j++){
      const e=f.fx[j]
      if(e.type==='eight'||e.type==='scoreCall'||e.type==='challenge'){
        report(e,j+1,j+1+e.span)
        j+=e.span
      }else events.push(e)
    }
    list.push(focusAction(f,units,head,events))
  }
  for(let i=0;i<f.fx.length;i++){
    const e=f.fx[i]
    if(tier[e.type]>1){
      let span=e.span
      if(span==null){
        span=0
        while(f.fx[i+1+span]&&!tier[f.fx[i+1+span].type])span++
      }
      report(e,i+1,i+1+span)
      i+=span
    }else{
      if(!rest.has(e.source))rest.set(e.source,[])
      rest.get(e.source).push(e)
    }
  }
  for(const events of rest.values()){
    const first=events[0]
    list.push(focusAction(f,units,{...first,type:'hit',text:basic[first.type]||'追击'},events))
  }
  return list.sort((a,b)=>priority(b)-priority(a))
}

export function focusBeat(f){
  return beatReport(f)[0]??null
}

// 图案按技能归属分配，救场由替补代放时仍保留原队长的标志。
const moves=[
  'ball','chick','equalizer','whip','voice','echo','melon','meadow','dragon',
  'shield','egg','burst','shield','clock','heal','equalizer','slash','egg',
  'ball','meadow','shield','echo','revive','slash','ball','fist','ball',
  'burst','battery','equalizer','shield','heal','clock','clock','whip','egg',
  'corn','cat','battery','grill','steam','fist'
]
const bosses=['clock','ball','chick','equalizer','slash','clock','whip','burst','ball','egg','shield','revive']
const pairs=[
  'ball','chick','equalizer','whip','screen','echo','melon','fist','shield',
  'hatchBall','ball','ball','scan','echo','egg','clock','heal','grill',
  'slash','shield','ball','revive','burst','clock','egg','corn','cat',
  'battery','grill','steam','fist','corn','battery','steam','foam','retake','taiBolt','taiSpring'
]
function signature(m){
  if(m.type==='cue'&&m.face===4)return 'band'
  if(m.type==='eight')return ({篮球风暴:'ball',连续演出:'equalizer',机甲继承:'egg',再孵化:'egg',断带狂暴:'whip'})[m.title]||'burst'
  if(m.type==='duet')return pairs[duets.find(d=>d.name===m.title)?.id]||'burst'
  if(m.type==='hit')return 'hit'
  if(m.type==='twist'||m.type==='challenge')return 'clock'
  if(m.boss!=null&&m.type!=='cue')return bosses[m.boss]||'burst'
  return moves[m.moveId??m.face]||'burst'
}

function impact(t){
  if(t.damage)return '−'+t.damage
  if(t.revive)return '复活'
  if(t.summon)return t.note||'增援'
  if(t.heal)return '+'+t.heal
  if(t.shield)return '盾+'+t.shield
  if(t.energy)return '能'+signed(t.energy)
  return t.stun?'眩晕':t.note
}

export function effectPlan(f,detail='focus',ms=690,reduced=false){
  const main=focusBeat(f)
  const still=reduced||detail==='quiet'||ms<300
  const full=detail==='full'&&!still
  if(!main)return {main:null,labels:[],trails:[],marks:[],still,full}
  const motif=signature(main)
  const targets=[...main.targets].sort((a,b)=>Number(!!b.damage)-Number(!!a.damage))
  const cells=new Set()
  const marks=[]
  for(const t of targets){
    if(cells.has(t.pos)||marks.length>=(full?10:still?3:6))continue
    cells.add(t.pos)
    marks.push({...t,label:impact(t)})
  }
  const limit=full?6:still||motif==='hit'||ms<500?1:3
  const labels=marks.filter(t=>t.label).slice(0,limit)
  const trails=still||motif==='hit'?[]:marks.slice(0,full?3:1)
  const paths=attackPaths(f)
  const attacks=still?paths.filter(p=>motif==='hit'&&p.source===main.source&&!p.bounce).slice(-1):paths
  return {main,motif,still,full,labels,trails,marks,attacks}
}
