import { heroes, rand, take, standing, bonds, rank, num, starScale, cues } from './roster.mjs'
import { actor, opponents, monthPower, twists } from './rivals.mjs'
import { gear } from './gear.mjs'
import { duets, pairUp } from './duets.mjs'
import { perks } from './perks.mjs'
import { openingEnergy } from './growth.mjs'
import { challenges } from './challenge.mjs'

const x = p => p % 8, y = p => Math.floor(p/8)
export const distance = (a,b) => Math.max(Math.abs(x(a)-x(b)),Math.abs(y(a)-y(b)))
const lineDist = (a,b) => Math.abs(x(a)-x(b))+Math.abs(y(a)-y(b))
const cells = Array.from({length:48},(_,i)=>i)
const around = cells.map(p=>cells.filter(q=>distance(p,q)===1))
const alive = u => u.hp>0
const living = (f,side) => f.units.filter(u=>u.side===side&&alive(u))
const near = (units,p) => units.sort((a,b)=>distance(a.pos,p)-distance(b.pos,p)||lineDist(a.pos,p)-lineDist(b.pos,p))
const byHealth = units => units.sort((a,b)=>a.hp/a.max-b.hp/b.max)
function gain(u,n) {
  const before=u.mp
  u.mp=Math.max(0,Math.min(100,before+n))
  return u.mp-before
}
const tag = (u,t) => actor(u).tags.includes(t)
const level = (f,u,t) => rank(f.bonds[u.side][t])
const roll = (f,p) => p>0 && rand(f,100)<p
const occupied = f => new Set(f.units.filter(alive).map(u=>u.pos))
const exists = (f,side) => f.units.some(u=>u.side===side&&alive(u))
const effect = (f,type,a,b,n=0,text='') => f.fx.push({type,from:a.pos,to:b.pos,source:a.uid,target:b.uid,side:a.side,n,text})
const charge = (f,a,b,n) => effect(f,'energy',a,b,gain(b,n))
// 额外吸能、扣能不单独出招。把实际余额附在对应事件上，复盘不用重算技能。
function recordMana(f,...units){
  const event=f.fx.at(-1)
  event.mana??=[]
  for(const u of units)event.mana.push([u.uid,u.mp])
}

// 用事件的实际边界分组，多人同拍出手时，特效和战报可以各自还原因果。
function actionEffects(f,type,a,b,text){
  const start=f.fx.length
  effect(f,type,a,b,0,text)
  return ()=>{f.fx[start].span=f.fx.length-start-1}
}
const challengeEvent=(f,n,u)=>actionEffects(f,'challenge',u,u,challenges[n-1].name)

function target(f,u) {
  const rivals=near(living(f,1-u.side),u.pos)
  return rivals.find(v=>v.taunt&&v.taunt>=f.beat&&distance(u.pos,v.pos)<=(v.tauntRange||8)) || rivals[0]
}
// 八邻域广搜找到最近的可攻击格。只走第一步，下一位使用更新后的占位。
function advance(f,u,t) {
  const used=occupied(f)
  const queue=[{pos:u.pos,first:null}]
  for(const {pos,first} of queue) {
    const next=around[pos].filter(p=>!used.has(p))
    next.sort((a,b)=>lineDist(a,t.pos)-lineDist(b,t.pos))
    for(const p of next) {
      if(distance(p,t.pos)<=u.range) {
        u.pos=first??p
        return
      }
      queue.push({pos:p,first:first??p})
      used.add(p)
    }
  }
}

export function stats(s,p,side=0) {
  const a=actor(p)
  const mods={}
  for(const item of p.gear)for(const [k,n] of Object.entries(gear[item].mods))mods[k]=(mods[k]||0)+n
  const m=monthPower(s)
  const difficulty=[1,1.19,1.4][s.difficulty]
  const quick=s.mode==='rush'||s.mode==='daily'||s.mode==='brawl'
  // 平行宇宙只让流星雨首领享受赛程加成，影子队员按原星级与装备出场。
  const mirror=s.rival?.boss===8
  const power=s.mode==='studio'?(mirror?.89:1.02):mirror?(quick?1.05:1.34)+Math.max(0,m-30)*.05:
    .79+Math.min(30,m)*(quick?.016:.032)+Math.max(0,m-30)*.065
  const enemy=mirror&&p.boss==null?1:power*difficulty*(s.risk?1.25:1)
  const scale=starScale[p.star]*(side?enemy:1)*(p.boss!=null?1.05+m*.065:1)*(p.captain?1.15:1)
  let max=Math.round(a.hp*scale*(100+(mods.life||0))/100)
  let atk=Math.round(a.atk*scale*(100+(mods.attack||0))/100)
  if(side&&s.elite){
    max=Math.round(max*1.3)
    atk=Math.round(atk*1.2)
  }
  return {...p,gear:[...p.gear],side,max,hp:max,atk,armor:a.armor+(mods.armor||0),range:a.range+(mods.range||0),
    mp:Math.min(100,(mods.mana||0)+20+openingEnergy(p)),shield:0,stun:0,taunt:0,haste:0,tempo:100,casts:0,
    damage:0,healing:0,kills:0,taken:0,mods}
}

export function begin(s) {
  const blue=standing(s), red=opponents(s)
  const challenge=s.mode==='tour'?s.challenge:0
  const isolated=[],crowded=[],baseline=[]
  const f={seed:rand(s,0xffffffff),beat:0,bonds:[bonds(blue,s),bonds(red)],units:[],fx:[],serial:Math.max(1000,s.serial),turns:[],
    gold:s.gold,cues:1+num(s,'encore'),perks:s.perks,duets:pairUp(blue)}
  const duel=s.redGold!=null
  if(duel)f.duets.push(...pairUp(red))
  for(const side of [0,1])for(const u of side?red:blue){
    const unit=stats(s,u,duel?0:side)
    unit.side=side
    f.units.push(unit)
  }
  if(challenge>=19&&s.rival.partner!=null)f.soloReady=true
  for(const u of f.units) {
    const buff=(t,values)=>values[level(f,u,t)]
    const own=(t,values)=>tag(u,t)?buff(t,values):0
    const mod=(k,n)=>{ if(n)u.mods[k]=(u.mods[k]||0)+n }
    mod('resist',buff('背带',[0,8,16,25]))
    mod('thorns',own('背带',[0,20,40,65]))
    mod('barrier',buff('机甲',[0,12,25,40]))
    mod('charge',buff('唱跳',[0,5,10,18]))
    mod('drain',own('功夫',[0,10,20,35]))
    mod('dodge',own('中分',[0,15,30,45]))
    mod('bounce',own('球场',[0,1,2,4]))
    mod('crit',own('快攻',[0,15,35,65]))
    mod('leap',own('快攻',[0,1,1,1]))
    mod('repeat',own('鬼畜',[0,3,2,1]))
    if(u.side&&s.rival.boss!==8){
      if(challenge>=2&&s.month>=3)gain(u,15)
      if(challenge>=4&&x(u.pos)<6)mod('barrier',15)
    }
    if(!u.side){
      for(const key of s.perks){
        const {selector,mods}=perks[key]
        if(mods&&(selector==null||selector===u.id||tag(u,selector))){
          for(const [k,n] of Object.entries(mods)){
            if(k==='attack')u.atk=Math.round(u.atk*(1+n/100))
            else if(k==='life')u.max=Math.round(u.max*(1+n/100))
            else if(k==='range')u.range+=n
            else if(k==='armor')u.armor+=n
            else if(k==='mana')gain(u,n)
            else mod(k,n)
          }
        }
      }
      const neighbors=blue.filter(v=>distance(v.pos,u.pos)===1).length
      if(challenge>=6&&x(u.pos)===0)baseline.push(u)
      if(challenge>=8&&!neighbors){
        isolated.push(u)
        u.atk=Math.round(u.atk*.85)
      }
      if(challenge>=12&&!u.mods.immune&&blue.filter(v=>y(v.pos)===y(u.pos)).length>=3)crowded.push(u)
      const formation=num(s,'wide')*(neighbors?0:.35)+num(s,'tight')*neighbors*.09
      const lead=u.captain?num(s,'super')*(s.cap-blue.length)*.45:0
      const scale=(1+formation)*(1+lead)
      u.max=Math.round(u.max*scale)
      u.atk=Math.round(u.atk*scale*(1+num(s,'frenzy')*Math.floor((100-s.hp)/10)*.06+(s.boost===7?.35:0)))
      mod('barrier',num(s,'bench')*(s.squad.length-blue.length)*5)
      if(s.boost===9)u.mods.revive=Math.max(30,u.mods.revive||0)
      if(u.captain&&num(s,'prime'))u.mods.revive=Math.max(70,u.mods.revive||0)
    }
    if(!u.side&&s.rival.spots.includes(u.pos)){
      const [key,n]=[['energy',40],['barrier',45],['spell',50],['speed',40],['bounce',1],['regen',10]][s.rival.stage]
      mod(key,n)
    }
    const bank=u.side&&duel?Math.min(5,Math.floor(s.redGold/10)):
      u.side&&s.rival.boss!==8?Math.min(5,Math.floor(s.month/4)):Math.min(5,Math.floor(s.gold/10))
    u.atk=Math.round(u.atk*(1+bank*buff('制作人',[0,.02,.04,.07])))
    u.max=u.hp=Math.round(u.hp*(1+own('功夫',[0,.2,.45,.8])))
    gain(u,u.mods.energy||0)
    u.taunt=u.mods.taunt||0
    u.shield=Math.min(shieldLimit(u,Infinity),Math.round(u.max*(u.mods.barrier||0)/100))
    if(u.boss===10)u.taunt=3
    if(u.boss!=null)gain(u,30)
    if(challenge>=16&&u.boss!=null)u.stunGuard=true
  }
  // 直播开场已带上实际能量，战报记扣减文字，避免回看时二次扣能。
  for(const [level,group] of [[6,baseline],[8,isolated],[12,crowded]]){
    if(!group.length)continue
    const done=challengeEvent(f,level,group[0])
    for(const u of group){
      if(level===12)freeze(f,u,u,1)
      else effect(f,'boost',u,u,0,level===6?'能量 '+gain(u,-20):'攻击 -15%')
    }
    done()
  }
  if(num(s,'ghost'))living(f,0).sort((a,b)=>b.atk-a.atk)[0].mods.copy=1
  for(const u of f.units){
    if(u.mods.leap){
      const slots=cells.filter(p=>!occupied(f).has(p)&&(u.side?x(p)===0:x(p)===7))
      const p=slots.sort((a,b)=>lineDist(a,u.pos)-lineDist(b,u.pos))[0]
      if(p!=null)u.pos=p
    }
    if(u.mods.freeze)freeze(f,u,target(f,u),u.mods.freeze)
  }
  for(const side of [0,1]){
    const n=rank(f.bonds[side].鸡群)
    const start=f.units.length
    if(n)hatch(f,living(f,side).find(u=>tag(u,'鸡群')),n,{mech:n===3})
    if(f.bonds[side].鸡群>=8)(f.nests??={})[side]={mech:f.units[start].uid}
  }
  for(const u of [...f.units]){
    if(u.mods.egg)hatch(f,u,u.mods.egg)
    if(u.mods.copy)hatch(f,u,1,{copy:true})
  }
  return f
}

// 在独立的随机数状态上计算开场站位，预览包含突袭落点和装备增加的射程。
export function forecast(s,uid){
  if(!standing(s).length)return null
  const f=begin({...s})
  const unit=f.units.find(v=>v.uid===uid)
  if(!unit)return null
  const area=cells.filter(p=>distance(unit.pos,p)<=unit.range)
  const targets=f.units.filter(v=>v.side!==unit.side&&area.includes(v.pos))
  return {unit,cells:area,targets:targets.map(v=>v.uid),targetCells:targets.map(v=>v.pos)}
}

// 每方最多六个活召唤物（双倍孵化为十个）。只让第一代小鸡分裂。
function hatch(f,u,n,{copy=false,mech=false,child=false,center=u.pos}={}){
  const used=occupied(f)
  const slots=cells.filter(p=>!used.has(p))
    .sort((a,b)=>lineDist(a,center)-lineDist(b,center))
  const double=!u.side&&num(f,'brood')&&!copy&&!(mech&&child)
  if(double)n*=2
  const limit=(!u.side&&num(f,'brood')?10:6)-living(f,u.side).filter(v=>v.summon).length
  for(let j=0;j<Math.min(n,limit,slots.length);j++){
    const big=mech&&j===0
    const max=Math.round(copy?u.max*.5:big?400:child?48:85+25*u.star)
    const v={...u,uid:++f.serial,pos:slots[j],star:1,id:copy?u.id:big?17:10,
      captain:false,boss:undefined,summon:true,chick:!copy,child,hp:max,max,
      atk:Math.round(copy?u.atk*.6:big?48:child?13:15+5*u.star),
      range:copy?u.range:1,armor:copy?u.armor:big?30:2,mods:{},gear:[],mp:0,shield:0,
      damage:0,healing:0,kills:0,taken:0,tempo:80,casts:0,taunt:0,stun:0,haste:0}
    // 分身复现本人的招式，孵出来的机甲鸡只使用自己的技能。
    if(!copy){
      delete v.moveId
      delete v.learned
      delete v.hair
      delete v.originalUid
    }
    f.units.push(v)
    if(big&&child)v.hp=max/2
    effect(f,'egg',u,v,0,copy?'分身':big?'机甲鸡':'破壳')
  }
}

// 仅绑定这只开场机甲的编号。救场、合拍与分裂均不能创建新的继承链。
function inherit(f,b){
  const nest=f.nests?.[b.side]
  if(!nest)return false
  if(b.uid===nest.mech){
    const done=actionEffects(f,'eight',b,b,'再孵化')
    hatch(f,b,1,{mech:true,child:true})
    done()
    return true
  }
  if(!nest.used&&b.id!==17){
    nest.used=true
    const mech=f.units.find(u=>u.uid===nest.mech)
    if(alive(mech)){
      const done=actionEffects(f,'eight',b,mech,'机甲继承')
      shield(f,b,mech,b.max)
      done()
    }
  }
  return false
}

// 上限跟随受盾棋子，不跟随继承的招式或首领使用的立绘。
function shieldLimit(u,limit=u.max*2){
  return u.boss==null&&u.id===12?Math.floor(u.max*.8):limit
}
function shield(f,a,b,n){
  if(!b||!alive(b))return
  const value=Math.min(Math.round(n),Math.max(0,shieldLimit(b)-b.shield))
  if(value>0){b.shield+=value;effect(f,'shield',a,b,value)}
}
function heal(f,a,b,n,overflow=false){
  if(!b||!alive(b))return
  const value=Math.min(b.max-b.hp,Math.round(n))
  if(value>0){
    b.hp+=value
    a.healing+=value
    effect(f,'heal',a,b,value)
  }
  if(overflow&&n>value)shield(f,a,b,n-value)
}
function freeze(f,a,b,n){
  if(!b||!alive(b)||b.mods.immune)return
  if(b.stunGuard){
    b.stunGuard=false
    const done=challengeEvent(f,16,b)
    effect(f,'boost',b,b,0,'抵挡眩晕')
    return done()
  }
  b.stun=Math.max(b.stun,b.boss!=null?1:n)
  effect(f,'stun',a,b)
}

function hurt(f,a,b,raw,type='hit',overload=false) {
  if(!alive(b))return
  const bonus=a.side?0:(f.beat<=4?num(f,'early')*.5:f.beat>=10?num(f,'late')*.65:0)
  const intense=1+Math.max(0,f.beat-22)*.16+bonus
  const direct=type==='hit'||type==='crit'
  if(direct&&roll(f,Math.min(65,b.mods.dodge))){
    effect(f,'miss',a,b,0,'闪')
    // 普攻起手与闪避可同时发生，只记这次闪避贡献的增量。
    f.fx.at(-1).dodgeGain=tag(b,'中分')?gain(b,25):0
    return
  }
  const armor=b.armor*(1-Math.min(100,a.mods.pierce||0)/100)
  const damage=Math.max(1,Math.round(raw*intense*(100-(b.mods.resist||0))/(100+armor)))
  const blocked=Math.min(b.shield,damage)
  b.shield-=blocked
  let loss=Math.min(b.hp,damage-blocked)
  if(a.mods.execute && loss && b.boss==null && b.hp-loss<b.max*a.mods.execute/100)loss=b.hp
  b.hp-=loss
  a.damage+=loss
  b.taken+=loss
  gain(b,8)
  effect(f,type,a,b,loss,loss?'':'挡')
  if(overload)f.fx.at(-1).overload=true
  if(blocked)f.fx.at(-1).blocked=blocked
  const rage=f.rage?.[a.side]>=f.beat&&starter(a,'背带')
  const drain=(a.mods.drain||0)+(rage?35:0)
  if(drain&&loss)heal(f,a,a,loss*Math.min(75,drain)/100)
  const thorns=(b.mods.thorns||0)+(b.boss===10&&b.reflectUntil>=f.beat?60:0)
  if(direct&&thorns&&alive(a))hurt(f,b,a,damage*thorns/100,'reflect')
  if(b.overload&&!b.shield){
    b.overload=false
    if(alive(a))hurt(f,b,a,b.atk*4,'reflect',true)
  }
  if(loss&&b.hp*2<=b.max&&f.bonds[b.side].背带>=8&&!f.rage?.[b.side]&&starter(b,'背带'))snap(f,b)
  if(!alive(b)&&b.mods.revive&&!b.revived){
    b.revived=true
    b.hp=Math.min(b.max,Math.round(b.max*b.mods.revive/100))
    effect(f,'revive',b,b,b.hp)
  }
  if(!alive(b)){
    a.kills++
    if(a.mods.feast)heal(f,a,a,a.max*a.mods.feast/100)
    effect(f,'out',a,b)
    const hatched=b.chick&&inherit(f,b)
    if(b.boss===12&&f.scoreCall?.status==='warning')
      scoreEvent(f,b,'cancelled','读谱人退场 · 追击中断')()
    if(b.boss!=null&&f.soloReady){
      const partner=living(f,b.side).find(u=>u.boss!=null)
      if(partner){
        f.soloReady=false
        const done=challengeEvent(f,19,partner)
        shield(f,partner,partner,partner.max*.25)
        charge(f,partner,partner,50)
        done()
      }
    }
    if(b.chick&&!b.side&&num(f,'eggBomb')){
      for(const v of living(f,1))if(distance(v.pos,b.pos)===1)hurt(f,b,v,95,'burst')
    }
    if(b.chick&&!hatched&&!b.child&&level(f,b,'鸡群')>=2)hatch(f,b,2,{child:true})
    if(b.boss===2&&!b.cracked){b.cracked=true;hatch(f,b,4)}
  }
}

function bounce(f,u,t,n,power,strike=hurt){
  const seen=new Set([t])
  let from=t
  for(let i=0;i<n;i++){
    const v=near(living(f,1-u.side).filter(b=>!seen.has(b)),from.pos)[0]
    if(!v)break
    seen.add(v)
    const mark=f.fx.length
    try{strike(f,u,v,power(i+1),'ball')}
    finally{f.fx[mark].from=from.pos}
    from=v
  }
}

function push(f,u,t,steps,power,strike=hurt) {
  const dx=Math.sign(x(t.pos)-x(u.pos)),dy=Math.sign(y(t.pos)-y(u.pos))
  for(let i=0;i<steps&&alive(t);i++){
    const to=t.pos+dx+dy*8
    if(!around[t.pos].includes(to)||occupied(f).has(to)){
      strike(f,u,t,power,'burst')
      freeze(f,u,t,1)
      break
    }
    t.pos=to
  }
}
function jump(f,u,t) {
  const p=around[t.pos].find(pos=>!occupied(f).has(pos))
  if(p!=null)u.pos=p
}
function revive(f,u) {
  const v=f.units.filter(b=>b.side===u.side&&!alive(b)&&!b.summon&&!b.revived).sort((a,b)=>b.max-a.max)[0]
  if(!v)return false
  const used=occupied(f)
  const pos=[v.pos,...around[v.pos],...cells].find(p=>!used.has(p))
  if(pos==null)return false
  v.revived=true
  v.hp=Math.round(v.max*.45)
  v.pos=pos
  v.stun=0
  effect(f,'revive',u,v,v.hp)
  return true
}
// 等本次命中的反击、退场连锁和原地复活结算完，再中止外层招式。
// 仅截断这一招，不能在 hurt 内跳出，否则会漏记对手退场和死亡被动。
function resolveSkill(f,type,a,b,text,resolve){
  const done=actionEffects(f,type,a,b,text)
  const first=a.revived,partner=type==='duet'?b:null,second=partner?.revived
  function strike(f,source,target,raw,kind){
    hurt(f,source,target,raw,kind)
    if(!alive(a)||a.revived!==first||partner&&(!alive(partner)||partner.revived!==second))
      throw interrupted
  }
  const interrupted=Symbol('技能中断')
  try{
    resolve(strike)
    return true
  }catch(error){
    if(error!==interrupted)throw error
    return false
  }finally{done()}
}
function cast(f,u,t,factor) {
  const moveId=u.moveId??u.id
  const skill=u.boss!=null?actor(u).skill:heroes[moveId].skill
  return resolveSkill(f,'skill',u,t,(factor<1?'复读·':'')+skill,
    strike=>castEffects(f,u,t,factor,moveId,strike))
}
function castEffects(f,u,t,factor,moveId,strike) {
  const atk=u.atk*factor*(1+(u.mods.spell||0)/100)
  const hit=(v,m,type='burst')=>{if(v)strike(f,u,v,atk*m,type)}
  const rivals=near(living(f,1-u.side),u.pos)
  const friends=byHealth(living(f,u.side))
  const weak=friends[0]
  const far=rivals.at(-1)
  const sameRow=rivals.filter(v=>y(v.pos)===y(t.pos))
  const area=(p,r=1)=>rivals.filter(v=>distance(p,v.pos)<=r)
  const strongest=arr=>[...arr].sort((a,b)=>b.atk-a.atk)[0]
  const bestEnergy=arr=>[...arr].sort((a,b)=>b.mp-a.mp)[0]
  const other=friends.filter(v=>v!==u&&!v.chick)
  const back=v=>v.side?x(v.pos)>5:x(v.pos)<2
  const yell=(r,n)=>{u.taunt=f.beat+n;u.tauntRange=r}
  const multi=(v,n,m,type)=>{for(let i=0;i<n&&alive(v);i++)hit(v,m,type)}
  if(u.boss==null)f.fx.at(-1).moveId=moveId
  if(u.boss!=null){
    switch(u.boss){
      case 0: freeze(f,u,strongest(rivals),3);hit(t,1.6,'burst');break
      case 1: for(const v of sameRow){hit(v,1.4,'ball');gain(v,-50);recordMana(f,v);heal(f,u,u,atk)}break
      case 2: shield(f,u,u,3*atk);hatch(f,u,1);break
      case 3:
        for(const v of rivals)hit(v,.8+.58*area(v.pos).length,'wave')
        break
      case 4: jump(f,u,far);hit(far,1.8,'slash');push(f,u,far,1,atk,strike);break
      case 5: for(const v of rivals)freeze(f,u,v,1);shield(f,u,u,3*atk);break
      case 6: multi(strongest(rivals.filter(v=>!v.summon))||strongest(rivals),6,.56,'bolt');break
      case 7: for(const v of area(u.pos,2)){hit(v,1.3,'burst');push(f,u,v,2,atk,strike)}break
      case 8: for(const v of rivals)hit(v,1.15,'ball');break
      case 9: hatch(f,u,2,{center:far.pos});hit(far,1.5,'egg');break
      case 10: u.reflectUntil=f.beat+2;yell(8,2);shield(f,u,u,atk*2);break
      case 11: if(!revive(f,u))hit(t,2.4,'clock');break
      case 12: hit(t,1.6,'wave');break
    }
    return
  }
  switch(moveId){
    case 0: hit(t,1.45,'ball');bounce(f,u,t,2+(u.mods.bounce||0),()=>atk*1.45,strike);break
    case 1:
      hatch(f,u,2)
      for(const v of living(f,u.side))if(v.chick)shield(f,u,v,atk*2)
      break
    case 2: for(const v of sameRow){hit(v,2.2,'wave');gain(v,-25);recordMana(f,v)}break
    case 3:
      for(let i=0;i<5;i++){
        const vs=area(u.pos,2).filter(alive)
        const v=vs[i%vs.length]||target(f,u)
        if(!v)break
        hit(v,.85,'bolt')
        if(i===4)freeze(f,u,v,2)
      }
      break
    case 4: for(const v of area(t.pos)){hit(v,1.5,'wind');freeze(f,u,v,2)}break
    case 5: {
      const v=bestEnergy(other)||u
      charge(f,u,v,55);hit(t,2,'wave');break
    }
    case 6: {
      const v=byHealth([...rivals])[0]
      hit(v,1.9+2*(1-v.hp/v.max),'melon')
      for(const n of area(v.pos))if(n!==v)hit(n,.9,'seed')
      break
    }
    case 7: for(const v of friends.slice(0,3))heal(f,u,v,1.8*atk,true);break
    case 8: hit(t,2);push(f,u,t,2,atk*2,strike);break
    case 9: yell(2,3);shield(f,u,u,5*atk);break
    case 10: for(const v of area(t.pos))hit(v,1.5,'egg');hatch(f,u,1,{center:t.pos});break
    case 11: for(const v of area(u.pos)){hit(v,1.8);heal(f,u,u,atk)}break
    case 12: for(const v of friends)if(!back(v)||v===u)shield(f,u,v,atk*(v===u?5:4));break
    case 13: for(const v of rivals.slice(-2)){hit(v,1.6,'clock');freeze(f,u,v,2)}break
    case 14:
      // 满血解晕没有 heal 事件，仍须记下当时的目标，不能按拍末血量重新选人。
      f.fx.at(-1).bath={uid:weak.uid,pos:weak.pos,stunned:!!weak.stun}
      heal(f,u,weak,2.8*atk);weak.stun=0;shield(f,u,u,2*atk);break
    case 15: for(const v of area(u.pos))multi(v,3,1.1,'wave');break
    case 16: {
      const v=byHealth([...rivals])[0]
      jump(f,u,v);hit(v,2.3,'slash')
      if(!alive(v)){gain(u,80);recordMana(f,u)}
      break
    }
    case 17: shield(f,u,u,4.5*atk);for(const v of rivals.slice(0,3))hit(v,2.2,'egg');break
    case 18: for(const v of sameRow)hit(v,2.6,'ball');break
    case 19: for(const v of friends){heal(f,u,v,atk);v.haste=f.beat+2}break
    case 20: for(const v of area(u.pos,2)){freeze(f,u,v,1);shield(f,u,u,u.max*.12)}break
    case 21: for(const v of rivals.slice(0,2))multi(v,2,.9,'wave');break
    case 22: if(!revive(f,u))heal(f,u,weak,4*atk,true);break
    case 23: {
      const v=bestEnergy(rivals)
      jump(f,u,v);hit(v,2.4,'slash');gain(u,Math.min(50,v.mp));gain(v,-50);recordMana(f,u,v);break
    }
    case 24: hit(far,1.2+distance(u.pos,far.pos)*.5,'ball');break
    case 25: hit(t,3+.7*(u.casts-1),'burst');break
    case 26:
      hit(t,1.8,'ball')
      bounce(f,u,t,5+(u.mods.bounce||0),i=>atk*Math.max(90,180-20*(i-1))/100,strike)
      if(u.casts===1)for(const v of rivals)freeze(f,u,v,1)
      break
    case 27: for(const v of area(u.pos)){hit(v,2.1,'ball');push(f,u,v,1,atk,strike)}break
    case 28: for(const v of rivals.filter(v=>back(v)||v===t)){hit(v,1.7,'bolt');gain(v,-35);recordMana(f,v)}break
    case 29: {
      const v=[...rivals].sort((a,b)=>b.hp-a.hp)[0]
      strike(f,u,v,2.5*atk+v.max*.12,'wave');break
    }
    case 30: yell(8,2);shield(f,u,u,u.max*.35);u.overload=true;break
    case 31:{
      const chicks=friends.filter(v=>v.chick&&distance(v.pos,u.pos)<=2)
      const guest=v=>({uid:v.uid,pos:v.pos})
      f.fx.at(-1).lunch={guest:guest(weak),chicks:chicks.map(guest)}
      heal(f,u,weak,2.4*atk)
      for(const v of chicks)v.atk=Math.round(v.atk*1.25)
      break
    }
    case 32: {
      hit(t,1.8,'clock')
      const v=strongest(other)
      if(v)charge(f,u,v,100)
      break
    }
    case 33: for(const v of near([...rivals],t.pos).slice(0,2)){hit(v,1.6,'clock');freeze(f,u,v,2)}break
    case 34:
      for(let i=0;i<5;i++){
        const v=target(f,u)
        if(!v)break
        hit(v,.9,'bolt')
        if(!alive(v))shield(f,u,u,2*atk)
      }
      break
    case 35:
      for(const v of rivals){
        hit(v,distance(t.pos,v.pos)<=1?1.8:.9,'egg')
        if(!alive(v))hatch(f,u,1)
      }
      break
    case 36:
      for(const v of friends.slice(0,2)){
        heal(f,u,v,1.7*atk)
        hatch(f,u,1,{center:v.pos})
      }
      break
    case 37:{
      const origin=u.pos
      jump(f,u,far)
      multi(far,3,.9,'slash')
      if(!u.summon&&u.casts===1&&factor===1)hatch(f,u,1,{copy:true,center:origin})
      break
    }
    case 38:{
      const source=bestEnergy(rivals),amount=Math.min(60,source.mp)
      const receiver=other.sort((a,b)=>a.mp-b.mp)[0]||u
      gain(source,-amount)
      try{hit(source,1.95,'bolt')}finally{recordMana(f,source)}
      charge(f,u,receiver,amount)
      break
    }
    case 39:{
      const line=rivals.filter(v=>x(v.pos)===x(t.pos))
      for(const v of line)hit(v,1.75,'grill')
      if(line.length>1){
        const n=Math.min(100,(line.length-1)*20)
        charge(f,u,u,n)
      }
      break
    }
    case 40:
      for(let i=0;i<3;i++){
        const v=near(living(f,1-u.side),u.pos)[0]
        if(!v)break
        hit(v,.8,'steam');push(f,u,v,1,atk*.8,strike)
      }
      break
    case 41:{
      const missing=u.max-u.hp
      hit(t,2.2+2.4*missing/u.max,'burst')
      shield(f,u,u,.35*missing)
      break
    }
  }
}

function move(f,u) {
  if(!alive(u)){f.turns.push([u.uid,'out']);return}
  if(u.stun){u.stun--;u.stopped=f.beat;f.turns.push([u.uid,'stun']);return}
  const t=target(f,u)
  if(!t)return
  if(distance(u.pos,t.pos)>u.range){
    const origin=u.pos
    advance(f,u,t)
    f.turns.push([u.uid,'advance',t.uid,origin,u.pos])
    return
  }
  if(u.tempo<100){f.turns.push([u.uid,'wait',t.uid]);return}
  u.tempo-=100
  if(u.mp>=100&&(!u.chick||u.id===17)){
    f.turns.push([u.uid,'cast',t.uid])
    u.mp=0
    u.casts++
    let complete=cast(f,u,t,1)
    if(complete&&u.mods.hatch)hatch(f,u,u.mods.hatch)
    if(complete&&exists(f,1-u.side)&&(u.again||(u.mods.repeat&&u.casts%u.mods.repeat===0)||roll(f,u.mods.echo)))
      complete=cast(f,u,target(f,u),.6)
    u.again=false
    if(complete&&f.bonds[u.side].唱跳>=8&&starter(u,'唱跳'))relay(f,u)
    return
  }
  f.turns.push([u.uid,'attack',t.uid])
  gain(u,30+(u.mods.charge||0))
  const crit=roll(f,10+(u.mods.crit||0))
  hurt(f,u,t,crit?u.atk*(1.6+(u.mods.critDmg||0)/100):u.atk,crit?'crit':'hit')
  if(!alive(u))return
  if(u.mods.stun&&roll(f,u.mods.stun))freeze(f,u,t,1)
  if(u.mods.bounce)bounce(f,u,t,u.mods.bounce,i=>u.atk*Math.max(30,55-8*Math.max(0,i-2))/100)
  if(u.mods.splash)for(const v of living(f,1-u.side))if(v!==t&&distance(v.pos,t.pos)<=1)hurt(f,u,v,u.atk*u.mods.splash/100,'burst')
  if(u.mods.medic)heal(f,u,byHealth(living(f,u.side))[0],u.atk*u.mods.medic/100)
}

function performDuet(f,pair){
  const a=f.units.find(v=>v.uid===pair.first), b=f.units.find(v=>v.uid===pair.second)
  if(!alive(a)||!alive(b)||!exists(f,1-a.side)){pair.missed=true;return}
  pair.played=true
  resolveSkill(f,'duet',a,b,duets[pair.id].name,strike=>duetEffects(f,pair,a,b,strike))
}
function duetEffects(f,pair,a,b,strike){
  const side=a.side,enemy=1-side
  const team=living(f,side),enemies=near(living(f,enemy),a.pos)
  const power=(a.atk+b.atk)*.5
  const lowest=byHealth([...enemies]), weak=lowest[0], far=enemies.at(-1)
  const strongest=(units,key)=>[...units].sort((u,v)=>v[key]-u[key])[0]
  const column=u=>side?7-x(u.pos):x(u.pos)
  const rear=enemies.filter(u=>column(u)>=6)
  const energy=(v,n)=>charge(f,a,v,n)
  const hit=(v,scale,type='ball',from=a)=>{if(v)strike(f,from,v,scale*power,type)}
  switch(pair.id){
    case 0:
      effect(f,'ball',b,a,0,'传球')
      hit(weak,1.5,'ball',b);hit(weak,1.5);freeze(f,a,weak,1);break
    case 1:{
      const v=strongest(enemies,'damage')
      freeze(f,b,v,2);hatch(f,a,2,{center:v.pos});break
    }
    case 2:{
      const row=y(strongest(enemies,'hp').pos)
      for(let j=0;j<3;j++)for(const v of enemies)if(y(v.pos)===row)hit(v,.82,'wave',j===1?b:a)
      break
    }
    case 3:
      for(let j=0;j<10;j++)hit(target(f,j%2?a:b),.48,'bolt',j%2?a:b)
      break
    case 4:
      for(const v of rear.length?rear:[far]){hit(v,1,'wind');push(f,a,v,2,power,strike)}
      break
    case 5:
      for(const v of enemies.slice(0,2))freeze(f,b,v,1)
      for(const v of team)if(column(v)>=2)shield(f,a,v,power*1.7)
      break
    case 6:{
      const v=strongest(enemies,'mp')
      hit(v,2,'melon');freeze(f,b,v,2)
      for(const u of [a,b])energy(u,30)
      break
    }
    case 7:
      for(let j=0;j<3&&exists(f,enemy);j++){
        hit(target(f,b),1,'burst',b)
        heal(f,a,byHealth(living(f,side))[0],power*.8)
      }
      break
    case 8:
      for(const v of [a,b]){shield(f,a,v,v.max*.35);v.mods.thorns=(v.mods.thorns||0)+50}
      break
    case 9:
      for(const v of enemies.slice(0,3)){hit(v,1.1);hatch(f,b,1,{center:v.pos})}
      break
    case 10:
      for(const v of team)energy(v,35)
      hit(far,2.5);break
    case 11:
      for(const v of [a,b]){v.mods.thorns=(v.mods.thorns||0)+60;v.taunt=f.beat+1}
      hit(enemies[0],2);break
    case 12:
      for(const v of lowest.slice(0,3)){hit(v,1.55,'melon',b);push(f,a,v,1,power,strike)}
      break
    case 13:
      for(const v of team){v.again=true;energy(v,20)}
      break
    case 14:hatch(f,a,1,{mech:true});break
    case 15:
      for(const v of enemies){freeze(f,a,v,1);gain(v,-30);effect(f,'clock',b,v);recordMana(f,v)}
      break
    case 16:{
      const guests=byHealth(team).slice(0,3)
      // 同一人可同时收到治疗与护盾，也可能只解晕。按选中顺序记录，回放无需重选。
      f.fx.at(-1).eggGuests=guests.map(v=>({uid:v.uid,pos:v.pos,stunned:!!v.stun}))
      for(const v of guests){v.stun=0;heal(f,a,v,v.max*.25,true)}
      break
    }
    case 17:
      for(const v of rear.length?rear:[far]){
        for(const other of enemies)if(y(other.pos)===y(v.pos))hit(v,1.25,'wave')
      }
      break
    case 18:{
      const v=strongest(enemies,'atk')
      hit(v,2.3,'slash');hit(v,2.3,'slash',b);break
    }
    case 19:
      for(const v of team)shield(f,a,v,v.max*(v===a||v===b?.30:.15))
      break
    case 20:hit(far,2.3,'ball',b);bounce(f,a,far,4,()=>power*1.25,strike);break
    case 21:
      if(!revive(f,b))for(const v of team)heal(f,a,v,v.max*.15)
      break
    case 22:{
      const area=enemies.filter(v=>distance(b.pos,v.pos)<=2)
      for(const v of area.length?area:[enemies[0]]){hit(v,1.5,'burst',b);push(f,b,v,2,power*1.2,strike)}
      break
    }
    case 23:{
      const v=strongest(team,'atk')
      energy(v,100-v.mp);v.again=true;break
    }
    case 24:
      for(const v of enemies){hit(v,1.25,'egg');if(!alive(v))hatch(f,b,1)}
      break
    case 25:
      hatch(f,b,2)
      for(const v of living(f,side))if(v.chick){shield(f,a,v,v.max*.5);energy(v,40)}
      break
    case 26:
      for(const v of [a,b]){hatch(f,v,1,{copy:true});hit(far,1.45,'slash',v)}
      break
    case 27:
      for(const v of enemies){gain(v,-30);try{hit(v,.75,'bolt')}finally{recordMana(f,v)}}
      for(const v of team){energy(v,35);if(tag(v,'机甲'))shield(f,b,v,power*2)}
      break
    case 28:{
      const rows=new Set()
      for(const v of enemies){
        if(rows.has(y(v.pos)))continue
        rows.add(y(v.pos))
        hit(v,1.65,'grill')
        for(const w of enemies)if(distance(v.pos,w.pos)===1)hit(w,.55,'grill',b)
      }
      break
    }
    case 29:
      hit(enemies[0],2.2,'steam');push(f,a,enemies[0],3,1.75*power,strike)
      for(const v of team)if(column(v)>=2)v.haste=f.beat+2
      break
    case 30:
      for(const v of [a,b]){
        hit(target(f,v),1.8+2*(1-v.hp/v.max),'burst',v)
        heal(f,v,v,v.max*.2)
      }
      break
    case 31:{
      const group=enemies.map(v=>enemies.filter(w=>distance(v.pos,w.pos)<=1)).sort((a,b)=>b.length-a.length)[0]
      for(const v of group)hit(v,1.85,'seed')
      for(const v of byHealth(team).slice(0,3))heal(f,a,v,power*1.4,true)
      break
    }
    case 32:
      for(const v of enemies.slice(0,3)){hit(v,1.25,'bolt',b);energy(a,25);energy(b,25)}
      break
    case 34:
      for(const v of [a,b]){
        shield(f,a,v,v.max*.25)
        v.haste=Math.max(v.haste,f.beat+3)
      }
      break
    case 35:{
      const first=enemies[0]
      hit(first,1.5,'burst')
      const next=alive(first)?first:near(living(f,enemy),a.pos)[0]
      if(next&&alive(a)){
        hit(next,1.5,'burst')
        if(alive(next))freeze(f,a,next,1)
      }
      break
    }
    case 36:
      for(const v of enemies.slice(0,2)){
        hit(v,1.25,'bolt')
        if(alive(v))freeze(f,a,v,1)
      }
      break
    case 37:
      for(const v of byHealth(team).slice(0,2)){
        heal(f,b,v,v.max*.25)
        shield(f,a,v,v.max*.15)
      }
      break
    case 33:{
      const v=strongest(enemies,'atk')
      hit(v,1.25,'steam');push(f,a,v,2,power,strike);hit(v,2.25,'burst',b);freeze(f,b,v,2)
      break
    }
  }
}
function twist(f,id){
  const teams=[living(f,0),living(f,1)]
  const a=teams[0][0]
  const done=actionEffects(f,'twist',a,a,twists[id][0])
  for(const side of [0,1]){
    const team=teams[side]
    const bench=team.filter(v=>!v.summon)
    const main=bench.length?bench:team
    const by=(list,fn)=>[...list].sort((a,b)=>fn(b)-fn(a))[0]
    const edge=v=>side?x(v.pos):7-x(v.pos)
    const front=by(team,v=>-edge(v)),back=by(main,edge)
    const neighbors=v=>team.filter(u=>u!==v&&distance(u.pos,v.pos)===1).length
    switch(id){
      case 0:hatch(f,front,2);break
      case 1:{
        const v=by(main,u=>-u.max)
        v.atk=Math.round(v.atk*1.6);shield(f,v,v,v.max*.5);break
      }
      case 2:{
        const v=by(team,u=>u.mp)
        gain(v,-60);freeze(f,v,v,2);effect(f,'bolt',v,v);recordMana(f,v);break
      }
      case 3:
        for(const v of team)if(!neighbors(v))charge(f,v,v,100)
        break
      case 4:{
        const free=occupied(f)
        const spot=by(cells.filter(p=>!free.has(p)&&x(p)===(side?0:7)),p=>-lineDist(back.pos,p))
        if(spot!=null){
          effect(f,'wind',back,{...back,pos:spot})
          back.pos=spot
        }
        charge(f,back,back,100);break
      }
      case 5:
        for(const v of team)if(neighbors(v)>=2)freeze(f,v,v,2)
        break
      case 6:
        for(const v of team.sort((a,b)=>edge(b)-edge(a))){
          const d=side?1:-1
          for(let step=0;step<2;step++){
            if(x(v.pos)===(side?7:0)||occupied(f).has(v.pos+d)){
              const caster=teams[1-side].find(alive)||teams[1-side][0]
              hurt(f,caster,v,v.max*.08,'wind')
              freeze(f,caster,v,1)
              break
            }
            v.pos+=d
          }
        }
        break
      case 7:
        for(const v of team)shield(f,v,v,neighbors(v)*v.max*.12)
        break
      case 8:
        if(!revive(f,front))for(const v of team)heal(f,front,v,v.max*.15)
        break
      case 9:
        for(const v of team){
          if(v.gear.length)freeze(f,v,v,1)
          else v.haste=Math.max(v.haste,f.beat+2)
        }
        break
      case 10:{
        const v=by(team,u=>u.atk)
        v.again=true;charge(f,v,v,100);break
      }
    }
  }
  done()
}
const starter=(u,t)=>!u.summon&&u.boss==null&&tag(u,t)
function snap(f,b){
  const done=actionEffects(f,'eight',b,b,'断带狂暴')
  const until=f.beat+2
  f.rage??={}
  f.rage[b.side]=until
  // 只有断带者承担代价，装备、救场和其他羁绊不受影响。
  b.mods.resist-=25
  b.mods.thorns-=65
  for(const u of f.units){
    if(u.side!==b.side||!starter(u,'背带'))continue
    u.haste=Math.max(u.haste,until)
    if(alive(u))effect(f,'cheer',b,u,0,'狂暴')
  }
  done()
}
function relay(f,u){
  const show=(f.show??=[{},{}])[u.side]
  show.until??=f.beat+2
  if(show.used===f.beat||show.until<f.beat)return
  show.used=f.beat
  const v=living(f,u.side).filter(v=>v!==u&&v.mp<100&&starter(v,'唱跳')).sort((a,b)=>a.mp-b.mp)[0]
  if(!v)return
  const done=actionEffects(f,'eight',u,v,'连续演出')
  charge(f,u,v,100)
  done()
}
function storm(f,side){
  if(f.beat!==3||f.bonds[side].球场<8)return
  const players=living(f,side).filter(u=>starter(u,'球场')&&!u.stun).slice(0,3)
  if(players.length<3)return
  const done=actionEffects(f,'eight',players[0],players[0],'篮球风暴')
  const used=new Set()
  for(const u of players){
    if(!alive(u))continue
    const v=near(living(f,1-side).filter(b=>!used.has(b)),u.pos)[0]
    if(!v)break
    used.add(v)
    hurt(f,u,v,u.atk*1.5,'ball')
  }
  done()
}
// 读谱人的点名是独立事件。锁定后只认记录中的 uid，不补选新目标。
function scoreEvent(f,boss,status,text){
  f.scoreCall.status=status
  const done=actionEffects(f,'scoreCall',boss,boss,text)
  f.fx.at(-1).scoreCall=status
  return done
}
function readScore(f,style){
  const boss=f.units.find(u=>u.boss===12)
  if(!boss||!alive(boss))return
  const team=living(f,0)
  if(f.beat===3){
    const name={swarm:'鸡群谱',range:'远射谱',rush:'快攻谱',chorus:'唱跳谱',guard:'防守谱'}[style]
    const targets=team.filter(v=>{
      switch(style){
        case 'swarm': return team.some(u=>u.summon&&distance(u.pos,v.pos)<=1)
        case 'rush': return x(v.pos)>=4
        case 'chorus': return v.mp>=60
        case 'range': return x(v.pos)<2
        case 'guard': return team.filter(u=>distance(u.pos,v.pos)===1).length>=2
      }
    }).map(v=>v.uid)
    f.scoreCall={style,name,targets,due:6}
    if(targets.length)scoreEvent(f,boss,'warning',name+' · 第6拍落下')()
    else scoreEvent(f,boss,'cancelled',name+' · 已避开')()
  }
  const call=f.scoreCall
  if(call?.status!=='warning'||f.beat!==call.due)return
  const done=scoreEvent(f,boss,'resolved',call.name)
  for(const v of team)if(call.targets.includes(v.uid)){
    if(call.style==='rush')freeze(f,boss,v,2)
    else if(call.style==='chorus')charge(f,boss,v,-60)
    else hurt(f,boss,v,boss.atk*1.8,'wave')
  }
  done()
}

// 仅在变化拍写规则名，目标细节留给战报，避免盖住同拍绝招。
function challengeBeat(f,level){
  if(level>=18&&f.beat===4){
    const lead=living(f,0).sort((a,b)=>b.mp-a.mp)[0]
    const done=challengeEvent(f,18,lead)
    charge(f,lead,lead,-50)
    done()
  }
  const rush=level>=14&&f.beat===8
  if(rush||level>=20&&f.beat>=12){
    const red=living(f,1)
    const done=challengeEvent(f,rush?14:20,red[0])
    for(const u of red){
      if(rush)u.haste=Math.max(u.haste,10)
      else u.atk=Math.round(u.atk*1.1)
      effect(f,'boost',u,u,0,rush?'加速三拍':'攻击升至 '+u.atk)
    }
    done()
  }
}

export function playTick(s) {
  const f=s.fight
  f.beat++
  f.fx=[]
  f.turns=[]
  for(const v of f.units.filter(alive))if(v.burning?.until>=f.beat){
    const source=f.units.find(u=>u.uid===v.burning.from)
    hurt(f,source,v,v.max*.07,'grill')
    f.turns.push([source.uid,'burn',v.uid])
  }
  if(s.rival.boss===12)readScore(f,s.rival.style)
  if(!exists(f,1)||!exists(f,0)){checkEnd(s);return}
  if(s.mode==='tour'&&s.challenge>=14)challengeBeat(f,s.challenge)
  if(f.beat===5&&s.rival.twist>=0)twist(f,s.rival.twist)
  for(const pair of f.duets||[])if(pair.beat===f.beat)performDuet(f,pair)
  if(!exists(f,1)||!exists(f,0)){checkEnd(s);return}
  for(const side of [0,1]){
    const medics=rank(f.bonds[side].后援),time=rank(f.bonds[side].时空)
    if(medics&&f.beat%4===0)for(const u of byHealth(living(f,side)).slice(0,[0,1,2,4][medics]))
      heal(f,u,u,u.max*.12)
    if(time&&f.beat%[0,8,6,4][time]===0)for(const v of living(f,1-side))freeze(f,living(f,side)[0],v,1)
  }
  const order=take(f,f.units.filter(alive),f.units.length)
  for(const side of [0,1]){
    storm(f,side)
    if(!exists(f,0)||!exists(f,1)){checkEnd(s);return}
  }
  for(const u of order){
    if(u.mods.regen)heal(f,u,u,u.mods.regen)
    u.tempo=Math.min(180,u.tempo+68*(1+(u.mods.speed||0)/100)+(u.haste>=f.beat?60:0))
    move(f,u)
    if(!exists(f,0)||!exists(f,1))break
  }
  checkEnd(s)
}
function checkEnd(s) {
  const f=s.fight
  if(f.scoreCall?.status==='warning'&&!living(f,0).some(v=>f.scoreCall.targets.includes(v.uid))){
    scoreEvent(f,f.units.find(v=>v.boss===12),'cancelled','无人可追')()
  }
  if(!exists(f,0)||!exists(f,1)||f.beat>=48){
    f.won=exists(f,0)&&!exists(f,1)
    s.phase='result'
  }
}

export function rescue(s,side=0,seat) {
  const f=s.fight
  if(f.beat<3||!f.cues)throw Error('救场未就绪')
  f.cues--
  const team=living(f,side),red=living(f,1-side)
  const captain=team.find(u=>u.captain&&(seat==null||u.seat===seat))||team.find(u=>u.seat===seat)||team[0]
  f.fx=[]
  f.turns=[[captain.uid,'cue',s.leader]]
  if(f.scoreCall?.status==='warning'){
    const boss=f.units.find(u=>u.boss===12)
    scoreEvent(f,boss,'countered',f.scoreCall.name+' · 救场打断')()
  }
  const done=actionEffects(f,'cue',captain,captain,cues[s.leader][0])
  switch(s.leader){
    case 0: for(const v of red)hurt(f,captain,v,v.max*.16,'ball');break
    case 1: hatch(f,captain,3,{mech:true});for(const v of living(f,side))if(v.chick)v.haste=100;break
    case 2: for(const v of team){charge(f,captain,v,70);v.haste=f.beat+1}break
    case 3: for(const v of team){shield(f,captain,v,v.max*.25);v.mods.thorns=(v.mods.thorns||0)+60}break
    case 4: for(const v of red)freeze(f,captain,v,2);for(const v of team)v.haste=f.beat+3;break
    case 5: for(const v of team){v.again=true;charge(f,captain,v,40)}break
    case 6: {
      for(const v of byHealth(red).slice(0,3)){
        hurt(f,captain,v,v.max*.18,'melon')
        if(!alive(v))for(const ally of team)heal(f,captain,ally,ally.max*.12)
      }
      break
    }
    case 7: for(const v of team)heal(f,captain,v,v.max*.35);revive(f,captain);break
    case 8: for(const v of red){hurt(f,captain,v,v.max*.09,'burst');push(f,captain,v,2,v.max*.16)}break
    case 36:
      hatch(f,captain,3)
      for(const v of living(f,side))if(v.chick){
        v.atk*=2
        heal(f,captain,v,v.max)
        effect(f,'seed',captain,v,0,'丰收')
      }
      break
    case 37:{
      const stars=team.filter(v=>!v.summon).sort((a,b)=>b.atk-a.atk)
      for(const v of (stars.length?stars:team).slice(0,2)){
        const count=f.units.length
        hatch(f,v,1,{copy:true})
        if(f.units.length===count)shield(f,captain,v,v.max*.5)
      }
      break
    }
    case 38:{
      const players=team.filter(v=>!v.summon)
      const receivers=players.length?players:team
      let pool=0
      for(const v of red){
        pool+=Math.min(60,v.mp)
        gain(v,-60)
        effect(f,'bolt',v,captain,0,'断电')
        recordMana(f,v)
      }
      const add=20+Math.floor(pool/receivers.length)
      for(const v of receivers)charge(f,captain,v,add)
      break
    }
    case 39:
      for(const v of red){
        v.burning={until:f.beat+3,from:captain.uid}
        effect(f,'grill',captain,v,0,'重辣')
      }
      break
    case 40:{
      const used=occupied(f)
      const step=side?-1:1
      for(const v of red.sort((a,b)=>step*(b.pos-a.pos))){
        const from=v.pos
        let pos=from
        for(let p=from+step;y(p)===y(from);p+=step)if(!used.has(p))pos=p
        if(pos===from)freeze(f,captain,v,2)
        else{
          used.delete(from);used.add(pos);v.pos=pos
          effect(f,'steam',captain,v,0,'退')
        }
      }
      break
    }
    case 41:
      for(const v of team){
        v.stun=0;v.haste=f.beat+2
        if(v.hp*2<v.max)heal(f,captain,v,v.max*.3)
        effect(f,'cheer',captain,v,0,'加速')
      }
      break
  }
  done()
  checkEnd(s)
}
