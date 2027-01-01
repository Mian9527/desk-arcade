import {popEvents,popScene} from './popcorn-return.mjs'
import {harvestEvents,harvestPose,harvestScene} from './harvest.mjs'
import {feedEvents,feedScene,feedPose} from './feed-shot.mjs'
import {sharedCharge} from './shared-charge.mjs'
import {fusionScene,flatFusionTime} from './mech-fusion.mjs'
import {airWave} from './air-burst.mjs'
import {chiliScene,chiliRing,chiliPose} from './chili-rain.mjs'
import {roastScene,roastPose} from './soul-grill.mjs'
import {nightScene} from './night-market.mjs'
import {retakeScene,takes,contacts} from './retake.mjs'
import {rainScene} from './chicken-rain.mjs'
import {barrageScene} from './barrage.mjs'
import {sleepHits,snoozeScene} from './snooze.mjs'
import {directorHits,directorScene} from './director-clock.mjs'
import {postponeScene,postponePose,stampAt} from './postpone.mjs'
import {grillScene} from './grill-duet.mjs'
import {orderTime,orderImpact,orderPose,orderScene} from './song-order.mjs'
import {foamScene} from './glossy-hair.mjs'
import {salvoTime,salvoScene,salvoTargets} from './mech-salvo.mjs'
import {nationalTeam} from './national-team.mjs'
import {deckScene} from './lobster-deck.mjs'
import {flatFilm,filmScene} from './film-cut.mjs'
import {flatCat,catScene} from './cat-triple.mjs'
import {danceScene,followPose} from './cat-dance.mjs'
import {electricSpot,electricScene} from './electric-duet.mjs'
import {flatDash,dashLight} from './shiba-dash.mjs'
import {shadowPair,shadowPose,shadowScene} from './shadow-pair.mjs'
import {partingScene} from './parting.mjs'
import {stereoScene,stereoPose} from './stereo-shot.mjs'
import {trapScene,trapPose} from './pear-trap.mjs'
import {kettleScene,kettlePose,boundaryScene,boundaryPose} from './kettle-burst.mjs'
import {blastScene} from './stunt-blast.mjs'
import {boutLength,boxingScene} from './grass-boxing.mjs'
import {ripeTime,ripeLean,ripeScene,heldMelon} from './ripe-shot.mjs'
import {loopPose,whistleLoop} from './whistle-loop.mjs'
import {dragonHits,dragonScene} from './dragon-fist.mjs'
import {tapeScene,tapeTime} from './rewind-shot.mjs'
import {rulingScene,rulingPose} from './first-chicken.mjs'
import {verdictScene,verdictPose} from './red-card.mjs'
import {bloom,meadowScene,meadowTargets,heavenScene,returnBeat,returnPose} from './ram-shot.mjs'
import {weighScene,flatWeighTime,scanner} from './weigh-stage.mjs'
import {priceScene,flatPriceTime,pricePose} from './price-stage.mjs'
import {bandScene,flatBandTime,bandPose,bandWrist} from './band-stage.mjs'
import {flatVoiceTime,voiceScene,voiceHits} from './voice-stage.mjs'
import {weighActor,melonActor,melonClock,melonScene,shareActor,shareRolls,shareScene} from './melon-shot.mjs'
import {staffTip} from './regalia.mjs'
import {whipPose,whipScene,whipHeight,flatWhipEnd} from './whip-shot.mjs'
import {snapClock,snapPose,snapScene,flatSnapEnd,snapDuration} from './snap-shot.mjs'
import {teacherPose,masterPose,stormScene,flatStormEnd,stormDuration} from './storm-pass.mjs'
import {guardPose,guardScene,returnArc,guardEnd,guardContact} from './guard-shot.mjs'
import {rhymeScene,pitchTime,note,mainStage,concertPose,encoreScene,tripleBeats,tripleScene} from './sing-shot.mjs'
import {flatRoyal,flatPenalty,flatPopcorn} from './royal.mjs'
import {gild,flight,shotPhase,contact as hatchContact} from './hatch-shot.mjs'
import {alley2D,drawBasket,jump2D,concert2D,counter2D} from './jump-shot.mjs'
import {alleyStars,gooseLob} from './alley.mjs'
import {crest,ballMark} from './rookie.mjs'
import {ironScene} from './iron-shoulder.mjs'
// 所有道具都以一格为尺度现场绘制。人物保持静态，路径按棋盘在屏幕上的实际朝向计算。
import {eggScene,eggTargets} from './egg-spa.mjs'
import {lunchScene,lunchGuests} from './lunch.mjs'
import {bathScene,bathResult,bathHit} from './spring-bath.mjs'
import {drawAttacks,dubWord,duang,taiji} from './flat.mjs'
const ink='#1d102d', white='#fffbe4', gold='#ffdb38', orange='#ff8131', mint='#7affce'
const sky='#83ebff', berry='#fa4671', tau=Math.PI*2
const colors={ball:orange,hatchBall:orange,egg:white,chick:gold,whip:gold,grill:orange,
  equalizer:'#ff81de',echo:sky,voice:orange,screen:sky,band:mint,scan:gold,melon:'#ff6584',cat:'#d697ff',corn:gold,
  meadow:'#a0ff64',heal:mint,revive:mint,steam:white,dragon:orange,fist:gold,burst:gold}
const clamp=t=>Math.max(0,Math.min(1,t))

function paint(c,fill,stroke,w){
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
}
function dot(c,x,y,r,fill,stroke,w=.09){
  c.beginPath();c.arc(x,y,r,0,tau);paint(c,fill,stroke,w)
}
function line(c,color,w,...points){
  c.beginPath();c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  paint(c,null,color,w)
}
function polygon(c,fill,...points){
  c.beginPath();c.moveTo(points[0],points[1])
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1])
  c.closePath();paint(c,fill,ink,.08)
}
function shine(c,x,y,r,fill=white){
  c.save();c.translate(x,y);c.scale(r,r)
  polygon(c,fill,-.73,0,-.17,-.21,0,-1,.17,-.21,.73,0,.17,.2,0,1,-.17,.21)
  c.restore()
}
function chick(c,h){
  c.save();c.translate(0,-h)
  dot(c,0,-.16,.8,gold,ink)
  for(const s of [-1,1]){
    dot(c,.28*s,-.29,.087,ink)
    dot(c,.47*s,-.04,.11,'#ff8056')
  }
  polygon(c,orange,-.19,-.07,0,-.17,.19,-.07,0,.07)
  line(c,orange,.14,-.2,-.99,-.24,-1.15,0,-1.01,.18,-1.17)
  c.restore()
}
import {streetBody,streetPose,streetScene,streetHits,buzzerHit,buzzerPose,buzzerLight} from './street-pass.mjs'
export function ball(c,kind,q){
  const cracked=kind==='chick'||kind==='hatchBall'&&q>.37
  if(cracked)chick(c,.06+.13*Math.sin(q*Math.PI))
  else c.rotate(q*4)
  if(kind==='egg')c.scale(.78,1)
  c.beginPath()
  if(cracked){
    c.arc(0,0,.95,0,Math.PI)
    for(let j=1;j<7;j++)c.lineTo(-.95+j*1.9/6,j%2?.25:-.03)
    c.closePath()
  }else c.arc(0,0,.95,0,tau)
  const basket=kind==='ball'||kind==='hatchBall'
  paint(c,basket?orange:white,ink,.105)
  if(basket){
    c.save();c.clip()
    line(c,ink,.072,0,-1,0,1)
    if(!cracked)line(c,ink,.072,-1,0,1,0)
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(s*.74,-.84);c.quadraticCurveTo(0,0,s*.74,.84);paint(c,null,ink,.078)
    }
    c.restore()
  }
  if(!cracked)dot(c,-.36,-.4,.17,'#fff9')
}
function slice(c,q){
  c.rotate(-.26+q*.56)
  for(const [r,color] of [[1,'#69dc68'],[.85,'#eff39a'],[.73,berry]]){
    c.beginPath();c.arc(0,-.31,r,0,Math.PI);c.closePath();paint(c,color,r===1?ink:null,.105)
  }
  line(c,ink,.08,-1,-.31,1,-.31)
  for(let i=1;i<=5;i++)dot(c,.48*Math.cos(i*Math.PI/6),-.31+.48*Math.sin(i*Math.PI/6),.058,ink)
  for(const s of [-1,1])dot(c,s*(.21+q*.43),-.52-q*.48,.088,ink,white,.04)
}
function stamp(c,kind,q,col){
  switch(kind){
    case 'ball':case 'egg':case 'chick':case 'hatchBall':return ball(c,kind,q)
    case 'melon':return slice(c,q)
    case 'corn':
      for(let i=0;i<5;i++){
        const a=i*tau/5+q*2
        dot(c,.52*Math.cos(a),.52*Math.sin(a),.46,i%2?white:gold,ink)
      }
      dot(c,0,0,.53,gold);dot(c,-.16,-.13,.3,'#fff2a6')
      break
    case 'cat':case 'slash':
      for(let i=-1;i<=1;i++){
        c.save();c.translate(i*.45,i*.08)
        c.beginPath();c.moveTo(.58,-1);c.quadraticCurveTo(-.34,-.04,-.52,1)
        c.quadraticCurveTo(-.48,-.14,.58,-1);paint(c,white,col,.1)
        c.restore()
      }
      if(kind==='cat'){
        dot(c,-.7,-.46,.23,col,ink)
        for(let j=-1;j<=1;j++)dot(c,-.7+j*.23,-.82+.09*Math.abs(j),.119,white,ink,.045)
      }
      break
    case 'grill':
      c.rotate(-.47)
      line(c,ink,.19,0,-1.18,0,1.15);line(c,white,.10,0,-1.18,0,1.15)
      for(let i=-1;i<=1;i++){
        const y=i*.55
        polygon(c,i===0?'#ffbf40':'#ff7139',-.59,y-.2,.58,y-.24,.47,y+.19,-.52,y+.22)
        line(c,'#972530',.09,-.25,y-.1,.06,y+.07)
      }
      for(const s of [-1,1])shine(c,s*.78,-.76-q*.35,.28,orange)
      break
    case 'whip':case 'battery':
      if(kind==='battery'){
        c.fillStyle=ink;c.fillRect(-.74,-.64,1.45,1.3);c.fillRect(.7,-.28,.22,.62)
        for(let j=-1;j<2;j++){c.fillStyle=j===1?sky:mint;c.fillRect(j*.42-.18,-.49,.32,.99)}
      }
      polygon(c,gold,.39,-1.11,-.11,-.9,-.74,.13,-.09,.13,-.41,1.1,.78,-.24,.13,-.24)
      break
    case 'steam':
      if(kind==='steam'){
        for(let j=0;j<3;j++)dot(c,-.58+j*.57,-.45+Math.cos(j*3+q*3)*.2,.41,white,sky)
      }
      for(let j=0;j<4;j++){
        c.beginPath();c.ellipse(.12*Math.sin(6*q+j*2),.16+j*.36-.55,.94-j*.16,.19,-.13,0,tau)
        paint(c,null,j%2?col:white,.12)
      }
      break
    case 'equalizer':case 'echo':
      if(kind==='echo')for(let j=0;j<3;j++){
        c.beginPath();c.arc(-.7,0,.56+j*.55,-.69,.69);paint(c,null,j%2?white:col,.15)
      }
      else for(let j=-3;j<=3;j++){
        const h=.2+.67*Math.abs(Math.cos(q*5+j*1.31))
        line(c,ink,.29,j*.29,-h,j*.29,h);line(c,j%2?white:col,.16,j*.29,-h,j*.29,h)
      }
      break
    case 'fist':case 'dragon':
      c.rotate(-.29)
      if(kind==='dragon'){
        for(let j=1;j<5;j++)dot(c,Math.cos(q*3+j)*1.06,Math.sin(q*3+j)*1.06,.21,'#ffc17c95',white,.05)
      }else polygon(c,'#82db50',-.32,-.57,.24,-1.13,.92,-1.26,.62,-.66)
      dot(c,0,.13,.77,kind==='dragon'?orange:gold,ink)
      for(let j=-1;j<3;j++)dot(c,(j-.5)*.4,-.37+.1*Math.abs(j-.5),.264,gold,ink)
      dot(c,-.53,.2,.36,orange,ink)
      line(c,white,.09,-.45,-.49,-.21,-.51)
      break
    case 'shield':
      polygon(c,'#289ee4',0,-1,.88,-.68,.77,.28,0,1,-.77,.28,-.88,-.68)
      line(c,white,.16,-.42,-.11,-.13,.23,.45,-.36)
      break
    case 'clock':
      dot(c,0,0,.9,white,ink);dot(c,0,0,.76,null,'#ad62e3',.1)
      line(c,ink,.16,0,-.57,0,0,.5*Math.cos(q*tau),.5*Math.sin(q*tau))
      break
    case 'meadow':case 'revive':case 'heal':
      if(kind==='meadow')for(const s of [-1,1])shine(c,s*.78,-.66,.39,gold)
      for(const color of [ink,col]){
        const w=color===ink?.73:.53
        line(c,color,w,0,-.61,0,.61);line(c,color,w,-.61,0,.61,0)
      }
      break
    default:shine(c,0,0,1.13,gold)
  }
}

// 两种视图共用意象。时间完全来自当前帧，暂停、倒带或静态回看无需另启计时器。
export function drawEight(c,title,x,y,size,t){
  c.save()
  c.translate(x,y)
  c.scale(size,size)
  c.lineCap='round'
  if(title==='篮球风暴'){
    for(let i=0;i<3;i++){
      const a=i*tau/3+t*3
      c.save()
      c.translate(.78*Math.cos(a),.78*Math.sin(a))
      c.scale(.61,.61)
      ball(c,'ball',t)
      c.restore()
    }
  }else if(title==='连续演出'){
    stamp(c,'equalizer',t,colors.equalizer)
  }else if(title==='断带狂暴'){
    for(const s of [-1,1]){
      const d=s*(.12+.43*t)
      line(c,ink,.6,s*1.1,-s*.96,d,-s*.23,d+s*.18,0)
      line(c,berry,.37,s*1.1,-s*.96,d,-s*.23,d+s*.18,0)
    }
    shine(c,0,0,.72,gold)
  }else{
    if(title==='再孵化')ball(c,'chick',t)
    else{
      chick(c,0)
      line(c,ink,.44,-.63,-.3,.63,-.3)
      line(c,sky,.15,-.5,-.3,.5,-.3)
    }
  }
  c.restore()
}

function bracket(c,p,col,strong,z){
  const w=p.w*.46,h=p.h*.459,d=z*(strong?.21:.13)
  c.save();c.translate(p.x,p.y)
  for(const x of [-1,1])for(const y of [-1,1]){
    const ends=[x*(w-d),y*h,x*w,y*h,x*w,y*(h-d)]
    line(c,ink,Math.max(2,z*(strong?.084:.059)),...ends)
    line(c,col,Math.max(1,z*(strong?.052:.029)),...ends)
  }
  if(strong){
    c.translate(-w,0);c.scale(z*.165,z*.165)
    polygon(c,col,-.38,-.8,.64,0,-.38,.8)
  }
  c.restore()
}

function trace(c,a,b,kind,t,z,full,index){
  const q=(t-.035-index*.088)/(full?.61:.55)
  if(q<=0||q>=1.16)return
  const col=colors[kind]||sky
  const progress=clamp(q)
  const lift=Math.min(z*(full?.91:.58),Math.max(0,Math.min(a.y,b.y)-z*.3))
  const thunder=kind==='whip'||kind==='battery'
  const pos=r=>[a.x+(b.x-a.x)*r,a.y+(b.y-a.y)*r-lift*(thunder?0:Math.sin(r*Math.PI))]
  const [x,y]=pos(progress)
  c.save()
  c.globalAlpha*=Math.min(1,progress*9,(1.16-q)*5)
  if(thunder){
    const points=[a.x,a.y]
    for(let i=1;i<=8;i++){
      const wave=Math.sin(i*13.3+q*6)*z*.17
      const [nx,ny]=pos(i*progress/9)
      points.push(nx+wave,ny-wave)
    }
    points.push(x,y)
    line(c,col,.072*z,...points);line(c,white,.025*z,...points)
  }else{
    const tail=[]
    for(let i=7;i>=0;i--)tail.push(...pos(Math.max(0,progress-i*.062)))
    line(c,col+'96',.105*z,...tail)
    line(c,white,.022*z,...tail)
  }
  c.translate(x,y)
  const radius=z*(full?(index?.28:.42):.245)*(1+.13*Math.sin(progress*Math.PI))
  c.scale(radius,radius)
  if(full){
    shine(c,-.95,-.7,.26,col)
    shine(c,.73,.98,.27)
  }
  stamp(c,kind,progress,col)
  if(kind==='ball'&&a.rookieStar>1)ballMark(c,a.rookieStar,.93)
  c.restore()
}

function tag(c,p,t,z,full){
  const font=Math.min(p.w*.88/Math.max(2,t.label.length*.69),Math.max(12,z*(full?.29:.245)))
  c.save()
  c.font='900 '+font+'px system-ui,"Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
  const y=p.y-p.h*.316
  c.lineWidth=Math.max(3,font*.25)
  c.strokeStyle=ink;c.strokeText(t.label,p.x,y,p.w*.94)
  c.fillStyle=t.damage?(t.out?'#ffcf53':white):t.shield||t.energy?sky:t.stun?gold:mint
  c.fillText(t.label,p.x,y,p.w*.94)
  c.restore()
}

// 主招之外的普攻保留道具与轨迹。数字始终在格内顶部，给下方状态条留出空间。
// 同一段配音在 2D 格子和 3D 立牌上按相同节拍演出。
// 分瓜只在真实命中后展开，回血只跟随日志里的治疗事件。
export function taijiScene(c,kind,a,b,targets,q,z){
  if(!a||!b||q<=0||q>=1)return
  const storm=kind==='taiBolt',rim=storm?'#be78ff':mint
  const travel=clamp((q-.39)/.27),fade=clamp((1-q)/.22)
  c.save()
  c.globalAlpha*=fade
  if(q<.43){
    const u=clamp(q/.31)
    if(storm){
      const path=[b.x,b.y]
      for(let i=1;i<=8;i++){
        const f=u*i/8
        path.push(b.x+(a.x-b.x)*f+(i===8?0:Math.sin(i*17+q*56)*z*.36),b.y+(a.y-b.y)*f)
      }
      line(c,'#7821cf',z*.26,...path);line(c,'#fbe5ff',z*.083,...path)
    }else for(let i=0;i<8;i++){
      const f=clamp(u*1.6-i*.085)
      dot(c,b.x+(a.x-b.x)*f,b.y+(a.y-b.y)*f-z*Math.sin(Math.PI*f),z*.15,sky,white,z*.043)
    }
    taiji(c,a.x,a.y,z*u,q*tau,rim)
  }
  if(q>=.39)for(const [i,p] of targets.entries()){
    const x=a.x+(p.x-a.x)*travel,y=a.y+(p.y-a.y)*travel-z*Math.sin(travel*Math.PI)*(i?-1:1)
    const spin=(i?-1:1)*q*tau
    if(storm){
      const rays=[]
      for(let j=0;j<=24;j++){
        const angle=spin+j*tau/24,r=z*(j%2?1.03:1.47)
        rays.push(x+Math.cos(angle)*r,y+Math.sin(angle)*r)
      }
      line(c,rim,z*.128,...rays)
    }else{
      for(let j=0;j<3;j++){
        c.beginPath();c.ellipse(x,y+z*.53,z*(1+j*.42),z*(.44+j*.17),0,0,tau)
        paint(c,null,j===1?white:rim,z*.075)
      }
    }
    taiji(c,x,y,z*(.89+.24*travel),spin,rim)
  }
  c.restore()
}


// 充能音符跟随 energy 事件，耳机只落在本次配音的受击者身上。
import {bottleEcho} from './bottle-stage.mjs'
export function pitchScene(c,t,mic,top,ally,head,z,h,star=1){
  if(!mic||!top||t<=0||t>=1.5||!(z>0))return
  const cyan=star===2?'#68ffcc':star===3?'#d69aff':'#65faff',pink=star===2?'#ff705c':'#ff77cc',purple=star===3?'#f843f0':'#a299ff'
  const dir=head&&head.x<mic.x?-1:1
  c.save()
  c.lineCap='round';c.lineJoin='round'
  c.globalAlpha*=clamp((1.5-t)*5)
  if(t<.41) dubWord(c,{x:top.x,y:Math.max(.12*z,top.y-(star>1?.36:.11)*z)},'我来配！',z*.154,cyan,-.08)
  if(ally){
    for(let i=0;i<3;i++){
      const u=(t-.045-i*.074)/.34
      if(u<=0||u>=1)continue
      const arc=Math.sin(u*Math.PI)
      note(c,mic.x+(ally.x-mic.x)*u-dir*arc*z*.19,mic.y+(ally.y-mic.y)*u-arc*z*.29,
        z*(.08+.034*arc),[mint,gold,cyan][i],.3*Math.cos(u*6))
    }
    if(t>.38&&t<1.16){
      c.save();c.translate(ally.x,ally.y)
      c.globalAlpha*=clamp((t-.38)*7)*clamp((1.16-t)*5)
      for(let i=0;i<8;i++){
        c.rotate(Math.PI/4)
        c.fillStyle=i%2?mint:gold
        c.fillRect(-.013*z,z*(.21+.05*Math.sin(t*18+i)),.026*z,.076*z)
      }
      c.restore()
    }
  }
  if(head&&h>0&&t>.27){
    const pop=clamp((t-1)/.48),high=t<.71,col=pop?gold:high?pink:cyan
    const x=head.x-dir*.3*h,y=head.y-.07*h
    if(t<1){
      const a=Math.atan2(y-mic.y,x-mic.x),d=Math.hypot(x-mic.x,y-mic.y)
      c.save();c.translate(mic.x,mic.y);c.rotate(a)
      const u=clamp((t-.27)/.16)
      for(let i=0;i<=32*u;i++){
        const k=i/32,amp=Math.sin(Math.PI*k)
        const dy=-dir*z*.105*amp
        const v=z*(.012+amp*(high?.068:.108)*Math.sin((high?32:14)*k-22*t)**2)
        line(c,[cyan,purple,pink,gold][Math.floor(4*k)%4],Math.min(z*.022,d/51),k*d,dy-v,k*d,dy+v)
      }
      c.restore()
    }
    if(t>.36){
      bottleEcho(c,star,head.x,head.y,h*.42*(1-pop),t)
      c.save()
      c.translate(head.x+dir*pop*h*.41,head.y-h*(.16*(1-clamp((t-.36)/.095))+.56*pop))
      c.rotate(dir*pop*2.7)
      const fit=.82+.18*clamp((t-.36)/.07)+.04*Math.sin(32*t)
      c.scale(h*fit,h*fit)
      c.globalAlpha*=clamp((t-.36)*14)*(1-pop)
      for(const [color,width] of [[ink,.072],[col,.041],[white,.012]]){
        c.beginPath();c.arc(0,0,.307,Math.PI,2*Math.PI)
        c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
      for(const side of [-1,1]){
        c.save();c.scale(side,1)
        for(const [color,w,r] of [[ink,.085,.142],[col,.066,.12],[ink,.04,.09]]){
          c.beginPath();c.ellipse(.304,0,w,r,0,0,Math.PI*2);c.fillStyle=color;c.fill()
        }
        for(let j=-1;j<=1;j++)line(c,white,.012,.304+j*.019,-.031,.304+j*.019,.031)
        c.restore()
      }
      c.restore()
    }
    if(t>=.43){
      const final=t>=1,beat=final?pop:high?(t-.43)/.28:(t-.71)/.29
      const size=z*(final?.202:.175)*(1+.18*Math.sin(Math.PI*beat))
      const p={x:head.x-dir*h*pop*.14,y:Math.max(size*.72,head.y-h*((star>1?.86:.49)+.08*pop))}
      if(final){
        c.save();c.translate(head.x,head.y);c.globalAlpha*=1-pop
        for(let i=0;i<16;i++){
          c.rotate(Math.PI/8)
          const r=h*(.27+.43*pop)
          line(c,i%2?gold:pink,h*.023,r,0,r+h*(i%2?.13:.065),0)
        }
        c.restore()
      }
      bottleEcho(c,star,p.x,p.y,size*(final?2.39:1.52),t)
      dubWord(c,p,final?'啊！！！':high?'啊↗':'啊↘',size,col,final?-.1:high?-.16:.16)
    }
  }
  c.restore()
}

import {spaScene,spaTargets,spaHit} from './panda-spa.mjs'
import {wardPose,wardScene,wardTargets,wardHit} from './panda-ward.mjs'
import {contact as gateAt,gatePose as pinchPose,gateScene} from './gate-ball.mjs'
import {flatPass} from './tiger-pass.mjs'
import {bombScene,bombTime,newborn} from './egg-bomb.mjs'
// 剑阵只读命中记录。十三道剑气共用一条贯穿路径，剑尖到达每个受击格时才亮剑光。
export function swordVolley(c,hand,z,hits,t,release,dir){
  if(!hand||!z||!hits.length||t<=0||t>=1)return
  const smooth=u=>{u=clamp(u);return u*u*(3-2*u)}
  const first=hits[0],last=hits.at(-1)
  const turn=smooth((t-release+.14)/.14),fade=1-smooth((t-release)/.17)
  c.save()
  c.translate(hand.x,hand.y);c.scale(z,z)
  c.lineCap='round';c.lineJoin='round'
  const path=hits.map(h=>({x:(h.x-hand.x)/z,y:(h.y-hand.y)/z,at:h.at}))
  const end=path.at(-1)
  path.push({x:end.x+dir*.94,y:end.y,at:last.at+.115})
  const beam=(x,y,r,angle)=>{
    c.save();c.translate(x,y);c.rotate(angle)
    for(const [scale,color] of [[1,'#18e8ff'],[.74,'#ffffff']]){
      c.beginPath()
      for(let k=0;k<4;k++){
        c.lineTo(r*scale,0);c.lineTo(.14*r*scale,.14*r*scale)
        c.rotate(tau/4)
      }
      c.closePath();paint(c,color)
    }
    c.restore()
  }
  if(fade>0){
    c.save();c.globalAlpha*=fade*smooth(t/.2)
    for(const radius of [.84,.9]){
      c.beginPath();c.arc(0,.23,radius,-2.91,-.23)
      paint(c,null,'#0d566c',.032);paint(c,null,'#87ffff',.013)
    }
    beam(0,0,.07+.095*turn,t*4)
    c.restore()
  }
  for(let i=-6;i<=6;i++){
    const a=i*.211,order=Math.abs(i)/6
    const rise=smooth((t-order*.15)/.2)
    const launch=release+order*.046
    const flight=clamp((t-launch)/(first.at-release))
    const clock=t-order*.046
    const opacity=rise*(1-smooth((clock-last.at)/.125))
    if(!opacity)continue
    // 后侧飞剑先越过发冠，再向前收束。
    const back=Math.max(0,-i*dir/6)
    const x0=Math.sin(a)*(.69+.35*rise),y0=.23-Math.cos(a)*(.57+.47*rise)-.69*back*back*turn
    let x=x0,y=y0,angle=a-Math.PI/2
    const aim=Math.atan2(path[0].y-y0,path[0].x-x0)
    angle+=Math.atan2(Math.sin(aim-angle),Math.cos(aim-angle))*turn
    if(t>launch){
      let prev={x:x0,y:y0,at:release}
      for(const next of path){
        const u=clamp((clock-prev.at)/(next.at-prev.at))
        x=prev.x+(next.x-prev.x)*u;y=prev.y+(next.y-prev.y)*u
        if(clock<=next.at){
          angle=Math.atan2(next.y-prev.y,next.x-prev.x)
          break
        }
        prev=next
      }
      y+=i*.034*flight-.86*back*flight*(1-flight)
    }
    c.save();c.globalAlpha*=opacity
    c.translate(x,y);c.rotate(angle)
    const length=.27+.21*turn+.18*flight
    c.translate(-length*flight,0)
    if(flight>0){
      line(c,'#03dbff55',.072,-.53*flight,0,length,0)
      line(c,'#dcffff',.012,-.43*flight,0,length,0)
    }
    c.beginPath();c.moveTo(0,-.035);c.lineTo(length-.09,-.027);c.lineTo(length,0)
    c.lineTo(length-.09,.027);c.lineTo(0,.035);c.closePath()
    paint(c,'#50e7ff','#123e60',.014)
    line(c,white,.014,0,-.017,length-.04,0)
    line(c,'#14475e',.029,-.126,0,0,0)
    line(c,gold,.025,0,-.068,.018,0,0,.068)
    const size=.088*(1-.82*turn)
    if(turn<1){
      dot(c,0,0,size*1.1,'#aaffff','#15dfff',.014)
      c.scale(size,size);ball(c,'ball',t+i*.09)
    }
    c.restore()
  }
  for(const p of path.slice(0,-1)){
    const age=(t-p.at)/.16
    if(age<0||age>=1)continue
    beam(p.x,p.y,(1-age)*.41,.64+age*.54)
    for(let k=0;k<6;k++){
      const a=k*tau/6+.28,r=.14+age*.41
      line(c,'#91ffff',.023*(1-age),Math.cos(a)*r,Math.sin(a)*r,
        Math.cos(a)*(r+.12),Math.sin(a)*(r+.12))
    }
  }
  c.restore()
}

import {boostScene} from './goose-boost.mjs'
import {peckScene} from './goose-peck.mjs'
import {keepScene,ngHit,ngEvents,ngScene} from './keep-take.mjs'
import {peonyScene,bloomAt} from './peony-stage.mjs'
import {sandScene,sandTargets,sandBeat,sandLift} from './time-sand.mjs'
import {duetScene,flatOrbit,chargeBeat} from './time-duet.mjs'
import {descentEvents,descentScene,descentPose} from './descent.mjs'
import {signalScene,signalHit} from './signal-loss.mjs'
import {gridScene} from './grid-scene.mjs'
import {powerHit,powerScene,powerPose} from './borrow-power.mjs'
import {upperScene,upperPose,contact as upperAt} from './red-uppercut.mjs'
import {fistScene,fistPose} from './fist-pair.mjs'
import {pearScene,pearRush,pearHit,cheerScene,cheerPose} from './pear-burst.mjs'
import {challenge,sphere,counterPunch} from './overload.mjs'
import {farmScene,farmEvents,farmPose} from './space-farm.mjs'
import {cometPrint} from './attack-art.mjs'
export function drawBeat(c,plan,points,t){
  const {main,marks,trails,labels,full,still,motif}=plan
  const origin=points[main.origin]
  if(!origin)return
  const z=Math.min(origin.w,origin.h)
  const source=main.side?'#ff7a96':mint
  const basic=motif==='hit',pitch=main.type==='skill'&&main.moveId===5
  c.save()
  c.lineCap='round';c.lineJoin='round'
  c.globalAlpha=still?1:clamp((1-t)*7)
  const attacks=plan.attacks||[]
  drawAttacks(c,attacks,points,t,still)
  if(!still&&main.type==='duet'&&main.face===38&&main.mate===30&&points[main.partner]){
    const spot=p=>(x,y)=>({x:p.x+x*z,y:p.y+(.5-y)*z})
    sharedCharge(c,t,z,spot(points[main.partner]),spot(origin),main.events,null,e=>points[e.to])
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===36&&main.mate===39&&points[main.partner]){
    const h=origin.printSize||z,mate=points[main.partner],events=popEvents(main.events,main.source)
    const foot=p=>p&&{x:p.x,y:p.y+.47*h}
    popScene(c,t,h,foot(origin),foot(mate),events,e=>foot(points[e.to]),
      origin.popHidden&&origin.popPrint,mate.popPrint)
    for(const hit of events.hits)if(t>=hit.end&&points[hit.event.to])
      tag(c,points[hit.event.to],{label:'−'+hit.damage,damage:hit.damage},z,full)
    for(const g of events.gifts)if(t>=g.end&&points[g.event.to]){
      const p=points[g.event.to]
      if(g.heal)tag(c,p,{label:'+'+g.heal},z,full)
      if(g.shield)tag(c,{...p,y:p.y+.3*z},{label:'盾+'+g.shield,shield:true},z,full)
    }
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===30&&main.face===30){
    const h=origin.printSize||z,q=t/.48
    if(q<1&&origin.overArt){
      c.drawImage(origin.overArt.body,origin.x-h*373/836,origin.y-h*.5,h*373/418,h)
      challenge(c,origin.overArt,(x,y)=>({x:origin.x+x*h,y:origin.y+(.5-y)*h}),h,q,main.side?-1:1)
    }
    if(q>.69&&(!plan.overload||t<.68))sphere(c,origin,h,12*q,Math.min(1,(q-.69)/.31),q>=1)
    if(plan.overload)counterPunch(c,origin.overArt,origin,points[plan.overload.to],h,(t-.68)/.31)
    c.restore()
    return
  }
  if(plan.overload){
    const e=plan.overload,p=points[e.from]
    if(p)counterPunch(c,p.overArt,p,points[e.to],p.printSize||p.h,(t-.7)/.29)
  }
  if(main.chili){
    const {lift,turn}=chiliPose(t,main.side)
    const tip={x:origin.x+z*(-.22+.43*Math.sin(turn)),y:origin.y-z*(.36+lift)}
    const feet=main.chili.map(e=>points[e.to]).filter(Boolean).map(p=>({x:p.x,y:p.y+.39*z}))
    chiliScene(c,t,z,tip,feet)
    c.restore()
    return
  }
  if(main.burns?.length){
    const solo=main.type==='hit'&&main.events.every(e=>e.type==='grill')
    for(const event of main.burns){
      const p=points[event.to]
      if(!p)continue
      chiliRing(c,{x:p.x,y:p.y+.39*z},z,t,true)
      if(solo&&t<.82)tag(c,p,{damage:event.n,label:event.n?'−'+event.n:event.text||'挡'},z,full)
    }
    if(solo){c.restore();return}
  }
  if(!still&&main.electric){
    const h=origin.printSize||z,dir=main.side?-1:1,mate=points[main.partner]
    const actors=[origin,mate].map((home,i)=>{
      const center=electricSpot(home,i?origin:mate,t,!i,dir,h)
      const point=(x,y)=>({x:center.x+x*h,y:center.y+y*h})
      return {center,foot:{x:home.x,y:home.y+.39*z},hand:i?point(-.14,.1):point(.295,.03),other:i?point(.31,.06):point(-.13,-.02)}
    })
    electricScene(c,t,main.electric,actors,e=>points[e.to],h,dir,origin.danceImage)
    for(const v of labels)if(main.electric.some(h=>h.hit.to===v.pos&&t>=h.at))tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.catDance){
    const dir=main.side?-1:1
    const foot=pos=>({x:points[pos].x,y:points[pos].y+.4*z})
    const team=main.catDance.team.filter(u=>t>=u.birth).map(u=>{
      const p=followPose(t,u.lead,dir),home=points[u.pos],h=home.printSize||z
      return {...u,foot:foot(u.pos),z:h,image:home.danceImage,
        center:{x:home.x+p.dx*h,y:home.y-p.lift*h}}
    })
    const roles=main.catDance.roles.map(r=>({...r,spawn:foot(r.to)}))
    danceScene(c,t,team,roles,dir)
    for(const v of labels)if(roles.some(r=>r.to===v.pos&&t>=r.at))tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='cue'&&main.face===36){
    const h=origin.printSize||z,pose=harvestPose(t)
    const top={x:origin.x+pose.tilt*h*.48*(main.side?1:-1),y:origin.y-(.48+pose.lift)*h}
    const events=harvestEvents(main.events,main.source)
    harvestScene(c,t,h,top,events,e=>{
      const p=points[e.to]
      if(p)return {x:p.x,y:p.y+.39*h,h:.76*h}
    })
    for(const {event,end} of events.heals)if(t>=end&&points[event.to]){
      const p=points[event.to]
      tag(c,{...p,x:p.x+.34*z,y:p.y+.27*z},{label:'+'+event.n},z,full)
    }
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===36){
    const h=origin.printSize||z,pose=feedPose(t)
    const top={x:origin.x+pose.tilt*h*.48*(main.side?1:-1),y:origin.y-(.475+pose.lift)*h}
    const events=feedEvents(main.events,main.source)
    feedScene(c,t,h,top,events,e=>points[e.to])
    for(const {event,end} of events.heals)if(t>=end&&points[event.to])
      tag(c,points[event.to],{label:'+'+event.n},z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===31){
    const {guest,chicks,healed}=lunchGuests(main,main.events)
    const point=(pos,lift,x=0)=>{
      const p=points[pos]
      if(!p)return
      const h=p.printSize||.83*z
      return {x:p.x+x*h,y:p.y-lift*h,z:h}
    }
    lunchScene(c,t,point(main.origin,.366,-.027),guest&&point(guest.pos,.14),
      chicks.map(v=>point(v.pos,.15)).filter(Boolean),healed)
    if(t>=bathHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===32){
    const h=origin.printSize||z
    const {hit,gift}=ngEvents(main.events,main.source)
    const point=(e,y)=>e&&points[e.to]&&{x:points[e.to].x,y:points[e.to].y+y*h}
    ngScene(c,t,h,{x:origin.x-.34*h,y:origin.y-.095*h},point(hit,-.03),point(gift,.08))
    if(t>=ngHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(main.boundary){
    const h=origin.printSize||z,p=boundaryPose(t),angle=(main.side?-1:1)*p.lean
    const tip={x:origin.x+h*(-.288*Math.cos(angle)+.309*Math.sin(angle)),
      y:origin.y-h*(p.lift+.288*Math.sin(angle)+.309*Math.cos(angle))}
    boundaryScene(c,main.boundary,t,h,{x:origin.x,y:origin.y+.43*h},main.boundary.pot?tip:origin,
      pos=>points[pos],e=>({x:points[e.to].x,y:points[e.to].y-.49*z}),main.side)
    c.restore()
    return
  }
  if(main.upper){
    const {hit}=main.upper,goal=points[hit?.to??main.from]??origin
    const h=origin.printSize||z,p=upperPose(t,main.upper)
    const dir=Math.sign(goal.x-origin.x)||(main.side?-1:1)
    const x=origin.x+(goal.x-origin.x-dir*h*.54)*p.dash+dir*h*.065*p.sway
    const y=origin.y+(goal.y-origin.y)*p.dash+h*(.5-p.lift)
    const angle=dir*p.lean,co=Math.cos(angle),si=Math.sin(angle),size=h*(1-.2*p.dip)
    const at=(u,v)=>({x:x+dir*u*h*co+v*size*si,y:y+dir*u*h*si-v*size*co})
    c.globalAlpha=1
    if(origin.upperArt){
      c.save();c.translate(x,y);c.rotate(angle)
      c.drawImage(origin.upperArt.body,-.374*h,-size,.748*h,size);c.restore()
    }
    upperScene(c,t,main.upper,origin.upperArt,at,h,dir,{x:goal.x,y:goal.y+.5*h})
    if(hit&&t>=upperAt&&t<.78)tag(c,goal,{label:'−'+hit.n},z,full)
    c.restore()
    return
  }
  if(main.fistPair&&points[main.partner]){
    const actors=main.fistPair.map((h,k)=>{
      const home=k?points[main.partner]:origin,other=k?origin:points[main.partner]
      const art=home.pairArt,size=home.printSize||z,goal=points[h.event?.to]??home
      const p=fistPose(t,h),dx=goal.x-home.x,dy=goal.y-home.y
      const side=Math.sign(dx)||(main.side?-1:1)
      const x=home.x+(dx-side*.52*size)*p.drive+(other.x-home.x)*p.tap*.13
      const y=home.y+dy*p.drive+(other.y-home.y)*p.tap*.13+size*(.5-(k?.075*p.strike-.115*p.load:0))
      const angle=side*p.lean,co=Math.cos(angle),si=Math.sin(angle),height=size*(1-p.dip)
      const at=(u,v)=>({x:x+u*size*co+v*height*si,y:y+u*size*si-v*height*co})
      if(art){
        const w=k?size*331/443:size
        c.save();c.globalAlpha=1;c.translate(x,y);c.rotate(angle)
        c.drawImage(art.body,-w/2,-height,w,height);c.restore()
      }
      return {at,z:size,side,art,target:h.event&&{x:goal.x,y:goal.y-(k?.19:.02)*size}}
    })
    c.globalAlpha=1
    fistScene(c,t,main.fistPair,actors)
    for(const h of main.fistPair)if(t>=h.end&&t<h.end+.24){
      if(h.event&&points[h.event.to])tag(c,points[h.event.to],{label:'−'+h.event.n},z,full)
      if(h.heals.length)tag(c,points[h.heals[0].event.to],{label:'+'+h.heals.reduce((n,v)=>n+v.event.n,0)},z,full)
    }
    c.restore()
    return
  }
  if(main.pearCheer){
    const h=origin.printSize||z,{lift}=cheerPose(t),y=origin.y+h*(.5-lift)
    const at=(u,v)=>({x:origin.x+u*h,y:y-v*h})
    if(origin.rushArt)c.drawImage(origin.rushArt.body,origin.x-h*.5,y-h,h,h)
    const team=main.pearCheer.filter(v=>points[v.pos]).map(v=>{
      const p=points[v.pos],size=p.printSize||h
      return {...v,x:p.x,y:p.y+size*.45,h:size}
    })
    cheerScene(c,origin.rushArt,at,team,h,t)
    if(t>=pearHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(main.pear&&origin.rushArt){
    const aim=points[main.pear.hit?.to]??origin
    const dx=aim.x-origin.x,dy=aim.y-origin.y,side=Math.sign(dx)||(main.side?-1:1)
    const h=origin.printSize||z,{drive,lean,dip}=pearRush(t)
    const step=drive*Math.max(0,1-.32*h/(Math.hypot(dx,dy)||1))
    const x=origin.x+step*dx,y=origin.y+step*dy+h*.5,angle=lean*side
    const co=Math.cos(angle),si=Math.sin(angle),height=h*(1-dip)
    const at=(u,v)=>({x:x+u*h*co+v*height*si,y:y+u*h*si-v*height*co})
    c.globalAlpha=1;c.save();c.translate(x,y);c.rotate(angle)
    c.drawImage(origin.rushArt.body,-h*.5,-height,h,height);c.restore()
    pearScene(c,origin.rushArt,at,aim,h,side,t,main.pear)
    if(t>=pearHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(main.trap){
    const d=main.trap,p=trapPose(d,t),home=points[main.partner],goal=points[d.end]
    const h=home.printSize||z*.87,art=home.trapArt
    const x=home.x+(goal.x-home.x+d.dir*h*(d.blocked?-.45:.69))*p.drive
    const y=home.y+(goal.y-home.y+(d.blocked?d.flank*h*.39:0))*p.drive+h*(.5+.43*p.arc)
    const height=h*(1-p.dip),co=Math.cos(p.lean),si=Math.sin(p.lean)
    const at=(u,v)=>({x:x+u*h*co+v*height*si,y:y+u*h*si-v*height*co})
    if(art){
      c.save();c.globalAlpha=1;c.translate(x,y);c.rotate(p.lean)
      c.drawImage(art.body,-h*.5,-height,h,height);c.restore()
    }
    trapScene(c,d,t,h,{x:origin.x+h*(-.288+.309*p.tilt),y:origin.y-h*(.309+.288*p.tilt)},
      {x:origin.x,y:origin.y-.42*h},at,art,points[d.start],goal)
    const hit=d.hits.findLast(v=>t>=v.end)
    if(hit&&t<hit.end+.14)tag(c,points[hit.event.to],{damage:hit.damage,label:hit.damage?'−'+hit.damage:hit.event.text},z,full)
    c.restore()
    return
  }
  if(main.kettle){
    const h=origin.printSize||z,angle=kettlePose(main.kettle,t).lean*(main.side?-1:1)
    const at=(x,y)=>({x:origin.x+h*(x*Math.cos(angle)-y*Math.sin(angle)),
      y:origin.y+h*(x*Math.sin(angle)+y*Math.cos(angle))})
    kettleScene(c,main.kettle,t,h,main.face===40?at(-.288,-.309):at(0,-.18),at(0,-.26),e=>points[e.to])
    const hit=main.kettle.findLast(v=>t>=v.end)
    if(hit&&points[hit.event.to]&&t<hit.end+.14){
      const {event,damage}=hit
      tag(c,points[event.to],{damage,label:damage?'−'+damage:event.text},z,full)
    }
    c.restore()
    return
  }
  if(main.airHits){
    const h=origin.printSize||z
    airWave(c,t,{x:origin.x,y:origin.y+h*.49},h)
    if(t>=.65)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(main.rain){
    const h=origin.printSize||z
    if(origin.cheer&&t<.78)c.drawImage(origin.cheer.canvas,origin.x-h*4/11,origin.y-h/2,h*8/11,h)
    const cells=Object.values(points).filter(p=>p&&Number.isFinite(p.x))
    const w=Math.max(...cells.map(p=>p.x+p.w/2)),height=Math.max(...cells.map(p=>p.y+p.h/2))
    rainScene(c,main.rain,t,h,origin,points[main.partner],(e,born)=>
      points[born?main.rain.births.find(b=>b.event===e).pos:e.to],w,height,main.side?-1:1)
    for(const hit of main.rain.hits)if(t>=hit.end&&t<hit.end+.15&&points[hit.event.to])
      tag(c,points[hit.event.to],{damage:hit.damage,label:hit.damage?'−'+hit.damage:hit.event.text||'挡'},z,full)
    c.restore()
    return
  }
  if(main.barrage){
    const hits=main.barrage.map(h=>({...h,point:points[h.event.to]}))
    barrageScene(c,t,origin.printSize||z,origin,hits)
    for(const h of hits)if(h.point&&t>=h.end&&t<h.end+.098){
      tag(c,h.point,{damage:h.damage,label:h.damage?'−'+h.damage:h.event.text||'挡'},z,full)
    }
    const shield=hits.findLast(h=>h.shield&&t>=h.end&&t<h.end+.22)
    if(shield)tag(c,origin,{shield:true,label:'+'+shield.shield},z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===29){
    const hit=main.events.find(e=>e.type==='wave'&&e.source===main.source)
    const q=orderTime(t,0,orderImpact,1),pose=orderPose(q,main.side)
    const h=origin.printSize||z,angle=main.face===29?-pose.lean:0
    const at=(x,y)=>({x:origin.x+h*(x*Math.cos(angle)-y*Math.sin(angle)),
      y:origin.y+h*(x*Math.sin(angle)+y*Math.cos(angle)+.066*pose.nod)})
    orderScene(c,q,h,at(-.019,-.15),at(.236,-.011-.09*pose.palm),hit&&points[hit.to])
    if(hit&&q>=1)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===26){
    const h=origin.printSize||z,dir=main.side?-1:1,pose=descentPose(t)
    const track=descentEvents(main.events,main.source)
    const home={x:origin.x,y:origin.y-(origin.clockActive?pose.lift*h:0)}
    if(origin.clockActive){
      c.save();c.translate(home.x,home.y);c.rotate(pose.lean*dir)
      c.drawImage(t>.07?origin.clockSheet:origin.clockPrint,-h*4/11,-h*.5,h*8/11,h)
      c.restore()
    }
    const point=(e,head)=>{
      const p=points[e.to]
      return p&&{x:p.x,y:p.y-(head?.84:.04)*(p.printSize||z)}
    }
    descentScene(c,t,h,home,dir,track,point,!!origin.clockActive)
    for(const v of labels){
      const hit=track.balls.find(h=>h.event.to===v.pos)??track.stops.find(h=>h.event.to===v.pos)
      if(points[v.pos]&&t>=(hit?.end??track.last))tag(c,points[v.pos],v,z,full)
    }
    c.restore()
    return
  }
  if(main.grid){
    const h=origin.printSize||z
    if(origin.gridArt&&t<1){
      origin.gridArt.paint(t)
      c.drawImage(origin.gridArt.canvas,origin.x-h/2,origin.y-h/2,h,h)
    }
    gridScene(c,t,h,{x:origin.x-(main.grid.owner?.29:0)*h,y:origin.y-.18*h},
      {x:origin.x,y:origin.y+h*.5},main.grid,u=>{
        const p=points[u.pos]
        return p&&{x:p.x,y:p.y+.13*(p.printSize||z)}
      })
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===38){
    const h=origin.printSize||z,angle=(main.side?-1:1)*powerPose(t).lean
    const at=(x,y)=>({x:origin.x+h*(x*Math.cos(angle)+y*Math.sin(angle)),
      y:origin.y+h*(.5+x*Math.sin(angle)-y*Math.cos(angle))})
    powerScene(c,t,h,at(-.29,.68),at(-.14,.4),main.events,main.source,e=>{
      const p=points[e.to]
      return p&&{x:p.x,y:p.y+(e.type==='energy'?.18:-.03)*(p.printSize||z)}
    })
    if(t>=powerHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===28){
    const h=origin.printSize||z
    const targets=main.events.filter(e=>e.type==='bolt'&&e.source===main.source&&points[e.to])
      .map(e=>({...points[e.to],z:points[e.to].printSize||z}))
    const pins=main.face===28?[-.074,.074].map(x=>({x:origin.x+x*h,y:origin.y-.451*h})):[]
    signalScene(c,t,{x:origin.x-.03*h,y:origin.y-.17*h},pins,h,targets,true)
    if(t>=signalHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.timeDuet&&points[main.partner]&&points[main.timeDuet.to]){
    const partner=points[main.partner],goal=points[main.timeDuet.to]
    const dir=Math.sign(origin.x-partner.x)||(main.side?1:-1)
    const chest=flatOrbit(c,partner,partner.printSize||z,t,dir)
    duetScene(c,t,z,{x:origin.x-.207*z,y:origin.y-(.21+.076*sandLift(t))*z},chest,
      goal===partner?chest:goal,{x:goal.x,y:goal.y+.41*z},dir)
    if(t>=chargeBeat)for(const v of labels)if(v.energy&&points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===22){
    const targets=sandTargets(main.events,main.source)
    for(const v of targets){
      const p=points[v.pos]
      if(p)v.foot={x:p.x,y:p.y+.41*z}
    }
    sandScene(c,t,z,{x:origin.x-.207*z,y:origin.y-(.21+.076*sandLift(t))*z},targets)
    if(t>=sandBeat)for(const v of labels)if(points[v.pos])
      tag(c,points[v.pos],v.shield&&v.heal?{...v,label:v.text}:v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.face===24&&main.moveId===24){
    const event=main.events.find(e=>e.source===main.source&&e.type==='ball')
    const target=points[event?.to],h=origin.printSize||z
    if(target&&!origin.streetDone&&(!origin.streetImage||origin.streetActive)){
      const dir=Math.sign(target.x-origin.x)||(main.side?-1:1),pose=buzzerPose(t,dir)
      const x=origin.x+h*pose.shift,y=origin.y-h*pose.jump
      if(origin.streetActive){
        streetBody(origin.streetSheet.getContext('2d'),origin.streetImage,pose)
        c.save();c.translate(x,y);c.rotate(-pose.lean);c.scale(1,1-.115*pose.load)
        c.drawImage(origin.streetSheet,-h*160/440,-h*.5,h*320/440,h)
        c.restore()
      }
      const sx=x+h*pose.bx,sy=y+h*(.5-pose.by)
      const u=t>buzzerHit?0:pose.u,dx=target.x-sx,dy=target.y-sy
      const arc=Math.min(.85*h,Math.max(0,Math.min(sy,target.y)-.16*h))
      const p={x:sx+dx*u,y:sy+dy*u-4*u*(1-u)*arc}
      buzzerLight(c,t,h,{x,y:y-h*.5},target,p,Math.atan2(dy-4*(1-2*u)*arc,dx),event.n>0)
      if(pose.size){
        const k=h*.119*pose.size/.142
        c.save();c.translate(p.x,p.y);c.scale(k,k)
        drawBasket(c,0,0,-pose.spin,1);c.restore()
      }
    }
    if(t>=buzzerHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===18&&main.mate===24){
    const mate=points[main.partner],h=mate.printSize||z
    const hits=streetHits(main.events,main.partnerUid,main.source).map(p=>({...p,...points[p.event.to]}))
    const dir=Math.sign(hits[0]?.x-mate.x)||(main.side?-1:1)
    const pose=streetPose(t,dir),y=mate.y-h*pose.jump
    if(mate.streetActive){
      streetBody(mate.streetSheet.getContext('2d'),mate.streetImage,pose)
      c.drawImage(mate.streetSheet,mate.x-h*160/440,y-h*.5,h*320/440,h)
    }
    if(!mate.streetDone&&(!mate.streetImage||mate.streetActive))streetScene(c,t,h,{x:origin.x+.026*z,y:origin.y-.19*z},
      {x:mate.x+h*pose.x,y:h*(.5-pose.y)+y},.521,hits,ball)
    for(const v of labels)if(points[v.pos]&&t>=(hits.find(p=>p.event.target===v.uid)?.at??.655))tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===14&&main.mate===31&&points[main.partner]){
    const h=.83*z,box=points[main.partner]
    const guests=eggTargets(main,main.events).map(v=>{
      const p=points[main.targets.find(m=>m.uid===v.uid)?.pos??v.pos]
      return {...v,point:p&&{x:p.x,y:p.y-.15*h,z:h}}
    })
    eggScene(c,t,{...origin,z:h},{x:box.x-.027*h,y:box.y-.366*h,z:h},guests)
    if(t>=bathHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&origin.parting){
    const {art,p,pair,dir,z:h}=origin.parting
    const mate=points[main.partner],aim=points[pair.hit.to]
    const head={x:aim.x,y:aim.y-.44*h}
    partingScene(c,p,art,{x:origin.x+.4*h*dir*p.lean,y:origin.y-.4*h},
      {x:mate.x-.24*h+.14*h*dir*p.lean,y:mate.y-.19*h},head,h,dir)
    if(t>=.62)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.postpone&&points[main.partner]){
    const bell=points[main.partner],{shake,bump}=postponePose(t)
    const dir=Math.sign(bell.x-origin.x)||(main.side?-1:1)
    const clock={x:bell.x+z*(-.03*shake+.055*dir*bump),y:bell.y-.17*z}
    const targets=main.events.filter(e=>e.type==='clock'&&e.source===main.partnerUid).map(e=>points[e.to]).filter(Boolean)
    postponeScene(c,t,z,clock,targets,{x:origin.x+.22*z,y:origin.y-.2*z})
    if(t>=stampAt)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===33){
    const hits=sleepHits(main.events,main.source)
    for(const h of hits){
      const p=points[h.event.to]
      if(p)h.point={x:p.x,y:p.y+.45*z}
    }
    snoozeScene(c,t,z,{x:origin.x+.012*z,y:origin.y-.18*z},hits,plan.sleepPreview)
    for(const v of labels)if(hits.some(h=>h.event.to===v.pos&&t>=h.time)&&points[v.pos])
      tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===13){
    const hits=directorHits(main.events,main.source)
    for(const hit of hits){
      const p=points[hit.event.to]
      if(p)hit.point={x:p.x,y:p.y-.88*z}
    }
    directorScene(c,t,z,{x:origin.x+.015*z,y:origin.y-.37*z},hits)
    for(const v of labels)if(hits.some(h=>h.event.to===v.pos&&t>=h.time)&&points[v.pos])
      tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(main.keepTake&&!still&&points[main.partner]){
    const board=points[main.partner],spots=main.filmCells.map(pos=>points[pos]).filter(Boolean).map(p=>({x:p.x,y:p.y+.38*z}))
    const dir=spots[0]?.x<origin.x?-1:1
    keepScene(c,t,z,{x:board.x,y:board.y-.39*z},{x:origin.x+dir*.14*z,y:origin.y-.14*z},spots,main.keepTake[0]?.type==='revive')
    if(t>=bloomAt)for(const v of labels){
      const p=points[v.pos]
      if(p)tag(c,{...p,y:p.y+(p.y<z?.95:-.41)*z},v,z,full)
    }
    c.restore()
    return
  }
  if(main.peonies&&!still){
    const feet=p=>({x:p.x,y:p.y+.39*z}),foot=feet(origin)
    const team=main.peonies.filter(pos=>points[pos]).map(pos=>pos===main.origin?foot:feet(points[pos]))
    peonyScene(c,t,foot,{x:origin.x,y:origin.y-.39*z},team,z)
    if(t>=bloomAt)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===37&&main.mate===23){
    const roles=shadowPair(main.events,main.source,main.partnerUid)
    const h=origin.printSize||z,dir=main.side?-1:1
    const foot=a=>({x:a.x,y:a.y+.45*h})
    for(const [i,role] of roles.entries()){
      const home=i?points[main.partner]:origin,p=shadowPose(role,t)
      shadowScene(c,role,p,foot(home),role.copy&&foot(points[role.copy.to]),role.hit&&points[role.hit.to],
        {x:home.x-.23*h,y:home.y-.17*h},h,dir,origin.shadows?.[i].image)
    }
    for(const v of labels){
      const role=roles.findLast(a=>a.hit?.target===v.uid||a.copy?.target===v.uid)
      if(!role||!points[v.pos])continue
      const p=shadowPose(role,t)
      if(t>=(role.copy?.target===v.uid?p.birth:p.contact))tag(c,points[v.pos],v,z,full)
    }
    c.restore()
    return
  }
  const catFrame=!still&&flatCat(main,points,t)
  if(catFrame){
    const {cuts,p,start,center,z:h,dir}=catFrame
    const eyes=[-.006,.182].map(x=>({x:center.x+h*x,y:center.y-.19*h}))
    catScene(c,p,start,center,eyes,cuts.copy&&points[cuts.copy.to],e=>points[e.to],h,dir)
    if(t>=cuts.hits.at(-1).at)for(const v of labels)if(points[v.pos]&&(!v.summon||t>=cuts.birth))tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  const film=!still&&flatFilm(main,points,t)
  if(film){
    const {p,start,center,target,z:h,dir}=film
    filmScene(c,p,start,{x:center.x-.23*h,y:center.y-.17*h},center,target,h,dir)
    if(t>=.67)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  const dash=!still&&flatDash(main,points,t)
  if(dash){
    const {p,center,target,dir,z:h}=dash
    const point=k=>({x:center.x+dir*h*k*Math.sin(p.lean),y:center.y-h*k*Math.cos(p.lean)*(1-.15*p.load)})
    dashLight(c,p,point(.28),point(.39),target,center,h,dir)
    if(t>=.67)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===14){
    const {guest,shield}=bathResult(main,main.events)
    const p=guest&&points[main.targets.find(v=>v.uid===guest.uid)?.pos??guest.pos]
    const h=origin.printSize||.82*z
    bathScene(c,t,{x:origin.x,y:origin.y-.41*h},origin,h,p&&{x:p.x,y:p.y+.36*z},.82*z,guest?.stunned,shield)
    if(t>=bathHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===18){
    const events=main.events.filter(e=>e.type==='ball'&&e.source===main.source)
    const hits=events.map((e,i)=>({...points[e.to],uid:e.target,at:.67+i*.11/Math.max(1,events.length-1)}))
    const dir=Math.sign(hits[0]?.x-origin.x)||(main.side?-1:1)
    const h=origin.printSize||z
    swordVolley(c,{x:origin.x+.026*h,y:origin.y-.19*h},h,hits,t,.53,dir)
    for(const v of labels)if(points[v.pos]&&t>=(hits.find(p=>p.uid===v.uid)?.at??.67))tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&motif==='taiSpring'){
    const dir=main.side?-1:1,h=origin.printSize||.86*z
    const feet=p=>p&&{x:p.x,y:p.y+.46*h}
    if(origin.teaching){
      origin.teacherPaint(0,dir,wardPose(t,dir))
      const size=h*800/674
      c.drawImage(origin.teacherSheet,origin.x-size/2,origin.y-.02*h-size/2,size,size)
    }
    const group=spaTargets(main.events,main.source,main.partnerUid,e=>feet(points[e.to]))
    spaScene(c,t,h,feet(origin),feet(points[main.partner]),group,dir)
    if(t>=spaHit&&t<1)for(const e of main.events)if(e.type==='heal'&&e.source===main.partnerUid&&points[e.to])
      tag(c,points[e.to],{label:'+'+e.n},z,full)
    c.restore()
    return
  }
  if(!still&&main.boost){
    const data=main.boost,art=origin.boostArt,h=art?.height||z*.85
    const feet=p=>p&&{x:p.x,y:p.y+.47*h}
    const [hit,wall]=data.hits.map(v=>feet(points[v.event.to]))
    boostScene(c,art,feet(origin),feet(points[main.partner]),hit,wall,data.front.map(u=>feet(points[u.pos])),h,t,data,main.side?-1:1,points[main.partner].gooseStar)
    const strike=data.hits.findLast(v=>t>=v.end)
    if(strike&&t<strike.end+.19){
      const {event,damage}=strike
      tag(c,points[event.to],{damage,label:damage?'−'+damage:event.text||'挡'},z,full)
    }
    c.restore()
    return
  }
  if(!still&&main.pecks){
    const h=origin.printSize||.85*z
    const hits=main.pecks.map(hit=>({...hit,point:points[hit.event.to]}))
    peckScene(c,origin.peckArt,{x:origin.x,y:origin.y+.48*h},h,hits,t,1,main.side?-1:1,origin.gooseStar)
    for(const hit of hits)if(t>=hit.end&&t<hit.end+.2){
      const n=hit.event.n,heal=hit.heals.reduce((s,e)=>s+e.n,0)
      tag(c,hit.point,{damage:n,label:n?'−'+n:hit.event.text||'挡'},z,full)
      if(heal)tag(c,{...origin,x:origin.x+(main.side?1:-1)*z*.52},{label:'+'+heal},z,full)
    }
    c.restore()
    return
  }
  if(!still&&main.ward){
    const dir=main.side?-1:1,h=origin.printSize||.86*z
    const feet=p=>p&&{x:p.x,y:p.y+.46*h}
    if(origin.teaching){
      origin.teacherPaint(0,dir,wardPose(t,dir))
      const size=h*800/674
      c.drawImage(origin.teacherSheet,origin.x-size/2,origin.y-.02*h-size/2,size,size)
    }
    wardScene(c,t,feet(origin),h,wardTargets(main.events,main.source,e=>feet(points[e.to])),dir)
    if(t>=wardHit)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&origin.assembly&&main.type==='duet'&&main.face===17&&main.mate===30){
    const q=flatFusionTime(t),h=z*.87
    const foot=p=>({x:p.x,y:p.y+.46*h})
    const targets=main.events.filter(e=>e.type==='shield'&&e.source===main.source&&e.n>0&&points[e.to])
      .map(e=>({...foot(points[e.to]),pair:e.target===main.source||e.target===main.partnerUid}))
    fusionScene(c,origin.assembly,foot(origin),foot(points[main.partner]),h,q,targets)
    if(q>=1)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.farmCell!=null){
    const h=origin.printSize||z,pose=farmPose(t)
    const flying=origin.farmImage?.naturalWidth&&t>0&&t<1
    const y=origin.y-(flying?pose.lift*h:0)
    if(flying){
      cometPrint(origin.farmPrint.getContext('2d'),origin.farmImage,pose)
      c.save();c.globalAlpha=1
      c.drawImage(origin.farmPrint,origin.x-h*160/424,y-h/2,h*320/424,h)
      c.restore()
    }
    const hits=farmEvents(main.events,main.source,main.farmCell)
    for(const hit of hits){
      const p=points[hit.event.to],chick=hit.kind==='chick'
      hit.end=chick?.71:.61
      if(p)hit.point={x:p.x,y:p.y+(chick?.44-1.1*(1-clamp((t-.71)/.29)):0)*h}
    }
    farmScene(c,t,h,{x:origin.x,y:y-.296*h},hits,c.canvas?.clientWidth||z*8)
    if(t>=.61)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===17){
    const q=salvoTime({start:0,impact:.61,finish:1},t)
    const hits=salvoTargets(main.events,main.source,e=>points[e.to])
    salvoScene(c,q,z*.86,{x:origin.x,y:origin.y-.05*z},hits,main.side?-1:1,
      main.events.some(e=>e.type==='shield'&&e.target===main.source))
    for(const v of labels){
      const at=hits.find(h=>h.pos===points[v.pos])?.at??1
      if(q>=at&&points[v.pos])tag(c,points[v.pos],v,z,full)
    }
    c.restore()
    return
  }
  if(main.gateBall&&!still){
    const q=t/gateAt,b=points[main.partner],stars=[]
    c.globalAlpha=1
    if(origin.passPaint&&t<1){
      origin.passPaint(main.side?-1:1,pinchPose(q))
      c.drawImage(origin.passSheet,origin.x-.47*z,origin.y-.5*z,.94*z,z)
    }
    for(const h of main.gateBall)if(t>=h.end){
      const e=h.event,p=points[e.to]
      if(h.stun)stars.push({x:p.x,y:p.y-.58*z})
      if(t<h.end+.094)tag(c,p,{damage:e.n,label:e.n?'−'+e.n:e.text||'挡'},z,full)
    }
    gateScene(c,q,{x:b.x,y:b.y+.46*z},z,stars)
    c.restore()
    return
  }
  if(main.passMax&&!still){
    c.globalAlpha=1
    flatPass(c,t,main,points,z)
    c.restore()
    return
  }
  if(!still&&main.bombCell!=null){
    const q=bombTime({start:0,impact:.61,finish:1},t)
    const hatch=main.events.some(e=>newborn(e)&&e.source===main.source)
    bombScene(c,q,{x:origin.x,y:origin.y+.5*z},points[main.bombCell],z,main.side?-1:1,hatch?1/3:null,origin.shellStar)
    if(q>=1)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(main.roast){
    const {hits,energy}=main.roast
    const {lift,turn}=roastPose(t,main.side)
    const tip={x:origin.x+z*(-.22+.43*Math.sin(turn)),y:origin.y-z*(.36+lift)}
    roastScene(c,t,z,tip,origin,hits.map(h=>({...h,p:points[h.event.to]})),energy)
    for(const {event,end,damage} of hits)if(t>=end&&t<end+.18)
      tag(c,points[event.to],{damage,label:damage?'−'+damage:event.text||'挡'},z,full)
    if(energy&&t>=hits.at(-1)?.end)tag(c,origin,{energy,label:'+'+energy},z,full)
    c.restore()
    return
  }
  if(plan.night){
    const hits=plan.night.map(h=>({...h,p:{x:points[h.event.to].x,y:points[h.event.to].y+.26*z}}))
    nightScene(c,t,z,{x:origin.x-.17*z,y:origin.y-.31*z},points[main.partner],hits,main.nightStick)
    const seen=new Set()
    for(const {event,end,damage} of hits.reverse())if(t>=end&&t<end+.11&&!seen.has(event.target)){
      seen.add(event.target)
      tag(c,points[event.to],{damage,label:damage?'−'+damage:event.text||'挡'},z,full)
    }
    c.restore()
    return
  }
  if(plan.grill){
    const mate=points[main.partner]
    const hits=plan.grill.map(h=>({...h,p:{x:points[h.event.to].x,y:points[h.event.to].y+.35*z}}))
    grillScene(c,t,z,origin,{x:mate.x,y:mate.y-.17*z},hits)
    for(const {event,end,damage} of hits)if(t>=end&&t<end+.13)
      tag(c,points[event.to],{damage,label:damage?'−'+damage:event.text||'挡'},z,full)
    c.restore()
    return
  }
  if(plan.rhyme){
    const h=origin.printSize||z
    const hits=plan.rhyme.map(hit=>{
      const p=points[hit.event.to]
      return {...hit,point:p&&{x:p.x,y:p.y-.14*z}}
    })
    rhymeScene(c,t,origin.rhymeMic||{x:origin.x-.14*h,y:origin.y-.175*h},h,hits)
    const active=hits.findLast(hit=>hit.end<=t)
    if(active&&active.point&&t-active.end<.15){
      const {event,damage}=active
      tag(c,points[event.to],{damage,label:damage?'−'+damage:event.text||'挡'},z,full)
    }
    c.restore()
    return
  }
  if(plan.deck){
    deckScene(c,t,{x:origin.x,y:origin.y+.43*z},z)
    for(const {event,end,damage} of plan.deck)if(t>=end&&t<end+.19)
      tag(c,points[event.to],{damage,label:damage?'−'+damage:event.text||'挡'},z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===8){
    const hits=dragonHits(main.events,main.source)
    if(hits){
      const {first,crash,stun}=hits
      const target=points[main.events[first].to],wall=crash>=0?points[main.events[crash].to]:null
      const dir=Math.sign(target.x-origin.x)
      dragonScene(c,{chest:{x:origin.x,y:origin.y+.04*z},fist:{x:origin.x-.19*z,y:origin.y+.118*z},
        target,crash:wall&&{x:wall.x+dir*.29*z,y:wall.y},stars:stun&&wall&&{x:wall.x,y:wall.y-.62*z},
        star:origin.dragonStar,z,q:clamp(t/.6),r:clamp((t-.6)/.4),age:(t-.74)/.26})
      if(t>=.6)for(const i of [first,crash]){
        if(i<0||i===crash&&t<.74||i===first&&crash>=0&&t>=.74)continue
        const e=main.events[i]
        tag(c,points[e.to],{damage:e.n,label:e.n?'−'+e.n:e.text||'挡'},z,full)
      }
      c.restore()
      return
    }
  }
  for(const p of attacks)if(p.guardReturn&&t>=p.end&&t<p.finish)
    returnArc(c,(t-p.end)/(p.finish-p.end),z,points[p.to],points[p.from],points[p.to].horseStar)
  if(plan.storm){
    const time=t*stormDuration/flatStormEnd,dir=main.side?-1:1
    const horse=points[main.partner],size=z*800/674
    const teacher=teacherPose(time,dir),master=masterPose(time,dir)
    if(origin.teaching){
      origin.teacherPaint(0,dir,teacher)
      c.drawImage(origin.teacherSheet,origin.x-size/2,origin.y-.02*z-size/2,size,size)
    }
    if(horse.horseActive){
      horse.paint(0,dir,master)
      c.drawImage(horse.paper,horse.x-size/2,horse.y-.02*z-size/2,size,size)
    }
    const wrists=(p,pose)=>pose.hands.map(({x,y})=>({x:p.x+x*z,y:p.y+(.5-y)*z}))
    const hits=plan.storm.map(hit=>{
      const p=points[hit.event.to]
      return {...hit,point:{x:p.x,y:p.y-.06*z},head:{x:p.x,y:p.y-.5*z}}
    })
    stormScene(c,time,z,wrists(origin,teacher),wrists(horse,master),hits,horse.horseStar)
    for(const {event,at} of hits)if(time>=at&&time<at+.24)
      tag(c,points[event.to],{damage:event.n,label:event.n?'−'+event.n:event.text||'挡'},z,full)
    c.restore()
    return
  }
  if(plan.snap){
    const time=t*snapDuration/flatSnapEnd,dir=main.side?-1:1
    if(origin.horseActive){
      origin.paint(0,dir,whipPose(snapClock(time,plan.snap),dir,plan.snap.whips.length))
      const size=z*800/674
      c.drawImage(origin.paper,origin.x-size/2,origin.y-.02*z-size/2,size,size)
    }
    const voice=points[main.partner],angle=-dir*snapPose(time,plan.snap)
    const mic={x:voice.x+z*(-.127*Math.cos(angle)+.009*Math.sin(angle)),
      y:voice.y+z*(-.127*Math.sin(angle)-.009*Math.cos(angle))}
    snapScene(c,time,plan.snap,dir,z,(x,y)=>({x:origin.x+x*z,y:origin.y+(.5-y)*z}),mic,
      (e,h)=>({x:points[e.to].x,y:points[e.to].y+(.5-h)*z}),origin.horseStar,voice.bottleStar)
    for(const {event,at} of plan.snap.hits)if(time>=at&&time<at+.107){
      tag(c,points[event.to],{damage:event.n,label:event.n?'−'+event.n:event.text||'挡'},z,full)
    }
    c.restore()
    return
  }
  if(plan.guard){
    const u=clamp(t/guardEnd),dir=main.side?-1:1,frame=guardPose(u,dir)
    if(origin.horseActive){
      origin.paint(0,dir,frame)
      const size=z*800/674
      c.drawImage(origin.paper,origin.x-size/2,origin.y-.02*z-size/2,size,size)
    }
    const hands=frame.hands.map(({x,y})=>({x:origin.x+x*z,y:origin.y+(.5-y)*z}))
    guardScene(c,u,z,hands,plan.guard.team.map(({pos,shield})=>({point:points[pos],shield})),origin.horseStar)
    if(u>=guardContact&&u<1)for(const mark of labels)if(mark.shield)tag(c,points[mark.pos],mark,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===8&&main.mate===32&&points[main.partner]){
    const b=points[main.partner]
    const hits=takes(main.events,main.source).map(({event,stun},i)=>{
      const p=points[event.to]
      return {event,stun,p:{x:p.x,y:p.y-(i?.123:.014)*z},head:{x:p.x,y:p.y-.548*z}}
    })
    retakeScene(c,t,z,{x:origin.x+.24*z,y:origin.y-.06*z},{x:b.x,y:b.y-.42*z},hits,null,duang,true,origin.dragonStar)
    for(const label of labels)if(points[label.pos]&&t>=contacts[hits.findIndex(h=>h.event.to===label.pos)])tag(c,points[label.pos],label,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===8&&main.mate===16&&points[main.partner]){
    const b=points[main.partner]
    foamScene(c,t,z,{body:origin,hand:{x:origin.x+.084*z,y:origin.y+.051*z}},
      {body:b,head:{x:b.x,y:b.y-.411*z},angle:0},duang,origin.dragonStar)
    if(t>=.72)for(const label of labels)if(points[label.pos])tag(c,points[label.pos],label,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===8&&main.mate===12&&points[main.partner]){
    const team=[origin,points[main.partner]].map((p,i)=>({
      body:{x:p.x,y:p.y+.054*z},hand:{x:p.x+(i?-.218:.24)*z,y:p.y-.06*z}
    }))
    nationalTeam(c,t,z,...team,origin.dragonStar)
    if(t>=.66)for(const label of labels)if(points[label.pos])tag(c,points[label.pos],label,z,full)
    c.restore()
    return
  }
  if(main.blast){
    const beats=main.blast.map(h=>{
      const p=points[h.event.to]
      return {...h,p:{x:p.x,y:p.y+z*.36},head:{x:p.x,y:p.y-z*.58}}
    })
    blastScene(c,{q:t,foot:{x:origin.x,y:origin.y+z*.46},z,beats,star:origin.dragonStar,actor:main.director,width:c.canvas?.clientWidth})
    for(const h of beats)if(t>=h.end&&t<h.end+.135){
      if(!h.crash&&beats.some(b=>b.crash&&b.event.target===h.event.target&&t>=b.end))continue
      const e=h.event
      tag(c,points[e.to],{damage:e.n,label:e.n?'−'+e.n:e.text||'挡'},z,full)
    }
    c.restore()
    return
  }
  if(plan.whip){
    const u=clamp(t/flatWhipEnd),dir=main.side?-1:1
    const frame=whipPose(u,dir,plan.whip.length)
    if(origin.horseActive){
      origin.paint(0,dir,frame)
      const size=z*800/674
      c.drawImage(origin.paper,origin.x-size/2,origin.y-.02*z-size/2,size,size)
    }
    const hands=frame.hands.map(({x,y})=>({x:origin.x+x*z,y:origin.y+(.5-y)*z}))
    const hits=plan.whip.map((hit,i)=>{
      const pos=points[hit.event.to]
      return {...hit,point:{x:pos.x,y:pos.y+(.5-whipHeight[i])*z},
        head:{x:pos.x,y:pos.y-.51*z}}
    })
    whipScene(c,u,z,hands,hits,origin.horseStar)
    for(const {event,at} of hits)if(u>=at&&u<at+.17){
      tag(c,points[event.to],{damage:event.n,label:event.n?'−'+event.n:event.text||'挡'},z,full)
    }
    c.restore()
    return
  }
  if(basic&&attacks.some(p=>p.source===main.source)){
    const visible=new Map()
    for(const p of attacks){
      if(!still&&(t<p.end||t>p.finish))continue
      if(full||p.source===main.source||p.kind!=='hit'||p.blocked)visible.set(p.to,p)
    }
    for(const p of visible.values())if(points[p.to])tag(c,points[p.to],p,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===2&&main.mate===21){
    const age=t*1.27,peer=points[main.partner]
    const hits=tripleBeats(main.events,main.source).filter(Boolean).map(h=>({
      ...h,x:points[h.to].x,y:points[h.to].y-.08*z
    }))
    c.globalAlpha=1
    if(origin.solo)c.drawImage(origin.solo,origin.x-.72*z,origin.y-.798*z,1.44*z,1.224*z)
    tripleScene(c,age,z,points[0].x+points[7].x,{x:origin.x-.06*z,y:origin.y-.12*z},
      {x:peer.x+.27*z,y:peer.y-.2*z},hits,main.side?-1:1,origin.singerStar)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.title==='左右声道'&&points[main.partner]){
    const dir=Math.sign(points[main.partner].x-origin.x)||(main.side?-1:1)
    const actor=pos=>{
      const p=points[pos]
      if(!p)return null
      const h=p.printSize||z*.84
      const role=pos===main.origin?'leftVoice':pos===main.partner?'rightVoice':'team'
      const lean=stereoPose(t,role).lean*(role==='team'?1:dir)
      const at=(x,y)=>({x:p.x+h*(x*Math.cos(lean)+(.5-y)*Math.sin(lean)),
        y:p.y+h*((.5-y)*Math.cos(lean)-x*Math.sin(lean))})
      return {top:at(0,1),foot:at(0,0),z:h,ears:[at(-.22,.67),at(.22,.67)],
        mic:role==='leftVoice'?at(-.127,.509):at(-.041,.706)}
    }
    const team=main.events.filter(e=>e.type==='energy').map(e=>actor(e.to)).filter(Boolean)
    stereoScene(c,t,actor(main.origin),actor(main.partner),team,origin.bottleStar,points[main.partner].ramStar)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.title==='听声辨瓜'&&points[main.partner]){
    const q=ripeTime(t),mate=points[main.partner]
    const dir=Math.sign(mate.x-origin.x)||(main.side?-1:1)
    const actor=p=>{
      if(!p)return null
      const h=p.printSize||z*.86,lead=p===origin
      const lean=lead||p===mate?dir*ripeLean(q,!lead):0
      const pivot=lead?.5:0
      return {z:h,at:(y,x=0)=>({x:p.x+h*((.5-pivot-y)*Math.sin(lean)+x*Math.cos(lean)),
        y:p.y+h*(pivot+(.5-pivot-y)*Math.cos(lean)-x*Math.sin(lean))})}
    }
    const seller=actor(origin)
    if(origin.seller){
      const foot=seller.at(0)
      c.save();c.translate(foot.x,foot.y);c.rotate(-dir*ripeLean(q,false))
      c.scale(seller.z/424,seller.z/424);c.translate(-400,-680)
      melonActor(c,origin.seller,heldMelon(q),dir,false,origin.melonStar);c.restore()
    }
    const hit=main.events.find(e=>e.type==='melon')
    const receivers=main.events.filter(e=>e.type==='energy'&&(e.to===main.origin||e.to===main.partner))
      .map(e=>actor(points[e.to]))
    ripeScene(c,q,seller,actor(mate),actor(points[hit?.to]),
      main.events.some(e=>e.type==='stun'&&e.target===hit?.target),receivers,dir,mate.bottleStar,origin.melonStar)
    if(q>=1)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.title==='哨声循环'){
    const dir=main.side?-1:1
    const actor=(pos,role)=>{
      const p=points[pos]
      if(!p)return null
      const h=p.printSize||.84*z,angle=loopPose(t,role)*dir
      const at=(y,x=0)=>({x:p.x+h*((.5-y)*Math.sin(angle)+x*Math.cos(angle)),
        y:p.y+h*((.5-y)*Math.cos(angle)-x*Math.sin(angle))})
      return {top:at(1),z:h,beak:at(.683),chest:at(.398,.012),ears:[at(.67,-.22),at(.67,.22)]}
    }
    const targets=type=>main.events.filter(e=>e.type===type).map(e=>actor(e.to,type==='stun'?'dizzy':
      e.to===main.origin?'singer':'ref')).filter(Boolean)
    whistleLoop(c,t,actor(main.face===5?main.origin:main.partner,'singer'),
      actor(main.face===9?main.origin:main.partner,'ref'),targets('stun'),targets('shield'),dir,points[main.face===5?main.origin:main.partner].bottleStar,points[main.face===9?main.origin:main.partner].refStar)
    c.restore()
    return
  }
  if(!still&&main.type==='cue'&&main.face===5){
    const team=[]
    for(const e of main.events){
      const p=points[e.to]
      if(!p||e.type!=='energy'||e.source!==main.source)continue
      const h=p.printSize||.82*z,lead=e.target===main.source
      const ears=p.headphones?[-1,1].map(d=>({x:p.x+d*.22*h,y:p.y-.17*h})):null
      team.push({foot:{x:p.x,y:p.y+h*.5},head:{x:p.x,y:p.y-h*.5},z:h,ears,lead,image:p.tapeImage})
    }
    tapeScene(c,tapeTime(t),team,main.side?-1:1,origin.bottleStar)
    c.restore()
    return
  }
  if(main.boxing?.length&&points[main.partner]){
    const partner=points[main.partner]
    const dir=main.side?-1:1,time=t*boutLength
    const hits=main.boxing.map(h=>{
      const target=points[h.event.to]
      return {...h,p:{x:target.x-dir*.17*z,y:target.y-z*(h.index===2?.22:.06)},to:h.heal&&points[h.heal.to]}
    })
    const box={flat:true,art:partner.boxingArt,foot:{x:partner.x,y:partner.y+.43*z},
      shoulders:[-1,1].map(s=>({x:partner.x+s*.1*z,y:partner.y}))}
    boxingScene(c,time,z,{x:origin.x,y:origin.y-.23*z},box,hits,dir,origin.ramStar)
    for(const h of hits)if(time>=h.at&&time<h.at+.216){
      if(h.event.n)tag(c,points[h.event.to],{damage:h.event.n,label:'−'+h.event.n},z,full)
      if(h.heal)tag(c,points[h.heal.to],{heal:h.heal.n,label:'+'+h.heal.n},z,full)
    }
    c.restore()
    return
  }
  if(!still&&main.type==='cue'&&main.face===7){
    const feet=p=>({x:p.x,y:p.y+.41*z})
    const team=main.events.filter(e=>e.type==='heal'&&e.source===main.source&&e.target!==main.source&&points[e.to])
      .map(e=>feet(points[e.to]))
    const revive=main.events.find(e=>e.type==='revive'&&e.source===main.source)
    let guest=null
    if(revive&&points[revive.to]){
      const floor=feet(points[revive.to]),{lift,press}=returnPose(t)
      const foot={x:floor.x,y:floor.y-lift*z}
      const head={x:foot.x,y:foot.y-(.82-.14*press)*z}
      guest={floor,foot,head,z}
    }
    heavenScene(c,t,z,feet(origin),team,guest,origin.ramStar)
    if(t>=returnBeat)for(const v of labels)if(points[v.pos]&&(!v.revive||t>.91))tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='cue'&&main.face===2){
    const age=t*1.27,dir=main.side?-1:1
    const row=main.events.filter(e=>e.type==='energy').map(e=>points[e.to]).filter(Boolean)
    const team=row.map(p=>({center:p,feet:{x:p.x,y:p.y+.4*z}}))
    if(origin.solo)c.drawImage(origin.solo,origin.x-.72*z,origin.y-.51*z,1.44*z,.936*z)
    encoreScene(c,age,z,points[7].x+points[0].x,points[0].y-.58*z,
      {x:origin.x,y:origin.y-.48*z},team,dir,origin.singerStar)
    c.restore()
    return
  }
  if(main.ruling){
    const dir=main.side?-1:1,b=points[main.partner],place=points[main.ruling[0]?.to]
    const angle=rulingPose(t,true).lean*dir,h=z*.86
    const ref=y=>({x:origin.x+h*(.5-y)*Math.sin(angle),y:origin.y+h*(.5-y)*Math.cos(angle)})
    if(b)rulingScene(c,t,h,{beak:ref(.683),chest:ref(.398)},
      {x:b.x+dir*.32*h,y:b.y-h*(.08+rulingPose(t,false).lift)},
      place&&{x:place.x,y:place.y+.42*h},dir,null,origin.refStar,b.shellStar)
    c.restore()
    return
  }
  if(main.verdict){
    const dir=main.side?-1:1,angle=verdictPose(t).lean*dir
    const h=origin.refHeight||z*.86
    const at=y=>({x:origin.x+h*(.5-y)*Math.sin(angle),y:origin.y+h*(.5-y)*Math.cos(angle)})
    const heads=main.verdict.map(pos=>points[pos]).filter(Boolean).map(p=>({x:p.x+.22*z,y:p.y-.46*z}))
    verdictScene(c,t,h,at(0),at(.683),at(.398),heads,dir,origin.refStar)
    if(t>=.65)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.moveId===7){
    const feet=p=>p&&{x:p.x,y:p.y+.39*z}
    meadowScene(c,feet(origin),meadowTargets(main.events,main.source,e=>feet(points[e.to])),t,z,origin.ramStar)
    if(t>=bloom)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='skill'&&main.face===2&&main.moveId===2){
    const age=t*1.27,{lean,lift}=concertPose(age),turn=main.side?lean:-lean
    const foot={x:origin.x,y:origin.y+z*.39}
    c.globalAlpha=1
    if(origin.solo){
      c.save();c.translate(foot.x,foot.y-lift*z);c.rotate(turn)
      c.drawImage(origin.solo,-.36*z,-.91*z,.72*z,.936*z);c.restore()
    }
    const row=main.events.filter(e=>e.type==='wave')
    const hits=row.map((e,i)=>({x:points[e.to].x,y:points[e.to].y-.12*z,
      at:.685+i*Math.min(.115,.245/Math.max(1,row.length-1)),drain:!!e.mana}))
    mainStage(c,age,z,foot,{x:foot.x+(.52*Math.sin(turn)-.06)*z,y:foot.y-(lift+.52*Math.cos(turn))*z},hits,true,origin.singerStar)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===36&&main.mate===1){
    c.globalAlpha=1
    flatPopcorn(c,t*1.27,main,points,z)
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.face===1&&main.mate===9){
    c.globalAlpha=1
    flatPenalty(c,t*1.27,main,points,z)
    c.restore()
    return
  }
  if(!still&&main.face===1&&(main.type==='cue'||main.type==='skill'&&main.moveId===1)){
    c.globalAlpha=1
    flatRoyal(c,t*1.27,origin,main.events,points,z,main.type==='cue')
    c.restore()
    return
  }
  if(!basic&&main.type!=='twist'){
    bracket(c,origin,source,true,z)
    if(points[main.partner])bracket(c,points[main.partner],gold,true,z)
  }
  if(main.type==='eight')drawEight(c,main.title,origin.x+z*.27,origin.y+z*.14,z*.15,still?1:t)
  for(const target of marks){
    const b=points[target.pos]
    if(!b||b===origin||b===points[main.partner])continue
    bracket(c,b,target.damage||target.stun?gold:sky,false,z)
  }
  const partner=points[main.partner]
  if(!still&&main.type==='skill'&&main.moveId===0)
    crest(c,origin.rookieStar,origin,z,(t-.14)/.72)
  if(!still&&main.type==='skill'&&main.moveId===6){
    const dir=main.side?-1:1,foot={x:origin.x,y:origin.y+.5*z}
    const q=melonClock(t,{start:0,release:.45,impact:.61,finish:1})
    const target=points[main.events.find(e=>e.type==='melon')?.to]
    if(origin.seller){
      c.save();c.translate(foot.x,foot.y);c.scale(z/424,z/424);c.translate(-400,-680)
      melonActor(c,origin.seller,q,dir,false,origin.melonStar);c.restore()
    }
    melonScene(c,q,foot,target,z,dir,null,origin.melonStar)
    if(target&&q>=2){
      let i=0
      for(const e of main.events)if(e.type==='seed'&&points[e.to]){
        const b=points[e.to],u=clamp((t-.61)/(.1+.036*i++))
        if(u<1)dot(c,target.x+(b.x-target.x)*u,target.y+(b.y-target.y)*u-.14*z*Math.sin(Math.PI*u),.048*z,ink,white,.012*z)
      }
    }
    if(t>=.61)for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
    c.restore()
    return
  }
  if(!still&&main.type==='cue'&&main.face===6){
    const foot={x:origin.x,y:origin.y+.35*z},dir=main.side?-1:1,rolls=shareRolls(main.events)
    if(origin.seller){
      c.save();c.translate(foot.x,foot.y);c.scale(z/424,z/424);c.translate(-400,-680)
      shareActor(c,origin.seller,t,dir,rolls,false,origin.melonStar);c.restore()
    }
    shareScene(c,t,foot,z,dir,rolls,(pos,h)=>{
      const p=points[pos]
      return p&&{x:p.x,y:p.y+(.35-h)*z}
    },!!origin.seller,origin.melonStar)
    for(const v of labels)if(points[v.pos]&&rolls.some(r=>t>=r.hit&&r.to===v.pos))tag(c,points[v.pos],v,z,full)
    for(const r of rolls){
      const age=t-r.hit
      if(age<0||age>.2)continue
      for(const e of r.allies){
        const p=points[e.to]
        if(!p)continue
        const dx=p===origin?(p.x>z?-1:1)*z*.64:0
        tag(c,{...p,x:p.x+dx,y:p.y-age*z*1.8},{label:'+'+e.n},z,full)
      }
    }
    c.restore()
    return
  }
  if(!still&&main.type==='duet'&&main.title==='接化发球'&&partner&&origin.shooting){
    const target=points[main.events.find(e=>e.type==='ball'&&e.source===main.source)?.to]
    if(target)counter2D(c,origin,partner,target,t*2.23,origin.shotSize||z,main.side)
  }else if(!still&&main.type==='duet'&&main.title==='唱跳篮球'&&partner&&origin.shooting){
    const peers=main.events.filter(e=>e.type==='energy'&&e.source===main.source&&e.target!==main.source)
      .map(e=>points[e.to]).filter(Boolean)
    const target=points[main.events.find(e=>e.type==='ball'&&e.source===main.source)?.to]
    if(target)concert2D(c,origin,partner,peers,target,t*2.16,origin.shotSize||z,main.side)
  }else if(!still&&motif==='hatchBall'&&partner&&origin.shooting){
    const size=origin.shotSize||z
    const heads=main.events.filter(e=>e.type==='ball'&&e.source===main.source)
      .map(e=>points[e.to]).filter(Boolean).map(p=>({x:p.x,y:p.y-size*.55}))
    if(heads.length){
      const time=t*(hatchContact(heads.length-1)+.38)
      const dir=Math.sign(heads[0].x-origin.x)||(main.side?-1:1)
      const lob={heads,path:flight(time,heads.length)}
      jump2D(c,origin.body,origin,heads[0],shotPhase(time),0,size,dir,false,lob)
      const [ox,oy]=staffTip(partner.royalStar,false)
      gild(c,{x:partner.x+ox*size,y:partner.y+(.5-oy)*size},lob.ball,heads,time,size,partner.royalStar)
    }
  }else if(!still&&main.type==='duet'&&main.title==='鹅来运转'&&partner&&origin.shooting){
    const b=points[main.events.find(e=>e.type==='ball'&&e.target!==main.source)?.to]
    if(b){
      const size=origin.shotSize||z
      gooseLob(c,partner.gooseStar,{x:partner.x,y:partner.y+.5*size},size,t*1.19)
      alley2D(c,origin,partner,b,t*1.19,size,main.side)
      alleyStars(c,{x:b.x,y:b.y-size*.5},size,t*1.19-.78,main.events.some(e=>e.type==='stun'))
    }
  }else if(!still&&main.type==='cue'&&main.face===0){
    ironScene(c,origin,marks.map(m=>points[m.pos]).filter(Boolean),t,z,main.side,origin.rookieStar)
  }else if(!still&&motif==='taiBolt'){
    const kind='bolt'
    const targets=main.events.filter(e=>e.type===kind).map(e=>points[e.to]).filter(Boolean)
    taijiScene(c,motif,origin,partner,targets,t,z*.26)
  }else if(!still&&pitch){
    const dest=type=>points[main.events.find(e=>e.source===main.source&&e.type===type)?.to]
    const b=dest('wave'),mic=main.face===5?{x:origin.x-.127*z,y:origin.y-.009*z}:origin
    pitchScene(c,pitchTime(t,0,.61,1),mic,{x:origin.x,y:origin.y-.5*z},dest('energy'),
      b&&{x:b.x,y:b.y-.19*z},z,z,origin.bottleStar)
  }else if(!still&&motif==='voice'){
    const hits=voiceHits(main),target=points[main.voiceCell]??points[hits[0]?.event.to]??points[marks[0]?.pos]
    const time=flatVoiceTime(t),dir=main.side?-1:1
    const stars=[]
    for(const {event,end} of hits){
      const b=points[event.to]
      if(b&&main.events.some(e=>e.type==='stun'&&e.target===event.target))
        stars.push({p:{x:b.x,y:b.y-.54*z},at:flatVoiceTime(end)})
    }
    c.save()
    c.translate(origin.x,origin.y+.37*z);c.scale(1,.29)
    c.globalAlpha*=.6*clamp(time*4)*clamp((2-time)*2)
    dot(c,0,0,z*.44,null,orange,.056*z)
    c.restore()
    voiceScene(c,time,z,{x:origin.x,y:origin.y-.045*z},target,stars,dir,main.face===4,origin.leiStar)
    for(const v of labels){
      const hit=hits.find(h=>h.event.to===v.pos)
      if(points[v.pos]&&t>=(hit?.end??.67))tag(c,points[v.pos],v,z,full)
    }
    c.restore()
    return
  }else if(!still&&motif==='band'&&main.band){
    const age=flatBandTime(t),{lift}=bandPose(age),side=main.side?-1:1
    const receivers=[],waiting=[]
    for(const u of main.band.team){
      const p=points[u.pos]
      const [x,y]=bandWrist(u.id)
      if(p)receivers.push({wrist:{x:p.x+x*z,y:p.y+(.63-y)*z},feet:{x:p.x,y:p.y+.35*z}})
    }
    for(const {unit,stun} of main.band.rivals){
      const p=points[unit.pos]
      if(p)waiting.push({head:{x:p.x,y:Math.max(.12*z,p.y-.43*z)},stun})
    }
    const hand={x:origin.x-.27*z,y:origin.y+(.2-.13*lift)*z}
    bandScene(c,age,z,points[0].x+points[7].x,hand,{x:origin.x,y:origin.y-.45*z},receivers,waiting,side,origin.leiStar)
    c.restore()
    return
  }else if(!still&&motif==='screen'&&partner&&main.price){
    const age=flatPriceTime(t),{lift}=pricePose(age)
    const hits=main.price.map(h=>({...h,p:points[h.event.to]}))
    priceScene(c,age,z,{x:origin.x-.28*z,y:origin.y+(.2-.08*lift)*z},
      {x:partner.x-.035*z,y:partner.y-.095*z},{x:origin.x+.245*z,y:origin.y+.165*z},hits,origin.leiStar)
    for(const v of labels){
      const contacts=hits.filter(h=>h.event.target===v.uid)
      if(contacts.length&&t>=contacts.at(-1).end&&points[v.pos])tag(c,points[v.pos],v,z,full)
    }
    c.restore()
    return
  }else if(!still&&main.weigh&&partner){
    const q=flatWeighTime(t),dir=main.side?-1:1,h=z*.95
    const foot={x:partner.x,y:partner.y+.46*z}
    if(partner.seller){
      c.save();c.translate(foot.x,foot.y);c.scale(h/424,h/424);c.translate(-400,-680)
      weighActor(c,partner.seller,q,dir,false,partner.melonStar);c.restore()
    }
    const {lift,scan}=scanner(q)
    const hand={x:origin.x+(-.27+lift*.04)*z,y:origin.y+(.2+(.13*scan-.11)*lift)*z}
    const hits=main.weigh.map(hit=>({...hit,p:points[hit.event.to]}))
    weighScene(c,q,h,foot,hand,hits,dir,origin.leiStar,partner.melonStar)
    for(const v of labels){
      const last=hits.findLast(h=>h.event.target===v.uid)
      if(last&&t>=last.end&&points[v.pos])tag(c,points[v.pos],v,z,full)
    }
    c.restore()
    return
  }else for(const [i,target] of trails.entries()){
    const b=points[target.pos]
    if(!b)continue
    const start=motif==='cat'?points[main.from]||origin:origin
    trace(c,start,b,motif,t,z,full,i)
  }
  if(!still&&t>.38&&t<.87){
    const phase=(t-.38)/.49
    const col=colors[motif]||white
    c.save();c.globalAlpha*=Math.sin(phase*Math.PI)*.91
    for(const target of marks.slice(0,full?6:basic?1:3)){
      const b=points[target.pos]
      if(!b)continue
      for(const s of [-1,1]){
        const dx=z*(.31+phase*.14)*s
        shine(c,b.x+dx,b.y-z*.1,z*(basic?.076:.146)*(1-phase*.56),col)
      }
    }
    c.restore()
  }
  if(still||(pitch?t>=.61:t>(basic?.11:.44)))for(const v of labels)if(points[v.pos])tag(c,points[v.pos],v,z,full)
  c.restore()
}
