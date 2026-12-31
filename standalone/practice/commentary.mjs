import {actor, twists} from './rivals.mjs'
import {duets} from './duets.mjs'
import {leaders} from './roster.mjs'

// 弹幕只读已经发生的事，不占用抽卡、走位和赛程的随机数。
const jokes=[
  '裁判在找第二颗球，慢放说只有一颗。','场务说不许带家属，鸡皇说这都是员工。','收音师刚把音量拧到零，隔壁棚又投诉了。',
  '导播数到第三下的时候，第五下已经下班了。','对面没回 OK，可能还在眩晕。','这条音轨的长度刚刚超过了本期节目。',
  '这瓜保熟吗？刚才没熟，挨完这下熟了。','前排听出了草原，后排听出了医保。','道具组强烈要求给墙上保险。',
  '黑哨鸡连吹三声，被自己罚下的概率正在上升。','蛋壳是一次性包装，鸡不是。','好消息，球权抢回来了。坏消息，球不肯下嘴。',
  '今日团建项目改成了集体练太极。','这段本来昨天就该播的。','上班最重要的事，是先把水温调好。',
  '鼓点太密，龙虾当场加了一双钳子。','理发师说只修一点，柴犬直接修到后排。','鸡蛋的出厂设置里为什么会有导航？',
  '剑都交给保安了，谁知道他用球啊。','观众已经开始自发排练谢幕。','门神一伸手，连进度条都停了一下。',
  '左声道说完了，右声道一定要再说一遍。','退场申请被驳回，理由是还有两年通告。','剪辑师刚到后台，后台就没有了。',
  '球还没飞到，远方的家人已经发来了贺电。','手套申请工伤，理由是连续加班。','时光机上只有一个按钮，写着再练一次。',
  '这是个漏气的球，所以爆得很有底气。','本台正在直播信号丢失的全过程。','刚刚是谁点的歌？麻烦来前台结账。',
  '背带绷得太紧，弹幕也被弹回去了。','盒饭里少了一条腿，场上多了一份力量。','场记板一响，所有人假装刚才没拍过。',
  '闹钟给你多争取了五分钟，按节目时长折算两拍。','键盘发热了，建议加点散热弹幕。','观测站收到的第一条外星信号，是一张订蛋单。',
  '农科院连夜来电，问这块地为什么长鸡。','说好的独舞，报销单上怎么有三个人？','本次转播由对方的电瓶友情赞助。',
  '音响师傅，别加混响，加点孜然。','壶还没开，对面先退了三步。','这颗梨的含糖量已经超过了体脂率。'
]
const cheers=[
  '后排别挤，前排也在看大屏幕。','保安已就位，主要负责保护篮筐。','观众席的鸡先站起来了。','摄像老师说今天一定跟得上球。',
  '刚刚有人买了一张票，坐了两年半。','选手请注意，地上白线不是充电线。'
]
const clutch=[
  '篮筐连夜申请了带薪休假。','鸡场人事部说编制批下来了。','混音师的推子已经推过了桌沿。',
  '这个盾可以退吗？它怎么还会打人？','风太大了，发布会改成发射会。','已经听过的观众请再听一遍。',
  '称一下，怎么连裁判也算皮重？','谢幕的请留步，草原还有一段。','这一段的经费主要花在修墙上。',
  '一亩地收了三只鸡，剩下的全在台上。','这段没开特效，真的多了两个人。','灯光老师找了一圈，电费算在了对面。',
  '谁把全场的口味都改成了特辣？','裁判已经退到观众席了。','你可以没有力气，但是不能没有梨气。'
]
const eightLines={
  篮球风暴:'裁判刚捡完一颗，又下起了球雨。',
  连续演出:'主持人举了三次话筒，还是没插上话。',
  机甲继承:'交接单上按了两个鸡爪印。',
  再孵化:'蛋壳开了，里面还有一张返场券。',
  断带狂暴:'背带下班了，拳头还在加班。'
}
export function onAir(s){
  const f=s.fight
  const has=kind=>f.fx.find(e=>e.type===kind)
  const eight=has('eight')
  if(eight)return eight.text+'！'+(eightLines[eight.text]??'')
  if(has('cue'))return clutch[leaders.indexOf(s.leader)]
  if(has('twist'))return twists[s.rival.twist][2]
  if(has('duet'))return '前面两位第一次见面，居然连「'+has('duet').text+'」都排好了！'
  if(has('revive'))return '出口的保安又把人送回来了。'
  if(f.fx.filter(e=>e.type==='out'&&!e.side).length>=3)return '对手还在排队退场，下一波已经买好票了。'
  if(has('skill')){
    const e=f.fx.find(e=>e.type==='skill'&&!e.side)||has('skill')
    const v=f.units.find(u=>u.uid===e.source)
    if(e.text.startsWith('复读'))return '我卡了吗？我卡了吗？我卡了吗？'
    if(v&&v.boss==null)return jokes[e.moveId??v.id]
    return '导演说要给首领一个镜头，结果镜头没了。'
  }
  if(f.beat===3&&f.cues)return '队长可以救场了！盯住下方的金色按钮。'
  if(has('miss'))return '人还在原地，攻击先走了。'
  if(has('reflect'))return '系统提醒，对方已拒收并原路退回。'
  if(has('egg'))return '先有鸡还是先有蛋？先有上场人数超标。'
  if(f.beat===23)return '进入加时！场地按小时收费，双方突然急了。'
  if(!f.beat)return cheers[s.month%cheers.length]
  return ''
}

export function nextProgram(s){
  const f=s.fight
  const pending=(f.duets||[]).find(p=>p.beat>f.beat)
  if(s.rival.twist>=0&&f.beat<5&&(!pending||pending.beat>5))return ['第 5 拍 · '+twists[s.rival.twist][0],twists[s.rival.twist][1]]
  if(pending){
    const d=duets[pending.id]
    return ['第 '+pending.beat+' 拍 · '+d.name,d.text]
  }
  const fallen=f.units.filter(u=>!u.side&&!u.hp&&!u.summon)
  if(fallen.length)return ['退场席',fallen.slice(-4).map(u=>actor(u).name).join(' · ')]
  return ['镜头焦点',actor(f.units.filter(u=>!u.side).sort((a,b)=>b.damage-a.damage)[0]).name]
}

const clucks=new Set(['全鸡出动','前排下蛋',...[1,9,14,24].map(i=>duets[i].name)])
const dribbles=new Set(['只因铁山靠','全场起立',...[10,11,20,22].map(i=>duets[i].name)])
export function accent(events){
  const feature=events.find(e=>['cue','duet','twist'].includes(e.type))
  if(!feature)return null
  const name=feature.text
  if(name===duets[21].name)return 'keepTake'
  if(name===duets[0].name)return 'goose'
  if(clucks.has(name))return 'chickens'
  if(dribbles.has(name))return 'basket'
  return null
}
