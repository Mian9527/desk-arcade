import { heroes } from './roster.mjs'

// 相邻的两人共用一次合招。队长先选搭档，再按图鉴顺序配对。
export const duets = [
  [0,11,'鹅来运转','大鹅传球，练习生向最虚弱的对手连投两球，命中后罚站一拍。'],
  [1,9,'鸡场执法','把对方伤害最高的人罚站两拍，再派两只鸡去盯人。'],
  [2,21,'一键三连','三道声波横扫体力最多的对手所在一排。'],
  [3,5,'五连复读',`${heroes[3].name}甩出五连鞭，${heroes[5].name}按下重播。对手一共挨十下。`],
  [4,28,'只要 1999','雷菌用手机投屏，雪花电视亮出 1999 元的价格，声浪击退敌方后排 2 格。没有后排时瞄准最远对手，碰撞时追加伤害并眩晕 1 拍。'],
  [5,9,'哨声循环','吹停两个最近的对手，给前排队员加盾。'],
  [6,5,'听声辨瓜','敲晕能量最高的对手两拍，两位搭档各回 30 能量。'],
  [7,25,'草原拳击赛','三拳砸向最近的对手，每拳给最缺体力的队友回血。'],
  [8,12,'国宝特技队','两位搭档获得 35% 最大体力的护盾和 50% 反伤。'],
  [0,1,'球里怎么有鸡','投出一颗篮球，弹到谁面前，就在谁身边孵一只鸡，最多三只。'],
  [0,2,'唱跳篮球','全队传球，每人回 35 能量，最后一球砸向最远的对手。'],
  [0,3,'接化发球','两人接住一波攻击，获得 60% 反伤和两拍嘲讽，再打出一球。'],
  [4,6,'这瓜保熟吗','雷菌用手机扫码，锁定体力最低的 3 名对手，瓜保熟甩瓜各击退 1 格。碰撞时追加伤害并眩晕 1 拍。'],
  [5,7,'左右声道','二重唱让全队下一次施法复读，并回复 20 能量。'],
  [9,10,'先有鸡','黑哨鸡宣布判决，直接孵出一只机甲战鸡。'],
  [13,33,'明天一定','把全体对手的下一拍鸽掉，扣 30 能量。'],
  [14,31,'温泉蛋','给三名最缺体力的队友各回复 25% 体力并解晕，溢出转盾。'],
  [15,29,'电音烧烤','音浪灼烧敌方后排，每多一个同排队友就多挨一段。'],
  [16,23,'一刀中分','盯上攻击最高的对手，从两边各剪一刀。'],
  [17,30,'机甲合体','全队获得 15% 最大体力的护盾，两台机甲额外获得一份。'],
  [18,24,'人球合一','超远传球，命中最远目标后再弹射四次。'],
  [19,32,'这条保了','倒带复活一名队友。无人退场时全队回复 15% 体力。'],
  [20,27,'关门放球','引爆一圈压缩空气，把周围两格的敌人推向墙壁。'],
  [22,26,'再练两年半','攻击最高的队员回满能量，下次绝招自动复读。'],
  [34,35,'全屏鸡幕','向全体敌人空投鸡蛋。击倒对手时再多孵一只鸡。'],
  [36,1,'鸡不可失','孵出两只小鸡，所有小鸡获得半管护盾和 40 能量。'],
  [37,23,'剪出第三个我','两位搭档各留一个半血分身，合力斩向最远的对手。'],
  [38,30,'共享充电宝','全体对手掉 30 能量，队友回 35 能量，机甲再获得护盾。'],
  [39,15,'夜市加班','对手每排离面筋鸽最近的人被串起来烤，旁边的队友也会被烫到。'],
  [40,11,'鹅壶相争','击退最近的对手三格，撞墙或撞人追加伤害，己方前排加速两拍。'],
  [41,25,'给我一拳','两位搭档各出一拳，体力越低打得越重，随后各回复 20% 体力。'],
  [36,39,'爆米花返场','炸开最拥挤的一团，溅出三粒玉米，给最虚弱的三位队友回血。'],
  [37,38,'带电蹦迪','电弧串起三个对手。每命中一人，给两位搭档各回 25 能量。'],
  [40,41,'进退两难','攻击最高的对手先被推走，再吃一记追击拳并眩晕两拍。']
].map(([a,b,name,text],id)=>({id,a,b,name,text}))

const close=(a,b)=>Math.abs(a.pos%8-b.pos%8)<=1&&Math.abs(Math.floor(a.pos/8)-Math.floor(b.pos/8))<=1
export function partners(id){
  return duets.filter(d=>d.a===id||d.b===id).map(d=>({...d,other:d.a===id?d.b:d.a}))
}

export function pairUp(team){
  const captain=team.find(u=>u.captain)?.id
  const order=duets.slice().sort((a,b)=>Number(b.a===captain||b.b===captain)-Number(a.a===captain||a.b===captain))
  const used=new Set()
  const result=[]
  for(const {a,b,id} of order){
    const first=team.filter(u=>u.id===a&&!used.has(u.uid))
    const second=team.filter(u=>u.id===b&&!used.has(u.uid))
    const left=first.find(u=>second.some(v=>close(u,v)))
    if(!left)continue
    const right=second.find(v=>close(left,v))
    used.add(left.uid)
    used.add(right.uid)
    result.push({id,first:left.uid,second:right.uid,beat:4+result.length*2})
  }
  return result
}

export function pairOptions(team){
  const ids=new Set(team.map(u=>u.id))
  const active=pairUp(team)
  const available=duets.map(d=>{
    const pair=active.find(p=>p.id===d.id)
    const count=Number(ids.has(d.a))+Number(ids.has(d.b))
    return {...d,count,pair}
  })
  return available.sort((a,b)=>(a.pair?.beat??99)-(b.pair?.beat??99)||b.count-a.count)
}
