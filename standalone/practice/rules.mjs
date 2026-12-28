export const heroes=['篮球练习生','鸡皇','赛博主唱']
export const talents=['每拍伤害 +4','开场自带 2 只鸡','每双数拍伤害 +10']
export const bosses=['魔鬼体育老师','篮球场霸主','蛋壳保卫科','失控的调音师','宇宙总导演']
export const twists=['老师的哨子卡住了，全场硬打','双数拍吹黑哨，伤害减 6','拒绝家禽入内，每只鸡伤害减 1','单数拍禁麦，伤害减 8','每双数拍追加 5 点攻击']
export const life=[100,134,180,235,302]
export const cards=[
 ['🏀','物理满分','每拍伤害 +4'],
 ['🐣','带薪孵蛋','每场开局多 2 只鸡'],
 ['🎙️','百万混响','双数拍伤害 +10'],
 ['👖','弹力背带','每拍减伤 3'],
 ['🍗','深夜加餐','立即回 25 血，每场结束额外回 8'],
 ['🥚','蛋壳装甲','每只鸡每拍抵挡 1 点伤害'],
 ['🏀','手感发烫','运球突破额外 +18 伤害'],
 ['🎙️','假唱被抓','单数拍伤害 +12，双数拍 −3'],
 ['🪩','压轴出场','第 5、6 拍伤害 +21'],
 ['🐔','鸡不可失','鸡群每只伤害 +2'],
 ['💥','背带断裂','每拍伤害 +8，受到伤害 +2'],
 ['🛡️','律师来函','铁山靠反击额外 +20 伤害'],
 ['🕶️','偶像包袱','前两拍伤害 +16'],
 ['🎙️','漏电话筒','每张话筒类卡每拍 +3（含本卡）'],
 ['🏀','球形磁场','每张篮球类卡每拍 +3（含本卡）']
]
function deal(s){
 const pool=cards.map((_,i)=>i)
 s.offers=Array.from({length:3},()=>{
  s.seed=(Math.imul(s.seed,1664525)+1013904223)>>>0
  return pool.splice(s.seed%pool.length,1)[0]
 })
}
export function start(id,seed){
 return {id,seed,initial:seed,v:1,phase:'pick',round:0,hp:100,score:0,deck:[],log:[]}
}
export function step(prev,action,i=0){
 const {log,...data}=prev
 const s=structuredClone(data)
 if(action!==s.phase || !Number.isInteger(i)||i<0||i>2) throw Error('操作无效')
 const count=id=>s.deck.filter(x=>x===id).length
 if(action==='pick'){s.hero=i;s.phase='draft';deal(s)}
 else if(action==='draft'){
  const card=s.offers[i]
  s.deck.push(card)
  if(card===4)s.hp=Math.min(100,s.hp+25)
  if(s.deck.length%2)deal(s)
  else Object.assign(s,{phase:'skill',beat:0,enemy:life[s.round],birds:2*count(1)+(s.hero===1?2:0),shield:0,hit:0})
 }else if(action==='skill'||action==='auto'){
  const manual=action==='skill'
  if(!manual&&i)throw Error('自动拍')
  s.beat++
  const r=s.round
  if(manual&&i===1)s.birds+=2
  if(manual&&i===2)s.shield+=25
  const base=10+(s.hero===0?4:0)+count(0)*4+count(10)*8
  const music=manual?12*count(7)-(r===3?8:0):10*count(2)+(s.hero===2?10:0)-3*count(7)-(r===1?6:0)
  const combo=count(13)*(count(2)+count(7)+count(13))+count(14)*(count(0)+count(6)+count(14))
  const skill=manual?[18+18*count(6),0,5+20*count(11)][i]:0
  const timing=(s.beat<3?16*count(12):0)+(s.beat>=5?21*count(8):0)
  s.hit=Math.max(1,base+music+skill+timing+combo*3+s.birds*((r===2?2:3)+2*count(9)))
  s.score+=Math.min(s.enemy,s.hit)
  s.enemy=Math.max(0,s.enemy-s.hit)
  const power=8+3*r+(!manual&&r===4?5:0)
  const attack=s.enemy?Math.max(0,power+2*count(10)-3*count(3)-count(5)*s.birds):0
  s.loss=Math.max(0,attack-s.shield)
  s.shield=Math.max(0,s.shield-attack)
  s.hp=Math.max(0,s.hp-s.loss)
  s.phase=manual?'auto':'skill'
  if(!s.enemy){
   s.score+=100+(6-s.beat)*25
   s.phase=r===4?'end':'clear'
   s.reason=r===4?'全宇宙出道':'晋级'
  }else if(!s.hp||s.beat===6){
   s.phase='end'
   s.reason=s.hp?'六拍到点，舞台被收走了':'体力见底，送去食堂抢救'
  }
 }else if(action==='clear'&&!i){
  s.hp=Math.min(100,s.hp+42+8*count(4))
  s.round++
  s.phase=s.round===1?'location':'draft'
  s.reason=''
  deal(s)
 }else if(action==='location'&&i<2){
  s.found=!!i
  s.score+=250*i
  s.phase='draft'
 }else throw Error('操作无效')
 return {...s,log:[...log,{n:log.length+1,action,i,state:structuredClone(s)}]}
}
export function history(saved){
 let s=start(saved.id,saved.initial)
 const frames=[]
 for(const event of saved.log){
  s=step(s,event.action,event.i)
  if(JSON.stringify(event)!==JSON.stringify(s.log.at(-1)))throw Error('步骤损坏')
  frames.push(s)
 }
 if(JSON.stringify(s)!==JSON.stringify(saved))throw Error('版本或结算异常')
 return frames
}
