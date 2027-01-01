// 两种棋盘都按原日志顺序点火，同一个目标的第二次 burst 才是碰撞。
export const snapAt=.27
import {dragonWake} from './dragon-fist.mjs'
export function blastBeats(events,uid){
  const seen=new Set(),beats=[]
  for(const [i,e] of events.entries()){
    if(e.type!=='burst'||e.source!==uid)continue
    const crash=seen.has(e.target)
    seen.add(e.target)
    beats.push({i,event:e,crash,stun:crash&&events.some(v=>v.type==='stun'&&v.target===e.target&&v.source===uid)})
  }
  const gap=Math.min(.078,.37/Math.max(1,beats.length-1))
  return beats.map((beat,i)=>({...beat,end:.42+i*gap,damage:beat.event.n}))
}

const tau=Math.PI*2
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const v=clamp(x);return v*v*(3-2*v)}
const ink='#341535',gold='#ffbc18',white='#fff8d2'
export function directorPose(q){
  const lift=ease((q-.035)/.18)*(1-ease((q-.34)/.16))
  const fold=ease((q-.53)/.17)*(1-ease((q-.911)/.089))
  const snap=Math.sin(Math.PI*clamp((q-snapAt)/.095))
  return {lift,fold,snap,lean:.124*lift-.17*snap-.052*fold}
}
function stroke(c,pts,color,w,fill){
  c.beginPath();c.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(w){c.lineWidth=w;c.strokeStyle=color;c.stroke()}
}
function dot(c,x,y,r,color,edge,w){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
  if(edge){c.lineWidth=w;c.strokeStyle=edge;c.stroke()}
}
function star(c,n,r,inner,color,edge,w){
  const pts=[]
  for(let i=0;i<n*2;i++){
    const a=Math.PI*i/n,d=i%2?inner:r*(n>6?.92+.08*Math.cos(i*2.4):1)
    pts.push(d*Math.cos(a),d*Math.sin(a))
  }
  stroke(c,pts,edge,w,color)
}
function caption(c,value,size,fill){
  c.font='italic 1000 '+size+'px Arial,"Microsoft YaHei",sans-serif'
  c.textAlign='center';c.textBaseline='middle'
  c.lineWidth=size*.22;c.strokeStyle=ink;c.strokeText(value,0,size*.07)
  c.fillStyle='#c23213';c.fillText(value,0,size*.07)
  c.lineWidth=size*.12;c.strokeText(value,0,0)
  c.fillStyle=fill;c.fillText(value,0,0)
}
function seal(c,q,radius,tier){
  const accent=tier===3?'#04ecc5':tier===2?'#ff4321':gold
  const show=ease((q-.23)/.12)*(1-ease((q-.51)/.23))
  if(!show)return
  c.save();c.scale(1,.51);c.globalAlpha*=show
  const wave=clamp((q-snapAt)/.39)
  if(wave>0&&wave<1){
    c.save();c.globalAlpha*=.88*(1-wave)
    for(const k of [1,.93]){
      c.beginPath();c.arc(0,0,.53+wave*radius*k,0,tau)
      c.strokeStyle=k===1?white:accent;c.lineWidth=k===1?.036:.075;c.stroke()
    }
    c.restore()
  }
  c.rotate(.8*q);c.scale(.69*show,.69*show)
  for(const r of [.66,1.06,1.13]){
    c.beginPath();c.arc(0,0,r,0,tau)
    c.lineWidth=.043;c.strokeStyle=r===1.13?accent:white;c.stroke()
  }
  // 乾、兑、离、震、坤、艮、坎、巽。由内向外读取三爻。
  for(const trigram of [7,3,5,1,0,4,2,6]){
    for(let j=0;j<3;j++){
      const y=-.75-j*.106
      c.fillStyle=j===1?white:gold
      if(trigram&(1<<j))c.fillRect(-.22,y,.44,.066)
      else for(const x of [-.22,.045])c.fillRect(x,y,.175,.066)
    }
    c.rotate(tau/8)
  }
  c.restore()
}
function glove(c,x,y,r){
  c.save();c.translate(x,y);c.rotate(r)
  dot(c,0,0,.089,'#fff1d8',ink,.018)
  for(const u of [-.032,0,.032])stroke(c,[u,.012,u+.017,.059],'#966348',.009)
  dot(c,-.054,-.03,.035,white,ink,.011)
  c.restore()
}
function hands(c,q){
  const {lift,fold,snap}=directorPose(q)
  if(lift>0){
    c.save();c.globalAlpha*=lift
    const x=-.2-.36*lift,y=-.395-.25*lift+.068*snap
    const arm=[-.196,-.4,-.454,-.397,x,y]
    for(const [col,w] of [[ink,.154],['#e6730e',.126],[gold,.074]])stroke(c,arm,col,w)
    stroke(c,[x-.007,y+.047,x+.048,y+.109],ink,.134)
    stroke(c,[x-.007,y+.047,x+.048,y+.109],gold,.105)
    stroke(c,[x-.034,y+.06,x+.006,y+.104],white,.018)
    c.translate(x,y);c.rotate(-.26+snap*.52)
    dot(c,0,.01,.089,white,ink,.016)
    for(const path of [[-.05,0,-.075,-.112],[-.026,-.034,.032,-.135+snap*.1],[.045,.005,.08,-.077]]){
      stroke(c,path,ink,.061);stroke(c,path,white,.04)
    }
    if(snap>.01){
      c.translate(.04,-.143);c.rotate(q*6)
      star(c,8,.175*snap,.054*snap,white,'#f48408',.013)
    }
    c.restore()
  }
  if(fold>0){
    c.save();c.globalAlpha*=fold
    for(const side of [1,-1]){
      const x=side*.145*fold,y=side>0?-.425:-.49
      const path=side>0?[-.20,-.395,-.175,-.364,x,y]:[.235,-.568,.205,-.374,x,y]
      for(const [col,w] of [[ink,.158],['#e76b0b',.126],['#ffa518',.089]])stroke(c,path,col,w)
      const wrist=x-side*.096*fold
      stroke(c,[wrist,y-.05,wrist+side*.028,y+.058],ink,.061)
      stroke(c,[wrist,y-.05,wrist+side*.028,y+.058],gold,.038)
      glove(c,x,y,side*.72)
    }
    c.restore()
  }
}
function cloud(c,t,crash,tier){
  if(t<0||t>=1)return
  c.save()
  const pop=ease(t/.19),fade=1-ease((t-.39)/.61)
  c.globalAlpha*=fade
  c.scale(crash?1.06:.84,crash?1.06:.84)
  for(let i=0;i<12;i++){
    const a=i*2.4,d=(.23+.57*t)*(.74+.26*Math.sin(42*i))
    const x=Math.cos(a)*d,y=-Math.abs(Math.sin(a))*d-.09+.31*t*t
    c.save();c.translate(x,y);c.rotate(a+t*7)
    if(i%2)stroke(c,[-.06,.009,.084,-.011,-.026,.03],ink,.008,gold)
    else stroke(c,[-.034,0,.008,-.046,.052,-.01,.016,.044],ink,.012,'#9c6758')
    c.restore()
  }
  c.translate(0,-.115-.13*t)
  c.scale(pop,pop*.79)
  c.save();c.rotate(.17)
  if(tier===3)star(c,8,.78,.41,'#007672',gold,.034)
  star(c,13,.58,.273,tier===3?'#20ffe1':tier===2?'#e71b27':'#ff590c',ink,.026)
  star(c,13,.5,.19,gold,white,.014)
  c.restore()
  for(let i=0;i<7;i++){
    const a=tau*i/7+.22
    const x=Math.cos(a)*(.236+t*.12),y=Math.sin(a)*(.14+t*.12)
    dot(c,x,y,.134+.031*Math.cos(i*7),t<.51?'#ff8e0b':'#d29465',ink,.017)
    dot(c,x-.01,y-.042,.087,t<.51?'#ffde44':'#ffe2ac')
  }
  star(c,9,.354,.165,white,gold,.02)
  if(crash){
    c.rotate(-.164);c.scale(.01,.0126)
    caption(c,'BOOM!',22,'#fff270')
  }
  c.restore()
}

export function blastScene(c,{q,foot,z,beats,actor=true,width,faces=[],star:tier=1}){
  if(q<=0||q>=1||!foot||!z)return
  c.save();c.lineJoin='round';c.lineCap='round'
  c.save();c.translate(foot.x,foot.y);c.scale(z,z)
  const radius=beats.reduce((r,h)=>Math.max(r,Math.hypot(h.p.x-foot.x,2*(h.p.y-foot.y))/z),1)
  seal(c,q,radius,tier)
  if(actor)hands(c,q)
  c.restore()
  if(q>.115&&q<.45){
    const pop=ease((q-.115)/.074)*(1-ease((q-.368)/.082))
    const font=Math.min(27,Math.max(13,.213*z))
    const offset=3.17*font
    const x=Number.isFinite(width)&&width>0?Math.max(offset,Math.min(width-offset,foot.x)):foot.x
    c.save();c.translate(x,Math.max(1.25*font,foot.y-z*1.33-font*.49))
    c.rotate(-.065);c.scale(pop*font,pop*font)
    stroke(c,[-3,-.69,-2.25,-.93,2.86,-.78,3.07,.58,.15,.76,-.58,1.15,-.54,.717,-3.11,.55],ink,.113,'#ffdb39')
    c.scale(.01,.01);caption(c,'加点特效！',94,white);c.restore()
  }
  for(const h of beats){
    const age=q-h.end
    if(age<0||age>.23)continue
    c.save();c.translate(h.p.x,h.p.y);c.scale(z,z)
    // 前排立牌可能挡在后排起爆格前。只给爆破云裁出脸部空间。
    c.save()
    for(const face of faces){
      const x=(face.x-h.p.x)/z,y=(face.y-h.p.y)/z
      if(Math.abs(x)>.96||Math.abs(y+.16)>.91)continue
      c.beginPath();c.rect(-2,-2,4,4);c.moveTo(x+.29,y);c.ellipse(x,y,.29,.224,0,0,tau);c.clip('evenodd')
    }
    const u=age/(h.crash?.206:.15)
    if(u<1&&tier>1)for(const side of [-1,1]){
      dragonWake(c,tier,side*.09,-.12,.72*Math.sin(Math.PI*u),Math.PI/2+side*.91,u)
    }
    cloud(c,u,h.crash,tier)
    c.restore()
    if(h.stun&&h.head){
      c.translate((h.head.x-h.p.x)/z,(h.head.y-h.p.y)/z)
      c.globalAlpha*=clamp((.23-age)/.07)
      for(let i=0;i<3;i++){
        const a=i*tau/3+age*13
        c.save();c.translate(.26*Math.cos(a),.07*Math.sin(a));c.rotate(a)
        star(c,5,.084,.038,white,ink,.012);c.restore()
      }
    }
    c.restore()
  }
  c.restore()
}
