import {weapon,fists,punchReach} from './weapons.mjs'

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
    case 'melon':
      for(const [r,k] of [[9,'#4fb766'],[7.3,cream],[6,col]]){
        c.beginPath();c.arc(8,-3,r,0,Math.PI);c.closePath();fill(k)
      }
      for(const x of [5,8,11])dot(x,-1,.45,ink)
      break
    case 'fiddle':
      rod('#995343',3,-3,0,16,0);poly(col,0,-6,8,-4,8,4,0,6)
      line(cream,1,1,0,14,0);poly(col,14,2,13,-5,18,-2,18,2)
      rod(cream,1,4,-8+q*4,9,5+q*4);break
    case 'ladder':
      for(const y of [-5,5])rod(col,2,-4,y,18,y)
      for(let x=-2;x<18;x+=6)rod(cream,1,x,-5,x,5)
      break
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
      rod(col,3,-4,3,17,3)
      for(let x=2;x<=17;x+=3)rod(col,1,x,2,x+1,-6)
      break
    case 'drill':
      box(-3,-4,7,8,col);poly(cream,4,-7,20,0,4,7)
      for(let i=0;i<3;i++){const x=6+4*i+(q*12)%4;line(ink,1.6,x-2,(20-x)*.45,x,-(20-x)*.45)}
      break
    case 'sword':
      rod(red,2,-4,0,6,0);poly(col,4,-3,16,-3,21,0,16,3,4,3)
      line(cream,1,5,0,18,0);rod(gold,2,4,-6,4,6);break
    case 'silk':
      rod(gold,2,-2,0,9,0);dot(10,0,8,col)
      for(let i=0;i<5;i++)oval(10+3*Math.cos(i*tau/5),3*Math.sin(i*tau/5),2,2,cream)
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
    case 'string':case 'static':case 'pulse':
      for(let i=0;i<2;i++){
        const dy=i*5-2,h=kind==='string'?3:7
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
    case 'drumstick':
      rod(cream,3,-2,0,7,0);dot(-2,-2,2,cream);dot(-2,2,2,cream);oval(12,0,8,6,'#eb742e');line(gold,2,9,-3,13,-3);break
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
const upright=new Set(['basketball','streetball','hoop','orbit','pump','keyboard','card','bell','clock',
  'gramophone','antenna','shield','weight','key','teapot','slate','buckle','mixer','bulldozer','pan'])
export function drawWeaponIcon(c,{shape,color}){
  c.save()
  c.translate(32,32)
  if(!upright.has(shape))c.rotate(-.48)
  c.scale(2,2)
  c.translate(-8,0)
  c.lineCap='round'
  c.lineJoin='round'
  icon(c,shape,color,.48)
  c.restore()
}

const lift=new Set(['phone','egg','melon','droplet','petal','talisman','streetball','vinyl','drumstick','grain','skewer','rim','shell','bell','star','brick','paper'])
const spin=new Set(['phone','basketball','streetball','melon','talisman','orbit','vinyl','drumstick','skewer','shell','bell','key','star','brick','paper'])
const sweep={ladder:-.76,card:-.4,eggshell:-1.25,rake:.84,comb:.76,halberd:-1,
  glove:.72,keyboard:-1.18,sickle:-.8,pear:-1.3,film:.84,weight:-1.38,barbell:-.69,feather:.25}
const flick={pan:.73,scoop:.55,bulldozer:.52,ladle:.44,fiddle:-.28,stamp:-1.05,mic:.41,slate:-.45,
  scepter:-.95,bottle:.38,melon:-.86,silk:-.64,hoop:.32,teapot:-.13,net:-.83,bell:-.54}
function paintIcon(c,x,y,k,sign,angle,shape,col,q){
  c.save()
  c.translate(x,y);c.scale(sign*k,k);c.rotate(angle)
  icon(c,shape,col,q)
  c.restore()
}

export function drawAttacks(c,paths,points,t,still=false){
  for(const p of paths){
    if(!still&&(t<p.start||t>p.finish))continue
    const a=points[p.from],b=points[p.to]
    if(!a||!b||a===b||!p.weapon)continue
    const {shape,shot,color,melee}=p.weapon
    const z=Math.min(a.w,a.h),sign=Math.sign(b.x-a.x)||(p.side?-1:1)
    // 一格的中侧是手，靠下是状态条。纵向出手略偏出卡面，避开五官。
    const origin=p.bounce?null:p.weapon.origin
    const ax=a.x+z*(origin?origin[0]:sign*.27),ay=a.y+z*(origin ? .5-origin[1] : .08)
    const bx=b.x-sign*z*(p.kind==='miss'?.36:.21),by=b.y+z*(p.kind==='miss'?-.18:.04)
    const angle=Math.atan2(by-ay,(bx-ax)*sign)
    const q=still?.24:clamp((t-p.start)/(p.end-p.start))
    const rest=still?0:clamp((t-p.end)/(p.finish-p.end))
    const size=z*.019
    c.save()
    c.lineCap='round';c.lineJoin='round'
    c.globalAlpha*=still?1:clamp((1-rest)*2)
    if(origin&&shape!=='thunderFists'&&q<.38){
      c.strokeStyle=color
      c.lineWidth=z*.025
      for(const radius of [.07,.12]){
        c.beginPath();c.arc(ax,ay,z*radius*(.6+q),0,tau);c.stroke()
      }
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
      const l=clamp((q-.38)/.62)
      if(l>0&&l<1){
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
      const release=fork?.5:.38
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
      if(!still&&(travel>0||p.bounce)&&rest<.25){
        const arc=lift.has(kind)?Math.min(z*.54,Math.min(sy,by)-z*.18):0
        const pos=r=>{
          const bounce=kind==='basketball'?(p.bounce?z*.26*(1-Math.abs(2*r-1))**2:-.68*z*r*(1-r)):fork?-.17*z*Math.sin(tau*r)**2:0
          return [sx+(bx-sx)*r,sy+(by-sy)*r-4*arc*r*(1-r)+bounce]
        }
        const [x,y]=pos(travel)
        c.beginPath()
        for(let i=5;i>=0;i--){
          const xy=pos(Math.max(0,travel-i*.042))
          if(i===5)c.moveTo(...xy)
          else c.lineTo(...xy)
        }
        c.strokeStyle=color+'90';c.lineWidth=z*.048;c.stroke()
        const roll=angle+(spin.has(kind)?travel*tau:0)
        const k=size*(throwSelf||p.bounce?1:.83)
        if(kind==='wave'){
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
