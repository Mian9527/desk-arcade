import { heroes, leaders, cues, piece } from './roster.mjs'
import { duets } from './duets.mjs'
import { start, step } from './rules.mjs'
import { attackPreview } from './attack-preview.mjs'

// 试招是独立的练习局。固定站位和出手顺序，伤害、召唤、击退等全部走对战规则。
export function sample(id,kind='skill',pairId=null){
  if(kind==='attack')return attackPreview(id)
  if(!Number.isInteger(id)||!heroes[id])throw Error('没有这名队员')
  if(!['skill','cue','duet'].includes(kind))throw Error('没有这种试招')
  const cue=kind==='cue'
  if(cue&&!cues[id])throw Error('这名队员没有救场技能')
  const pair=kind==='duet'?duets[pairId]:null
  if(kind==='duet'&&(!Number.isInteger(pairId)||!pair||![pair.a,pair.b].includes(id)))throw Error('没有这组合拍')
  const team=pair?[pair.a,pair.b]:[id]
  const leader=team.find(n=>leaders.includes(n))??0
  const plan=step(start('showcase',1325,'studio'),'pick',leader)
  for(const n of [14,29,13])if(team.length<3&&!team.includes(n))team.push(n)
  plan.squad=team.map((n,i)=>({...piece(plan,n,[19,27,17][i],2),captain:n===leader}))
  plan.rival={name:'陪练组',stage:0,spots:[],boss:-1,twist:-1,line:
    [[12,20],[11,28],[13,21],[29,22]].map(([id,pos],i)=>({uid:-1-i,id,pos,star:2,gear:[]}))}
  const before=step(plan,'fight')
  const f=before.fight
  f.beat=kind==='skill'?2:3
  f.fx=[]
  f.units=f.units.filter(u=>!u.summon)
  for(const u of f.units){
    const active=kind==='skill'&&u.uid===plan.squad[0].uid
    u.tempo=active?100:-100
    u.mp=active?100:u.pos===21?90:35
    u.hp=Math.floor(u.max*(u.side?u.pos===21?.5:.9:active?.54:.37))
    if(!u.side)u.pos=plan.squad.find(v=>v.uid===u.uid).pos
    if((kind==='skill'&&id===22||cue&&id===7||pairId===21)&&u.uid===plan.squad[2].uid)u.hp=0
  }
  const after=step(before,cue?'cue':'tick')
  const [title,desc]=cue?cues[id]:pair?[pair.name,pair.text]:[heroes[id].skill,heroes[id].desc]
  return {before,after,title,desc,id,kind,pairId}
}
