// 时间按整招长度归一化。只从已发生的事件取目标，反伤打断时不补齐五鞭。
export const whipTimes=Object.freeze([.29,.43,.55,.645,.82])
export const whipHeight=[.65,.42,.63,.52,.78]
export const flatWhipEnd=.81
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const u=clamp(x);return u*u*(3-2*u)}
const mix=(a,b,k)=>a+(b-a)*k
const tau=2*Math.PI

export function whipHits(events,uid){
  const hits=[]
  for(const e of events){
    if(e.source!==uid)continue
    if(e.type==='bolt'&&hits.length<5)hits.push({event:e,at:whipTimes[hits.length]})
    if(e.type==='stun'&&hits.length===5&&hits[4].event.target===e.target)hits[4].stun=true
  }
  return hits
}

// 腕点在去锅原画的坐标系中。只变形上身，出手和残影共用这组关键帧。
const home=[0,0,-153/674,339/674,140/674,274/674]
const poses=[
  [0,...home],
  [.055,-.05,.06,-.32,.56,.31,.40],
  [.115,-.08,.09,-.12,.63,.09,.36],
  [.17,-.09,.10,.042,.51,-.08,.51],
  [.215,-.11,.11,-.19,.34,.18,.61],
  [.29,.12,.018,-.24,.81,.11,.41],
  [.35,-.08,.067,-.12,.51,.36,.63],
  [.43,.15,.04,-.16,.41,.44,.49],
  [.49,.08,.08,.058,.54,.22,.34],
  [.55,-.13,.02,-.43,.59,.13,.48],
  [.595,-.07,.09,-.28,.36,.29,.74],
  [.645,.12,.02,-.36,.68,.39,.38],
  [.686,-.05,.065,-.42,.72,.43,.7],
  [.74,-.055,0,-.26,.986,.25,.986],
  [.77,-.06,0,-.22,.965,.23,.965],
  [.82,.16,.12,.012,.37,.31,.39],
  [.86,.13,.11,.002,.36,.29,.37],
  [.93,-.036,.04,-.095,.54,.094,.53],
  [1,...home]
]
export function whipPose(t,side,count){
  t=clamp(t)
  const last=whipTimes[count-1]??0
  const interrupted=count<5&&t>last
  const sample=interrupted?last:t
  const next=poses.findIndex((v,i)=>i&&v[0]>=sample)
  const a=poses[next-1],b=poses[next]
  const k=ease((sample-a[0])/(b[0]-a[0]))
  const weight=interrupted?1-ease((t-last)/.145):1
  const [lean,sink,lx,ly,rx,ry]=home.map((v,i)=>mix(v,mix(a[i+1],b[i+1],k),weight))
  const snap=Math.max(0,...whipTimes.slice(0,count).map(at=>1-Math.abs(t-at)/.053))
  const active=t>.34&&t<.48?1:0
  const hands=[[lx,ly],[rx,ry]].map(([x,y],i)=>({
    x,y,reach:snap*(t>.56||i===active?1:.12)
  }))
  return {lean:side*lean,sink,hands}
}

// 先画深紫外沿，再画电芯。所有折点取自播放进度，慢放或回拖时不随机闪动。
// 二星雷切，三星八卦。只由时间驱动，暂停、倒带与合拍共用同一套相位。
const violet=['#420672','#9934fa','#eed5ff']
const azure=['#09286b','#008aff','#7bffff']
const gold=['#520b72','#ff9e17','#fff28f']
const ink=star=>star===3?gold:star===2?azure:violet
export function thunderSeal(c,star,p,r,t){
  if(!(star>1&&r>0))return
  c.save();c.translate(p.x,p.y);c.scale(r,r)
  const [edge,light,core]=ink(star)
  c.rotate(t*4)
  c.lineJoin='round'
  for(let i=0;i<(star===3?8:4);i++){
    c.rotate(star===3?tau/8:tau/4)
    c.beginPath()
    if(star===2){
      c.moveTo(-.69,-.85);c.lineTo(.19,-1.16);c.lineTo(.03,-.91)
      c.lineTo(.79,-1.05);c.lineTo(-.28,-.65);c.lineTo(-.1,-.92);c.closePath()
    }else{
      c.moveTo(-.32,-.8);c.lineTo(.32,-.8)
      for(let j=0;j<3;j++){
        const y=-.97-.155*j
        c.moveTo(-.28,y)
        if(i&(1<<j)){c.lineTo(-.08,y);c.moveTo(.08,y)}
        c.lineTo(.28,y)
      }
    }
    c.lineWidth=.174;c.strokeStyle=edge;c.stroke()
    c.lineWidth=.102;c.strokeStyle=light;c.stroke()
    if(star===2){c.fillStyle=core;c.fill()}
    else{c.lineWidth=.055;c.strokeStyle=core;c.stroke()}
  }
  c.restore()
}
function discharge(c,width,star){
  const [edge,light,core]=ink(star)
  for(const [color,k] of [[edge,1],[light,.64],[core,.26],['#fff',.12]]){
    c.strokeStyle=color;c.lineWidth=width*k;c.stroke()
  }
}

export function strand(c,from,to,bend,phase,width,travel,star=1){
  const x=to.x-from.x,y=to.y-from.y
  const length=Math.hypot(x,y)||1
  c.beginPath()
  for(let i=0;i<=24;i++){
    const k=i/24*travel
    const offset=Math.sin(Math.PI*k)*(bend+.043*Math.sin(47*k+phase)+.02*Math.sin(86*k-phase))
    c.lineTo(from.x+x*k-y/length*offset,from.y+y*k+x/length*offset)
  }
  discharge(c,width,star)
}

export function orbit(c,p,rx,ry,phase,width,star=1){
  c.beginPath()
  for(let i=0;i<=44;i++){
    const angle=tau*i/44,k=1+.048*Math.sin(13*angle+phase)
    c.lineTo(p.x+rx*k*Math.cos(angle),p.y+ry*k*Math.sin(angle))
  }
  discharge(c,width,star)
}

export function stars(c,head,k){
  c.save();c.translate(head.x,head.y)
  for(let i=0;i<3;i++){
    const a=i*tau/3+k*4
    c.save();c.translate(.185*Math.cos(a),.05*Math.sin(a));c.rotate(a)
    c.beginPath()
    for(let j=0;j<10;j++){
      const r=j%2?.029:.074
      c.lineTo(r*Math.cos(j*tau/10),r*Math.sin(j*tau/10))
    }
    c.closePath();c.lineWidth=.015;c.strokeStyle='#561584';c.stroke()
    c.fillStyle='#ffe572';c.fill();c.restore()
  }
  c.restore()
}

export function whipScene(c,t,z,hands,hits,star=1){
  if(!(z>0)||!hits.length||t<=0||t>=1||hands.some(h=>!h))return
  const point=p=>({x:p.x/z,y:p.y/z})
  const [l,r]=hands.map(point),mid={x:(l.x+r.x)/2,y:(l.y+r.y)/2}
  const phase=t*67
  c.save();c.scale(z,z);c.lineCap=c.lineJoin='round'
  const alpha=c.globalAlpha*ease(t/.095)*ease((hits.at(-1).at+.17-t)/.14)
  c.globalAlpha=alpha
  for(const hand of [l,r])orbit(c,hand,.101,.085,phase,.033,star)
  if(t<.25){
    thunderSeal(c,star,mid,.31,t)
    strand(c,l,r,.095*Math.sin(phase*.45),phase,.041,1,star)
    orbit(c,mid,.28,.126,phase,.024,star)
  }
  if(hits.length>=4&&t>.555&&t<.712){
    c.globalAlpha=alpha*Math.sin(Math.PI*(t-.555)/.157)
    orbit(c,mid,.33+(t-.555)*2.1,.166,phase,.044,star)
  }
  if(hits.length===5&&t>.68&&t<.84){
    c.globalAlpha=alpha*ease((t-.68)/.05)*ease((.84-t)/.04)
    strand(c,l,r,-.042,phase,.072,1,star)
    orbit(c,mid,.112,.112,phase,.053,star)
  }
  hits.forEach(({at,point:target,head,stun,event},i)=>{
    const age=t-at,heavy=i===4
    const lead=[.105,.083,.076,.065,.052][i],tail=heavy?.115:.066
    if(!target||age < -lead||age>=(heavy?.18:.1))return
    const end=point(target),travel=ease(1+age/lead)
    const from=heavy?mid:i%2?r:l
    const dir=Math.sign(end.x-from.x)||1
    c.globalAlpha=alpha*ease(travel*3)*ease(1-age/tail)
    if(heavy){
      const apex={x:end.x-dir*.074,y:Math.min(end.y-.61,mid.y-.32)}
      thunderSeal(c,star,apex,.25*travel,t)
      strand(c,mid,apex,-.18*dir,phase,.073,Math.min(1,travel*2),star)
      if(travel>.5){
        strand(c,apex,end,.036,phase,.128,travel*2-1,star)
        strand(c,apex,end,-.106,phase+.5,.038,travel*2-1,star)
      }
    }else{
      const bend=[.24,-.068,-.28,.33][i]*dir
      strand(c,from,end,bend,phase,.048,travel,star)
      strand(c,from,end,bend*.72,phase+2,.016,travel,star)
    }
    if(age<0)return
    const u=clamp(age/(heavy?.15:.096))
    c.globalAlpha=alpha*(1-u)
    const radius=(heavy?.36:.19)*(.45+u)
    thunderSeal(c,star,end,radius*1.28,t)
    orbit(c,end,radius,radius*.79,phase,.035,star)
    c.beginPath()
    for(let n=0;n<10;n++){
      const a=n*tau/10+.33,x=Math.cos(a)*radius,y=Math.sin(a)*radius
      c.moveTo(end.x+x*.66,end.y+y*.66)
      c.lineTo(end.x+x*1.25-y*.12,end.y+y*1.25+x*.12)
      c.lineTo(end.x+x*(n%2?1.43:1.8),end.y+y*(n%2?1.43:1.8))
    }
    discharge(c,heavy?.041:.023)
    if(stun&&head){
      c.globalAlpha=alpha
      stars(c,point(head),age/.18)
    }
  })
  c.restore()
}
