import {heroes, traitText, rand, take, standing} from './roster.mjs'
import {roomFor} from './growth.mjs'
import {gear,recipe} from './gear.mjs'
export const spots=[
  ['便利店','广告植入','赚 6 金'],
  ['排练厅','提前加练','经验 +4，满员改得 6 金'],
  ['剪辑室','重剪一版','获得 3 次免费刷新'],
  ['小食堂','加鸡腿','恢复 15 人气，满人气改得 6 金'],
  ['服装店','赞助商上门','领一件散件'],
  ['道具仓','清仓甩卖','花 4 金，拿两件散件'],
  ['选秀场','一拍即合','免签一位队员'],
  ['拳击馆','硬核加练','下场全员攻击 +35%'],
  ['直播间','全网立誓','下场赢多拿 15 金，输多掉 8 人气'],
  ['修理厂','回炉重造','下一场全队复活一次，回复 30% 体力'],
  ['摄影棚','临时改本','触发一段片场奇遇'],
  ['外景地','哪里不对','从一张照片里找梗'],
  ['理发店','只剪最后一撮','2 金换末格羁绊，送篮球。下月凭发票拜师'],
  ['武馆','以发代师','3 金学招占继承位，换人多付 2 金。送背带，下月可打精英'],
  ['精英擂台','假发保卫战','敌体力 +30%、攻击 +20%。胜多拿 12 金和 300 分，败多掉 8 人气'],
  ['失物处','招领假发','放弃拜师的假发被用作拖把，赔 4 金和 1 次免费刷新']
]
export function travelLog(){
  return {headline:'',hint:'',history:[],next:0}
}
function remember(s,line){
  s.travel.headline=line
  s.travel.history.push(s.month+' 月 · '+line)
  if(s.travel.history.length>12)s.travel.history.shift()
}
function haircut(u){
  const tags=heroes[u.id].tags
  return ['唱跳','功夫','后援','快攻','机甲'].find(t=>t!==u.hair&&!tags.includes(t))
}
const tuition=(s,uid)=>uid===s.travel.owner?3:5
function teacher(s,u){
  const course=s.month%2?[2,7,4]:[7,4,2]
  return course.find(id=>id!==u.id)
}
export function routeOptions(s,k){
  if(k===13){
    const owner=u=>Number(u.uid===s.travel.owner)
    return s.squad.slice().sort((a,b)=>owner(b)-owner(a)).map(u=>{
      const h=heroes[u.id],cost=tuition(s,u.uid)
      if(u.learned?.length)return {value:u.uid,label:h.name+' #'+u.uid+' · 继承位已满',disabled:true}
      const move=heroes[teacher(s,u)]
      const label=h.name+' #'+u.uid+' · '+heroes[u.moveId??u.id].skill+'→'+move.skill+' · '+cost+' 金'
      return {value:u.uid,label,disabled:s.gold<cost,detail:move.desc}
    })
  }
  if(k!==12)return []
  return s.squad.map(u=>{
    const h=heroes[u.id]
    const from=u.hair||h.tags.at(-1),to=haircut(u)
    const detail='换出 · '+from+'　'+traitText[from]+'\n换入 · '+to+'　'+traitText[to]
    return {value:u.uid,label:h.name+' #'+u.uid+' · '+from+'→'+to,disabled:s.gold<2,detail}
  })
}
export function routeBlock(s,k,value){
  if(k===5&&s.gold<4||k===12&&s.gold<2)return '金币不足'
  if(k===13){
    const uid=value??routeOptions(s,k).find(o=>!o.disabled)?.value
    const u=s.squad.find(u=>u.uid===uid)
    if(u?.learned?.length||s.squad.every(member=>member.learned?.length))return '继承位已满'
    if(uid==null||s.gold<tuition(s,uid))return '学费不足'
  }
  return ''
}
export function visit(s,k,value){
  const t=s.travel
  const options=routeOptions(s,k)
  const uid=value===undefined?options.find(o=>!o.disabled)?.value:value
  const reason=routeBlock(s,k,uid)
  if(reason)throw Error(reason)
  if(uid!==undefined&&!options.some(o=>o.value===uid&&!o.disabled))throw Error('请选择在队成员')
  const invite=t.next
  t.next=0
  if(k===12){
    const u=s.squad.find(u=>u.uid===uid)
    s.gold-=2
    u.hair=haircut(u)
    s.bag.push(0)
    t.owner=uid
    t.next=13
    remember(s,heroes[u.id].name+' #'+uid+' 剪出「'+u.hair+'」。下月凭发票拜师')
    if(!t.unlocked)t.hint='秘方上联 · 一拍就跳的橙色圆球'
  }else if(k===13){
    const u=s.squad.find(u=>u.uid===uid)
    s.gold-=tuition(s,uid)
    u.moveId=teacher(s,u)
    u.learned=[u.moveId]
    s.bag.push(1)
    t.next=14
    if(!t.unlocked)t.hint='合成谜底送成装 · 橙色弹跳球 ＋ 肩上吊裤子的两根带'
    t.unlocked=true
    remember(s,heroes[u.id].name+' #'+uid+' 学会「'+heroes[u.moveId].skill+'」。下月守擂')
  }else if(k===14){
    s.elite=true
    remember(s,'精英擂台 · 赢取 12 金和 300 分，输多掉 8 人气')
  }else if(invite===14){
    remember(s,'放弃守擂，理发师把奖杯改成洗头盆')
  }else if(k===15){
    s.gold+=4
    s.free++
    remember(s,'假发升任拖把，赔了 4 金和 1 次刷新')
  }else if(invite===15){
    remember(s,'赔款无人认领，武馆又买了一柄拖把')
  }else if(invite===13){
    t.next=15
    if(!t.unlocked)t.hint=''
    remember(s,'没去拜师，假发落在武馆。下月可领赔款')
  }else if(s.routes[1]===12&&k===11){
    t.next=12
    remember(s,'理发师追到外景，下月仍可排号')
  }else if(s.routes[1]===12){
    remember(s,'保住发型，理发师只好拿拖把练手')
  }
}
export function resolveElite(s){
  if(s.elite)remember(s,s.fight.won?'守住了！奖杯连着假发，另得 12 金和 300 分':'假发失守，观众跟着假发跑了。额外扣 8 人气')
}
export function leaveSalon(s,u){
  if(s.travel?.next===13&&s.travel.owner===u.uid)remember(s,heroes[u.id].name+' 带着发票离队，换人拜师需 5 金')
}
// 合星时发型随发票转移，招式独立沿用主卡优先的养成规则。
export function inheritVisit(s,lead,b,c){
  const t=s.travel
  if(!t)return
  const owner=[b,c].find(u=>u.uid===t.owner)
  const hair=owner?.hair??lead.hair??b.hair??c.hair
  if(hair)lead.hair=hair
  if(owner){
    t.owner=lead.uid
    if(t.next===13)remember(s,'合星后发票转至 '+heroes[lead.id].name+' #'+lead.uid+'，下月可拜师')
  }
}
export function finishTrip(s){
  const t=s.travel
  if(!t)return
  if(t.next)remember(s,'赛程结束，未赴「'+spots[t.next][0]+'」之约')
  else if(s.elite&&s.reason==='主动退赛'&&!s.pay)remember(s,'提前离场，精英擂台未决')
  t.next=0
  if(!t.solved)t.hint=t.unlocked?'秘方未解，发型师带着奖品下班了':''
}
export function secretGift(s,id){
  const t=s.travel
  if(!t?.unlocked||t.solved||id!==recipe(0,1))return
  t.solved=true
  s.bag.push(recipe(1,4))
  t.hint='秘方已解 · 篮球 ＋ 背带'
  remember(s,'篮球战甲里夹着一顶「不倒发型」，已入包')
  s.notice=t.headline
}
export function chooseTrip(s) {
  const bonus=take(s,[0,1,2,3],1)[0]
  const gift=take(s,[4,5,6],1)[0]
  const scene=(s.month===2||s.month===12||s.month===22)?11:rand(s,3)?10:take(s,[7,8,9],1)[0]
  const invite=s.travel?.next||(s.month%6===2?12:gift)
  s.routes=[bonus,invite,scene]
  s.parts=take(s,[0,1,2,3,4,5,6,7,8,9],2)
  const team=standing(s)
  s.guest=(team.length?team:s.squad)[rand(s,team.length||s.squad.length)].id
}
export function routeText(s,id) {
  if(id===11&&s.routes?.[1]===12)return '从照片里找梗，理发可延至下月'
  if(id===4)return '免费拿到「'+gear[s.parts[0]].name+'」'
  if(id===5)return '花 4 金领「'+s.parts.map(i=>gear[i].name).join('」和「')+'」'
  if(id===6){
    if(!roomFor(s,s.guest))return '候场已满，改领 6 金'
    const merge=s.squad.filter(u=>u.id===s.guest&&u.star===1).length>=2
    return '免签一位「'+heroes[s.guest].name+'」'+(merge?'，立即合星':'')
  }
  return spots[id][2]
}

export const photos=[
  ['江边采风','river.png',[17,26,55,23],'镜头再往岛上挪一点。','林业局来电，这片竹林一直坚持自己梳头。'],
  ['菜场取景','market.webp',[71,54,15,22],'老板说，这个球可以拿回去煮粥。','老板说只按斤卖，不按节卖。'],
  ['晾衣小巷','lane.webp',[11,23,14,43],'谁把演出服晾外面了？','阿姨说这是两条毛巾，真不是背带。']
]
// 文案只负责讲故事。每个选项的实际成本、风险和回报直接从规则取出。
export const acts={
  cash:'获得 5 金',parts:'随机散件 ×2',meal:'人气 +12',exp:'经验 +4',refresh:'免费刷新 ×3',
  fight:'下一场攻击 +35%',life:'下场每人可复活一次',duel:'下场胜 +15 金，败额外扣 8 人气',
  advert:'牺牲 6 人气，获得 15 金',buy:'花 5 金拿随机成品',repair:'花 4 金回 24 人气',
  chance:'一半概率得 18 金，否则扣 5 人气',test:'扣 5 人气，获得 8 经验',
  copy:'花 3 金签一位同款队长',bet:'三成概率得 30 金，否则只得 1 金',
  show:'粉丝积分 +350',rare:'扣 7 人气拿随机成品'
}
export const stories=[
 ['背带断了','演出倒计时十秒，裁缝递过来一把订书机。','把裤子订在话筒上','parts','直接上热搜','advert'],
 ['理发店盲盒','理发师说他从业两年半，只会一种分法。','坐下复习发型','exp','让他自由发挥','chance'],
 ['鸽子送信','昨天的通告今天才到，明天的盒饭昨天已领。','找导演报销','cash','申请穿越重拍','life'],
 ['篮球会下蛋','器材室多出一筐带编号的蛋。','领两件样品','parts','孵一位新队长','copy'],
 ['手机发布会','主讲人问在座的各位准备好起飞了吗。','先领出场费','cash','蹲到风口','bet'],
 ['一镜到底','摄影师忘了按录制，已经过去两年。','让他重新选角','refresh','倒放整场','life'],
 ['功夫早操','教练热身动作有五段，同学们数出了六段。','再看一遍慢放','exp','申请现场指导','fight'],
 ['集体消音','调音师把主音轨导出了两分钟的沉默。','改做默剧','show','全员开麦','duel'],
 ['紧急招商','赞助商希望把队名改成一串电话号码。','先吃盒饭','meal','号码纹在球上','advert'],
 ['复制粘贴','门口出现了另一位队长，说你才是替身。','收两张门票','cash','全都签下','copy'],
 ['宇宙外卖','骑手说要是不着急，他可以等地球转过去。','坐等开饭','meal','催单试试','chance'],
 ['新手保护','节目组给所有选手买了保险，受益人写的导演。','申请改名','life','折成道具','parts'],
 ['上台前五秒','耳返里传来食堂阿姨的清晰叫号声。','先去吃饭','meal','连线食堂直播','show'],
 ['过期合同','合同第一页写着出道，第二页开始全是练习。','撕掉重新抽','refresh','硬练八个月','test'],
 ['时间拍卖','场务把大家迟到的时间收集起来拍卖。','卖掉午睡','cash','把周末买回来','repair'],
 ['篮球考古','地板下发现一个史前橙色圆形物体。','上交器材室','parts','当场运一下','rare'],
 ['路人采访','主持人说随便聊聊，旁边架了十二台摄像机。','背熟公关稿','exp','讲真心话','bet'],
 ['返场申请','观众要求安可，门卫要求下班。','给门卫留票','show','再来一场','duel'],
 ['加长版','原片只有 15 秒，导演要求剪到 90 分钟。','拼一段花絮','refresh','逐帧精修','test'],
 ['人工降雨','制片人说没预算，只能用加湿器拍暴雨。','租两把伞','parts','上工业风扇','fight'],
 ['服装师罢工','一屋子裤子没有一条腰带。','自己动手','exp','请专业人士','buy'],
 ['今天练什么','教练指向黑板，上面只写了「练」。','认真做笔记','exp','质疑教学方法','advert'],
 ['草原音乐节','牛羊都买了内场，观众只能站外面。','增开看台','cash','唱到羊也返场','show'],
 ['保安入戏','保安把追光灯拦了，理由是它没带证。','把灯换成手电','parts','让保安当主演','copy'],
 ['无声弹幕','观众给你发了一整屏空格。','截图留念','show','竞猜他们想说啥','chance'],
 ['临时封场','隔壁羽毛球社说他们先到。','坐下来谈谈','meal','拿篮球对打','duel'],
 ['鞋底太滑','助理把球鞋涂满发胶，现在每一步都在漂移。','重排走位','refresh','滑进对方半场','fight'],
 ['剧本泄露','结局写着「此处由选手自由发挥」。','先领稿费','cash','请编剧加戏','buy'],
 ['替身招募','要求长得像队长，还得比队长更像队长。','换一批','refresh','请队长本人来','copy'],
 ['总导演来电','他说有个非常难得的机会，话费由你承担。','挂断补眠','meal','听他说完','rare'],
 ['地板有坑','据说上一场有位大哥加了一点点特效。','上报维修','cash','利用弹坑布阵','life'],
 ['老式录像厅','老板发现你小时候的练习录像，准备循环播放。','借机宣传','show','买断母带','buy'],
 ['造型冲突','全队九个人，发型只有一个。','宣布这是团魂','show','从头再来','refresh'],
 ['深夜加练','场馆锁门了，只有门口的摇摇车亮着灯。','练习平衡','exp','投币启动','chance'],
 ['冠军早餐','奖杯打开是一份茶叶蛋，底下压着两张优惠券。','现在吃掉','meal','找商家兑奖','bet'],
 ['直播事故','镜头一直对着场边喝水的鸡，收视率暴涨。','让鸡继续播','cash','跟鸡抢镜头','advert'],
 ['电梯超载','所有人都进去了，最后一只鸡怎么办？','跑楼梯热身','fight','再坐一趟','life'],
 ['天才翻译','外宾问比赛几点开始，翻译递来一本菜谱。','学两道菜','meal','买下翻译耳机','buy'],
 ['一键三连','控制台有三个按钮，按下去会发生什么？','拿两件拆机零件','parts','闭眼全按','bet'],
 ['退钱窗口','票务说可以退款，但必须把看过的比赛忘掉。','假装失忆','cash','重学一遍','test'],
 ['整活大赛','报名时要求填写自己的物种。','写练习生','show','写智能家电','rare'],
 ['神秘盲袋','抽奖箱有点重，里面隐约传来运球声。','抽普通奖','parts','搏隐藏款','chance'],
 ['中场休息','替补席上发现一张按摩椅和一张催款单。','坐五分钟','meal','买断使用权','repair'],
 ['赞助到期','经纪人把广告位贴在了篮球底部。','重新签约','refresh','改成滚动广告','advert'],
 ['安检现场','背带被认定为弹射装置，需要现场演示。','递交说明书','exp','演示最大射程','fight'],
 ['影子训练','你盯着镜子做动作，镜子里的你先动了。','拿手机录下来','show','开门迎接','copy'],
 ['云端赛场','门口写着「禁止携带重力」。','先换轻便装备','parts','练习空中接力','duel'],
 ['选秀复试','评委问最大的缺点是什么，麦克风恰好断电。','鞠躬下台','cash','肉嗓喊出来','advert'],
 ['观众投票','选项一是你，选项二是穿了外套的你。','宣布平票','life','发起加赛','duel'],
 ['签名篮球','请在球上签名。笔没水了，球也没气了。','改签饭票','meal','顺便买个打气筒','buy']
]
