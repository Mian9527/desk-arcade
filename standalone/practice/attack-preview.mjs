import { heroes, piece } from './roster.mjs'
import { bosses } from './rivals.mjs'
import { start, step } from './rules.mjs'
import { weapons } from './weapons.mjs'

// 首领头像在图集中的排序和首领编号不同。入口统一按武器编号排序。
export const owners=[
  ...heroes.map(h=>({name:h.name,face:h.id})),
  ...bosses.map(({name,face},boss)=>({name,face,boss})),
  {name:'小鸡',face:10,hatch:{atk:25,max:135,child:false}},
  {name:'机甲鸡',face:17,hatch:{atk:48,max:400,child:false}},
  {name:'分裂鸡',face:10,hatch:{atk:13,max:48,child:true}}
]

// 复用正式单拍。首领保留红方身份，陪练不走位、不反击。
export function attackPreview(id){
  if(!Number.isInteger(id)||!owners[id])throw Error('没有这件武器')
  const {face,boss,hatch}=owners[id]
  const red=boss!=null
  const dummy=face===12?11:12
  const plan=step(start('showcase',1325,'studio'),'pick',0)
  plan.squad=[piece(plan,red?dummy:face,27,2)]
  plan.rival={name:'陪练组',stage:0,spots:[],boss:-1,twist:-1,line:[
    {uid:-1,id:red?face:dummy,boss,star:red?1:2,pos:28,gear:[]}
  ]}
  const before=step(plan,'fight')
  const f=before.fight
  f.demoAttack=true
  f.seed=1 // 固定普攻演示，避免每次都触发暴击。
  f.fx=[]
  const a=f.units.find(u=>u.side===Number(red))
  const b=f.units.find(u=>u.side!==a.side)
  if(hatch){
    Object.assign(a,{summon:true,chick:true,star:1,range:1,...hatch,hp:hatch.max})
  }
  const span=Math.min(3,a.range)
  const left=27-Math.floor(span/2)
  a.pos=red?left+span:left
  b.pos=red?left:left+span
  a.tempo=100
  a.mp=0
  b.tempo=-100
  b.range=Math.max(b.range,span)
  const {name,action,desc}=weapons[id]
  return {id,kind:'attack',title:name+' · '+action,desc,before,after:step(before,'tick')}
}
