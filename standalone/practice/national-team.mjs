import {dragonHead} from './dragon-fist.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const tau=Math.PI*2
const ink='#29162d',gold='#ffad12',light='#fff1a4',jade='#55f8db'
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
export const palmContact=.259

// 两面盾沿用合拍的真实生效帧，动画只读取时间，不修改战斗状态。
export function guardClock(a,t){
  return t<=a.impact?.66*clamp((t-a.start)/(a.impact-a.start)):
    .66+.34*clamp((t-a.impact)/(a.finish-a.impact))
}
export function pairPose(q){
  const wind=ease(q/.135)*(1-ease((q-.155)/.094))
  const meet=ease((q-.153)/(palmContact-.153))*(1-ease((q-.31)/.18))
  const turn=ease((q-.47)/.215)*(1-ease((q-.887)/.113))
  return {wind,meet,turn,lean:.105*wind-.145*meet+.105*turn}
}
function oval(c,x,y,w,h,color,edge,pen=.015,angle=0){
  c.beginPath();c.ellipse(x,y,w,h,angle,0,tau)
  if(color){c.fillStyle=color;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=pen;c.stroke()}
}
function path(c,xy,color,edge,w){
  c.beginPath();c.moveTo(xy[0],xy[1])
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1])
  if(color){c.closePath();c.fillStyle=color;c.fill()}
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
}
function arm(c,p,end,dir,z,dragon,meet){
  c.save()
  c.translate(p.x,p.y);c.scale(dir*z,z)
  const x=dir*(end.x-p.x)/z,y=(end.y-p.y)/z
  const bend=[0,0,x*.42,y*.45+.038*(1-meet),x,y]
  for(const [col,w] of [[ink,.143],[dragon?'#ef7610':'#453044',.113],[dragon?'#ffbc26':'#221d2c',.069]])path(c,bend,null,col,w)
  c.translate(x,y)
  if(dragon){
    oval(c,-.081,0,.037,.084,gold,ink)
    oval(c,-.071,0,.018,.068,light)
    oval(c,0,0,.093,.092,'#ffdfc4',ink)
    for(let i=0;i<4;i++)oval(c,.041,i*.038-.061,.057,.026,'#fff8e7',ink,.009)
    oval(c,-.005,.054,.051,.034,'#ffeece',ink,.01,.28)
  }else{
    oval(c,-.058,.038,.055,.083,'#fff7db',ink,.013,-.46)
    oval(c,.01,0,.074,.097,'#241832',ink)
    for(let i=0;i<4;i++){
      const px=-.048+i*.034,py=-.091+.011*(i-1.4)**2
      oval(c,px,py,.023,.059,'#352641',ink,.008,(i-1.5)*.15)
      oval(c,px,py-.019,.012,.018,'#d59386')
    }
    oval(c,.063,-.006,.029,.052,'#38283d',ink,.009,.45)
    oval(c,.01,.009,.047,.039,'#d59386')
  }
  c.restore()
}
function gleam(c,x,y,d){
  c.save();c.translate(x,y);c.scale(d,d)
  path(c,[0,-1,.21,-.16,.79,0,.19,.15,0,1,-.18,.17,-.79,0,-.19,-.15],light,gold,.056)
  c.restore()
}
function spark(c,u){
  if(u<0||u>=1)return
  c.save();c.globalAlpha*=1-ease(u)
  for(let i=0;i<13;i++){
    c.rotate(tau/13)
    const r=(.09+.24*ease(u))*(i%2?1:.68)
    path(c,[r*.4,-.013,r+.085,0,r*.4,.014],i%2?gold:light,'#ff8510',.007)
  }
  gleam(c,0,0,.193*(1-u))
  c.restore()
}
// 盘龙和两条阴阳鱼同向绕转，盾面共用同一枚金龙头。
function coil(c,phase,star){
  c.save();c.rotate(phase)
  for(let i=0;i<32;i++){
    const t=i/31,a=-4.7+4.7*t,r=.27+.64*t
    const w=.021+.126*t
    oval(c,r*Math.cos(a),r*Math.sin(a),w,w*1.06,gold,'#ae4707',.019)
    oval(c,(r+.047*t)*Math.cos(a),(r+.047*t)*Math.sin(a),w*.41,w*.36,light)
  }
  c.translate(.88,0);c.rotate(1.69);c.scale(.42,.42)
  dragonHead(c,.67,star)
  c.restore()
}
function fish(c,phase){
  c.save();c.rotate(phase)
  oval(c,0,0,1,1,'#fffef5')
  c.beginPath();c.arc(0,0,1,-Math.PI/2,Math.PI/2)
  c.fillStyle='#18132a';c.fill()
  for(const i of [-1,1]){
    oval(c,0,i*.5,.502,.502,i<0?'#18132a':'#fffef5')
    oval(c,0,i*.5,.155,.155,i<0?'#fffef5':'#18132a')
  }
  c.restore()
}
function crest(c,p,z,q,star){
  const grow=ease((q-.283)/.154)
  if(!grow||q>=.68)return
  const split=ease((q-.548)/.112)
  const turn=ease((q-.283)/.315)
  c.save();c.translate(p.x,p.y)
  c.scale(z,z)
  for(const side of [-1,1]){
    c.save();c.translate(side*split*.47,-.164+.07*grow+split*.1)
    const r=(.08+.248*grow)*(1-.61*split)
    c.scale(r,r);c.globalAlpha*=(1-split)*grow
    c.beginPath();c.rect(side<0?-2:0,-2,2,4);c.clip()
    oval(c,0,0,1.13,1.13,ink,gold,.083)
    fish(c,tau*turn)
    oval(c,0,0,1,1,null,light,.044)
    coil(c,tau*turn-.54,star)
    c.restore()
  }
  c.restore()
}
function shield(c,center,z,dragon,dir,q,star){
  const u=ease((q-.558)/.102),shine=clamp((q-.66)/.214)
  if(!u||q>=1)return
  c.save()
  c.translate(center.x,center.y);c.scale(.312*z*u,.312*z*u)
  c.globalAlpha*=u*(1-ease((q-.874)/.126))
  const rim=star===3?'#34ffdc':star===2?'#ff5228':dragon?gold:jade
  if(star>1)for(const s of [-1,1]){
    c.save();c.scale(s,1)
    if(star===2)path(c,[.56,-.28,1.27,-1.26,1.13,-.52,1.43,-.71,.74,.53],rim,gold,.06)
    else for(let i=0;i<3;i++){
      c.translate(0,.32)
      path(c,[.54,-1.12,1.39-i*.13,-1.58,.99,-.78,.57,-.62],'#009787',gold,.07)
    }
    c.restore()
  }
  const border=[0,-1.03,.44,-.83,.91,-.71,.85,.23,.62,.7,0,1.15,-.62,.7,-.85,.23,-.91,-.71,-.44,-.83]
  path(c,border,dragon?'#923509aa':'#093d47b5',ink,.15)
  path(c,border,null,rim,.106)
  path(c,border,null,'#fffddd',.036)
  c.save();c.scale(.64,.64)
  if(dragon)coil(c,-1.24+u*.85,star)
  else{fish(c,-.58);oval(c,0,0,1,1,null,light,.064)}
  c.restore()
  if(shine>0&&shine<1){
    const peak=Math.sin(Math.PI*shine)
    for(const s of [-1,1]){
      path(c,[s*.82,-.36,s*(.92+.44*peak),-.6,s*.86,.05],rim,light,.039)
      gleam(c,s*.86,-.58+shine,peak*.22)
    }
    gleam(c,dir*(shine*1.72-.86),-.82,.34*peak)
  }
  c.restore()
}

export function nationalTeam(c,q,z,dragon,panda,star=1){
  if(!dragon||!panda||!z||q<=0||q>=1)return
  const {meet,wind,turn}=pairPose(q)
  const dir=dragon.body.x<=panda.body.x?1:-1
  const center=mix(dragon.body,panda.body,.5)
  const vertical=Math.abs(dragon.body.x-panda.body.x)<.53*z
  if(vertical)center.x+=dir*.45*z
  c.save();c.lineJoin='round';c.lineCap='round'
  if(q<.47){
    const contactY=center.y-.164*z
    c.save();c.globalAlpha*=ease(q/.075)*(1-ease((q-.345)/.125))
    for(const [person,s,isFist] of [[dragon,dir,true],[panda,-dir,false]]){
      const from=person.hand
      const end=mix({x:from.x-s*.056*z*wind,y:from.y+.052*z*wind},
        {x:center.x-s*z*(isFist?.094:.086),y:contactY},meet)
      if(!person.animated)arm(c,from,end,s,z,isFist,meet)
    }
    c.restore()
    c.save();c.translate(center.x,contactY);c.scale(z,z)
    spark(c,(q-palmContact)/.127)
    c.restore()
  }
  crest(c,center,z,q,star)
  for(const [person,s,isDragon] of [[dragon,-dir,true],[panda,dir,false]]){
    const p=mix(center,person.body,ease((q-.552)/.108))
    p.y+=z*.114*turn;p.x+=s*z*.144*turn
    shield(c,p,z,isDragon,s,q,star)
  }
  c.restore()
}
