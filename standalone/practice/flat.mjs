import {shellRush} from './egg-bomb.mjs'
import {dragonWake,dragonKnuckle} from './dragon-fist.mjs'
import {elbowPose,elbowPainter,gooseFlash} from './alley.mjs'
import {ramPose,ramWave,release as ramRelease} from './ram-shot.mjs'
import {kernel} from './royal.mjs'
import {drillPose} from './attack-art.mjs'
import {flatPhone} from './phone-shot.mjs'
import {redCard} from './red-card.mjs'
import {highNote,vocalPose,bottlePose,replyDelay} from './sing-shot.mjs'
import {royalTrail,sealBurst,staffTip} from './regalia.mjs'
import {jump2D,drawBasket} from './jump-shot.mjs'
import {stuntPose,weapon,rocketRam,mechCombo,letterPose,wigPose} from './weapons.mjs'
import {fistFrame,fistLight} from './counter-pass.mjs'
import {beatHook,hookPose} from './beat-hook.mjs'
import {rimPose,peck} from './attack-art.mjs'
import {pearPunch} from './attack-art.mjs'
import {throwIron} from './double-iron.mjs'
import {rejectShot} from './reject-shot.mjs'
import {accent,bento,gatePose,gateLight,bucklePunch,gesture} from './attack-art.mjs'

// 2D 卡面已定位至本拍终点。动作按攻击者分道，每人自己的连击与弹射保持先后顺序。
export function attackPaths(f){
  const byId=new Map(f.units.map(u=>[u.uid,u]))
  const lanes=new Map(),paths=[]
  let head=null,last=0
  for(let i=0;i<f.fx.length;i++){
    const e=f.fx[i]
    if(e.span!=null){i+=e.span;head=null;continue}
    const bounce=e.type==='ball'&&head?.source===e.source
    if(!bounce&&!['hit','crit','miss'].includes(e.type))continue
    const u=byId.get(e.source),v=byId.get(e.target)
    if(!u||!v)continue
    const previous=lanes.get(e.source)
    if(!bounce)head=e
    const label=e.type==='miss'?'闪避':!e.n?'格挡':(e.type==='crit'?'暴击 ':e.blocked?'挡 ':'')+'−'+e.n
    const start=bounce?previous.end:previous?.finish??(lanes.size%4)*.048
    const end=Math.max(start+(bounce?.29:.72),last+.055)
    const path={weapon:weapon(u),event:e,source:u.uid,target:v.uid,side:u.side,
      from:bounce?previous.to:u.pos,to:v.pos,label,bounce,kind:e.type,blocked:e.blocked,damage:e.n,
      start,end,finish:end+.25}
    paths.push(path)
    lanes.set(e.source,path)
    last=end
  }
  // 多人可同时蓄力。命中顺序按日志，最后一击在暂停定格帧前抵达。
  if(last>.78)for(const p of paths){
    p.start*=.78/last
    p.end*=.78/last
    p.finish*=.78/last
  }
  return paths
}

// 普攻的受击者按命中帧扣血。盾的吸收量不计入掉血，复活与治疗均按日志中的实际增量回推。
export function vitalTracks(f,paths){
  const impacts=new Map(paths.filter(p=>p.damage).map(p=>[p.event,p.end]))
  const ids=new Set([...impacts.keys()].map(e=>e.target))
  const tracks=[]
  for(const unit of f.units){
    if(!ids.has(unit.uid))continue
    const changes=[]
    let previous=0,pending=0
    const flush=at=>{
      // 与普攻夹杂的技能、治疗和反伤排在前后两次接触之间。
      const count=changes.length-pending
      for(let i=0;i<count;i++)changes[pending+i].time=previous+(at-previous)*(i+1)/(count+1)
    }
    for(const e of f.fx){
      if(e.target!==unit.uid||!e.n||e.type==='energy'||e.type==='shield')continue
      const delta=e.type==='heal'||e.type==='revive'?e.n:-e.n
      const time=impacts.get(e)
      if(time!=null){
        flush(time)
        previous=time
        pending=changes.length+1
      }
      changes.push({delta,time})
    }
    flush(1)
    tracks.push({unit,value(t){
      let hp=unit.hp
      for(const e of changes)if(t<e.time)hp-=e.delta
      return Math.max(0,Math.min(unit.max,hp))
    }})
  }
  return tracks
}

const ink='#20152f',cream='#fff9de',gold='#ffcd46',red='#ee425b',sky='#7ae8ff',tau=2*Math.PI
const clamp=x=>Math.min(1,Math.max(0,x))

// 局部原点是手柄，朝右出手。只翻转道具，不翻转角色或数字。
function icon(c,kind,col,q){
  const stroke=(color,w)=>{c.lineWidth=w;c.strokeStyle=color;c.stroke()}
  const fill=color=>{if(color){c.fillStyle=color;c.fill()}stroke(ink,1.25)}
  const path=pts=>{
    c.beginPath();c.moveTo(pts[0],pts[1])
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  }
  const poly=(color,...pts)=>{path(pts);c.closePath();fill(color)}
  const line=(color,w,...pts)=>{path(pts);stroke(color,w)}
  const rod=(color,w,...pts)=>{path(pts);stroke(ink,w+2.5);stroke(color,w)}
  const oval=(x,y,a,b,color,tilt=0)=>{
    c.beginPath();c.ellipse(x,y,a,b,tilt,0,tau);fill(color)
  }
  const dot=(x,y,r,color)=>oval(x,y,r,r,color)
  const box=(x,y,w,h,color)=>poly(color,x,y,x+w,y,x+w,y+h,x,y+h)
  const spoke=(n,r,color,w)=>{
    for(let i=0;i<n;i++)line(color,w,8,0,8+r*Math.cos(i*tau/n),r*Math.sin(i*tau/n))
  }
  switch(kind){
    case 'mail':
      for(const side of [-1,1]){
        const u=clamp((q-(side<0?.08:.31))/.54)
        if(!u)continue
        const h=9*Math.sin(u*Math.PI/2)
        box(-1,side*6,18,side*h,cream)
        for(let i=1;i<=3;i++)line(i===3?red:ink,.68,1,side*(6+i*h/4),15-i,side*(6+i*h/4))
      }
      box(-1,-6,18,12,cream);line(ink,1,0,-5,8,1,16,-5);dot(8,1,2,red);break
    case 'pinkNote':
      rod(col,2.8,9,4,9,-9,15,-6)
      poly(col,4,2,6,0,9,0,10,4,4,10,-2,4,-1,0,2,0);break
    case 'sand':
      poly(gold,3,0,8,-8,13,0,8,8)
      for(const i of [-1,1])dot(8+i*9,i*3,1.7,col)
      break
    case 'flame':
      poly(red,-3,-6,10,-6,18,0,10,7,-3,5,2,2,-2,0,5,-2);dot(10,0,4,gold);break
    case 'knuckle':
      box(0,-5,14,12,col)
      for(let i=0;i<4;i++)box(i*4-1,-8,4,8,cream)
      oval(12,3,5,3,col,-.5);break
    case 'scratch':
      for(const i of [-1,0,1])poly(col,-2,i*6+4,10,i*6-3,19,i*6-4,11,i*6)
      break
    case 'crest':
      poly(col,-2,1,8,-10,18,1,12,2,8,9,5,2);dot(8,0,3,cream);break
    case 'bubble':
      oval(8,-1,10,7,col);line(ink,2,5,5,3,9,9,6)
      for(const x of [3,8,13])dot(x,-1,1,cream)
      break
    case 'basketball':case 'streetball':
      dot(8,0,8,kind==='basketball'?col:'#ff6425')
      line(ink,1,0,0,16,0);line(ink,1,8,-8,8,8)
      for(const y of [-6,6]){
        c.beginPath();c.moveTo(3,y);c.quadraticCurveTo(8,0,13,y);stroke(ink,1)
      }
      line(cream,1.5,3,-2,4,-3);break
    case 'scepter':
      rod(col,2,-4,0,14,0);poly(gold,9,-5,17,-8,15,-3,19,0,15,3,17,8,9,5);oval(15,0,5,4,gold);dot(16,-1,1,cream);break
    case 'mic':
      rod('#576884',4,-2,0,11,0);dot(13,0,5.5,col)
      for(let i=-1;i<=1;i++)line(ink,1,13+2*i,-4,13+2*i,4)
      line(cream,1.5,0,-1,6,-1);break
    case 'thunderFists':
      for(const y of [-5,5]){
        rod(col,4,-2,y,6,y-3,7,y+2,18,y-2)
        line('#d4a7ff',1.2,-2,y,6,y-3,7,y+2,18,y-2)
      }
      break
    case 'phone':
      poly(col,3,-10,13,-10,13,10,3,10)
      dot(6,-7,1.6,ink);dot(6,-3,1.6,ink);dot(10,-6,1,cream)
      line(cream,1.2,5,7,5,4,9,4,9,7);line(cream,1.2,7,5,7,7);line(cream,1.2,11,4,11,7)
      break
    case 'bottle':
      poly(col,-2,-5,8,-5,12,-2,17,-2,17,2,12,2,8,5,-2,5)
      box(1,-5,5,10,cream);box(15,-3,3,6,sky);break
    case 'pip':
      poly(cream,0,0,3,-4,8,-4,16,0,8,4,3,4)
      oval(6,0,5,3,ink);line(cream,1.1,3,-1,6,-2);break
    case 'melon':
      for(const [r,k] of [[9,'#4fb766'],[7.3,cream],[6,col]]){
        c.beginPath();c.arc(8,-3,r,0,Math.PI);c.closePath();fill(k)
      }
      for(const x of [5,8,11])dot(x,-1,.45,ink)
      break
    case 'ram':
      for(const s of [-1,1]){
        dot(8+5*s,-3,5,gold)
        dot(8+5*s,-2,2,ink)
      }
      oval(8,3,3.8,5,ink);oval(8,5,2.7,2,red);break
    case 'roar':
      for(const [t,pad] of [[ink,1.25],[col,0]]){
        line(t,3+2*pad,9,5,9,-10,11,-8,15,-5,16,-2,15,0)
        c.beginPath();c.ellipse(5,6,5.4+pad,3.7+pad,-.3,0,tau)
        c.fillStyle=t;c.fill()
      }
      line(cream,.86,8.5,-8,8.5,2)
      oval(4,5,2,.7,cream)
      break
    case 'duang':
      oval(4,0,6,6,col);oval(10,0,7,7,cream)
      for(let i=0;i<4;i++)oval(15,i*3.4-5,3,2.2,cream)
      oval(9,4,4,2.5,cream,.35);break
    case 'card':
      box(-2,-6,17,12,col);line(cream,1,0,4,13,4,13,-4);break
    case 'eggshell':case 'egg':
      if(kind==='eggshell')rod(gold,3,-3,0,13,0)
      oval(kind==='egg'?8:12,0,6,8,kind==='egg'?gold:cream)
      if(kind==='eggshell')line(ink,1.3,6,-2,11,1,12,-3,17,0)
      else dot(6,-3,1.8,cream)
      break
    case 'rake':
      rod(cream,3,-5,0,9,0);oval(13,0,5.5,8,col)
      line(cream,1,11,-6,11,6);line(cream,1,14,-6,14,6);line(ink,1,8,0,18,0);break
    case 'bamboo':
      rod(col,4,-4,0,19,0)
      for(let x=-2;x<20;x+=6)line(ink,1.5,x,-2,x,2)
      poly('#5fb73c',6,-2,9,-7,15,-6);break
    case 'horn':
      rod(red,3,2,5,4,1);poly(cream,0,-3,15,-8,15,8,0,3)
      oval(15,0,3,8,col);oval(15,0,1,4,ink);break
    case 'ladle':
      rod(gold,2,-4,-3,10,1);oval(12,1,6,5,gold);oval(12,-2,6,3,col);break
    case 'claw':
      dot(3,0,5,col)
      for(const s of [-1,1])poly(col,3,s*4,9,s*8,18,s*(2+4*(1-q)),10,s*3,7,s)
      break
    case 'comb':
      for(const s of [-1,1]){
        c.beginPath();c.moveTo(8,1)
        c.bezierCurveTo(8,-14,8+s*11,-2,8+s*12,5)
        c.quadraticCurveTo(8+s*6,4,8,1);fill('#dfc5b5')
        line(ink,1,8+s,0,8+s*4,-3,8+s*9,2)
      }
      break
    case 'drill':
      poly(red,-10,-6,0,-8,1,8,-10,6)
      line(gold,2,-5,-6,-5,6)
      for(const y of [-6,-2,2,6])line('#eaf6ff',3,2,y,10,y)
      line(col,2,12,-5,12,5)
      break
    case 'sword':
      poly(col,-7,-3,12,-3,21,0,12,3,-7,3)
      line(cream,1.8,-6,0,17,0)
      line(gold,4,-16,0,-7,0)
      line(gold,4,-6,-7,-6,7)
      break
    case 'silk':
      for(let i=0;i<8;i++)oval(7*Math.cos(i*tau/8),7*Math.sin(i*tau/8),6,4,red,i*tau/8)
      for(let i=0;i<5;i++)oval(4*Math.cos(i*tau/5),4*Math.sin(i*tau/5),4,3,col,i*tau/5)
      dot(0,0,3,gold)
      break
    case 'halberd':
      rod(red,2,-5,0,17,0)
      poly(col,8,0,9,-5,15,-8,12,-2,21,0,12,2,15,8,9,5);break
    case 'bow':
      line(cream,1,11,-10,-4+q*9,0,11,10)
      rod(col,2,11,-10,15,-6,12,0,15,6,11,10);dot(12,0,2,gold);break
    case 'talisman':
      box(-2,-5,18,10,col);line(red,1.8,1,0,4,-3,7,3,10,-3,13,1);break
    case 'scissors':
      for(const s of [-1,1]){
        const y=s*(6-5*q)
        poly(cream,1,-s*3,17,y,9,y+2*s)
        dot(0,-s*3.5,3,col)
      }
      dot(6,0,1.6,gold);break
    case 'hoop':
      poly(cream,0,-3,15,-3,11,7,4,7);line(ink,1,3,-3,9,6,11,-3,5,6)
      oval(8,-3,9,3,col);oval(8,-3,6,1.4,ink);break
    case 'glove':
      box(-3,-4,6,8,cream);oval(10,0,8,7,col);dot(6,5,3.5,col);line(cream,2,10,-4,14,-3);break
    case 'orbit':
      dot(8,0,6,col)
      for(const a of [-.7,.7])oval(8,0,11,3,null,a+q)
      dot(14,5,2,gold);break
    case 'pump':
      rod(cream,2,-4,0,10,0);rod(col,3,-4,-5,-4,5);box(6-q*4,-4,11,8,col)
      rod(cream,2,15-q*4,0,20-q*4,0);break
    case 'antenna':
      box(-1,-5,8,10,col);line(ink,1,1,-3,1,3)
      for(const y of [-7,7]){rod(cream,1,6,0,16,y);dot(16,y,2,red)}
      break
    case 'gramophone':
      box(-2,1,17,6,col);oval(6,1,9,2,ink);dot(6,1,1,red)
      poly(gold,4,0,6,-5,15,-10,15,0,10,-2,8,1);oval(15,-5,2,5,ink);break
    case 'buckle':
      box(-3,-4,19,8,ink);box(2,-7,14,14,col);box(5,-4,8,8,ink);line(cream,2,10,0,16,0);break
    case 'pan':
      rod(col,3,-4,-2,6,0);oval(11,1,8,5,'#455574');oval(11,-1,8,3,ink)
      line(cream,1,6,3,12,4);break
    case 'slate':
      box(-1,-3,17,10,ink);line(col,1,2,1,12,1);line(cream,1,2,4,8,4)
      rod(cream,3,-1,-4,15,-10+q*6)
      for(let i=0;i<3;i++)line(ink,2,i*5,-3-i*(1-q)*2,i*5+2,-5-i*(1-q)*2)
      break
    case 'clock':
      dot(8,0,9,col);dot(8,0,7,cream);line(ink,1.6,8,-4,8,0,8+6*Math.cos(tau*q),6*Math.sin(tau*q));break
    case 'keyboard':
      box(-3,-6,21,12,col)
      for(let i=0;i<5;i++)for(const y of [-3,0,3])box(-1+i*3.8,y-1,2,2,cream)
      break
    case 'rocket':
      poly(red,7,0,-2,-8,0,0,-2,8);oval(10,0,9,5,cream);dot(10,0,3,col);poly(red,15,-4,21,0,15,4);break
    case 'scoop':
      rod('#ba653b',3,-4,0,10,0);poly(col,6,-4,17,-7,19,6,6,4)
      for(let i=0;i<3;i++)oval(10+3*i,i-1,1,2,cream,.6)
      break
    case 'sickle':
      rod(col,3,-4,0,15,0);poly(cream,13,1,18,-2,13,-8,4,-9,10,-6);break
    case 'battery':
      box(1,-6,14,12,col);box(15,-3,3,6,cream);poly(gold,10,-5,4,1,8,1,6,5,13,-1,9,-1);break
    case 'skewer':
      rod(cream,1,-4,0,20,0)
      for(let i=0;i<3;i++){box(1+i*6,-4,5,8,i===1?gold:col);line(ink,1,2+6*i,0,4+6*i,-2)}
      break
    case 'teapot':
      dot(0,0,4,null);poly(col,9,0,19,-5,16,2,9,4);oval(7,0,7,6,col)
      rod(cream,2,4,-6,10,-6);dot(7,-8,1.5,gold);break
    case 'pear':
      rod('#ca7944',3,-4,0,13,0);oval(13,0,6,8,col);oval(12,-6,4,4,col)
      oval(16,-9,4,1.8,'#79b349',-.5);line(cream,1,9,0,10,3);break
    case 'whistle':
      poly(ink,2,-5,17,-5,17,0,5,4);dot(4,1,6,col);dot(4,1,3,ink);line(cream,1,10,-4,15,-4);break
    case 'net':
      rod(col,2,-4,0,6,0);poly(cream,6,-8,17,-5,17,5,6,8);oval(6,0,3,8,col)
      line(ink,1,6,-5,16,4,7,4,16,-4);break
    case 'shield':
      poly(col,0,-7,9,-10,17,-6,15,4,9,9,1,4);oval(8,-1,4,6,cream);break
    case 'mixer':
      box(-3,-7,21,14,'#56376a')
      for(let i=0;i<4;i++){line(cream,1,5*i,-5,5*i,5);box(5*i-2,i===3?3-q*9:i*3-4,4,3,col)}
      break
    case 'film':
      poly(ink,-2,-4,20,-5,15,4,-2,4)
      for(let i=0;i<4;i++)box(i*4,-2,3,4,col)
      line(cream,1,-1,4,15,4);break
    case 'bell':
      poly(col,-1,5,2,2,3,-4,8,-8,13,-4,14,2,17,5)
      dot(8,6,2,gold);dot(8,-8,2,cream);line(cream,1.6,5,1,6,-3);break
    case 'key':
      box(-1,-6,18,14,col);box(0,-7,16,12,cream);line(ink,1.5,12,-4,12,0,4,0);line(ink,1.5,7,-3,4,0,7,3);break
    case 'weight':
      dot(8,-6,4,col);dot(8,-6,2,ink);poly(col,0,7,3,-5,13,-5,16,7)
      line(ink,2,3,4,13,4);break
    case 'mirror':
      rod(gold,3,-5,0,6,0);oval(11,0,7,9,gold);oval(11,0,5,7,col)
      line(cream,2,9,1,12,-4);line(cream,1,11,4,14,-1);break
    case 'bulldozer':
      rod(ink,3,-4,-3,10,0);poly(col,4,-7,8,-7,11,0,20,4,5,6)
      line(ink,2,7,-3,8,3,13,3);break
    case 'barbell':
      rod(cream,3,-3,0,19,0)
      for(const x of [-2,13]){box(x,-8,5,16,col);line(ink,1.6,x+2,-7,x+2,7)}
      break
    case 'stamp':
      dot(2,0,5,col);box(6,-3,4,6,gold);box(10,-7,6,14,col);line(cream,1,14,-6,14,6);break
    case 'tuningFork':
      rod('#7055c7',3.5,-3,0,7,0)
      rod(gold,2.5,17,-4,9,-4,6,0,9,4,17,4)
      for(const y of [-4,4])box(16,y-1.7,3,3.4,col)
      dot(5,0,2.5,col);break
    case 'staffNote':
      for(const y of [-3,0,3])rod(y?col:cream,.95,y?1:-1,y,9,y)
      rod(gold,2.4,11,3,11,-7,16,-4)
      oval(8.5,3,4,3,col,-.32);break
    case 'beak':
      poly(col,-2,-6,19,0,-2,2);poly('#ff7130',-2,2,15,1,0,6);break
    case 'piston':
      box(-3,-5,8,10,ink);rod(cream,4,4,0,9+q*6,0);box(8+q*6,-6,5,12,col);break
    case 'feather':
      poly(col,0,0,4,-6,9,-2,8,-6,18,0,10,5,8,3,7,6)
      line(ink,1.5,-4,1,14,0);break
    case 'wave':case 'shout':
      for(let j=0;j<3;j++){
        c.beginPath();c.arc(1,0,4+5*j,-.68,.68);stroke(ink,4);stroke(j===1?cream:col,2)
      }
      if(kind==='shout')line(red,2,2,-3,2,3)
      break
    case 'note':
      rod(col,2,6,4,6,-7,15,-5,15,5);oval(3,4,4,3,col);oval(12,5,4,3,col);break
    case 'static':case 'pulse':
      for(let i=0;i<2;i++){
        const dy=i*5-2,h=7
        if(kind==='pulse')rod(i?cream:col,2,0,dy,4,dy,8,dy-h,10,dy+h,13,dy,18,dy)
        else rod(i?cream:col,2,0,dy,6,dy-h,10,dy+h,16,dy)
      }
      break
    case 'droplet':
      poly(col,0,0,10,-6,16,-3,17,1,14,5,9,6);line(cream,1.5,9,-3,13,-2);break
    case 'petal':
      for(let i=0;i<5;i++){const a=tau*i/5;oval(8+4*Math.cos(a),4*Math.sin(a),5,3,col,a)}
      dot(8,0,2,gold);break
    case 'hand':case 'arrow':
      rod(kind==='hand'?ink:cream,2,0,0,16,0);poly(col,12,-5,20,0,12,5)
      if(kind==='arrow')poly(red,-2,-4,6,0,-2,4,0,0)
      break
    case 'vinyl':
      dot(8,0,10,col);dot(8,0,8.7,'#171324');dot(8,0,4,col);dot(8,0,1,cream)
      line(cream,1.5,3,-5,5,-6);line(gold,1.5,13,5,11,6);break
    case 'friedEgg':
      oval(8,0,11,7,cream,-.17);oval(8,-1,5,4,'#ff9d00');dot(6,-2,1,cream);break
    case 'roman':
      rod(gold,2,0,-6,6,6);rod(gold,2,0,6,6,-6)
      for(const x of [11,16]){rod(gold,2,x,-6,x,6);for(const y of [-6,6])line(gold,2,x-2,y,x+2,y)}
      break
    case 'comet':
      poly(col,-5,-4,13,-4,13,4,-5,4,3,0);dot(12,0,6,cream);break
    case 'grain':
      for(const s of [-1,1])oval(5,s*4,5,2.7,col,s*.4)
      oval(13,0,6,3,cream);break
    case 'bolt':
      poly(col,-3,1,10,-8,9,-2,20,-4,5,8,7,2);break
    case 'penalty':
      box(3,-8,10,16,red);line(cream,2,8,-5,8,1);dot(8,4,1,cream);break
    case 'rim':
      oval(8,0,10,6,col);oval(8,0,7,3,ink);break
    case 'shell':
      poly(cream,1,-6,7,-1,10,-6,13,-2,17,-5,14,5,8,7,2,4);break
    case 'star':
      poly(gold,-1,-3,5,-3,8,-9,11,-3,17,-3,12,1,14,8,8,4,2,8,4,1)
      spoke(5,3,cream,1);break
    case 'brick':
      box(0,-5,16,10,'#ce5946');box(0,-5,16,3,col);break
    case 'paper':
      box(1,-8,14,16,cream);line(col,2,4,-4,12,4);line(col,2,4,4,12,-4);break
  }
}

// 图鉴使用 64×64 的透明画布。保持钟面、球和键盘等图案正向。
const upright=new Set(['ram','basketball','streetball','hoop','orbit','pump','keyboard','card','bell','clock',
  'gramophone','antenna','shield','weight','key','teapot','slate','buckle','mixer','bulldozer','pan'])
const emblems={eggshell:'shell',rake:'knuckle',
  halberd:'knuckle',scissors:'star',pump:'basketball',buckle:'knuckle',keyboard:'bubble',
  sickle:'scratch',pear:'knuckle',film:'scratch',weight:'crest',piston:'knuckle',feather:'crest'}
export function drawWeaponIcon(c,{shape,color,shot,id}){
  if(shape==='bamboo')return taiji(c,32,32,22,0,color)
  c.save()
  c.translate(32,32)
  if(!upright.has(shape))c.rotate(-.48)
  c.scale(2,2)
  c.translate(-8,0)
  c.lineCap='round'
  c.lineJoin='round'
  icon(c,id>=9?shot||emblems[shape]||shape:shape,color,.48)
  c.strokeStyle=cream
  c.lineWidth=1.5
  if(['mirror','hoop'].includes(shape)){
    c.beginPath()
    c.ellipse(8,0,12,8,shape==='mirror'?.7:-.6,0,tau)
    c.stroke()
  }else if(['pump','piston','film','pear','halberd','sickle'].includes(shape)){
    c.beginPath()
    if(shape==='halberd'||shape==='film'){
      c.moveTo(-2,-10);c.lineTo(18,10);c.moveTo(-2,10);c.lineTo(18,-10)
    }else if(shape==='sickle'||shape==='pear'){
      c.arc(8,0,11,-1.6,1.6)
    }else for(const y of [-5,0,5]){
      c.moveTo(-6,y);c.lineTo(4,y)
    }
    c.stroke()
  }
  c.restore()
}

const lift=new Set(['phone','egg','melon','droplet','petal','talisman','streetball','vinyl','drumstick','grain','skewer','rim','shell','bell','star','brick','paper'])
const spin=new Set(['phone','basketball','streetball','melon','talisman','orbit','vinyl','drumstick','skewer','shell','bell','star','brick','paper'])
const sweep={card:-.4,eggshell:-1.25,rake:.84,comb:.76,halberd:-1,
  glove:.72,keyboard:-1.18,sickle:-.8,pear:-1.3,film:.84,weight:-1.38,barbell:-.69,feather:.25}
const flick={pan:.73,scoop:.55,bulldozer:.52,ladle:.44,stamp:-1.05,mic:.41,slate:-.45,
  scepter:-.95,bottle:.38,melon:-.86,silk:-.64,hoop:.32,teapot:-.13,net:-.83,bell:-.54}
function paintIcon(c,x,y,k,sign,angle,shape,col,q){
  c.save()
  c.translate(x,y);c.scale(sign*k,k);c.rotate(angle)
  icon(c,shape,col,q)
  c.restore()
}

// 立牌和棋盘共用字幕、声纹和跟读时序。坐标为当前画面上的发声点。
export function dubWord(c,p,text,size,color,tilt=0){
  c.save()
  c.translate(p.x,p.y);c.rotate(tilt)
  c.textAlign='center';c.textBaseline='middle'
  c.font='1000 '+size+'px "Microsoft YaHei",sans-serif'
  c.lineJoin='round';c.lineWidth=size*.18;c.strokeStyle='#121333'
  c.strokeText(text,0,0)
  c.fillStyle=color;c.fillText(text,0,0)
  c.restore()
}
// 从 330×432 原稿裁取袖口和拳头。袖口留在肩下，金色拳风追随拳面。
export function stuntPunch(c,image,a,b,q,r,z,hit,flat=false,star=1,animated=false){
  if(!a||!b||!z)return
  const {load,reach,mane}=stuntPose(q,r,hit)
  if(flat&&mane&&image?.naturalWidth){
    // 2D 卡面仅叠绘鬃毛尖，眼睛、嘴和护身拳保留在原位。
    for(const side of [-1,1]){
      c.save()
      c.translate(a.x+.192*z,a.y-.118*z)
      c.scale(z/432,z/432)
      c.translate(side*89,-64)
      c.rotate(-side*.24*mane)
      c.beginPath()
      c.moveTo(0,0);c.lineTo(side*55,8);c.lineTo(side*79,-4)
      c.lineTo(side*55,-77);c.lineTo(side*11,-52);c.closePath();c.clip()
      c.drawImage(image,-165-side*89,-152,330,432)
      c.restore()
    }
  }
  if(!load&&!reach)return
  const dir=b.x<a.x?-1:1
  const x=a.x+(b.x-a.x)*reach-dir*z*.071*load
  const y=a.y+(b.y-a.y)*reach+z*.04*load
  const size=z*(1+.67*reach-.04*load)
  c.save()
  c.globalAlpha*=clamp((load+reach)*5)
  c.lineCap='round'
  const angle=Math.atan2(b.y-a.y,b.x-a.x)
  const span=Math.hypot(b.x-a.x,b.y-a.y)*reach
  c.translate(a.x,a.y);c.rotate(angle)
  // 短袖口盖住原画的静止拳面，收拳时拳风随距离收短。
  if(!animated)for(const [color,width] of [['#130c1d',.161],['#43243a',.138],['#201626',.112]]){
    c.beginPath();c.moveTo(-z*.016,0);c.lineTo(z*.055*reach,0)
    c.strokeStyle=color;c.lineWidth=width*z;c.stroke()
  }
  if(reach>0){
    dragonWake(c,star,span,0,Math.min(span,z*.52),0,q+r)
    const wind=(1-.56*clamp(r*2.5))*clamp(reach*4)
    for(let i=-1;i<=1;i++){
      const tail=span*(i?.84:1)
      const y0=i*z*.066,w=z*(i?.023:.057)*wind
      c.fillStyle=star===3?'#00af99':star===2?'#ed3225':i?'#ffae11':'#ff8315'
      c.beginPath();c.moveTo(span,y0-w)
      c.lineTo(span-tail,y0);c.lineTo(span,y0+w);c.fill()
      c.fillStyle='#fff59c'
      c.beginPath();c.moveTo(span,y0-w*.55)
      c.lineTo(span-tail*.88,y0);c.lineTo(span,y0+w*.55);c.fill()
    }
    c.beginPath();c.ellipse(.035*z,0,.038*z,.068*z,0,0,tau)
    c.lineWidth=.014*z;c.strokeStyle='#f6aa19';c.stroke()
    if(hit&&q===1&&r<.34){
      c.save();c.translate(span+z*.09,0)
      c.scale(z*(1-r/.34),z*(1-r/.34))
      c.fillStyle='#ffba18';c.strokeStyle='#fff4ad';c.lineWidth=.013
      c.beginPath()
      for(let i=0;i<20;i++){
        const u=i*Math.PI/10,len=i%2?.086:i%4?.165:.235
        c.lineTo(Math.cos(u)*len,Math.sin(u)*len)
      }
      c.closePath();c.fill();c.stroke();c.restore()
    }
  }
  if(animated){c.restore();return}
  c.rotate(-angle)
  c.translate(x-a.x,y-a.y)
  c.scale(size/432,size/432)
  c.rotate(dir*(.22*load-.24*reach))
  c.translate(-82,-267)
  c.beginPath()
  c.moveTo(48,264);c.bezierCurveTo(51,237,93,226,113,252)
  c.bezierCurveTo(130,273,97,298,74,300)
  c.bezierCurveTo(55,299,45,283,48,264);c.clip()
  if(star>1&&image?.naturalWidth)dragonKnuckle(c,image,star,48,234,71,66)
  else if(image?.naturalWidth)c.drawImage(image,0,0,330,432)
  else{
    c.fillStyle='#ffd35a';c.fill()
    c.fillStyle='#fff2dd';c.beginPath();c.ellipse(82,267,31,25,-.36,0,tau);c.fill()
  }
  c.restore()
}

export function duang(c,p,q,size,punch=false){
  if(!p||q<0||q>=1)return
  c.save()
  c.globalAlpha*=clamp((1-q)*4)
  if(punch){
    const pop=1+.31*Math.sin(14*q)*Math.exp(-3*q)
    c.translate(p.x,p.y-size*q*.66)
    c.rotate(-.14+.07*Math.sin(q*12))
    c.scale(pop,1+.27*Math.sin(17*q)*Math.exp(-3*q))
    c.textAlign='center';c.textBaseline='middle';c.lineJoin='round'
    c.font='italic 1000 '+size+'px Arial,sans-serif'
    c.lineWidth=size*.18;c.strokeStyle='#31142a'
    c.strokeText('DUANG!',0,size*.105)
    c.fillStyle='#d34b08';c.fillText('DUANG!',0,size*.105)
    c.lineWidth=size*.09;c.strokeText('DUANG!',0,0)
    c.fillStyle='#ffdb34';c.fillText('DUANG!',0,0)
    c.restore()
    return
  }
  const spring=1+.26*Math.sin(q*14)*Math.exp(-3*q)
  dubWord(c,{x:p.x,y:p.y-size*q*.82},'DUANG!',size*spring,'#ffce29',-.16+.08*Math.sin(12*q))
  c.restore()
}
export function dubWave(c,a,b,q,size,color){
  const x=a.x+(b.x-a.x)*q,y=a.y+(b.y-a.y)*q
  const d=Math.hypot(x-a.x,y-a.y)
  c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(y-a.y,x-a.x))
  c.lineCap='round'
  c.beginPath()
  for(let i=0;i<23;i++){
    const w=i/22,px=d*w
    const h=size*(.025+.22*Math.sin(13*w-q*10)**2)*Math.sin(Math.PI*w)
    c.moveTo(px,-h);c.lineTo(px,h)
  }
  c.strokeStyle=color;c.lineWidth=size*.073;c.stroke()
  c.restore()
  return {x,y}
}
import {melonBurst} from './melon-shot.mjs'
export function puff(c,p,q,size,side,star=1){
  if(q<=0||q>=.68)return
  if(q>=1/3){
    const u=clamp((q-1/3)/.34)
    c.save()
    c.globalAlpha*=clamp((1-u)*3)
    melonBurst(c,star,p.x+side*.19*size,p.y,size*.154,u)
    dubWord(c,{x:p.x+side*(.39+.11*u)*size,y:p.y-(.19+.08*u)*size},'噗！',size*.15,'#f7ff91',-.15)
    c.restore()
    return
  }
  const charge=clamp(q/.17)*(1-clamp((q-.28)/(1/3-.28)))
  c.save()
  c.translate(p.x,p.y)
  c.scale(size,size)
  c.globalAlpha*=clamp(q/.09)
  const oval=(x,y,w,h,color)=>{
    c.fillStyle=color
    c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill()
  }
  oval(0,-.005,.084,.027,'#c7eb50')
  for(const k of [-1,1]){
    const x=k*(.072+.035*charge)
    oval(x,.013,.061*charge,.049*charge,'#38741c')
    oval(x,.009,.058*charge,.046*charge,'#a7d637')
    oval(x,.002,.05*charge,.036*charge,'#c7eb50')
    oval(x-.012,-.013,.016*charge,.007*charge,'#f8ffa0')
  }
  oval(0,0,.025-.009*charge,.016+.009*charge,ink)
  c.restore()
}

// 命中帧之后才接手飞行中的那颗籽。短暂停在接触处，再向来路翻落。
export function pipBounce(c,b,r,size,side,star=1){
  if(!b||r<0||r>=1)return
  c.save()
  c.translate(b.x,b.y)
  c.scale(size*side,size)
  c.globalAlpha*=clamp((1-r)*3)
  const u=Math.sqrt(r)
  melonBurst(c,star,0,0,.26,u)
  for(const [dx,dy] of [[-.34,-.25],[-.17,-.33],[.13,-.26],[.25,-.09],[-.25,.04]]){
    c.save()
    c.translate(dx*u,dy*u+.38*r*r)
    c.rotate(Math.atan2(dy+.58*r,dx))
    const k=.014*(1-r)
    c.fillStyle='#ff334b';c.strokeStyle='#fff1bc';c.lineWidth=.006
    c.beginPath();c.ellipse(0,0,k*2.3,k,0,0,tau);c.fill();c.stroke()
    c.restore()
  }
  const v=clamp((r-.1)/.9),k=.01*(1-.5*v)
  c.translate(-.45*v,.42*v*v-.14*Math.sin(Math.PI*v))
  c.rotate(-5*v)
  paintIcon(c,-8*k,0,k,1,0,'pip',ink,v)
  c.restore()
}

import {bottleEcho} from './bottle-stage.mjs'
export function followVoice(c,a,b,q,rest,z,miss,top,star=1){
  if(q<1/3||!(z>0))return
  const dir=b.x<a.x?-1:1,blue=star===2?'#50ffcc':star===3?'#fd7df4':'#54eaff',gold='#ffdc49'
  c.save()
  c.lineCap='round'
  if(rest===0){
    const u=clamp((q*3-1)/2),peak=Math.sin(Math.PI*u)
    const tip={x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u}
    // 声纹从话筒送出，字沿上弧越过两张脸。
    c.shadowColor='#168bff';c.shadowBlur=z*.042
    dubWave(c,a,b,u,z*.32,blue)
    bottleEcho(c,star,tip.x,tip.y,z*.245*peak,q)
    c.translate(tip.x,tip.y)
    c.save();c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
    for(let i=0;i<3;i++){
      c.beginPath()
      c.arc(-z*(.075+i*.083),0,z*(.075+i*.044)*(.65+.45*peak),-.99,.99)
      c.lineWidth=z*(.022-i*.004);c.strokeStyle=i===0?'white':blue;c.stroke()
    }
    c.restore()
    dubWord(c,{x:dir*z*(.41-.57*u),y:-z*(.34+.19*peak)},'啊！',z*(.18+.09*peak),blue,-.13)
  }else if(!miss){
    const hit=clamp(rest/.46)
    if(hit<1){
      c.save();c.globalAlpha*=1-hit;c.translate(b.x,b.y)
      for(let i=0;i<10;i++){
        c.rotate(tau/10)
        c.fillStyle=i%2?blue:'#fff'
        c.fillRect(z*(.06+.24*hit),0,z*(i%2?.105:.06),z*.022)
      }
      c.restore()
    }
    if(rest>=replyDelay){
      const u=(rest-replyDelay)/(1-replyDelay),pop=Math.sin(Math.PI*u)
      c.globalAlpha*=clamp((1-u)*4)
      const point={x:top.x-dir*z*.32,y:Math.max(z*.16,top.y-z*(.025+.085*pop))}
      c.shadowColor='#ff8724';c.shadowBlur=z*.034
      bottleEcho(c,star,point.x,point.y,z*.31*pop,rest)
      dubWord(c,point,'啊！',z*(.208+.075*pop),gold,.14)
      for(const side of [-1,1]){
        c.save();c.translate(point.x,point.y);c.scale(side,1)
        for(let i=0;i<2;i++){
          c.beginPath();c.arc(z*.19,0,z*(.096+.055*i+.05*u),-.85,.85)
          c.lineWidth=z*.018;c.strokeStyle=i?gold:'#fff';c.stroke()
        }
        c.restore()
      }
    }
  }
  c.restore()
}

export function taiji(c,x,y,r,angle,rim,black='#100e1c'){
  if(r<=0)return
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(r,r)
  const white='#fff'
  const disk=(y,r,color)=>{
    c.beginPath();c.arc(0,y,r,0,tau);c.fillStyle=color;c.fill()
  }
  disk(0,1.1,black)
  c.strokeStyle=rim;c.lineWidth=.075;c.stroke()
  disk(0,1,white)
  c.beginPath();c.arc(0,0,1,-Math.PI/2,Math.PI/2);c.fillStyle=black;c.fill()
  disk(-.5,.5,black);disk(.5,.5,white)
  disk(-.5,.146,white);disk(.5,.146,black)
  c.restore()
}

export function ramFlare(c,nozzles,impact,dir,q,r,z,miss){
  const {jet}=rocketRam(q,r,miss)
  if(jet>0)for(const [i,nozzle] of nozzles.entries()){
    c.save()
    c.translate(nozzle.x,nozzle.y)
    c.scale(-dir*z,z)
    c.rotate(.16+i*.09)
    const length=jet*(.37+.43*Math.min(1,Math.max(0,(q-.55)/.36))+.055*Math.sin(q*36+i*5))
    for(const [w,l,tint] of [[.076,1,'#147aff'],[.048,.82,'#36ebff'],[.024,.54,'#fff']]){
      c.fillStyle=tint
      c.beginPath()
      c.moveTo(0,-w*jet)
      c.quadraticCurveTo(-.045*jet,0,0,w*jet)
      c.quadraticCurveTo(.13*jet,1.14*w*jet,length*l,0)
      c.quadraticCurveTo(.13*jet,-1.14*w*jet,0,-w*jet)
      c.closePath()
      c.fill()
    }
    c.restore()
  }
  if(miss||!impact||q<1||r>=.8)return
  c.save()
  c.translate(impact.x,impact.y)
  c.scale(z,z)
  const t=r/.8,radius=.105+.53*Math.sqrt(t)
  // 金环从接触点炸开，尖芒先于圆环消退。
  if(t<.62){
    c.save()
    c.globalAlpha=(1-t/.62)**1.4
    for(let i=0;i<14;i++){
      c.rotate(tau/14)
      const distance=.045+.44*t
      c.fillStyle=i%2?'#ffb423':'#fff7bf'
      c.beginPath()
      c.moveTo(distance,-.035)
      c.lineTo(distance+(i%3?.18:.34)*(1-t),0)
      c.lineTo(distance,.035)
      c.fill()
    }
    c.restore()
  }
  c.globalAlpha=(1-t)**1.5
  c.beginPath()
  c.ellipse(0,0,radius*.62,radius,0,0,tau)
  for(const [width,color] of [[.06,'#f89313'],[.032,'#ffdf52'],[.011,'#fffbd4']]){
    c.lineWidth=width*(1-t)
    c.strokeStyle=color
    c.stroke()
  }
  c.restore()
}

export function mechBurst(c,a,b,q,rest,z,miss){
  if(!a||!b)return
  const {load,reach}=mechCombo(q,rest)
  c.save()
  c.strokeStyle='#58f5ff'
  c.lineWidth=.016*z
  c.globalAlpha*=load
  c.beginPath();c.arc(a.x,a.y,z*(.05+.04*load),0,tau);c.stroke()
  if(!miss){
    const wave=q>=1?clamp(rest/.46):0
    c.globalAlpha*=clamp((Math.max(...reach)-.65)/.35)*(1-wave)
    c.translate(b.x,b.y)
    c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
    for(const s of [-1,1]){
      c.strokeStyle=s<0?'#f2ffff':'#05baff'
      c.lineWidth=z*(s<0?.015:.029)
      c.beginPath()
      c.arc(0,0,z*(.105+s*.023+.45*wave),-.99+s*.17,.99+s*.17)
      c.stroke()
    }
  }
  c.restore()
}

// 出手和命中之间的光迹，试招、实战与平面回放共用同一条时间轴。
// 双腕先沿胸前的圆弧相向收拢，前掌送出时太极图跟到掌缘才离手。
export function palmPose(q,rest,side){
  const ease=t=>{const u=clamp(t);return u*u*(3-2*u)}
  const hold=ease(q/.19)*(1-ease((rest-.14)/.77))
  const push=ease((q-.32)/.22)*(1-ease(rest/.68))
  const angle=2.45*ease(q/.4)-1.18
  const hands=[[-98/420,247/420],[105/420,192/420]].map(([x,y],i)=>{
    const s=i?1:-1,front=s===side
    const cx=s*(.118+.08*Math.cos(angle)),cy=.475+s*.106*Math.sin(angle)
    return {x:x+(cx-x)*hold+((front?.356:.15)*s-cx)*push,
      y:y+(cy-y)*hold+((front?.494:.408)-cy)*push,
      reach:front?.86*push:0,open:front?push:0}
  })
  return {hands,lean:side*(.17*push-.046*hold),sink:.077*hold-.064*push}
}

export function strike(c,w,a,b,q,rest,z,miss){
  if(w.shape==='bamboo'&&a&&b){
    const u=clamp((q-.53)/.47),f=u*u*(3-2*u),turn=b.x<a.x?-1:1
    const k=clamp((q-.32)/.21),push=k*k*(3-2*k)
    const start=a.x+turn*Math.min(z*.435,Math.abs(b.x-a.x)*.48)*push
    const x=start+(b.x-start)*f,y=a.y+(b.y-a.y)*f-z*.045*Math.sin(Math.PI*f)
    const r=z*(.125*clamp(q/.32)+.043*f+.115*clamp(rest/.34))
    c.save()
    const alpha=c.globalAlpha
    if(u>0&&u<1){
      c.globalAlpha=alpha*.81*Math.sin(Math.PI*u)
      for(const s of [-1,1]){
        c.beginPath();c.moveTo(x,y+s*r)
        c.quadraticCurveTo(x+(start-x)*.39,y+s*r*1.27,start,a.y+s*r*.38)
        c.strokeStyle=w.color;c.lineWidth=z*.023;c.stroke()
      }
    }
    if(!miss&&q===1&&rest<.73){
      const wave=rest/.73
      c.globalAlpha=alpha*(1-wave)**2
      c.beginPath();c.arc(x,y,z*(.22+.37*wave),0,tau)
      c.strokeStyle=w.color;c.lineWidth=z*(.048-.033*wave);c.stroke()
      c.strokeStyle='#efffff';c.lineWidth=z*.012;c.stroke()
    }
    c.globalAlpha=alpha*clamp(1-rest*1.85)*(miss?1-f:1)
    taiji(c,x,y,r,turn*tau*(q+rest*.36),w.color)
    c.restore()
    return
  }
  if(['drill','comb','claw','eggshell','rake'].includes(w.shape)||!a||!b||q<.45||rest>.66)return
  const k=w.shape,t=clamp((q-.45)/.55),f=t*t*(3-2*t)
  const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f
  const sweep=sweepHeight[k]||0
  const bend=sweep*z*Math.sin(Math.PI*f)
  const pair=k==='halberd'||k==='scissors'
  const cut=k==='film'||k==='sickle'||k==='scissors'
  c.save()
  c.globalAlpha*=clamp(1-rest*1.55)*(miss?1-f:1)
  c.lineCap='round'
  c.strokeStyle=w.color
  for(let i=-1;i<=1;i++){
    const d=i*z*(k==='sickle'?.078:.042)
    if(k==='beak'||k==='feather')continue
    if(cut){
      const offset=k==='scissors'?i*.17*z:d
      c.beginPath()
      c.moveTo(x-.14*z,y+offset+.15*z)
      c.quadraticCurveTo(x+.09*z,y+offset+.03*z,x+.16*z,y+offset-.17*z)
      c.lineWidth=z*(i?.018:.043)*f
      c.stroke()
      continue
    }
    c.beginPath()
    c.moveTo(a.x,a.y+d)
    c.quadraticCurveTo((x+a.x)/2,(y+a.y)/2+2*bend+(pair?d*5:d),x,y+bend+(pair?0:d))
    c.lineWidth=z*(i?.019:.041)*f
    c.stroke()
    if(!i){c.strokeStyle=cream;c.lineWidth=z*.015*f;c.stroke();c.strokeStyle=w.color}
  }
  c.translate(x,y+bend)
  c.scale(z,z)
  if(k==='beak'||k==='feather'){
    c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
    c.beginPath();c.moveTo(-.22,-.065);c.lineTo(.073,0);c.lineTo(-.22,.065)
    c.fillStyle=cream;c.fill();c.lineWidth=.018;c.stroke()
  }else if(k==='keyboard'){
    c.rotate((1-f)*.55-.12)
    c.scale(.018*f,.018*f)
    c.translate(-8,0)
    icon(c,'bubble',w.color,f)
  }else if(k==='weight'||k==='teapot'){
    for(let i=1;i<=3;i++){
      c.beginPath();c.ellipse(0,0,.072*i,k==='weight'?.033*i:.09*i,2*q,0,tau)
      c.lineWidth=.014;c.stroke()
    }
  }else{
    const n=k==='scissors'?4:k==='beak'?3:6
    c.rotate(q*2)
    c.fillStyle=cream;c.lineWidth=.02;c.beginPath()
    for(let j=0;j<n*2;j++){
      const r=(j%2?.041:.16)*f,angle=j*Math.PI/n
      c.lineTo(r*Math.cos(angle),r*Math.sin(angle))
    }
    c.closePath();c.fill();c.stroke()
  }
  c.restore()
}
const sweepHeight={glove:.17,comb:.12,eggshell:-.12,weight:.18,pear:-.13,barbell:-.1,feather:.08}

// Work in sheath coordinates. The guard moves first, with the hidden blade clipped at the mouth.
export function flyingSword(c,mouth,center,target,q,rest,z,miss,fingers){
  if(!mouth||!center||!target||!z||rest>=1)return
  const axis=Math.atan2(mouth.y-center.y,mouth.x-center.x),cos=Math.cos(axis),sin=Math.sin(axis)
  const dx=(target.x-mouth.x)/z,dy=(target.y-mouth.y)/z-(miss?.68:0)
  const tx=dx*cos+dy*sin,ty=dy*cos-dx*sin
  const blade=.37,aim=Math.atan2(ty+.4,tx+.1)
  const ease=t=>{t=clamp(t);return t*t*(3-2*t)}
  function pose(t){
    if(t<.24)return [.54*ease(t/.24)-.15,0,-Math.PI]
    if(t<.34){
      const u=ease((t-.24)/.1)
      return [.39-.17*u,-.39*u,-Math.PI+u*Math.PI/2]
    }
    if(t<.79){
      const a=tau*(t-.34)/.45
      return [-.4+.62*Math.cos(a),-.39-.55*Math.sin(a),-Math.PI/2-a]
    }
    const u=ease((t-.79)/.09),v=clamp((t-.88)/.12)**1.4
    const turn=Math.atan2(Math.sin(aim+Math.PI/2),Math.cos(aim+Math.PI/2))
    return [(.22-.32*u)*(1-v)+(tx-blade*Math.cos(aim))*v,
      -.39*(1-v)+(ty-blade*Math.sin(aim))*v,-Math.PI/2+turn*u]
  }
  // 收招按同一条时间轴倒查，重播或跳帧时也能准确入鞘。
  function recall(r){
    if(r>=.76)return pose(1-r)
    const [x,y]=pose(1),u=ease(r/.76),arc=4*u*(1-u)
    const turn=aim>0?Math.PI:-Math.PI
    return [x+(.39-x)*u+.24*arc,y*(1-u)-.34*arc,aim+(turn-aim)*ease(u*1.4)]
  }
  c.save()
  c.translate(mouth.x,mouth.y);c.rotate(axis);c.scale(z,z)
  function glint(x,y,size,angle){
    if(size<=0)return
    c.save();c.translate(x,y);c.rotate(angle)
    for(const [color,width,length] of [['#26e4ffe0',.24,1],['white',.09,.86]]){
      c.fillStyle=color
      c.beginPath()
      for(let i=0;i<4;i++){
        c.lineTo(size*length,0);c.lineTo(size*width,size*width)
        c.rotate(Math.PI/2)
      }
      c.closePath();c.fill()
    }
    c.restore()
  }
  const fx=fingers?(fingers.x-mouth.x)/z:-.39,fy=fingers?(fingers.y-mouth.y)/z:-.59
  const light=ease(q/.16)*(1-ease(rest/.45))
  glint(fingers?fx*cos+fy*sin:fx,fingers?fy*cos-fx*sin:fy,
    (.058+.046*ease((q-.78)/.1))*light,q*1.5)
  if(!miss&&q===1)glint(tx,ty,.41*(1-ease(rest/.42)),.68)
  c.lineJoin='round';c.lineCap='round'
  if(q<.24||rest>=.76){
    c.beginPath();c.rect(0,-.12,.7,.24);c.clip()
  }else{
    c.beginPath()
    for(let i=0;i<=24;i++){
      const lag=1-i/24
      const [x,y]=rest?recall(Math.max(0,rest-.16*lag)):pose(Math.max(.24,q-.136*lag))
      if(i)c.lineTo(x,y)
      else c.moveTo(x,y)
    }
    c.strokeStyle='#32dfff80';c.lineWidth=.065;c.stroke()
    c.strokeStyle='#eaffff';c.lineWidth=.013;c.stroke()
  }
  const [x,y,a]=rest?recall(rest):pose(q)
  c.translate(x,y);c.rotate(a)
  function polygon(fill,...pts){
    c.beginPath();c.moveTo(pts[0],pts[1])
    for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
    c.closePath();c.fillStyle=fill;c.fill();c.strokeStyle='#10233d';c.lineWidth=.011;c.stroke()
  }
  polygon('#126374',-.144,-.016,0,-.016,0,.016,-.144,.016)
  polygon(gold,-.15,0,-.128,-.029,-.104,0,-.128,.029)
  polygon('#77edff',0,-.032,.29,-.023,blade,0,.29,.023,0,.032)
  c.fillStyle='white';c.beginPath();c.moveTo(0,-.025);c.lineTo(.35,0);c.lineTo(0,.005);c.fill()
  polygon(gold,-.022,-.063,.034,-.077,.004,0,.034,.077,-.022,.063,-.036,0)
  c.restore()
}

export function peonyDance(c,crown,cuff,face,q,rest,z,miss){
  if(!crown||!cuff||!face||!z)return
  c.save()
  const dir=face.x<cuff.x?-1:1
  if(q<.32){
    c.save()
    const r=z*.14*Math.sin(Math.PI*q/.32)
    c.beginPath()
    for(let i=0;i<16;i++){
      const a=tau*i/16,d=i%2?r*.19:r
      c.lineTo(crown.x+d*Math.cos(a),crown.y+d*Math.sin(a))
    }
    c.fillStyle='#fffbd4';c.shadowColor='#ffab00';c.shadowBlur=r;c.fill()
    c.strokeStyle=gold;c.lineWidth=.012*z;c.stroke()
    c.restore()
  }
  if(q>.2&&q<.52){
    const u=(q-.2)/.32
    c.save()
    c.globalAlpha*=Math.sin(Math.PI*u)
    c.beginPath()
    for(let i=0;i<=24;i++){
      const angle=tau*(u+i/40)
      c.lineTo(crown.x+dir*z*.51*Math.cos(angle),crown.y+z*(.47+.105*Math.sin(angle)-i*.005))
    }
    c.strokeStyle='#bd123c';c.lineWidth=z*.036;c.stroke()
    c.strokeStyle=gold;c.lineWidth=z*.011;c.stroke()
    c.restore()
  }
  if(q>=.52){
    const t=q>=1?1:clamp((q-.56)/.44)
    const past=miss?rest:0
    const x=cuff.x+(face.x-cuff.x)*t+dir*z*past*1.4
    const y=cuff.y+(face.y-cuff.y)*t-z*(.29*Math.sin(Math.PI*t)+(miss?.47*t-.18*past:0))
    c.translate(x,y);c.scale(z,z)
    if(t<1||rest<.44){
      c.save()
      c.globalAlpha*=1-clamp(rest/.44)
      const r=.06+.088*clamp((q-.56)/.15)+(miss?0:rest*.42)
      c.rotate(dir*(t+past)*tau*1.35)
      for(let j=0;j<3;j++)for(let i=0;i<9-j*2;i++){
        const a=i*tau/(9-2*j)+j*.39,d=r*(.62-j*.21)
        c.beginPath();c.ellipse(d*Math.cos(a),d*Math.sin(a),r*(.41-j*.06),r*.22,a+.33,0,tau)
        c.fillStyle=['#c30032','#fa2443','#ff8191'][j];c.fill()
        c.lineWidth=.009;c.strokeStyle='#ffdb71';c.stroke()
      }
      c.beginPath();c.arc(0,0,r*.16,0,tau);c.fillStyle='#ffef8e';c.fill()
      c.restore()
    }
    if(rest>0&&!miss){
      c.globalAlpha*=clamp((1-rest)*2)
      for(let i=0;i<32;i++){
        const a=i*2.4,r=(.16+.47*Math.sqrt(rest))*(.52+(i%5)*.12)
        const px=Math.cos(a)*r,py=Math.sin(a)*r+.47*rest*rest
        c.beginPath()
        if(i<12){
          c.ellipse(px,py,.052,.023,a+rest*6,0,tau)
          c.fillStyle=i%2?'#ff335b':'#ff92aa';c.fill()
          c.strokeStyle=gold;c.lineWidth=.006;c.stroke()
        }else{
          c.arc(px,py,.008+.009*Math.sin(i+rest*7)**2,0,tau);c.fillStyle='#ffe57b';c.fill()
        }
      }
    }
  }
  c.restore()
}

import {springPose,springWater} from './spring-water.mjs'
import {pluckPrint,pluckStar} from './pluck-star.mjs'
import {starPose,orbitBody} from './orbit-shot.mjs'
import {cometPose,cometPrint} from './attack-art.mjs'
import {streetBody,chestPass} from './street-pass.mjs'
import {spicyPose,spicyFire} from './spicy-shot.mjs'

export function drawAttacks(c,paths,points,t,still=false){
  for(const p of paths){
    if(!still&&(t<p.start||t>p.finish))continue
    const a=points[p.from],b=points[p.to]
    if(!a||!b||a===b||!p.weapon)continue
    const {shape,shot,color,melee}=p.weapon
    const z=a.printSize||Math.min(a.w,a.h),sign=Math.sign(b.x-a.x)||(p.side?-1:1)
    // 一格的中侧是手，靠下是状态条。纵向出手略偏出卡面，避开五官。
    const origin=p.bounce?null:p.weapon.shape==='scepter'?staffTip(a.royalStar,false):p.weapon.origin
    const ax=(a.source?.x??a.x)+z*(origin?origin[0]:sign*.27),ay=(a.source?.y??a.y)+z*(origin ? .5-origin[1] : .08)
    const bx=shot==='pinkNote'||shot==='staffNote'?b.x:b.x-sign*z*(p.kind==='miss'?.36:shot==='mail'||shot==='sand'?0:.21),by=b.y+z*(shot==='staffNote'?(p.kind==='miss'?-.75:-.06):shot==='pinkNote'?(p.kind==='miss'?-.79:-.217):p.kind==='miss'?-.18:shot==='mail'?-.245:.04)
    const angle=Math.atan2(by-ay,(bx-ax)*sign)
    const q=still?.24:clamp((t-p.start)/(p.end-p.start))
    const rest=still?0:clamp((t-p.end)/(p.finish-p.end))
    const size=z*.019
    c.save()
    c.lineCap='round';c.lineJoin='round'
    if(shape==='bulldozer'&&!p.bounce&&!still){
      const angle=sign*gesture(shape,q,rest)[2]
      c.save();c.translate(a.x,a.y+.5*z);c.rotate(angle)
      if(a.drillPaint){
        a.drillPaint(sign,drillPose(q,rest))
        c.drawImage(a.drillSheet,-166*z/427,-z,332*z/427,z)
      }
      c.restore()
      const miss=p.kind==='miss'
      accent(c,p.weapon,{x:a.x-.29*z,y:a.y+(.47-.29*Math.sin(angle))*z},
        {x:b.x,y:b.y-(miss?.76:.29)*(b.printSize||Math.min(b.w,b.h))},q,rest,z,miss)
      c.restore()
      continue
    }
    if(shape==='mixer'&&!p.bounce&&!still){
      accent(c,p.weapon,{x:ax,y:ay},{x:b.x,y:b.y+.07*z},q,rest,z,p.kind==='miss')
      c.restore()
      continue
    }
    if(shot==='shell'&&!p.bounce){
      if(!still){
        const f=clamp((q-5/12)*12/7)
        const x=ax+(bx-ax)*f,y=ay+(by-ay)*f-.68*z*f*(1-f)
        const flying=f>0&&q<1
        accent(c,p.weapon,{x:ax,y:ay},{x:bx,y:by},q,rest,z,p.kind==='miss',flying?{x,y}:null)
        if(flying){
          c.translate(x,y);c.rotate(sign*1.75*tau*f)
          paintIcon(c,-8*size,0,size,1,0,'shell',color,f)
        }
      }
      c.restore()
      continue
    }
    if(shape==='rocket'&&!p.bounce){
      const miss=p.kind==='miss'
      if(a.passing){
        const f=cometPose(q,sign,rest)
        cometPrint(a.passSheet.getContext('2d'),a.passImage,f)
        c.save()
        c.translate(ax,ay)
        c.rotate(sign*(-.09*Math.sin(Math.PI*clamp(q/.56))+.18*f.nod))
        c.drawImage(a.passSheet,-z*160/424,-z*.204,z*320/424,z)
        c.restore()
      }
      accent(c,p.weapon,{x:ax,y:ay},{x:b.x,y:b.y-(miss?.75:.06)*z},q,rest,z,miss)
      c.restore()
      continue
    }
    if(shape==='skewer'&&!p.bounce&&!still){
      const {turn,lift,reach}=spicyPose(q,rest,sign),k=z/627
      const home=a.source??a,miss=p.kind==='miss'
      const x=home.x-84.5*k,y=home.y+44.5*k-lift*z
      const point=(u,v)=>({x:x+k*(u*Math.cos(turn)-v*Math.sin(turn)),y:y+k*(u*Math.sin(turn)+v*Math.cos(turn))})
      if(a.skewerArt){
        c.drawImage(a.skewerArt.body,home.x-z/2,home.y-z/2,z,z)
        c.save();c.translate(x,y);c.rotate(turn);c.scale(k,k*(1-.07*reach))
        c.drawImage(a.skewerArt.arm,-229,-358);c.restore()
      }
      spicyFire(c,point(-57,-278),point(-49,-108),{x:b.x,y:b.y-(miss?.79:.24)*(b.printSize||z)},q,rest,z,miss)
      c.restore()
      continue
    }
    if(shot==='rim'&&!p.bounce&&!still){
      const miss=p.kind==='miss',f=rimPose(q,rest,miss),u=f.travel
      const h=b.printSize||Math.min(b.w,b.h),scale=z+(h-z)*u
      c.translate(ax+(b.x-ax)*u,ay+(b.y-h*(miss?.95:.02)-ay)*u-z*f.arc)
      c.rotate(-f.tilt)
      if(f.radius){
        const r=f.radius*scale
        c.beginPath()
        for(let i=0;i<12;i++){
          const a=i*tau/12+sign*f.spin
          for(const dir of [-1,1]){
            const end=a+dir*tau/12
            c.moveTo(r*Math.cos(a),.29*r*Math.sin(a))
            c.lineTo(.72*r*Math.cos(end),f.drop*scale+.21*r*Math.sin(end))
          }
        }
        c.strokeStyle='#fff9ed';c.lineWidth=.015*scale;c.stroke()
        c.beginPath();c.ellipse(0,0,r,.29*r,0,0,tau)
        c.strokeStyle='#ff6817';c.lineWidth=.057*scale;c.stroke()
        c.strokeStyle='#ffda76';c.lineWidth=.014*scale;c.stroke()
      }
      c.restore()
      continue
    }
    if(shape==='scoop'&&!p.bounce&&!still){
      const u=clamp((q-23/60)/(1-23/60)),miss=p.kind==='miss'
      const hit={x:b.x,y:b.y+z*(miss?-.79:.07)}
      const x=ax+(hit.x-ax)*u,y=ay+(hit.y-ay)*u-1.84*z*u*(1-u)
      accent(c,p.weapon,{x:ax,y:ay},hit,q,rest,z,miss,u?{x,y}:null)
      if(u>0&&q<1)kernel(c,x,y,.113*z,sign*tau*u)
      c.restore()
      continue
    }
    if(shape==='mirror'&&!p.bounce&&!still){
      const home=a.source??a,miss=p.kind==='miss'
      if(a.passing){
        pluckPrint(a.passSheet.getContext('2d'),a.passImage,q,sign)
        c.drawImage(a.passSheet,home.x-z*197/432,home.y-z*.5,z*394/432,z)
      }
      pluckStar(c,(u,v)=>({x:home.x+z*u,y:home.y+z*(.5-v)}),
        {x:b.x,y:b.y-(miss?.76:.05)*z},q,rest,z,miss,sign)
      c.restore()
      continue
    }
    if(shape==='orbit'&&!p.bounce&&!still){
      const home=a.source??a,f=starPose(q,rest)
      if(a.passing){
        orbitBody(a.passSheet.getContext('2d'),a.passImage,f,sign)
        c.drawImage(a.passSheet,home.x-z*160/440,home.y-z*.5,z*320/440,z)
      }
      accent(c,p.weapon,{x:ax,y:ay},{x:b.x,y:b.y-.04*z},q,rest,z,p.kind==='miss')
      c.restore()
      continue
    }
    if(shape==='hoop'&&!p.bounce&&!still){
      if(a.passImage&&!a.passing){c.restore();continue}
      const f=chestPass(q,rest,sign)
      const home=a.source??a,miss=p.kind==='miss'
      if(a.passing){
        streetBody(a.passSheet.getContext('2d'),a.passImage,f)
        c.drawImage(a.passSheet,home.x-z*160/440,home.y-z*.5,z*320/440,z)
      }
      const sx=home.x+z*f.bx,sy=home.y+z*(.5-f.by)
      const target={x:b.x,y:b.y+z*(miss?-.76:.04)}
      const x=sx+(target.x-sx)*f.travel,y=sy+(target.y-sy)*f.travel-z*f.arc
      accent(c,p.weapon,home,target,q,rest,z,miss,f.travel?{x,y}:null)
      const scale=z*.119/.142
      c.translate(x,y);c.scale(scale,scale)
      drawBasket(c,0,0,-f.spin,1)
      c.restore()
      continue
    }
    if(shape==='rake'&&!p.bounce&&!still){
      const pose=elbowPose(q,rest,sign)
      const vertical=Math.abs(b.x-a.x)<.35*z,dy=Math.sign(b.y-a.y)
      // 竖屏的中线横置，从侧面切入，避免鹅头遮住目标的体力条。
      const offset=vertical?sign*z*.61*pose.drive:0
      if(a.elbowing){
        if(!a.drawElbow){
          a.elbowSheet=document.createElement('canvas')
          a.elbowSheet.width=a.elbowSheet.height=600
          a.drawElbow=elbowPainter(a.elbowSheet.getContext('2d'),a.goose,a.gooseStar)
        }
        a.drawElbow(pose)
        const k=600*z/432,reach=.49*pose.drive-.07*pose.load
        c.save()
        c.translate(a.x+(b.x-a.x)*reach-offset,a.y+(b.y-a.y)*reach+.05*z*pose.load)
        if(vertical)c.rotate(dy*sign*.48*pose.drive)
        c.rotate(sign*pose.lean)
        c.scale(1,1-.1*pose.load)
        c.drawImage(a.elbowSheet,-k/2,-k/2,k,k)
        c.restore()
      }
      // 收肘时的护腕动线也可在贴图加载前绘制。
      if(q>0&&rest<.55){
        c.save()
        c.translate(a.x+sign*z*(.32+.41*pose.drive),a.y+.08*z)
        c.scale(sign*z,z)
        c.globalAlpha*=Math.min(1,q*5)*(1-rest/.55)
        c.strokeStyle=a.gooseStar===2?'#d8fd25':a.gooseStar===3?'#ffd23c':color
        c.lineWidth=.022
        for(const y of [-.08,.02]){
          c.beginPath();c.moveTo(-.11,y+.11);c.quadraticCurveTo(.13,y+.13,.105,y-.06);c.stroke()
        }
        c.restore()
      }
      if(q>.76&&rest<.55&&p.kind!=='miss'&&!p.blocked)gooseFlash(c,a.gooseStar,b.x-sign*z*.19,b.y,z*.43*pose.drive,sign,rest)
      if(q>.76&&rest<.55&&p.kind!=='miss'){
        c.translate(b.x-(vertical?.34:.13)*z*sign,b.y-(vertical?dy*.42:.025)*z)
        if(vertical)c.rotate(dy*sign*.7)
        c.scale(sign,1)
        c.globalAlpha*=clamp((q-.76)/.24)*(1-rest/.55)
        c.strokeStyle=color;c.lineWidth=.038*z
        c.beginPath();c.ellipse(0,0,z*(.117+.17*rest),z*(.189+.17*rest),0,-1.31,1.31);c.stroke()
      }
      c.restore()
      continue
    }
    if(shape==='bamboo'&&!p.bounce){
      if(!still&&a.palming){
        a.teacherPaint(0,sign,palmPose(q,rest,sign))
        const size=z*800/674
        c.drawImage(a.teacherSheet,a.x-size/2,a.y-.02*z-size/2,size,size)
      }
      strike(c,p.weapon,{x:a.x,y:a.y+.022*z},{x:b.x,y:b.y+.016*z},q,rest,z,p.kind==='miss'||p.blocked)
      c.restore()
      continue
    }
    if(!still&&shape==='ladle'&&!p.bounce){
      if(a.springActive)a.springPaint(sign,springPose(q))
      const miss=p.kind==='miss'
      springWater(c,{x:ax,y:ay},{x:b.x,y:b.y-z*(miss?.78:.24)},z,q,rest,miss)
      c.restore()
      continue
    }
    if(!still&&shape==='phone'&&!p.bounce){
      const miss=p.kind==='miss'
      if(q>0&&rest<1)flatPhone(c,a.phoneGrip??{x:ax,y:ay},{x:b.x-sign*.11*z,y:b.y-z*(miss?.79:.17)},q,rest,z,sign,miss,a.leiStar)
      c.restore()
      continue
    }
    if(!still&&shape==='duang'&&!p.bounce){
      stuntPunch(c,a.dragonArt,{x:ax,y:ay},{x:bx,y:by},q,rest,z,p.damage>0,true,a.dragonStar)
      if(q>=1&&p.damage>0)duang(c,{x:b.x,y:b.y-.51*z},rest,.22*z,true)
      c.restore()
      continue
    }
    if(shape==='whistle'&&!p.bounce){
      const miss=p.kind==='miss'
      if(!still)accent(c,p.weapon,{x:ax,y:ay},{x:b.x,y:b.y-z*(miss?.77:.22)},q,rest,z,miss||p.blocked)
      c.restore()
      continue
    }
    if(shape==='card'&&!p.bounce){
      if(!still)redCard(c,{x:ax,y:ay},{x:b.x,y:b.y+.11*z},q,rest,z,p.kind==='miss'||p.blocked,a.refStar)
      c.restore()
      continue
    }
    if(!still&&shape==='mic'&&!p.bounce){
      const {reach,lift}=vocalPose(q,rest),miss=p.kind==='miss'
      const mic={x:ax+reach*z*sign,y:ay-lift*z},end={x:b.x,y:b.y-z*(miss?.78:.22)}
      if(q<.78){
        for(let i=-2;i<=2;i++){
          const h=z*(.03+.056*Math.sin(18*q+i)**2)
          c.fillStyle=i%2?'#f56fff':'#51faff'
          c.fillRect(mic.x+z*(i*.036+.017),mic.y-z*.113-h,.026*z,h)
        }
      }
      highNote(c,mic,end,q,rest,z,miss,undefined,a.singerStar)
      c.restore()
      continue
    }
    if(!still&&shape==='stamp'&&!p.bounce){
      if(a.producerArt){
        a.producerArt.paint(q)
        const w=z*300/424
        c.drawImage(a.producerArt.canvas,a.x-w/2,a.y-z/2,w,z)
      }
      rejectShot(c,{x:a.x,y:a.y-.242*z},{x:b.x,y:b.y-.255*(b.printSize||z)},q,rest,z,p.kind==='miss')
      c.restore()
      continue
    }
    if(!still&&shape==='basketball'&&!p.bounce&&a.body){
      if(a.shooting)jump2D(c,a.body,a,b,q,rest,a.shotSize||z,sign,p.kind==='miss')
      c.restore()
      continue
    }
    c.globalAlpha*=still?1:clamp((1-rest)*2)
    if(!still&&shape==='barbell'&&!p.bounce&&a.ironArt){
      const angle=sign*gesture(shape,q,rest)[2],co=Math.cos(angle),si=Math.sin(angle)
      const at=(u,v)=>({x:a.x+z*(u*co+v*si),y:a.y+z*(.5+u*si-v*co)})
      c.globalAlpha=1
      c.save();c.translate(a.x,a.y+.5*z);c.rotate(angle)
      c.drawImage(a.ironArt.body,-185*z/435,-z,370*z/435,z);c.restore()
      throwIron(c,a.ironArt,at,{x:b.x,y:b.y-.04*(b.printSize||z)},q,rest,z,p.kind==='miss',sign)
      c.restore()
      continue
    }
    if(!still&&shape==='pear'&&!p.bounce&&a.pearArt){
      const [travel,lift,lean,,dip]=gesture(shape,q,rest),angle=sign*lean
      const dx=b.x-a.x,dy=b.y-a.y,miss=p.kind==='miss'||p.blocked
      const step=travel*Math.max(0,1-(miss?.8:.22)*z/(Math.hypot(dx,dy)||1))
      const x=a.x+dx*step,y=a.y+dy*step+(.5-lift)*z,h=z*(1-dip)
      const co=Math.cos(angle),si=Math.sin(angle)
      const at=(u,v)=>({x:x+z*u*co+h*v*si,y:y+z*u*si-h*v*co})
      c.globalAlpha=1
      c.save();c.translate(x,y);c.rotate(angle)
      c.drawImage(a.pearArt.body,-.5*z,-h,z,h);c.restore()
      pearPunch(c,a.pearArt,at,{x:b.x,y:b.y+.45*(b.printSize||z)},q,rest,z,miss,sign)
      c.restore()
      continue
    }
    if(!still&&shape==='buckle'&&!p.bounce&&a.buckleArt){
      c.globalAlpha=1
      const [,,lean,,dip]=gesture(shape,q,rest),height=1-dip
      const angle=sign*lean,co=Math.cos(angle),si=Math.sin(angle)
      const at=(u,v)=>({x:a.x+z*(u*co+v*height*si),y:a.y+z*(.5+u*si-v*height*co)})
      c.save();c.translate(a.x,a.y+.5*z);c.rotate(angle);c.scale(1,height)
      c.drawImage(a.buckleArt.body,-373*z/836,-z,373*z/418,z);c.restore()
      bucklePunch(c,a.buckleArt,at,{x:b.x,y:b.y-.245*z},q,rest,z,p.kind==='miss')
      c.restore()
      continue
    }
    if(!still&&shape==='glove'&&!p.bounce){
      c.globalAlpha=1
      const pose=hookPose(q,rest),h=z*(1-.135*pose.dip)
      const x=a.x+sign*pose.reach*z,y=a.y+(.5-pose.lift)*z
      const angle=sign*pose.lean,co=Math.cos(angle),si=Math.sin(angle)
      const shoulders=[-.11,.177].map(u=>({x:x+u*z*co+h*.505*si,y:y+u*z*si-h*.505*co}))
      if(a.hookArt){
        c.save();c.translate(x,y);c.rotate(angle)
        c.drawImage(a.hookArt.body,-.374*z,-h,.748*z,h);c.restore()
      }
      beatHook(c,a.hookArt,shoulders,{x:b.x,y:b.y-.235*z},q,rest,z,p.kind==='miss'||p.blocked,sign)
      c.restore()
      continue
    }
    if(!still&&shape==='halberd'&&!p.bounce){
      const pose=gatePose(q,rest)
      if(a.springActive)a.springPaint(sign,pose)
      const hands=[-1,1].map(s=>({x:ax+z*(.055+s*pose.span-origin[0]),y:ay+z*(origin[1]-pose.y)}))
      gateLight(c,hands,{x:b.x,y:b.y-.05*z},q,rest,z,p.kind==='miss')
      c.restore()
      continue
    }
    if(shape==='piston'){
      if(!still){
        const miss=p.kind==='miss',pose=rocketRam(q,rest,miss)
        const x=a.x+(b.x-a.x)*pose.travel,y=a.y+(b.y-a.y)*pose.travel-z*pose.lift
        ramFlare(c,[-1,1].map(s=>({x:x+z*(s*.31-sign*(s===sign?.75:.24)*pose.guard),y:y+z*(.03-s*sign*.15*pose.guard)})),
          {x:b.x-sign*.19*z,y:b.y},sign,q,rest,z,miss)
      }
      c.restore()
      continue
    }
    if(!still&&p.weapon.id>=20&&!p.bounce){
      const start={x:ax,y:ay},miss=p.kind==='miss'
      if(shape==='beak'){
        const {flap,load,lean,lift,thrust}=peck(q,rest)
        const size=a.printSize||z
        const reach=(Math.max(0,Math.abs(b.x-a.x)-size*.56)*thrust-.09*load*size)*sign
        if(a.peckPaint){
          a.peckPaint(0,flap)
          c.save()
          c.globalAlpha=1
          c.translate(a.x+reach,a.y+(.5-lift)*size)
          c.rotate(lean*sign);c.scale(size,size*(1-.11*load))
          c.drawImage(a.peckSheet,-400/550,-1.241,800/550,800/550)
          c.restore()
        }
        if(load>0){
          c.strokeStyle='#ffcd52';c.lineWidth=.019*size*load
          for(const side of [-1,1]){
            c.beginPath()
            c.arc(a.x+reach+side*.36*size,a.y,.16*size,side>0?-.85:Math.PI-.85,side>0?.1:Math.PI+.1)
            c.stroke()
          }
        }
        accent(c,p.weapon,start,{x:b.x-sign*.18*z,y:b.y-.08*z},q,rest,z,miss||p.blocked)
        c.restore()
        continue
      }
      if(shape==='bell'){
        accent(c,p.weapon,start,{x:b.x,y:b.y+.07*(b.printSize||z)},q,rest,z,miss)
        c.restore()
        continue
      }
      if(shape==='battery'){
        accent(c,p.weapon,start,{x:b.x,y:b.y+.07*z},q,rest,z,miss)
        c.restore()
        continue
      }
      if(shape==='slate'){
        accent(c,p.weapon,start,{x:b.x,y:b.y-(miss?.77:.22)*(b.printSize||Math.min(b.w,b.h))},q,rest,z,miss)
        c.restore()
        continue
      }
      if(shape==='pan'){
        bento(c,start,{x:b.x,y:b.y-.24*z},q,rest,z,miss,a.egg)
        c.restore()
        continue
      }
      if(melee){
        const lift=({teapot:miss?-.67:-.22,weight:.37,beak:-.19,keyboard:-.24,glove:-.22,pump:-.15})[shape]??.07
        accent(c,p.weapon,start,{x:b.x,y:b.y+lift*z},q,rest,z,miss)
        c.restore()
        continue
      }
      if(q<=(shot==='hand'?.55:shot==='pinkNote'?8/15:shot==='staffNote'?.5:.38)||rest>=.25)
        accent(c,p.weapon,start,{x:bx,y:by},q,rest,z,miss)
    }
    if(shape==='key'&&!p.bounce){
      if(!still){
        const u=clamp((q-8/15)*15/7),miss=p.kind==='miss'
        const x=ax+(b.x-ax)*u,y=ay+((miss?b.y-.58*z:by)-ay)*u-.16*z*u*(1-u)
        const flying=q>=8/15&&!rest
        accent(c,p.weapon,{x:ax,y:ay},{x:b.x,y:by},q,rest,z,miss,flying?{x,y}:null)
        if(flying){
          const k=size*(.51+.39*clamp(u*4))
          paintIcon(c,x-8*k,y,k,1,0,shape,color,u)
        }
      }
      c.restore()
      continue
    }
    if(shape==='silk'&&!p.bounce){
      const h=a.danceSize||z
      if(!still)peonyDance(c,{x:a.x,y:a.y-.4*h},{x:a.x+sign*.13*h,y:a.y-.125*h},
        {x:b.x,y:b.y-.23*z},q,rest,h,p.kind==='miss')
      c.restore()
      continue
    }
    if(shape==='sword'&&!p.bounce){
      if(!still)flyingSword(c,a.mouth||{x:ax,y:ay},{x:a.x,y:a.mouth?.y??ay},b,q,rest,a.swordSize||z,p.kind==='miss')
      c.restore()
      continue
    }
    if(shot==='roar'&&!still&&!p.bounce){
      const {light,lift,lean}=ramPose(q,rest),miss=p.kind==='miss'
      const start={x:ax-sign*z*.25*lean,y:ay-z*lift},end={x:b.x,y:b.y+z*(miss?-.73:.01)}
      const u=clamp((q-ramRelease)/(1-ramRelease))
      const note={x:start.x+(end.x-start.x)*u,y:start.y+(end.y-start.y)*u-.18*z*u*(1-u)}
      c.save()
      c.globalAlpha*=light
      c.lineWidth=z*.025;c.strokeStyle='#fff188'
      for(const side of [-1,1]){
        c.beginPath();c.arc(start.x+side*z*.235,start.y-z*.106,z*.135,Math.PI,Math.PI*2);c.stroke()
      }
      c.restore()
      ramWave(c,start,end,q,rest,z,miss,u>0?note:null,a.ramStar)
      if(u>0&&rest<(miss?0.001:.24)){
        const k=size*(.58+.64*clamp(u*3.4))*clamp((.24-rest)/.15)
        c.translate(note.x,note.y)
        c.scale(1-.78*clamp(rest/.105),1+.22*clamp(rest/.105))
        c.rotate(.12*Math.sin(tau*u))
        paintIcon(c,-8*k,0,k,1,0,shot,color,u)
      }
      c.restore()
      continue
    }
    if(shot==='pip'&&!still){
      puff(c,{x:ax,y:ay},q,z,sign,a.melonStar)
      if(t>=p.end){
        if(p.kind!=='miss')pipBounce(c,{x:bx,y:by},rest,z,sign,a.melonStar)
        c.restore()
        continue
      }
    }
    if(origin&&shot!=='pip'&&!['thunderFists','bamboo','claw','comb','talisman'].includes(shape)&&q<=(shot==='staffNote'?.5:.38)){
      c.strokeStyle=color
      c.lineWidth=z*.025
      for(const radius of [.07,.12]){
        c.beginPath();c.arc(ax,ay,z*radius*(.6+q),0,tau);c.stroke()
      }
    }
    if(shape==='bottle'){
      if(!still){
        const {lean}=bottlePose(q,rest)
        for(const i of [-1,1]){
          c.fillStyle='#54eaff'
          c.beginPath();c.arc(a.x+z*(i*.22-.17*lean*sign),a.y-.17*z,z*.06*clamp((q-(i>0?.12:.02))/.12)*clamp((1-rest)*3),0,tau);c.fill()
        }
        followVoice(c,{x:ax,y:ay},{x:b.x,y:b.y-z*(p.kind==='miss'?.75:.11)},q,rest,z,
          p.kind==='miss'||p.blocked||p.damage===0,{x:b.x,y:b.y-z*.5},a.bottleStar)
      }
      c.restore()
      continue
    }
    if(origin&&shape==='thunderFists'){
      const phase=.6*q+.4*rest,frame=fistFrame(phase,sign)
      const eye={x:b.x-sign*z*.093,y:b.y-z*(p.kind==='miss'?.69:.22)}
      if(a.punching){
        a.paint(0,sign,frame)
        const size=z*800/674
        c.drawImage(a.paper,a.x-size/2,a.y-.02*z-size/2,size,size)
      }
      const hands=frame.hands.map(({x,y})=>({x:a.x+x*z,y:a.y+(.5-y)*z}))
      for(const [i,{x,y}] of hands.entries()){
        const {reach}=frame.hands[i]
        if(reach<.03)continue
        const dx=(eye.x-x)*reach,dy=(eye.y-y-(i?0:.055*z))*reach
        const length=Math.hypot(dx,dy)||1
        c.beginPath();c.moveTo(x,y)
        for(let j=1;j<=6;j++){
          const k=j===6?0:(j%2?1:-1)*(i?1:-1)*z*(.032+.046*reach)
          c.lineTo(x+dx*j/6-k*dy/length,y+dy*j/6+k*dx/length)
        }
        for(const [tint,width] of [['#36174e',.08],[a.horseStar===3?'#ffb131':a.horseStar===2?'#19bfff':color,.056],['#d4a7ff',.019]]){
          c.strokeStyle=tint;c.lineWidth=width*z*(i?1:.65);c.stroke()
        }
      }
      if(!still)fistLight(c,phase,z,hands,eye,p.kind!=='miss'&&!p.blocked,a.horseStar)
      c.restore()
      continue
    }else if(origin&&melee){
      if(shape==='drill'&&!still){
        mechBurst(c,{x:ax,y:ay},b,q,rest,z,p.kind==='miss')
      }
      if(shape==='comb'&&q>.29&&q<1){
        const {travel:u,arc,turn}=wigPose(q,0,p.kind==='miss')
        c.strokeStyle=cream;c.lineWidth=.018*z
        for(const i of [-1,1]){
          c.beginPath()
          c.arc(ax+(b.x-ax)*u,ay+(b.y-.49*z-ay)*u-z*arc,z*.21,tau*turn+i*1.6,tau*turn+i*1.6+.8)
          c.stroke()
        }
      }
      if(shape==='claw'&&q<1){
        const u=q<.61?q:q-.51
        const x=u<.34?a.x+(q<.61?-.17:.17)*z:bx
        const y=u<.34?a.y:by+(q<.61?-.12:.04)*z
        c.strokeStyle=color;c.lineWidth=z*.025
        for(const i of [-1,1]){
          c.beginPath();c.moveTo(x+i*.09*z,y-.12*z)
          c.lineTo(x+i*.14*z,y-z*(.16+.08*Math.sin(6*u)));c.stroke()
        }
      }
      if(shape==='eggshell'&&!still)shellRush(c,a.shellStar,{x:ax,y:ay},{x:bx,y:by},q,rest,z,p.kind==='miss'||p.blocked)
      if(shape==='eggshell'&&!still&&q>=.38&&q<1){
        const u=clamp((q-.44)/.56)**2
        c.save()
        c.translate(a.x+(b.x-a.x)*u*.4,a.y+(b.y-a.y)*u*.4)
        c.rotate(Math.atan2(b.y-a.y,b.x-a.x))
        c.strokeStyle=color
        c.lineWidth=z*.027
        for(const i of [-1,1]){
          c.beginPath()
          c.moveTo(-z*(.39+.25*u),i*z*.105)
          c.lineTo(-z*.31,i*z*.105)
          c.stroke()
        }
        c.restore()
      }
      if((!still||shape==='bamboo')&&p.weapon.id>=9)strike(c,p.weapon,{x:ax,y:ay},{x:bx,y:by},q,rest,z,p.kind==='miss'||p.blocked)
      const l=clamp((q-.38)/.62)
      if(!['eggshell','bamboo','claw','comb','drill'].includes(shape)&&l>0&&l<1){
        c.strokeStyle=color
        c.lineWidth=z*.046
        c.beginPath()
        c.arc(ax+(bx-ax)*l,ay+(by-ay)*l,z*.13,angle-.92+(sign<0?Math.PI:0),angle+.92+(sign<0?Math.PI:0))
        c.stroke()
      }
    }else if(melee&&!p.bounce){
      const wind=clamp(q/.42),strike=clamp((q-.42)/.58)**2
      const reach=strike*(1-rest)
      const pull=wind*(1-strike)
      const tx=ax+(bx-ax)*reach,ty=ay+(by-ay)*reach
      const yaw=angle+(sweep[shape]||0)*(pull-.14*reach)
      const dx=Math.cos(yaw)*sign,dy=Math.sin(yaw)
      const x=tx-dx*(size*16*reach+z*.09*pull),y=ty-dy*(size*16*reach+z*.09*pull)
      if(reach>.1){
        c.beginPath();c.moveTo(ax,ay)
        c.quadraticCurveTo((ax+x)/2,(ay+y)/2+(sweep[shape]||0)*z*.13,x,y)
        c.lineWidth=z*.055;c.strokeStyle=color+'c0';c.stroke()
      }
      paintIcon(c,x,y,size,sign,yaw,shape,color,reach)
    }else{
      const kind=p.bounce?'basketball':shot
      const fork=kind==='staffNote'
      const release=kind==='hand'?.55:kind==='pinkNote'?8/15:kind==='mail'?23/60:kind==='pip'?1/3:fork?.5:.38
      const wind=clamp(q/release)
      const travel=p.bounce?q:clamp((q-release)/(1-release))
      const throwSelf=shape===shot
      const tilt=angle+(fork?-.84*Math.sin(tau*wind)**2:(flick[shape]??-.24)*Math.sin(Math.PI*wind))
      const launch=origin?0:(throwSelf?8:fork?18:14)*size
      const sx=p.bounce?a.x:ax+sign*launch*Math.cos(angle)
      const sy=p.bounce?a.y:ay+launch*Math.sin(angle)
      if(!origin&&!p.bounce&&(!throwSelf||q<release)){
        const dribble=shape==='basketball'?Math.sin(wind*Math.PI):0
        const x=ax-sign*z*.33*dribble,y=ay+z*.105*dribble
        paintIcon(c,x,y,size,sign,tilt,shape,color,wind*(1-rest))
      }
      if(!still&&(travel>0||p.bounce)&&rest<(kind==='mail'&&p.kind!=='miss'?.68:.25)){
        const arc=kind==='mail'?.15*z:kind==='sand'?.24*z:lift.has(kind)?Math.min(z*.54,Math.min(sy,by)-z*.18):0
        const pos=r=>{
          const bounce=kind==='basketball'?(p.bounce?z*.26*(1-Math.abs(2*r-1))**2:-.68*z*r*(1-r)):fork?-.17*z*Math.sin(tau*r)**2:0
          return [sx+(bx-sx)*r,sy+(by-sy)*r-4*arc*r*(1-r)+bounce]
        }
        const [x,y]=pos(travel)
        if(p.weapon.id>=20&&!p.bounce)accent(c,p.weapon,{x:ax,y:ay},{x:bx,y:by},q,rest,z,p.kind==='miss'||(fork&&p.blocked),{x,y})
        if(fork&&q===1){
          c.restore()
          continue
        }
        if((kind==='hand'||kind==='sand'||kind==='vinyl')&&q===1){
          c.restore()
          continue
        }
        c.beginPath()
        for(let i=5;i>=0;i--){
          const xy=pos(Math.max(0,travel-i*.042))
          if(i===5)c.moveTo(...xy)
          else c.lineTo(...xy)
        }
        c.strokeStyle=color+'90';c.lineWidth=z*.048;c.stroke()
        const roll=angle+(spin.has(kind)?travel*tau:0)
        const k=kind==='pip'?z*.01:size*(throwSelf||p.bounce?1:.83)
        if(kind==='egg'&&a.royalStar>1){
          royalTrail(c,a.royalStar,{x:ax,y:ay},{x,y},z,travel)
        }else if(kind==='roman'){
          paintIcon(c,x-8*k,y,k,1,0,kind,color,travel)
        }else if(kind==='mail'){
          const {drop,stamp}=letterPose(q,p.kind==='miss'?0:rest)
          const n=size*(.56+.33*travel)*(1+.18*stamp)*clamp((1-drop)/.34)
          const tilt=-.11*(1-travel)+sign*(.11*travel+.42*drop)
          paintIcon(c,x+sign*.08*z*drop-8*n*Math.cos(tilt),y+.65*z*drop-8*n*Math.sin(tilt),n,1,tilt,kind,color,travel)
        }else if(kind==='wave'){
          c.strokeStyle=color
          c.lineWidth=z*.023
          for(let i=-1;i<=1;i++){
            const radius=z*(.095+.14*travel)*(1+.2*i)
            c.beginPath()
            c.ellipse(x+sign*i*z*.112*Math.cos(angle),y+i*z*.112*Math.sin(angle),radius*.4,radius,sign*angle,0,tau)
            c.stroke()
          }
        }else paintIcon(c,x-sign*k*8*Math.cos(roll),y-k*8*Math.sin(roll),k,sign,roll,kind,p.bounce?'#ff8c34':color,travel)
      }
    }
    if(!still&&t>=p.end&&p.kind!=='miss'){
      if(shape==='scepter')sealBurst(c,a.royalStar,b,z,rest)
      const r=z*(.1+.15*rest)
      c.lineWidth=z*(p.kind==='crit'?.044:.027)
      c.strokeStyle=p.blocked?sky:p.kind==='crit'?gold:color
      c.beginPath();c.arc(bx,by,r,0,tau);c.stroke()
      if(origin&&!still){
        for(let i=0;i<6;i++){
          const theta=i*tau/6,dx=Math.cos(theta),dy=Math.sin(theta)
          c.beginPath();c.moveTo(bx+dx*r,by+dy*r)
          c.lineTo(bx+dx*r*1.42,by+dy*r*1.42);c.stroke()
        }
        if(shape==='mic')for(const i of [-1,1])
          paintIcon(c,bx+i*r,by-r,size*.52,i,-.3,'note',color,rest)
      }
    }
    c.restore()
  }
}
