import { heroes, leaders, cues, piece } from './roster.mjs'
import { duets } from './duets.mjs'
import { start, step } from './rules.mjs'
import { attackPreview } from './attack-preview.mjs'
import { recipe } from './gear.mjs'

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
  // 鸡皇两侧留空孵鸡。传球组合并排，避免队友遮住手势。
  // 天堂级返场分开两道治疗光柱，给左侧返场者留出下降空间。
  const positions=pair?.id===16?[18,19,33]:pair?.id===35?[19,18,40]:pair?.id===17?[19,18,33]:pair?.id===37?[17,18,35]:kind==='skill'&&id===18?[18,33,40]:kind==='skill'&&id===14?[19,33,17]:kind==='skill'&&id===12?[18,35,9]:kind==='skill'&&id===15?[19,33,34]:kind==='skill'&&id===10?[27,17,34]:(pair?.id===8||pair?.id===34)?[18,19,40]:pair?.id===13?[17,18,35]:pair?.id===12?[17,18,27]:cue&&id===8?[18,33,16]:pair?.id===6?[18,19,40]:pair?.id===14?[27,26,19]:pair?.id===7?[18,19,33]:pair?.id===4?[18,19,25]:cue&&id===7?[19,34,17]:cue&&id===6?[18,33,35]:pair?.id===5?[19,18,40]:kind==='skill'&&id===8?[19,34,35]:pair?.id===2?[17,26,40]:kind==='skill'&&(id===6||id===9)?[19,33,35]:(kind==='skill'||cue)&&id===2?[18,33,35]:pair?.id===25?[9,1,27]:pair?.id===1?[17,18,40]:(cue||kind==='skill')&&id===1?[1,25,27]:pair?.id===11?[19,18,25]:pair?.id===10?[18,19,25]:[19,27,17]
  plan.squad=team.map((n,i)=>({...piece(plan,n,positions[i],2),captain:n===leader}))
  if(cue&&id===37)plan.squad[1].pos=34
  if(kind==='skill'&&id===35)plan.squad.forEach((u,i)=>u.pos=[27,19,33][i])
  if(pair?.id===32)plan.squad.forEach((u,i)=>u.pos=[18,19,33][i])
  plan.rival={name:'陪练组',stage:0,spots:[],boss:-1,twist:-1,line:
    (pair?.id===35?[[12,20],[11,6],[13,39],[29,47]]:pair?.id===17?[[12,12],[2,13],[13,14],[29,38]]:kind==='skill'&&id===15?[[12,20],[11,28],[13,13],[29,37]]:(pair?.id===8||pair?.id===34)?[[12,7],[11,15],[13,39],[29,47]]:pair?.id===13?[[12,13],[11,28],[13,21],[29,38]]:cue&&id===8?[[12,20],[11,27],[13,11],[29,22]]:pair?.id===14?[[12,21],[11,29],[13,13],[29,22]]:pair?.id===7?[[12,13],[11,20],[13,30],[29,38]]:pair?.id===4?[[12,12],[11,36],[13,30],[29,22]]:(pair?.id===6||cue&&id===6)?[[12,12],[11,36],[13,21],[29,30]]:pair?.id===5?[[12,20],[11,29],[13,6],[29,38]]:kind==='skill'&&id===8?[[12,20],[11,37],[13,38],[29,22]]:kind==='skill'&&id===9?[[12,20],[11,28],[13,13],[29,22]]:kind==='skill'&&id===2?[[0,20],[11,28],[13,21],[29,22]]:pair?.id===1?[[12,4],[11,36],[13,30],[29,38]]:[[12,20],[11,28],[13,21],[29,22]]).map(([id,pos],i)=>({uid:-1-i,id,pos,star:2,gear:[]}))}
  // 让孵化格落在侧面，避免后排小鸡被前排立牌挡住。
  if(kind==='skill'&&id===30){
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=26
    plan.rival.line=[{...plan.rival.line[2],id:24,pos:29}]
  }
  if(cue&&id===38){
    plan.squad.forEach((u,i)=>u.pos=[18,33,2][i])
    plan.rival.line.forEach((u,i)=>u.pos=[5,36,21,30][i])
  }
  if(kind==='skill'&&id===38){
    plan.squad.forEach((u,i)=>u.pos=[18,33,3][i])
    plan.rival.line.forEach((u,i)=>u.pos=[12,36,21,30][i])
  }
  if(kind==='skill'&&id===27){
    // 前方留空看落地，右侧保留一个有阻挡和一个可击退的目标。
    plan.squad=plan.squad.slice(0,1)
    plan.rival.line=plan.rival.line.slice(0,3)
  }
  if(kind==='skill'&&id===26){
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=26
    plan.rival.line.forEach((u,i)=>u.pos=[28,13,38,23][i])
  }
  if(kind==='skill'&&id===29){
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=26
    plan.rival.line=plan.rival.line.slice(0,2)
    plan.rival.line.forEach((u,i)=>u.pos=[29,36][i])
  }
  if(kind==='skill'&&id===24){
    // 给后撤和胯下运球留出空位，唯一最远的陪练仍在三格外。
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=26
    plan.rival.line=plan.rival.line.slice(-2)
    plan.rival.line.forEach((u,i)=>u.pos=[36,29][i])
  }
  if(kind==='skill'&&id===21){
    plan.squad.forEach((u,i)=>u.pos=[18,9,33][i])
    plan.rival.line.forEach((u,i)=>u.pos=[13,29,22,38][i])
  }
  if(kind==='skill'&&id===20){
    plan.squad.forEach((u,i)=>u.pos=[27,17,33][i])
    plan.rival.line.forEach((u,i)=>u.pos=[13,29,36,14][i])
  }
  if(kind==='skill'&&id===33){
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=26
    plan.rival.line=plan.rival.line.slice(0,2)
    plan.rival.line.forEach((u,i)=>u.pos=[20,37][i])
  }
  if(kind==='skill'&&id===13){
    plan.squad.forEach((u,i)=>u.pos=[26,9,41][i])
    plan.rival.line.forEach((u,i)=>u.pos=[20,36,14,38][i])
  }
  if(kind==='skill'&&id===10)plan.rival.line.forEach((u,i)=>u.pos=[28,20,36,30][i])
  if(pair?.id===15){
    plan.squad.forEach((u,i)=>u.pos=[25,26,9][i])
    plan.rival.line.forEach((u,i)=>u.pos=[20,22,36,38][i])
  }
  if(pair?.id===22){
    // 29 号格向右撞到陪练，上方正常击退，下方撞墙。
    plan.squad.forEach((u,i)=>u.pos=[26,27,9][i])
    plan.rival.line.forEach((u,i)=>u.pos=[29,31,36,20][i])
  }
  if(pair?.id===23){
    plan.squad.forEach((u,i)=>u.pos=[18,19,40][i])
    plan.rival.line.forEach((u,i)=>u.pos=[7,15,39,47][i])
  }
  if(pair?.id===21){
    plan.squad.forEach((u,i)=>u.pos=[18,17,35][i])
    plan.rival.line.forEach((u,i)=>u.pos=[12,14,28,30][i])
  }
  if(kind==='skill'&&id===19){
    plan.squad.forEach((u,i)=>u.pos=[18,32,35][i])
    plan.rival.line.forEach((u,i)=>u.pos=[12,14,28,30][i])
  }
  if(pair?.id===26){
    plan.squad.forEach((u,i)=>u.pos=[18,19,9][i])
    plan.rival.line.forEach((u,i)=>u.pos=[33,35,29,25][i])
  }
  if(pair?.id===18){
    plan.squad.forEach((u,i)=>u.pos=[18,25,9][i])
    plan.rival.line.forEach((u,i)=>u.pos=[12,38,14,29][i])
  }
  if(kind==='skill'&&id===23){
    plan.squad.forEach((u,i)=>u.pos=[18,33,9][i])
    plan.rival.line.forEach((u,i)=>u.pos=[27,38,21,14][i])
  }
  if(kind==='skill'&&id===16){
    plan.squad.forEach((u,i)=>u.pos=[26,33,10][i])
    plan.rival.line.forEach((u,i)=>u.pos=[17,38,29,14][i])
  }
  if(pair?.id===27){
    plan.squad.forEach((u,i)=>u.pos=[19,18,34][i])
    plan.rival.line.forEach((u,i)=>u.pos=[12,21,28,37][i])
  }
  if(pair?.id===19){
    plan.squad.forEach((u,i)=>u.pos=[26,27,8][i])
    plan.rival.line.forEach((u,i)=>u.pos=[13,22,37,39][i])
  }
  if(kind==='skill'&&id===17){
    // 给双翼和三条俯冲路径留出空间，第四名陪练显示选敌上限。
    plan.squad.forEach((u,i)=>u.pos=[26,9,41][i])
    plan.rival.line.forEach((u,i)=>u.pos=[20,29,36,15][i])
  }
  if(pair?.id===20){
    plan.squad.forEach((u,i)=>u.pos=[25,26,8][i])
    plan.rival.line.forEach((u,i)=>u.pos=[6,20,22,36][i])
    plan.rival.line.push({uid:-5,id:8,pos:38,star:2,gear:[]})
  }
  if(pair?.id===28){
    // 三排主击，错开前后两排，保留相邻目标的交叉溅射。
    plan.squad.forEach((u,i)=>u.pos=[18,25,34][i])
    plan.rival.line.forEach((u,i)=>u.pos=[12,21,22,37][i])
  }
  if(pair?.id===24){
    plan.squad=plan.squad.slice(0,2)
    plan.squad.forEach((u,i)=>u.pos=[25,34][i])
    plan.rival.line.forEach((u,i)=>u.pos=[20,21,36,37][i])
  }
  if(pair?.id===30){
    plan.squad=plan.squad.slice(0,2)
    plan.squad.forEach((u,i)=>u.pos=[18,27][i])
    plan.rival.line=plan.rival.line.slice(0,2)
    plan.rival.line.forEach((u,i)=>u.pos=[12,36][i])
  }
  if(pair?.id===33){
    // 同排留两格退路和一格绕后空间，目标由正式规则选取。
    plan.squad.forEach((u,i)=>u.pos=[19,27,17][i])
    plan.rival.line.forEach((u,i)=>u.pos=[36,38,13,20][i])
  }
  if(pair?.id===29){
    // 壶、鹅和陪练同排。留两格击退距离，撞击由正式战斗判定。
    plan.squad.forEach((u,i)=>u.pos=[26,27,9][i])
    plan.rival.line.forEach((u,i)=>u.pos=[28,14,31,13][i])
  }
  if(cue&&id===39){
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=18
    plan.rival.line.forEach((u,i)=>u.pos=[20,22,36,38][i])
  }
  if(kind==='skill'&&(id===41||id===25)){
    plan.squad=plan.squad.slice(0,1)
    plan.rival.line=plan.rival.line.slice(0,1)
  }
  if(kind==='skill'&&id===39){
    plan.squad=plan.squad.slice(0,1)
    plan.rival.line.forEach((u,i)=>u.pos=[37,21,5,23][i])
  }
  if(kind==='skill'&&id===34){
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=27
    plan.rival.line=plan.rival.line.slice(0,2)
    plan.rival.line.forEach((u,i)=>u.pos=[28,21][i])
  }
  if(cue&&id===41){
    plan.squad.forEach((u,i)=>u.pos=[18,25,27][i])
    plan.rival.line.forEach((u,i)=>u.pos=[15,23,31,39][i])
  }
  if(cue&&id===40){
    plan.squad.forEach((u,i)=>u.pos=[26,9,41][i])
    plan.rival.line.forEach((u,i)=>u.pos=[12,20,36,31][i])
  }
  if(kind==='skill'&&id===40){
    plan.squad=plan.squad.slice(0,1)
    plan.squad[0].pos=27
    plan.rival.line=plan.rival.line.slice(0,2)
    plan.rival.line[0].pos=28
    plan.rival.line[1].pos=31
  }
  if(pair?.id===31){
    plan.squad.forEach((u,i)=>u.pos=[17,18,35][i])
    plan.rival.line.forEach((u,i)=>u.pos=[21,22,29,30][i])
  }
  const harvest=cue&&id===36
  if(harvest){
    // 让两只开场孵出的伤员和三只新空投的小鸡同时展示丰收。
    plan.squad=plan.squad.slice(0,2)
    plan.squad[0].pos=26
    plan.squad[1].pos=40
    plan.squad[1].gear=[recipe(0,3)]
    plan.rival.line=plan.rival.line.slice(0,2)
    plan.rival.line.forEach((u,i)=>u.pos=[22,38][i])
  }
  const lunch=kind==='skill'&&id===31
  if(lunch){
    // 借陪练的「鸡飞蛋打」在开场孵出两只小鸡，不给施法者附加属性。
    plan.squad=plan.squad.slice(0,2)
    plan.squad[0].pos=26
    plan.squad[1].pos=8
    plan.squad[1].gear=[recipe(0,3)]
    plan.rival.line=plan.rival.line.slice(0,2)
    plan.rival.line.forEach((v,i)=>v.pos=[29,13][i])
  }
  const before=step(plan,'fight')
  const f=before.fight
  f.beat=kind==='skill'?2:3
  f.fx=[]
  f.units=f.units.filter(u=>!u.summon||(lunch||harvest)&&u.chick&&!u.side)
  let chickIndex=0
  for(const u of f.units){
    const active=kind==='skill'&&u.uid===plan.squad[0].uid
    if(harvest&&u.chick){
      u.pos=[9,36][chickIndex++]
      u.hp=Math.floor(u.max*.32)
      continue
    }
    if(lunch){
      u.range=8
      if(u.uid===plan.squad[1].uid)delete u.mods.regen
      if(u.chick){
        u.pos=[24,35][chickIndex++]
        u.tempo=-100
        continue
      }
    }
    if(kind==='skill'&&id===33&&u.side){
      u.pos=plan.rival.line.find(v=>v.uid===u.uid).pos
      u.range=8
    }
    if(kind==='skill'&&id===39&&u.side)u.range=8
    // 试招给领跑者留出两侧空位，判罚目标和落点仍由实战选取。
    if(pair?.id===1&&u.uid===-1)u.damage=100
    // 试招让旁观队友和五名陪练留在原位，给跳投及回传留出空间。
    if(pair?.id===20&&(u.side||u.uid===plan.squad[2].uid))u.range=8
    // 合拍特写只看两位搭档，陪练均已在射程内，不在收势后追着跑出镜头。
    if(pair?.id===22||pair?.id===8||pair?.id===28||pair?.id===34||pair?.id===35)u.range=8
    // 剑阵试招中陪练保持站位，让同排三次命中与邻排对照都能看清。
    if(kind==='skill'&&(id===18||id===24)&&!active)u.range=8
    if(kind==='skill'&&(id===19||id===20||id===21)&&!active)u.range=8
    if(pair?.id===15||pair?.id===21)u.range=8
    u.tempo=active?100:-100
    // 平面试招按拍末位置显示，避免合拍后自动前进遮住另一位搭档。
    if(pair?.id===32&&!u.side&&u.id===37)u.range=8
    // 重辣试招连续走三拍，只让烧伤扣血。
    if(cue&&id===39){u.tempo=-500;u.range=8}
    if(kind==='skill'&&id===40&&u.side)u.range=8
    if(pair?.id===26||pair?.id===23)u.range=8
    if(pair?.id===24)u.range=8
    if(pair?.id===30)u.range=8
    if(pair?.id===33)u.range=8
    if(pair?.id===18||pair?.id===29)u.range=8
    if(pair?.id===27)u.range=8
    if(pair?.id===19||kind==='skill'&&id===17)u.range=8
    if(kind==='skill'&&id===13&&!active)u.range=8
    if(kind==='skill'&&(id===29||id===26)&&!active)u.range=8
    if(kind==='skill'&&(id===16||id===23)&&!active)u.range=8
    u.mp=cue&&id===2&&!u.side?20:active?100:u.pos===21?90:35
    if(kind==='skill'&&id===38){
      if(!active)u.range=8
      if(u.uid===plan.squad[1].uid)u.mp=8
    }
    u.hp=Math.floor(u.max*(u.side?u.pos===21?.5:.9:active?.54:.37))
    // 只调整陪练初始体力，击倒与空投仍由正式战斗结算。
    if(kind==='skill'&&id===35&&u.uid===-3)u.hp=60
    if(pair?.id===24&&u.uid===-3)u.hp=Math.ceil(u.max*.12)
    if(kind==='skill'&&id===34&&u.side){
      u.range=8
      if(u.uid===-1)u.hp=Math.ceil(u.max*.18)
    }
    if(kind==='skill'&&id===16&&u.uid===-3)u.hp=Math.ceil(u.max*.1)
    if(pair?.id===26&&u.uid===-3)u.hp=u.max
    // 试招满体力开场，避免同拍的被动回血混入回能演示。
    if(pair?.id===23&&!u.side)u.hp=u.max
    if(pair?.id===18&&u.uid===-4)u.hp=u.max
    // 仅试招给一名陪练留低体力，实际击倒和分瓜走正式救场规则。
    if(cue&&id===41&&!u.side){
      if(u.uid===plan.squad[1].uid)u.stun=2
      if(u.uid===plan.squad[2].uid)u.hp=u.max/2
    }
    if(cue&&id===6&&u.side&&u.pos===21)u.hp=Math.ceil(u.max*.1)
    if(pair?.id===16){
      if(u.uid===plan.squad[1].uid)u.hp=u.max-18
      if(u.uid===plan.squad[2].uid){u.stun=2;u.hp=Math.floor(u.max*.26)}
    }
    // 泡澡试招只设初始伤势和眩晕，选人、治疗与解除状态由正式规则决定。
    if(kind==='skill'&&id===14&&u.uid===plan.squad[2].uid){u.hp=Math.floor(u.max*.28);u.stun=2}
    // 草原开嗓：前排卡皮巴拉只缺 10 点体力，溢出部分交给正式治疗规则转盾。
    if(kind==='skill'&&id===7&&u.uid===plan.squad[1].uid)u.hp=u.max-10
    if(kind==='skill'&&id===30){
      // 留出看清背带的空位。仅试招让一名远处陪练在开盾后出手。
      u.range=8
      if(u.side)Object.assign(u,{tempo:100,mp:0,atk:355,hp:u.max})
    }
    if(pair?.id===31){
      u.range=8
      if(u.uid===plan.squad[2].uid)u.hp=u.max-16
    }
    if(!u.side)u.pos=plan.squad.find(v=>v.uid===u.uid).pos
    if((kind==='skill'&&id===22||cue&&id===7||pairId===21)&&u.uid===plan.squad[2].uid)u.hp=0
  }
  const after=step(before,cue?'cue':'tick')
  const [title,desc]=cue?cues[id]:pair?[pair.name,pair.text]:[heroes[id].skill,heroes[id].desc]
  return {before,after,title,desc,id,kind,pairId}
}
