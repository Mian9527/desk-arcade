import {strand,orbit,stars,thunderSeal} from './whip-shot.mjs'
import {taiji} from './flat.mjs'

export const stormDuration=1.19
export const flatStormEnd=.81
const tau=2*Math.PI
const clamp=t=>Math.max(0,Math.min(1,t))
const ease=t=>{const u=clamp(t);return u*u*(3-2*u)}
const mix=(a,b,k)=>a+(b-a)*k

function swim(c,start,end,k,i,t,star){
  const s=i?1:-1,dx=end.x-start.x,dy=end.y-start.y
  const light=i?'#fff8ff':'#aa5dff',dark=i?'#7131aa':'#43107c'
  const p=u=>({x:start.x+dx*u,y:start.y+dy*u+s*.35*Math.sin(Math.PI*u)})
  const head=p(k),trail=p(Math.max(0,k-.38))
  thunderSeal(c,star,head,.18,t)
  strand(c,trail,head,s*.041,t*61,.046,1,star)
  const angle=Math.atan2(dy+s*.35*Math.PI*Math.cos(k*Math.PI),dx)
  c.save();c.translate(head.x,head.y);c.rotate(angle)
  c.scale(.168,s*.168)
  const tail=.65*Math.sin(t*64)
  c.beginPath();c.moveTo(.06,-.68)
  c.bezierCurveTo(.96,-.82,1.06,.52,.17,.69)
  c.bezierCurveTo(-.93,.93,-1.02,-.73,-1.87,tail)
  c.quadraticCurveTo(-1.87,tail-.8,-1.29,tail-.54)
  c.quadraticCurveTo(-.55,tail-.21,.06,-.68)
  c.closePath()
  c.strokeStyle=dark;c.lineWidth=.24;c.stroke()
  c.fillStyle=light;c.fill();c.strokeStyle=i?'#ce8aff':'#f2deff';c.lineWidth=.093;c.stroke()
  c.beginPath();c.arc(.136,0,.236,0,tau);c.fillStyle=i?'#550684':'#fff';c.fill()
  c.restore()
}

export function stormScene(c,t,z,teacher,horse,hits,star=1){
  if(!(z>0)||t<=0||t>=stormDuration||!hits.length||[...teacher,...horse].some(p=>!p))return
  const point=p=>({x:p.x/z,y:p.y/z})
  const center=hands=>point({x:(hands[0].x+hands[1].x)/2,y:(hands[0].y+hands[1].y)/2})
  const start=center(horse),palm=center(teacher)
  const phase=53*t,alpha=c.globalAlpha
  c.save();c.scale(z,z);c.lineCap=c.lineJoin='round'
  if(t<.423){
    c.globalAlpha=alpha*ease(t/.09)*ease((.423-t)/.12)
    for(const wrist of horse){
      const p=point(wrist)
      orbit(c,p,.105,.083,phase,.037,star)
      if(t>.15)strand(c,p,start,.034,phase,.03,1,star)
    }
    if(t>.178){
      const k=ease((t-.178)/.123)
      strand(c,start,palm,.072,phase,.082,k,star)
      strand(c,start,palm,-.081,phase+2,.028,k,star)
    }
  }
  if(t<.678){
    const catchUp=ease((t-.073)/.205),turn=ease((t-.285)/.298)
    const r=catchUp*(.173+.115*turn)
    c.globalAlpha=alpha*ease((.678-t)/.11)
    if(r>0){
      taiji(c,palm.x,palm.y,r,tau*turn,'#ede1ff',t<.293?'#191123':'#650cac')
      if(t>.284){
        thunderSeal(c,star,palm,r*1.39,t)
        orbit(c,palm,r*1.17,r*1.17,phase,.038,star)
        c.save();c.translate(palm.x,palm.y);c.rotate(tau*turn)
        strand(c,{x:0,y:-r},{x:0,y:0},r*.45,phase,.022,1,star)
        strand(c,{x:0,y:0},{x:0,y:r},-r*.45,phase,.022,1,star)
        c.restore()
      }
    }
  }
  hits.forEach(({at,point:target,head,stun},i)=>{
    const launch=.573+.043*i,age=t-at
    if(!target||t<launch||age>.289)return
    const end=point(target)
    c.globalAlpha=alpha
    if(age<0){
      swim(c,palm,end,clamp((t-launch)/(at-launch)),i,t,star)
      return
    }
    if(age<.182){
      const u=age/.182,r=.09+.31*u
      c.globalAlpha=alpha*(1-u*u)
      thunderSeal(c,star,end,r*1.27,t)
      orbit(c,end,r,r*.79,phase,.046,star)
      for(let j=0;j<8;j++){
        const a=tau*j/8+i*.31,d=(j%2?1.26:1.65)*r
        const x=Math.cos(a),y=Math.sin(a)
        strand(c,{x:end.x+.52*r*x,y:end.y+.52*r*y},
          {x:end.x+d*x,y:end.y+d*y},.026,phase+j,.024,1)
      }
    }
    if(stun&&head){
      c.globalAlpha=alpha*ease((.289-age)/.08)
      stars(c,point(head),age/.289)
    }
  })
  c.restore()
}

export function stormHits(events,owner,times){
  const hits=[]
  events.forEach((e,i)=>{
    if(e.source!==owner)return
    if(e.type==='bolt'){
      hits.push({event:e,at:times?.[i]??(hits.length?.895:.78),stun:false})
    }else if(e.type==='stun'&&hits.at(-1)?.event.target===e.target)hits.at(-1).stun=true
  })
  return hits
}

// 两张原画共用以鞋底为基准的局部坐标。袖子、发光、传电的端点都取同一帧的腕点。
export function masterPose(t,side){
  const wind=ease(t/.204)
  const cast=ease((t-.155)/.106)*ease((.475-t)/.148)
  const back=ease((t-.425)/.178)*ease((stormDuration-t)/.128)
  const spin=wind*tau,load=ease(t/.065)*ease((.31-t)/.13)
  const hands=[[-153/674,339/674],[140/674,274/674]].map(([x,y],i)=>{
    const s=i?1:-1
    x+=s*.148*Math.sin(spin)*load
    y+=s*.16*Math.cos(spin)*load
    x=mix(x,.185*side+s*.101,cast)
    y=mix(y,.552+s*.09,cast)
    return {x:mix(x,.062*s,back),y:mix(y,.387,back),reach:cast*.78,behind:back>.6}
  })
  return {hands,lean:side*(.135*cast-.075*load-.023*back),sink:.079*load-.019*back}
}

export function teacherPose(t,side){
  const hold=ease(t/.226)*ease((stormDuration-t)/.255)
  const push=ease((t-.524)/.096)*ease((.955-t)/.221)
  const angle=tau*ease((t-.258)/.298)
  const hands=[[-98/420,247/420],[105/420,192/420]].map(([x,y],i)=>{
    const s=i?1:-1
    return {x:mix(x,mix(.207*s*Math.cos(angle),.235*side+s*.121,push),hold),
      y:mix(y,mix(.482+.139*s*Math.sin(angle),.466+s*.098,push),hold),
      reach:.15*hold+.64*push}
  })
  return {hands,lean:side*(.154*push-.057*hold),sink:.083*hold-.061*push}
}

// 取 u12 的原拳面和白色袖口。重绘肩到手腕一段，身体随双掌前倾，鞋底不移。
export function teacherPaint(c,image){
  const cut=new Path2D('M11 170 Q18 124 88 134 L111 167 L98 251 L59 273 H0 V170Z M239 190 H324 V280 H249 L226 251Z')
  const fists=[
    new Path2D('M28 179 Q29 130 78 141 Q111 150 104 185 L83 219 Q55 237 29 207Z'),
    new Path2D('M240 227 Q255 195 284 207 Q312 220 287 257 Q253 281 240 251Z')
  ]
  return (_,side,frame)=>{
    c.resetTransform();c.clearRect(0,0,800,800)
    const scale=674/420
    c.translate(400-163*scale,400+(.52*420-430)*scale);c.scale(scale,scale)
    c.save();c.transform(1,0,-frame.lean,1-frame.sink,400*frame.lean,400*frame.sink)
    c.drawImage(image,0,0,326,419)
    c.globalCompositeOperation='destination-out';c.fill(cut);c.restore()
    c.lineCap='round'
    for(const [i,{x,y,reach}] of frame.hands.entries()){
      const s=i?1:-1,sx=163+s*63+frame.lean*211,sy=189+211*frame.sink
      const wx=163+x*420,wy=430-y*420
      const ex=(sx+wx)*.5+s*34,ey=(sy+wy)*.5+51-35*reach
      c.beginPath();c.moveTo(sx,sy);c.quadraticCurveTo(ex,ey,wx,wy)
      for(const [width,color] of [[60,'#160d21'],[53,'#f1c798'],[49,'#2a172e'],[35,'#422b44']]){
        c.strokeStyle=color;c.lineWidth=width;c.stroke()
      }
      c.save();c.translate(wx,wy);c.rotate(.31*side*reach)
      c.scale(1+.23*reach,1+.23*reach)
      c.beginPath();c.ellipse(0,13,34,29,0,0,tau)
      c.fillStyle='#ffebd1';c.fill();c.strokeStyle='#1b1022';c.lineWidth=4;c.stroke()
      const open=frame.hands[i].open||0
      if(open>.04){
        // 伸掌时指尖从拳面上方展开，掌心朝外。
        for(let j=-1;j<=1;j++){
          c.beginPath();c.ellipse(j*20,-16-(j?12:19)*open,12,15+9*open,.17*j,0,tau)
          c.fillStyle='#291f30';c.fill();c.stroke()
          c.beginPath();c.ellipse(j*20,-17-(j?13:20)*open,6,9,.17*j,0,tau)
          c.fillStyle='#b18276';c.fill()
        }
      }
      c.save();c.translate(i?-268:-65,i?-238:-183);c.clip(fists[i]);c.drawImage(image,0,0,326,419);c.restore()
      if(open){
        c.globalAlpha=open
        c.beginPath();c.ellipse(0,0,31,24,0,0,tau);c.fillStyle='#211928';c.fill()
        c.beginPath();c.ellipse(0,1,19,14,0,0,tau);c.fillStyle='#ae7b70';c.fill()
      }
      c.restore()
    }
  }
}
