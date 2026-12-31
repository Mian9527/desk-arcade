import {letterPose} from './weapons.mjs'
import {weapon,fists,punchReach,wingFlight} from './weapons.mjs'
import {accent,bento} from './attack-art.mjs'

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
      oval(5,5,5,3.6,col,-.4);rod(col,2.8,9,4,9,-9,15,-6);break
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
      for(const [color,pad] of [[ink,1.3],[col,0]]){
        line(color,2.7+pad*2,4,6,4,-6,16,-9,16,3)
        line(color,4+pad*2,4,-6,16,-9)
        for(const [x,y] of [[1,6],[13,3]]){
          c.beginPath();c.ellipse(x,y,4.3+pad,3.2+pad,-.3,0,tau)
          c.fillStyle=color;c.fill()
        }
      }
      line(cream,.87,4,-7,16,-10)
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
      for(const i of [-1,1]){
        poly(red,-3,i*2,8,i*10,15,i*6,10,i*2)
        line(gold,1.6,-2,i*2,10,i*6)
        dot(14,i*5,3,gold);dot(14,i*5,1.7,col)
      }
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
      dot(8,0,9,ink);dot(8,0,4,col);dot(8,0,1,cream);line(cream,1,3,-5,5,-6);break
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
const spin=new Set(['phone','basketball','streetball','melon','talisman','orbit','vinyl','drumstick','skewer','shell','bell','key','star','brick','paper'])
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
export function duang(c,p,q,size){
  if(!p||q<0||q>=1)return
  c.save()
  c.globalAlpha*=clamp((1-q)*4)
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
export function puff(c,p,q,size,side){
  if(q<=0||q>=.57)return
  if(q>.26)dubWord(c,{x:p.x+side*.48*size,y:p.y-.24*size},'噗！',size*.16,'#f7ff91',-.15)
  if(q>=1/3)return
  const charge=Math.sin(Math.PI*q*3)
  c.save()
  c.translate(p.x,p.y)
  c.scale(size,size)
  c.lineWidth=.012
  c.fillStyle='#c7eb50'
  c.beginPath();c.ellipse(0,-.006,.083,.026,0,0,tau);c.fill()
  for(const k of [-1,1]){
    c.fillStyle='#bce840'
    c.strokeStyle='#5f9d16'
    c.beginPath();c.ellipse(k*.086,.004,.048*charge,.038*charge,0,0,tau);c.fill();c.stroke()
  }
  c.fillStyle=ink
  c.beginPath();c.ellipse(0,0,.029,.019+.017*charge,0,0,tau);c.fill()
  c.restore()
  // 离嘴后只保留拟声字，让飞出的瓜籽完整露出。
}

export function followVoice(c,a,b,q,rest,size,miss){
  const travel=clamp((q-.33)/.67),blue='#64edff'
  if(q<.08)return
  if(rest===0){
    const point=dubWave(c,a,b,travel,size,blue)
    point.y-=size*(.55+.65*Math.sin(travel*Math.PI))
    dubWord(c,point,'啊！',size*(.64+.36*travel),blue,-.12)
  }else if(!miss){
    c.save()
    c.globalAlpha*=clamp((1-rest)*3)
    const point={x:b.x+size*.06*Math.sin(28*rest),y:b.y-size*(1.51+.63*rest)}
    dubWord(c,point,'啊！',size*(1.15+.38*Math.sin(rest*Math.PI)),'#ffe376',.14)
    for(let i=0;i<8;i++){
      const r=size*(.62+rest),angle=i*tau/8
      c.fillStyle=i%2?blue:'#fff'
      c.fillRect(point.x+r*Math.cos(angle),point.y+r*Math.sin(angle),size*.092,size*.092)
    }
    c.restore()
  }
}

export function taiji(c,x,y,r,angle,rim){
  if(r<=0)return
  c.save()
  c.translate(x,y)
  c.rotate(angle)
  c.scale(r,r)
  const black='#100e1c',white='#fff'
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

// 炮口位置来自当前帧。准星先收拢，光束在战斗结算帧才抵达目标。
export function wingBurst(c,pods,b,q,rest,z,miss){
  if(!b||q<.25||rest>.37)return
  const charge=clamp((q-.25)/.46),beam=clamp((q-.71)/.29),fade=clamp(1-rest/.37)
  const x=b.x,y=b.y-(miss?.44:0)*z
  c.save()
  c.globalAlpha*=fade
  c.lineCap='round'
  for(const p of pods){
    const tx=p.x+(x-p.x)*beam,ty=p.y+(y-p.y)*beam
    if(beam>0)for(const [tint,width] of [['#008dff70',.108],['#19eeff',.055],['#ffffff',.024]]){
      c.strokeStyle=tint;c.lineWidth=width*z*fade
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(tx,ty);c.stroke()
    }
    for(const [tint,r] of [['#00dcff88',.08],['#ffffff',.042]]){
      c.fillStyle=tint;c.beginPath();c.arc(p.x,p.y,r*z*charge,0,tau);c.fill()
    }
  }
  if(!miss){
    const radius=z*(.31-.17*charge+.28*rest)
    c.strokeStyle=beam===1?'#fff9bd':'#60faff';c.lineWidth=z*.018
    for(let i=0;i<4;i++){
      const center=i*tau/4+q*2
      c.beginPath();c.arc(x,y,radius,center-.43,center+.43);c.stroke()
    }
  }
  c.restore()
}

// 出手和命中之间的光迹，试招、实战与平面回放共用同一条时间轴。
export function strike(c,w,a,b,q,rest,z,miss){
  if(w.shape==='bamboo'&&a&&b){
    const u=clamp((q-.33)/.67),f=u*u*(3-2*u),turn=b.x<a.x?-1:1
    c.save()
    c.globalAlpha*=clamp(1-rest*1.65)*(miss?1-f:1)
    taiji(c,a.x+(b.x-a.x)*f,a.y+(b.y-a.y)*f-z*.09*Math.sin(Math.PI*f),
      z*(.118*clamp(q/.26)+.087*f+.14*rest),turn*Math.PI*(q+rest*.62),w.color)
    c.restore()
    return
  }
  if(['drill','comb','claw','eggshell'].includes(w.shape)||!a||!b||q<.45||rest>.66)return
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
    if(k==='card'&&i!==0||k==='beak'||k==='feather')continue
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
  }else if(k==='card'||k==='keyboard'){
    c.rotate((1-f)*.55-.12)
    c.scale(.018*f,.018*f)
    c.translate(-8,0)
    icon(c,k==='card'?'penalty':'bubble',w.color,f)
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
export function flyingSword(c,mouth,center,target,q,rest,z,miss){
  if(!mouth||!center||!target||!z||rest>=.6)return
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
  c.save()
  c.translate(mouth.x,mouth.y);c.rotate(axis);c.scale(z,z)
  c.globalAlpha*=1-ease(rest/.6)
  c.lineJoin='round';c.lineCap='round'
  if(q<.24){
    c.beginPath();c.rect(0,-.12,.7,.24);c.clip()
  }else{
    c.beginPath()
    for(let i=0;i<=24;i++){
      const [x,y]=pose(Math.max(.24,q-.136*(1-i/24)))
      if(i)c.lineTo(x,y)
      else c.moveTo(x,y)
    }
    c.strokeStyle='#32dfff80';c.lineWidth=.065;c.stroke()
    c.strokeStyle='#eaffff';c.lineWidth=.013;c.stroke()
  }
  const [x,y,a]=pose(q)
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
    const r=z*.14*Math.sin(Math.PI*q/.32)
    c.beginPath()
    for(let i=0;i<16;i++){
      const a=tau*i/16,d=i%2?r*.19:r
      c.lineTo(crown.x+d*Math.cos(a),crown.y+d*Math.sin(a))
    }
    c.fillStyle='#fffbd4';c.shadowColor='#ffab00';c.shadowBlur=r;c.fill()
    c.strokeStyle=gold;c.lineWidth=.012*z;c.stroke()
  }
  if(q>.14&&q<.56){
    const u=(q-.14)/.42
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
  if(q>=.46){
    const t=q>=1?1:clamp((q-.56)/.44),x=cuff.x+(face.x-cuff.x)*t
    const y=cuff.y+(face.y-cuff.y)*t-z*(.29*Math.sin(Math.PI*t)+(miss?.47*t:0))
    c.translate(x,y);c.scale(z,z)
    if(t<1||rest<.44){
      c.save()
      c.globalAlpha*=1-clamp(rest/.44)
      const r=(.056+.092*clamp((q-.46)/.2)+rest*.42)
      c.rotate(dir*t*tau*1.35)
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

export function drawAttacks(c,paths,points,t,still=false){
  for(const p of paths){
    if(!still&&(t<p.start||t>p.finish))continue
    const a=points[p.from],b=points[p.to]
    if(!a||!b||a===b||!p.weapon)continue
    const {shape,shot,color,melee}=p.weapon
    const z=a.printSize||Math.min(a.w,a.h),sign=Math.sign(b.x-a.x)||(p.side?-1:1)
    // 一格的中侧是手，靠下是状态条。纵向出手略偏出卡面，避开五官。
    const origin=p.bounce?null:p.weapon.origin
    const ax=(a.source?.x??a.x)+z*(origin?origin[0]:sign*.27),ay=(a.source?.y??a.y)+z*(origin ? .5-origin[1] : .08)
    const bx=b.x-sign*z*(p.kind==='miss'?.36:shot==='mail'?0:.21),by=b.y+z*(p.kind==='miss'?-.18:shot==='mail'?-.245:.04)
    const angle=Math.atan2(by-ay,(bx-ax)*sign)
    const q=still?.24:clamp((t-p.start)/(p.end-p.start))
    const rest=still?0:clamp((t-p.end)/(p.finish-p.end))
    const size=z*.019
    c.save()
    c.lineCap='round';c.lineJoin='round'
    c.globalAlpha*=still?1:clamp((1-rest)*2)
    if(!still&&p.weapon.id>=20&&!p.bounce){
      const start={x:ax,y:ay},miss=p.kind==='miss'
      if(shape==='pan'){
        bento(c,start,{x:b.x,y:b.y-.24*z},q,rest,z,miss,a.egg)
        c.restore()
        continue
      }
      if(melee){
        const lift=({weight:.37,beak:-.19,film:-.22,keyboard:-.24,glove:-.22,pump:-.15})[shape]??.07
        accent(c,p.weapon,start,{x:b.x,y:b.y+lift*z},q,rest,z,miss)
        c.restore()
        continue
      }
      if(q<=(shot==='staffNote'?.5:.38)||rest>=.25)
        accent(c,p.weapon,start,{x:bx,y:by},q,rest,z,miss)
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
    if(shot==='roar'&&!still&&rest===0){
      c.save()
      c.globalAlpha*=Math.sin(Math.PI*q)
      c.lineWidth=z*.044;c.strokeStyle='#fff28c'
      for(const side of [-1,1]){
        c.beginPath();c.arc(a.x+side*z*.32,a.y-z*.23,z*.135,0,tau);c.stroke()
        c.beginPath();c.moveTo(ax+side*z*.065,ay+.09*z)
        c.lineTo(ax+side*z*(.09+.022*Math.sin(36*q)),ay+.16*z);c.stroke()
      }
      c.restore()
    }
    if(shot==='pip'&&!still)puff(c,{x:ax,y:ay},q,z,sign)
    if(origin&&!['thunderFists','bamboo','claw','comb'].includes(shape)&&q<=(shot==='staffNote'?.5:.38)){
      c.strokeStyle=color
      c.lineWidth=z*.025
      for(const radius of [.07,.12]){
        c.beginPath();c.arc(ax,ay,z*radius*(.6+q),0,tau);c.stroke()
      }
    }
    if(shape==='bottle'){
      if(!still)followVoice(c,{x:ax,y:ay},{x:bx,y:by},q,rest,z*.34,p.kind==='miss'||p.blocked)
      c.restore()
      continue
    }
    if(origin&&shape==='thunderFists'){
      for(const [i,[ox,oy]] of fists.entries()){
        const x=a.x+ox*z,y=a.y+(.5-oy)*z
        const reach=punchReach(i,.6*q+.4*rest)
        c.beginPath();c.arc(x,y,z*(.084+.02*reach),0,tau)
        c.strokeStyle=color;c.lineWidth=.034*z;c.stroke()
        const dx=(bx-x)*reach+sign*z*.12*(1-reach),dy=(by-y)*reach
        const length=Math.hypot(dx,dy)||1
        c.beginPath();c.moveTo(x,y)
        for(let j=1;j<=6;j++){
          const k=j===6?0:(j%2?1:-1)*(i?1:-1)*z*(.032+.046*reach)
          c.lineTo(x+dx*j/6-k*dy/length,y+dy*j/6+k*dx/length)
        }
        for(const [tint,width] of [['#36174e',.08],[color,.056],['#d4a7ff',.019]]){
          c.strokeStyle=tint;c.lineWidth=width*z;c.stroke()
        }
      }
    }else if(origin&&melee){
      if(shape==='drill'&&!still){
        const {lift}=wingFlight(q,rest)
        const pods=a.pods??[-1,1].map(s=>({x:a.x+s*z*.3,y:a.y-z*.38*lift}))
        wingBurst(c,pods,b,q,rest,z,p.kind==='miss')
      }
      if(shape==='comb'&&q<1){
        const u=clamp((q-.27)/.73)
        c.strokeStyle=cream;c.lineWidth=.018*z
        for(const i of [-1,1]){
          c.beginPath()
          c.arc(ax+(b.x-ax)*u,ay+(b.y-.27*z-ay)*u-z*.18*Math.sin(Math.PI*u),z*.21,tau*u+i*1.6,tau*u+i*1.6+.8)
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
      const release=kind==='roar'||kind==='mail'?23/60:kind==='pip'||kind==='streetball'?1/3:fork?.5:.38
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
        const arc=kind==='mail'?.15*z:lift.has(kind)?Math.min(z*.54,Math.min(sy,by)-z*.18):0
        const pos=r=>{
          const bounce=kind==='basketball'?(p.bounce?z*.26*(1-Math.abs(2*r-1))**2:-.68*z*r*(1-r)):fork?-.17*z*Math.sin(tau*r)**2:0
          return [sx+(bx-sx)*r,sy+(by-sy)*r-4*arc*r*(1-r)+bounce]
        }
        const [x,y]=pos(travel)
        if(p.weapon.id>=20&&!p.bounce)accent(c,p.weapon,{x:ax,y:ay},{x:bx,y:by},q,rest,z,p.kind==='miss',{x,y})
        c.beginPath()
        for(let i=5;i>=0;i--){
          const xy=pos(Math.max(0,travel-i*.042))
          if(i===5)c.moveTo(...xy)
          else c.lineTo(...xy)
        }
        c.strokeStyle=color+'90';c.lineWidth=z*.048;c.stroke()
        const roll=angle+(spin.has(kind)?travel*tau:0)
        const k=size*(throwSelf||p.bounce?1:.83)
        if(kind==='roman'){
          paintIcon(c,x-8*k,y,k,1,0,kind,color,travel)
        }else if(kind==='mail'){
          const {drop,stamp}=letterPose(q,p.kind==='miss'?0:rest)
          const n=size*(.56+.33*travel)*(1+.18*stamp)*clamp((1-drop)/.34)
          const tilt=-.11*(1-travel)+sign*(.11*travel+.42*drop)
          paintIcon(c,x+sign*.08*z*drop-8*n*Math.cos(tilt),y+.65*z*drop-8*n*Math.sin(tilt),n,1,tilt,kind,color,travel)
        }else if(kind==='roar'){
          const n=k*(.76+.82*clamp(travel*3.4)),tilt=.12*Math.sin(tau*travel)
          paintIcon(c,x-8*n*Math.cos(tilt),y-8*n*Math.sin(tilt),n,1,tilt,kind,color,travel)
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
      const r=z*(.1+.15*rest)
      c.lineWidth=z*(p.kind==='crit'?.044:.027)
      c.strokeStyle=p.blocked?sky:p.kind==='crit'?gold:color
      c.beginPath();c.arc(bx,by,r,0,tau);c.stroke()
      if(shape==='duang'&&!p.blocked)duang(c,{x:b.x,y:b.y-.41*z},rest,.28*z)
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
