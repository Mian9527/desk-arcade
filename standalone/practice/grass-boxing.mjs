import {ramAccent} from './ram-shot.mjs'

// 草原拳击赛。拳、治疗及反击只认当前合拍的逐条记录。
export const boutLength=1.19
const contacts=[.38,.62,.91]
const clamp=t=>Math.min(1,Math.max(0,t))
function ease(t){const x=clamp(t);return x*x*(3-2*x)}
const arc=t=>Math.sin(Math.PI*clamp(t))
export function boutHits(events,singer,boxer){
  const hits=[]
  for(const [i,e] of events.entries()){
    if(e.type==='burst'&&e.source===boxer&&hits.length<3)
      hits.push({i,event:e,at:contacts[hits.length],index:hits.length})
    if(e.type==='heal'&&e.source===singer&&hits.length)hits.at(-1).heal=e
  }
  return hits
}

export function boutPose(t,hits){
  const tap=arc((t-.045)/.16),win=arc((t-1)/.19)
  let thrust=0,load=0,shout=0,hit
  for(const h of hits){
    const age=t-h.at,wind=h.index===2?.21:.135
    if(age< -wind||age>.098)continue
    hit=h
    thrust=ease((age+wind*.67)/(wind*.67))*(1-ease(age/.098))
    load=arc((age+wind)/wind)
    shout=arc((age+.095)/.19)
  }
  const upper=hit?.index===2,hook=hit?.index===1
  return {tap,win,hit,thrust,load,shout,
    lean:.11*load-(upper?.22:.16)*thrust+.058*tap,
    turn:(hook?-.5:.22)*load+(hook?.38:-.19)*thrust,
    sink:(upper?.22:.067)*load-.028*thrust}
}

// 从 331×443 的原画裁下拳套。只补出手套挡住的红袖和金边，不覆盖五官。
export function boutArt(image){
  if(!image?.naturalWidth||typeof document==='undefined')return null
  const make=()=>{
    const canvas=document.createElement('canvas')
    canvas.width=331;canvas.height=443
    return canvas
  }
  const body=make(),c=body.getContext('2d')
  c.drawImage(image,0,0,331,443)
  const gloves=[]
  for(const [i,d] of [
    'M74 196 Q82 155 118 157 Q153 156 164 193 Q171 221 138 227 Q113 263 85 235 Q69 224 74 196Z',
    'M198 194 Q205 157 241 157 Q277 156 288 194 Q297 226 272 241 Q248 253 224 229 Q190 224 198 194Z'
  ].entries()){
    const path=new Path2D(d),layer=make(),pen=layer.getContext('2d')
    pen.clip(path);pen.drawImage(image,0,0,331,443)
    gloves.push(layer)
    c.save();c.clip(path);c.fillStyle='#581329';c.fillRect(0,0,331,443)
    c.translate(i?244:117,202);c.scale(i?1:-1,1)
    c.fillStyle='#a51e39'
    c.beginPath();c.ellipse(7,4,41,39,0,0,Math.PI*2);c.fill()
    c.lineWidth=6;c.strokeStyle='#e8a12f';c.beginPath();c.arc(12,0,32,.05,2.8);c.stroke()
    c.restore()
  }
  return {body,gloves}
}

function ring(c,a,b,z,t){
  const show=ease(t/.14)*(1-ease((t-1.02)/.17))
  if(!show)return
  const x=(a.x+b.x)/2,y=(a.y+b.y)/2
  const w=(Math.abs(b.x-a.x)/2+.62*z)*show,h=(Math.abs(b.y-a.y)/2+.23*z)*show
  c.save();c.translate(x,y)
  c.beginPath();c.ellipse(0,0,w,h,0,0,Math.PI*2)
  c.fillStyle='rgba(87,176,65,.30)';c.fill()
  c.strokeStyle='#eaf897';c.lineWidth=.022*z;c.stroke()
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/12,px=w*Math.cos(angle),py=h*Math.sin(angle)
    c.beginPath();c.moveTo(px-z*.039,py)
    c.lineTo(px-z*.018,py-z*show*(.048+.028*(i%2)));c.lineTo(px,py)
    c.lineTo(px+z*.036,py-z*show*.066);c.lineTo(px+z*.04,py)
    c.fillStyle=i%2?'#86d349':'#dae94d';c.fill()
  }
  const posts=[[-.88,-.66],[.88,-.66],[.96,.73],[-.96,.73]]
  for(const [i,[sx,sy]] of posts.entries()){
    const [ex,ey]=posts[(i+1)%4]
    // 后绳贴近地面，避开立牌的脸和手。
    for(const j of [1,2]){
      c.beginPath();c.moveTo(w*sx,h*sy-j*.061*z*show)
      c.quadraticCurveTo(w*(sx+ex)/2,h*(sy+ey)/2-(j*.061-.053)*z*show,w*ex,h*ey-j*.061*z*show)
      c.lineWidth=.019*z;c.strokeStyle=j===2?'#ff3646':'#fff1b6';c.stroke()
    }
  }
  for(const [sx,sy] of posts){
    c.beginPath();c.moveTo(w*sx,h*sy);c.lineTo(w*sx,h*sy-.19*z*show)
    c.strokeStyle='#511732';c.lineWidth=.078*z;c.stroke()
    c.strokeStyle='#ff5246';c.lineWidth=.05*z;c.stroke()
  }
  c.restore()
}
function leaves(c,hit,target,z,u){
  if(!target||u<=0||u>=1)return
  c.save()
  c.globalAlpha*=ease((u-.095)/.19)*(1-ease((u-.66)/.34))
  for(let i=0;i<10;i++){
    if(u<=i*.023)continue
    const q=ease((u-i*.023)/.59),spin=15*q+i*1.82
    const x=hit.x+(target.x-hit.x)*q+Math.cos(spin)*z*(.08+.19*q)
    const y=hit.y+(target.y-hit.y)*q+z*(.088*Math.sin(spin)-.23*arc(q))
    c.save();c.translate(x,y);c.rotate(spin)
    c.beginPath();c.ellipse(0,0,z*.073,z*.027,0,0,Math.PI*2)
    c.fillStyle=i%2?'#bbff52':'#26d984';c.fill()
    c.restore()
  }
  if(u>.46){
    c.translate(target.x,target.y)
    for(let i=0;i<6;i++){
      c.rotate(Math.PI/3)
      c.beginPath();c.ellipse(.08*z,0,.075*z,.039*z,0,0,Math.PI*2)
      c.fillStyle='#fffde2';c.fill()
    }
    c.beginPath();c.arc(0,0,.049*z,0,Math.PI*2);c.fillStyle='#ffd43a';c.fill()
  }
  c.restore()
}
function impact(c,p,z,u,i){
  if(u<0||u>=1)return
  c.save();c.translate(p.x,p.y);c.globalAlpha*=1-ease(u)
  for(let j=0;j<9;j++){
    c.rotate(Math.PI*2/9)
    const r=z*(.125+u*.18)
    c.beginPath();c.moveTo(r,0);c.lineTo(r+z*(j%2?.126:.074)*(i===2?1.65:1),0)
    c.lineWidth=z*.041;c.strokeStyle=i===2?'#ffd825':'#ff374e';c.stroke()
    c.lineWidth=z*.016;c.strokeStyle='#fff4ba';c.stroke()
  }
  c.restore()
}

function arms(c,art,shoulders,pose,z,dir){
  if(!art)return
  const {tap,win,hit,thrust,load}=pose
  const active=hit?(hit.index===1?-dir:dir):0
  for(const s of (active===-1?[1,-1]:[-1,1])){
    const a=shoulders[s===1?1:0],k=s===active?thrust:0
    const guardX=a.x+z*s*(.043-.058*tap),guardY=a.y-z*(.048+.04*tap+(s===dir?.36:.025)*win)
    let x=guardX,y=guardY,angle=s*.08
    if(s===active){
      const hook=hit.index===1,upper=hit.index===2
      // 拳套前缘触到下巴，腕点停在命中火花后方。
      x+=(hit.p.x-guardX-dir*z*(upper?.11:.137))*k-dir*z*load*(hook?.19:.073)
      y+=(hit.p.y-guardY+(upper?.084:0)*z)*k+z*(upper?.25*load:hook?-.16*arc(k):.019*load)
      angle+=dir*k*(upper?.21:hook?1.32:.91)
    }
    // 袖口与拳套共享腕点，摆拳绕肩，勾拳从下方收肘。
    const jointX=(x+a.x)/2+s*.058*z*(1-k),jointY=(a.y+y)/2+z*(.145-.115*k)
    for(const [w,col] of [[.165,'#30122b'],[.134,'#9e1932'],[.079,'#dd273d']]){
      c.beginPath();c.moveTo(a.x,a.y);c.quadraticCurveTo(jointX,jointY,x,y)
      c.strokeStyle=col;c.lineWidth=z*w;c.stroke()
    }
    c.save();c.translate(x,y);c.rotate(angle)
    const r=z*(1.08+k*(hit?.index===2?.65:.39))
    c.drawImage(art.gloves[s===1?1:0],-(s===1?244:117)*r/443,-202*r/443,331*r/443,r)
    c.restore()
  }
}
export function boxingScene(c,t,z,lead,box,hits,dir,star=1){
  if(t<=0||t>=boutLength||!hits.length||!box||!lead||!z)return
  c.save();c.lineCap='round';c.lineJoin='round'
  const pose=boutPose(t,hits)
  const p=pose.hit?.p??hits[0].p
  ring(c,box.floor??box.foot,{x:p.x,y:p.floor??p.y+.55*z},z,t)
  if(box.flat&&box.art){
    c.save();c.translate(box.foot.x,box.foot.y);c.rotate(-dir*pose.lean)
    c.drawImage(box.art.body,-.374*z,-z*(1-pose.sink),.748*z,z*(1-pose.sink));c.restore()
  }
  arms(c,box.art,box.shoulders,pose,z,dir)
  if(pose.hit&&pose.shout>.01){
    const i=pose.hit.index
    ramAccent(c,star,lead.x-dir*z*.745,lead.y+.12*z,z*.38*pose.shout,t)
    c.save();c.translate(lead.x-dir*z*.745,lead.y-z*.098)
    c.rotate(-dir*.18);c.globalAlpha*=ease(pose.shout*3)
    c.textAlign='center';c.textBaseline='middle'
    c.font='900 '+Math.max(16,Math.round(z*(i===2?.395:.335)*(.8+.24*pose.shout)))+'px sans-serif'
    c.lineWidth=z*.058;c.strokeStyle='#481633';c.fillStyle=i===2?'#ffdb43':'#fff5a5'
    const word=['哈！','嘿！','嚯！'][i]
    c.strokeText(word,0,0);c.fillText(word,0,0);c.restore()
  }
  for(const h of hits){
    const age=t-h.at
    impact(c,h.p,z,age/.145,h.index)
    leaves(c,h.p,h.to,z,age/.237)
    if(h.to&&age>0&&age<.237){
      const u=age/.237,k=ease(u/.76)
      ramAccent(c,star,h.p.x+(h.to.x-h.p.x)*k,h.p.y+(h.to.y-h.p.y)*k-z*.23*arc(k),z*.31*arc(u),u)
    }
  }
  c.restore()
}
