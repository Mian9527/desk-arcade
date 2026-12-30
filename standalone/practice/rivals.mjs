import { heroes, rand, take, modes, standing, major, bonds, memberTags } from './roster.mjs'

// 头像序号、首领名、招牌机制、站位提示和晋级台词
export const bosses = [
  [0,'黑哨裁判','每次施法都让攻击最高的队员罚站','多放输出分摊压力','裁判申请看回放，发现犯规的是自己。'],
  [1,'篮筐吞噬者','攻击目标所在的整排，吞掉能量给自己回血','把投手分开排，别让他一口闷','篮筐吃撑了，申请改行当呼啦圈。'],
  [2,'蛋壳保卫科','施法时给自己套盾并孵鸡，打碎外壳还会孵出鸡群','留能打范围伤害的选手清场','保卫科没收了鸡蛋，连夜孵出新科长。'],
  [3,'失控调音师','每次施法震伤相邻成团的队员','拉开站位，别都挤在角落','拔了电源，观众还在自动和声。'],
  [4,'恶剪总导演','跳剪到最远目标身边，将其击退','在后排埋伏拳手','导演要求补拍一条他赢的。'],
  [5,'拖延症闹钟','施法让对方全队短暂停手，自己获得护盾','集火速攻，别让他按下贪睡','说好明天再打，他昨天就来了。'],
  [6,'键盘大魔王','瞄准攻击最高的正式队员，连发弹幕','主力先套盾，召唤物不能替他挡。','他的回车键先下班了。'],
  [7,'禁区百吨王','每次施法震飞近身对手，撞墙眩晕','多用远射，前排身后留出空位','场务正在给地板做心理辅导。'],
  [8,'平行宇宙的你','复制上场队员的星级、位置、装备、月数与当前招式，首领召唤流星雨','分身也会穿装备。用橙格抢先手，靠救场打破平局。','赢了另一个自己，奖杯还是要平分。'],
  [9,'鸡场拆迁队','向最远的对手空投愤怒的小鸡并造成伤害','优先绕后解决召唤者','棚拆完了，鸡群改成露天营业。'],
  [10,'健身房教头','上场先嘲讽，施法时反弹伤害','治疗和吸血可以把损失补回来','教头改口说他今天练的是挨打。'],
  [11,'无限返工制片人','复活退场的队友，已返工的不能再返工。无人可救时改为攻击','切后排，别让他催人加班','这次他终于同意用第一条。'],
  [12,'读谱人','施法点名攻击。另按阵容锁定目标，稍后追击','锁定后、追击前按 Q 救场或击倒读谱人，打断追击。','读谱人翻到最后一页，发现是你的换人申请。']
].map(([art,name,desc,tip,joke],id)=>({id,face:art===12?54:art<9?45+art:42+art-9,name,desc,tip,joke,
  skill:['指定犯规','我全都吃','破壳预警','全场啸叫','删除戏份','再睡一拍',
    '六键齐发','禁区清场','镜像流星雨','空投拆迁队','肌肉反光','这条重来','点名独奏'][id]}))

export const stages = [
  ['球场加时','橙色格开场 +40 能量'],
  ['伸缩舞台','橙色格开场 +45% 护盾'],
  ['午夜录音棚','橙色格技能伤害 +50%'],
  ['风口发布会','橙色格攻速 +40%'],
  ['野生篮球场','橙色格普攻额外弹射 1 人'],
  ['盒饭自助餐','橙色格每拍回复 10 体力']
]
// 队名、名单、出场行序、招牌装备（队员编号、道具编号）、侦察提示，可另给四人阵提示。
const center=[2,3,1,4,0,5],wings=[1,4,0,5,2,3],stagger=[1,3,5,0,2,4]
const clubs = [
 ['隔壁校队',[11,24,0,27,18,9,16,26],wings,[[24,15],[11,24],[18,17]],'街球少年专投最远的人，底线放个肉盾接球。'],
 ['背带售后部',[9,0,12,30,20,3,17,4],center,[[12,25],[0,12],[17,21]],'前排会反伤，多用技能打穿护盾。'],
 ['早八鸽子团',[14,13,33,32,3,23,22,26],stagger,[[13,21],[33,32],[23,18]],'后排会被点名罚站，给主力戴上防风耳罩。'],
 ['鸡场董事会',[10,9,1,31,11,17,24,35],wings,[[17,21],[9,25],[1,32]],'打小鸡会分裂，派快攻选手去抓鸡皇。'],
 ['全员没带麦',[21,5,25,7,15,2,29,35],stagger,[[21,17],[15,49],[25,50]],'电音龙虾突袭后排，把投手分开放。','唱跳队回能快，派快攻绕后打断藤歌儿的治疗。'],
 ['功夫广场舞',[11,12,3,8,25,20,18,22],center,[[3,19],[25,50],[8,24]],'拳手抱团吸血，阵线后撤给投手争取时间。'],
 ['人类复读机',[5,3,4,6,7,28,15,34],stagger,[[6,35],[3,23],[4,21]],'雷菌能连续砸出震波，把主力和前排隔开。'],
 ['互联网年会',[28,27,4,2,33,30,17,23],wings,[[28,34],[27,20],[4,33]],'雪花电视干扰后排，主力往前压。'],
 ['下班突击队',[16,21,8,24,15,23,34,6],wings,[[16,18],[15,19],[34,32]],'快攻成员跳后排，前后排换位试试。'],
 ['中分理发店',[16,0,1,2,18,30,26,12],stagger,[[0,12],[18,21],[16,23]],'中分队能躲普攻，换技能输出打穿闪避。'],
 ['氪金节目组',[5,14,6,4,19,13,29,32],center,[[6,17],[19,34],[29,32]],'瓜保熟追着残血打，后援队员能救命。'],
 ['盒饭保卫战',[31,14,9,12,7,1,22,10],center,[[31,39],[7,34],[12,24]],'对面治疗多，快攻切后排打断回血。'],
 ['夜市收摊队',[40,39,36,6,38,41,37,5],stagger,[[39,32],[40,24],[38,21]],'面筋鸽能烤整列，前排别站成串。']
]
// 满编后各队还会拿最后一个装备位换一种开局。指定穿戴者，避免把切后装给已有快攻的人。
const switches={
  隔壁校队:[27,27],背带售后部:[20,45],早八鸽子团:[14,46],鸡场董事会:[11,27],
  全员没带麦:[25,45],功夫广场舞:[11,46],人类复读机:[4,46],互联网年会:[30,27],
  下班突击队:[21,46],中分理发店:[12,27],氪金节目组:[4,46],盒饭保卫战:[12,45],夜市收摊队:[41,45]
}
const counters={
  27:'开场嘲讽，派远射集火破阵。',
  45:'开场直扑后排，底线放拳手接招。',
  46:'开场冻结目标，给主力戴防风耳罩。'
}
export const monthPower = s => s.mode==='studio'?10:modes[s.mode].months===10?s.month*3-2:s.month
// 第五拍临时改赛制。预告在布阵前可见，每局以不同起点和步幅轮换。
export const twists=[
  ['前排下蛋','双方最靠前的队员身边各孵两只鸡。','场务说前排有蛋，谁也不肯挪窝。'],
  ['反向选秀','各队体力上限最低的正式队员攻击提高 60%，再领半管护盾。','导演发话了，越脆的越值得保护。'],
  ['麦克风漏电','双方能量最多的队员被电掉 60 能量，眩晕两拍。','话筒现在可以给手机充电了。'],
  ['全员单飞','身边一格没有队友的队员回满能量。','单飞申请刚批，团建通知又来了。'],
  ['后排包邮','双方最后方的正式队员被空投到对方底线，落地回满能量。','签收人和发件人打起来了。'],
  ['严查抱团','周围一格有两名及以上队友的队员眩晕两拍。','导演让大家抱团，保安让大家散开。'],
  ['地板打蜡','两边各往自家底线滑两格，撞墙或撞人时受伤并眩晕一拍。','地板打的是蜡，打滑的是主力。'],
  ['弹幕护体','每名队员身边每有一个队友，就多拿 12% 最大体力的盾。','弹幕太厚，摄影师找不到人了。'],
  ['刚才没录上','双方各复活一名退场队员，没人退场则全队回血 15%。','摄影师把录制键按成了自拍。'],
  ['道具罢工','没带装备的队员加速三拍，有装备的队员眩晕一拍。','球鞋说今天只走五百步。'],
  ['再来亿遍','每队攻击力最高的队员回满能量，下一次技能自动复读。','回放键被按进桌子里了。']
]
// 正式赛程亮明装备。排练的陪练首领不带装备。
const bossKit={
  1:[6,'怀表加快首次出手，投手分行站。'],
  9:[6,'怀表加快首次孵鸡，派快攻选手绕后。'],
  3:[6,'怀表加快首次啸叫，分散站位避开连带伤害。'],
  6:[51,'快进鞋让他满能量开场，给主力先套盾。'],
  11:[40,'明日之鸡能让他复活，切后排尽早收掉。']
}
// 固定搭档，不抢下月的签。终考让调音师惩罚抱团，逼玩家拆成小组。
const partners=[2,4,0,7,3,9,4,6,3,1,2,0,7]
const reading={
  swarm:'鸡群谱 · 召唤物和身边队员受伤，前后排拉开。',
  rush:'快攻谱 · 越过中线者眩晕，突袭手戴防风耳罩。',
  chorus:'唱跳谱 · 能量较高者会被扣能，穿快进鞋抢先开大。',
  range:'远射谱 · 靠近左侧底线的队员受伤，投手往中线挪。',
  guard:'防守谱 · 紧挨着多名队友就挨打，分散站位。'
}

// 旧录像保存过提示原文。按当时的读谱结果和装备展示当前说明，不重算阵型。
export function bossAdvice(rival){
  const {boss,partner,line=[],style,name,tip}=rival
  if(boss<0||boss==null){
    const club=clubs.find(c=>c[0]===name)
    if(!tip||!club)return tip
    const [id,item]=switches[name]||[]
    if(line.some(u=>u.id===id&&u.gear?.includes(item)))return heroes[id].name+counters[item]
    return line.length===4&&club[5]?club[5]:club[4]
  }
  const advice=id=>{
    const kit=bossKit[id]
    return kit&&line.some(u=>u.boss===id&&u.gear?.includes(kit[0]))?kit[1]:bosses[id].tip
  }
  const main=boss===12&&reading[style]?reading[style]+bosses[boss].tip:
    boss===8&&partner!=null?'镜像优先复制队长，再按入队顺序复制部分队友。':advice(boss)
  return partner==null?main:main+'　'+advice(partner)
}
function scoutStyle(s) {
  const team=standing(s),counts=bonds(team)
  const [tag,style]=[['鸡群','swarm'],['快攻','rush'],['唱跳','chorus']]
    .toSorted(([a],[b])=>counts[b]-counts[a])[0]
  if(counts[tag]>=4)return style
  return team.filter(u=>heroes[u.id].range>1).length>team.length/2?'range':'guard'
}
export function lineup(s,requested=0) {
  const studio=s.mode==='studio'
  const m=monthPower(s)
  const opening=s.mode==='tour'&&m<=12
  // 相邻日签第一次抽取的高位几乎相同。普通赛直接用月签轮换，保留原抽数与早期生涯。
  const rotation=s.seed%clubs.length
  const alternate=Math.floor(s.seed/clubs.length)%2
  const draw=studio?[0,1,3,4,8,2,6,5,9,11,7,10,12][requested]:rand(s,clubs.length)
  const [club,ids,shape,kits,hint,opener=hint]=clubs[opening||s.month===1||major(s)?draw:rotation]
  // 自由排练中，吞噬者身边留四位背带成员，另外三位改为远程。
  const roster=studio&&requested===1?[9,0,12,30,2,24,13]:ids
  const pool=[[0,2,10],[1,9],[3,6,11],[4,5,7],[8]]
  const exam=(s.month/modes[s.mode].interval-1)%5
  // 隐藏签只改首领，不额外抽随机数。后续片场、橙格与外景沿用同一条序列。
  const drawn=studio?requested:major(s)?take(s,pool[exam],1)[0]:-1
  const boss=!studio&&exam===3&&s.initial%4===0?12:drawn
  // 生涯与无尽按赛程补位，首领也要占一个上场名额。镜像阵容由 opponents 另行处理。
  const quick=modes[s.mode].months===10
  const seats=quick?[2,4,5,6,6,7,7,8,8,8][s.month-1]:Math.min(m+1,m<12?7:8)
  const partner=s.mode==='tour'&&s.challenge>=10&&boss>=0?partners[boss]:null
  const count=studio?7:seats-Number(boss>=0)-Number(partner!=null)
  const ready=studio?0:opening?Number(m>=3):
    quick?Number(m>=10)+Number(m>=19):Number(m>=8)+Number(m>=14)+Number(m>=20)
  const rowOrder=ready?shape:center
  // 普通赛未满编时，装备优先给已上场的招牌队员。
  const starters=roster.slice(0,count)
  const available=opening||boss<0?kits.filter(([id])=>starters.includes(id)):kits
  const change=boss<0&&count===8&&ready>=2&&alternate?switches[club]:null
  const worn=available.slice(0,ready)
  const equipment=new Map(change?worn.with(-1,change):worn)
  const rows=[0,0],reverse=rand(s,2)
  const line=[]
  // 先练持装主力，再补队友。培养顺序不影响站位、先手或随机序列。
  const upgraded=opening?Number(m>=4)+Number(m>=5)+Number(m>=10):Math.max(0,Math.floor((m-3)/3))
  const priority=opening?starters.toSorted((a,b)=>Number(equipment.has(b))-Number(equipment.has(a))):starters
  const veterans=new Set(priority.slice(0,upgraded))
  for(let i=0;i<count;i++){
    const id=roster[i],close=heroes[id].range===1?0:1
    let n=rows[close]++
    const y=rowOrder[n%6], x=(close?4:6)+Math.floor(n/6)
    const star=studio?2:1+Number(veterans.has(id))+Number(i+8<upgraded)
    line.push({uid:-i-1,id,star:Math.min(star,3),pos:(reverse?5-y:y)*8+x,gear:equipment.has(id)?[equipment.get(id)]:[]})
  }
  function addBoss(id,uid) {
    const front=[4,7,10,11].includes(id)
    const pos=[...Array(6)].map((_,i)=>rowOrder[i]*8+(front?4:6)).concat([21,29,23,31]).find(p=>!line.some(u=>u.pos===p))
    const gear=!studio&&bossKit[id]?[bossKit[id][0]]:[]
    line.push({uid,id:bosses[id].face,star:1,boss:id,pos,gear})
  }
  if(boss>=0)addBoss(boss,-99)
  if(partner!=null)addBoss(partner,-98)
  const stage=rand(s,stages.length)
  const spots=[rand(s,6)*8+rand(s,2),rand(s,6)*8+2+rand(s,2)]
  const twist=s.brawl?.twist??(s.month>1&&s.month%2&&boss<0?
    (s.initial%twists.length+(s.month-3)/2*(1+(s.initial>>>8)%10))%twists.length:-1)
  const tip=ready&&boss<0?(count===4?opener:hint):''
  const rival={name:boss<0?club:bosses[boss].name,boss,line,stage,spots,twist,tip}
  if(change)rival.tip=heroes[change[0]].name+counters[change[1]]
  // 只在公布对手时读谱。玩家看完侦察换人、换装、重拍都不会触发二次读谱。
  if(boss===12)rival.style=scoutStyle(s)
  if(partner!=null){
    rival.partner=partner
    rival.name='双首领'
  }
  if(boss>=0)rival.tip=bossAdvice(rival)
  return rival
}
export function opponents(s) {
  if(s.rival.boss!==8)return s.rival.line
  // 侦察与开战都读当前阵型，只拷贝上场属性。替补、背包、强化和救场留给玩家。
  const active=standing(s)
  const shadows=s.rival.partner==null?active:active.toSorted((a,b)=>Number(!!b.captain)-Number(!!a.captain)).slice(0,6)
  const team=shadows.map((u,i)=>({uid:-i-1,id:u.id,pos:u.pos+7-2*(u.pos%8),
    ...(u.hair?{hair:u.hair,originalUid:u.uid}:{}),
    ...(u.moveId!=null?{moveId:u.moveId}:{}),...(u.months!=null?{months:u.months}:{}),
    ...(u.rehearsal?{rehearsal:true}:{}),
    star:u.star,captain:!!u.captain,gear:structuredClone(u.gear)}))
  const place=()=>[23,31,15,39,7,47,22,30,14,38].find(p=>!team.some(u=>u.pos===p))
  team.push({uid:-99,id:bosses[8].face,star:1,gear:[],boss:8,pos:place()})
  if(s.rival.partner!=null){
    const partner=s.rival.line.find(u=>u.boss===s.rival.partner)
    team.push({...partner,gear:[...partner.gear],pos:place()})
  }
  return team
}
export function actor(u){
  if(u.boss==null) return u.hair?{...heroes[u.id],tags:memberTags(u)}:heroes[u.id]
  const boss=bosses[u.boss]
  const range=[4,7,10].includes(u.boss)?1:3
  return {name:boss.name,id:boss.face,role:'首领',skill:boss.skill,desc:boss.desc,
    tags:[],hp:range===1?570:430,atk:41,range,armor:18,cost:5}
}
