// 草原怒音。q 到命中为止，r 从命中到收势。倒放无需前一帧。
export const release=23/60
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
export function ramPose(q,r){
  const breath=ease(q/.27)*(1-ease((q-.27)/.15))
  const push=ease((q-.26)/.17)*(1-ease((q-.51)/.49))
  const nod=Math.sin(Math.PI*clamp(r/.84))**2
  const light=ease(q/.31)*(1-ease((r-.06)/.65))
  const hum=Math.sin(39*q+Math.PI*4*r)*ease((q-.15)/.21)*(1-ease(r/.79))
  return {lean:.16*breath-.22*push+.066*nod,lift:.07*breath-.036*push+.034*nod,
    light,hum,open:push-.57*breath,spread:push+.34*nod}
}

// 红绸随拍摆动，白羽按乐句展开。仅依据当前帧绘制，回拖无需保留粒子状态。
export function ramAccent(c,star,x,y,size,beat){
  if(!(size>0)||(star!==2&&star!==3))return
  c.save();c.translate(x,y);c.scale(size,size)
  c.lineJoin='round'
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    const wind=.16*Math.sin(beat*12+side*.6)
    if(star===2){
      c.beginPath();c.moveTo(.08,.015)
      c.bezierCurveTo(.32,-.48,.54,.2+wind,.96,-.29+wind)
      c.lineTo(.84,-.015+wind);c.lineTo(1,.056+wind)
      c.bezierCurveTo(.52,.43+wind,.43,-.19,.08,.17)
      c.closePath();c.fillStyle='#ef1736';c.fill()
      c.strokeStyle='#ffce5a';c.lineWidth=.043;c.stroke()
    }else{
      for(let i=0;i<4;i++){
        c.save();c.rotate(-.61+wind+i*.29)
        const w=1.09-i*.13
        c.beginPath();c.moveTo(.06,0);c.quadraticCurveTo(.43,-.22,w,-.14)
        c.quadraticCurveTo(.67,.25,.06,.09);c.closePath()
        c.fillStyle=i%2?'#bdeaff':'#fffef9';c.fill()
        c.strokeStyle='#2963de';c.lineWidth=.04;c.stroke();c.restore()
      }
    }
    c.restore()
  }
  c.rotate(Math.PI/4);c.fillStyle=star===3?'#1949dc':'#0dd7cf'
  c.strokeStyle='#ffdf57';c.lineWidth=.06
  c.fillRect(-.14,-.14,.28,.28);c.strokeRect(-.14,-.14,.28,.28);c.restore()
}

export function ramWave(c,start,end,q,r,z,miss,shot,star=1){
  if(!start||!end||!z)return
  c.save()
  c.lineCap='round'
  if(shot&&q<1){
    const t=clamp((q-release)/(1-release))
    const length=Math.min(.6*z,Math.hypot(shot.x-start.x,shot.y-start.y)*.76)
    ramAccent(c,star,shot.x,shot.y,z*.31*ease(t/.21),t)
    c.translate(shot.x,shot.y)
    c.rotate(Math.atan2(shot.y-start.y,shot.x-start.x))
    c.globalAlpha*=ease(t/.26)
    for(const s of [-1,1]){
      c.beginPath()
      c.moveTo(-length,s*.035*z)
      c.quadraticCurveTo(-length*.55,s*.15*z,-.09*z,s*.1*z)
      c.strokeStyle=star===3?'#9feaff':star===2?'#ff4562':'#ffe67d'
      c.lineWidth=.017*z
      c.stroke()
    }
  }else if(!miss&&r>0&&r<.84){
    const t=ease(r/.84)
    c.translate(end.x,end.y)
    c.globalAlpha*=(1-t)
    c.beginPath()
    c.arc(0,0,z*(.14+.48*t),0,Math.PI*2)
    c.strokeStyle=star===3?'#3272ff':star===2?'#ef1736':'#e88108'
    c.lineWidth=z*(.064-.04*t)
    c.stroke()
    c.strokeStyle='#fff5a0'
    c.lineWidth*=.54
    c.stroke()
    ramAccent(c,star,0,0,z*(.22+.33*t),t)
    for(let i=0;i<12;i++){
      c.rotate(Math.PI/6)
      const d=z*(.19+.54*t)
      c.beginPath();c.moveTo(d,0);c.lineTo(d+z*(i%3?.045:.108),0);c.stroke()
    }
  }
  c.restore()
}

// 草原开嗓的草浪按命中时刻到达。只从本次施法记录取目标，借招和回拖也一样。
export const bloom=.64
export function meadowTime(a,time){
  return time<a.impact?bloom*clamp((time-a.start)/(a.impact-a.start)):
    bloom+(1-bloom)*clamp((time-a.impact)/(a.finish-a.impact))
}
export function meadowPose(t){
  const breath=ease(t/.29)*(1-ease((t-.29)/.14))
  const sing=ease((t-.28)/.15)*(1-ease((t-.72)/.28))
  const light=ease(t/.34)*(1-ease((t-.72)/.28))
  return {lean:.12*breath-.075*sing,lift:.057*breath+.029*sing,
    hornLight:light,vibrato:sing*Math.sin(51*t),open:sing-.74*breath,spread:sing}
}

export function meadowTargets(events,uid,feet){
  const row=new Map()
  for(const e of events){
    if(e.source!==uid||!(e.n>0)||(e.type!=='heal'&&e.type!=='shield'))continue
    if(!row.has(e.target)){
      const p=feet(e)
      if(!p)continue
      row.set(e.target,{x:p.x,y:p.y,heal:false,shield:false})
    }
    row.get(e.target)[e.type]=true
  }
  return [...row.values()]
}

export function grass(c,x,y,h,wind,i){
  c.beginPath()
  c.moveTo(x-h*.15,y)
  c.quadraticCurveTo(x-h*.13,y-h*.64,x+wind*h,y-h)
  c.quadraticCurveTo(x+h*.13,y-h*.55,x+h*.15,y)
  c.fillStyle=['#199a69','#88d93c','#dbee55','#49bd61'][i%4]
  c.fill()
}
function daisy(c,x,y,r){
  c.save()
  c.translate(x,y)
  c.fillStyle='#fffef0'
  for(let i=0;i<5;i++){
    c.rotate(Math.PI*.4)
    c.beginPath();c.ellipse(0,-r*.62,r*.39,r*.62,0,0,Math.PI*2);c.fill()
  }
  c.fillStyle='#ffae16'
  c.beginPath();c.arc(0,0,.45*r,0,Math.PI*2);c.fill()
  c.restore()
}

function ramShield(c,p,z,u){
  c.save()
  c.translate(p.x,p.y-.25*z)
  const size=z*(.83+.17*ease(u/.43))
  c.scale(size,size)
  c.globalAlpha*=ease(u/.22)
  c.beginPath()
  c.moveTo(0,-.21)
  c.quadraticCurveTo(.12,-.14,.22,-.15)
  c.quadraticCurveTo(.23,.10,0,.22)
  c.quadraticCurveTo(-.23,.10,-.22,-.15)
  c.quadraticCurveTo(-.12,-.14,0,-.21)
  c.fillStyle='rgba(22,112,85,.49)';c.fill()
  c.lineWidth=.021;c.strokeStyle='#ffc22d';c.stroke()
  c.strokeStyle='#fffaad';c.lineWidth=.017
  for(const sign of [-1,1]){
    c.beginPath()
    c.moveTo(0,.12)
    c.quadraticCurveTo(.008*sign,-.15,.119*sign,-.094)
    c.bezierCurveTo(.224*sign,-.036,.107*sign,.095,.072*sign,.01)
    c.quadraticCurveTo(.062*sign,-.038,.113*sign,-.024)
    c.stroke()
  }
  c.restore()
}

export function meadowScene(c,foot,row,t,z,star=1){
  if(!foot||!z||t<=0||t>=1)return
  c.save()
  c.lineCap='round'
  c.globalAlpha*=1-ease((t-.84)/.16)
  const spread=ease((t-.3)/(bloom-.3)),rise=ease(t/.29)
  const after=clamp((t-bloom)/(1-bloom))
  const sway=Math.sin(18*t)
  ramAccent(c,star,foot.x,foot.y-.045*z,z*.51*rise*(1-spread),t)
  for(let i=0;i<17;i++){
    const x=(i-8)/8
    grass(c,foot.x+x*z*.34*rise,foot.y+z*(.038-.047*x*x),
      z*rise*(.068+.052*Math.sin(7*i)**2),x*.47+sway*.22,i)
  }
  for(const p of row){
    const dx=p.x-foot.x,dy=p.y-foot.y,d=Math.hypot(dx,dy)
    if(spread>0&&d>.08*z&&after<.6){
      c.save()
      c.globalAlpha*=1-ease(after/.6)
      const n=Math.min(32,Math.ceil(d/z*14))
      for(let i=0;i<=n;i++){
        const f=i/n
        if(f>spread)break
        const x=foot.x+dx*f,y=foot.y+dy*f
        const h=z*(.068+.069*Math.sin(i*2+t*11)**2)*ease((spread-f+.09)/.19)
        const wind=.27*sway+.65*dx/d
        grass(c,x,y,h,wind,i)
        grass(c,x+.034*z,y+.016*z,h*.78,wind-.33,i+2)
        if(i%6===3)daisy(c,x,y-h,z*.024)
      }
      c.translate(foot.x+dx*spread,foot.y+dy*spread)
      ramAccent(c,star,0,-.14*z,z*.28,spread)
      c.rotate(Math.atan2(dy,dx))
      for(let i=0;i<3;i++){
        c.fillStyle=i===1?'#fff385':'#bdf45b'
        c.beginPath()
        c.ellipse(-i*.072*z,(i-1)*.087*z,.071*z,.019*z,.32*(i-1),0,Math.PI*2)
        c.fill()
      }
      c.restore()
    }
    if(after<=0)continue
    if(p.heal){
      const grow=ease(after/.32)
      ramAccent(c,star,p.x,p.y-z*(.12+.21*after),z*.38*grow,after)
      for(let i=0;i<13;i++){
        const x=(i-6)/6
        const h=z*grow*(.09+.074*Math.sin(i*4)**2)
        const wind=.42*x+.24*sway
        const px=p.x+x*z*.315,py=p.y+z*(.057-.062*x*x)
        grass(c,px,py,h,wind,i)
        if(i%3===0)daisy(c,px+h*wind,py-h,z*grow*(i%2?.034:.047))
      }
    }
    if(p.shield)ramShield(c,p,z,after)
  }
  c.restore()
}

// 天堂级返场。以实际复活帧为界，空中阶段不提前生成角色或改变血条。
export const returnBeat=.56
export function heavenTime(a,time){
  return time<a.impact?returnBeat*clamp((time-a.start)/(a.impact-a.start)):
    returnBeat+(1-returnBeat)*clamp((time-a.impact)/(a.finish-a.impact))
}
export function heavenPose(t){
  const breath=ease(t/.19)*(1-ease((t-.19)/.14))
  const call=ease((t-.16)/.18)*(1-ease((t-.65)/.31))
  const light=ease(t/.3)*(1-ease((t-.69)/.3))
  return {lean:.11*breath+.064*call,tilt:.24*call+.07*breath,
    hornLight:light,vibrato:call*Math.sin(56*t),open:call-.53*breath,spread:call}
}
export function returnPose(t){
  const u=clamp((t-returnBeat)/(1-returnBeat))
  const glide=clamp(u/.55)
  const fall=.56*glide+.44*glide**4
  const press=Math.sin(Math.PI*clamp((u-.55)/.13))**2
  const hop=clamp((u-.68)/.24)
  const lift=.83*(1-fall)+.128*4*hop*(1-hop)
  const flap=Math.sin(31*u)
  return {lift,press,flap,wing:1-ease((u-.36)/.085),
    tilt:.078*Math.sin(12*u)*(1-glide)-.103*press,
    halo:.53*ease((u-.55)/.13)-.17*ease((u-.72)/.12),fade:1-ease((u-.79)/.18)}
}

function feather(c,x,y,k,turn){
  c.save();c.translate(x,y);c.rotate(turn);c.scale(k,k)
  c.fillStyle='#fffef2';c.strokeStyle='#e5bd64';c.lineWidth=.06
  c.beginPath();c.moveTo(0,.6)
  c.quadraticCurveTo(-.55,.06,.12,-.62)
  c.quadraticCurveTo(.45,.05,.21,.18)
  c.lineTo(.08,.18);c.lineTo(.17,.28);c.closePath();c.fill();c.stroke()
  c.beginPath();c.moveTo(-.11,.78);c.lineTo(.08,-.22);c.stroke()
  c.restore()
}
function angel(c,head,foot,z,t){
  const {flap,wing,halo,fade,press}=returnPose(t)
  if(wing>0)for(const sign of [-1,1]){
    c.save()
    c.translate(foot.x+sign*.25*z,foot.y-.49*z)
    c.scale(sign*z*wing,z*wing)
    c.rotate(-.22+.33*flap)
    for(let i=0;i<4;i++){
      c.rotate(.225)
      const w=.43-.055*i
      c.beginPath();c.moveTo(0,.063)
      c.quadraticCurveTo(.024,-.092,w,-.23)
      c.bezierCurveTo(w+.015,-.092,w*.51,.043,0,.063)
      c.fillStyle=i%2?'#fff8dd':'#fffef9';c.fill()
      c.strokeStyle='#deb86a';c.lineWidth=.014;c.stroke()
    }
    c.restore()
  }
  if(press>0){
    c.beginPath();c.ellipse(foot.x,foot.y,(.33+.13*press)*z,.077*z,0,0,Math.PI*2)
    c.strokeStyle='#ffdd79';c.lineWidth=z*.03*press;c.stroke()
  }
  if(fade<=0)return
  c.save()
  c.globalAlpha*=fade
  c.translate(head.x+.062*halo*z,head.y-z*(.112+.03*flap))
  c.rotate(halo)
  c.beginPath();c.ellipse(0,0,.207*z,.055*z,0,0,Math.PI*2)
  c.strokeStyle='#ca7416';c.lineWidth=.048*z;c.stroke()
  c.strokeStyle='#ffdc44';c.lineWidth=.033*z;c.stroke()
  c.strokeStyle='#fff9b9';c.lineWidth=.012*z;c.stroke()
  c.restore()
  if(halo>0)for(let i=0;i<6;i++){
    const a=i*Math.PI/3,r=z*(.16+.21*(1-fade))
    c.fillStyle='#ffdf62'
    c.beginPath();c.arc(head.x+r*Math.cos(a),head.y-.11*z+r*.51*Math.sin(a),
      .034*z*4*fade*(1-fade),0,Math.PI*2);c.fill()
  }
}

// 云层和光柱只铺在己方受援者上方。翅膀与光环跟随实际投影。
export function heavenScene(c,t,z,source,team,guest,star=1){
  if(!source||!z||t<=0||t>=1)return
  const open=ease((t-.12)/.31),glow=ease((t-.26)/.3)*(1-ease((t-.62)/.26))
  const row=[source,...team,...(guest?[guest.floor]:[])]
  const left=Math.min(...row.map(p=>p.x)),right=Math.max(...row.map(p=>p.x))
  const mid=(left+right)*.5,sky=Math.max(.2*z,Math.min(...row.map(p=>p.y))-1.9*z)
  c.save();c.lineCap='round'
  if(glow>0)for(const p of row){
    c.save();c.globalAlpha*=glow
    for(let i=0;i<3;i++){
      const w=(.35-.105*i)*z
      c.beginPath();c.moveTo(p.x-w*.34,sky);c.lineTo(p.x+w*.34,sky)
      c.lineTo(p.x+w,p.y);c.lineTo(p.x-w,p.y);c.closePath()
      c.fillStyle=['rgba(255,202,55,.09)','rgba(255,232,139,.1)','rgba(255,255,219,.13)'][i];c.fill()
    }
    c.beginPath();c.ellipse(p.x,p.y,.36*z,.092*z,0,0,Math.PI*2)
    c.strokeStyle='#fff1a1';c.lineWidth=.023*z;c.stroke()
    ramAccent(c,star,p.x,p.y-.05*z,z*.49*glow,t)
    c.restore()
  }
  if(open>0&&t<.83){
    c.save();c.globalAlpha*=open*(1-ease((t-.58)/.25))
    for(const s of [-1,1]){
      const len=(right-left)*.5+.72*z
      c.save()
      c.translate(mid+s*open*.39*z,sky+z*(.04*Math.sin(8*t+s)-.032))
      c.scale(s*len,z)
      c.beginPath()
      c.moveTo(.09,.073)
      c.bezierCurveTo(-.04,.073,-.014,-.105,.14,-.105)
      c.bezierCurveTo(.15,-.25,.25,-.32,.35,-.235)
      c.bezierCurveTo(.42,-.49,.6,-.425,.63,-.21)
      c.bezierCurveTo(.71,-.28,.81,-.224,.827,-.084)
      c.bezierCurveTo(1,-.124,1.06,.12,.91,.12)
      c.quadraticCurveTo(.74,.155,.6,.106)
      c.quadraticCurveTo(.47,.18,.31,.088)
      c.quadraticCurveTo(.2,.14,.09,.073)
      c.closePath()
      c.fillStyle='#fffdf3';c.fill()
      c.lineWidth=.023;c.strokeStyle='#ffc053';c.stroke()
      c.beginPath();c.moveTo(.08,.026)
      c.quadraticCurveTo(.22,-.058,.32,.034)
      c.quadraticCurveTo(.46,-.044,.61,.035)
      c.quadraticCurveTo(.81,-.021,.94,.063)
      c.quadraticCurveTo(.74,.121,.6,.077)
      c.quadraticCurveTo(.47,.15,.31,.062)
      c.quadraticCurveTo(.2,.105,.08,.026)
      c.fillStyle=star===3?'#99ceff':star===2?'#ff866c':'#ffe7a2';c.fill()
      c.restore()
    }
    ramAccent(c,star,mid,sky+.03*z,z*.7*open,t)
    c.restore()
  }
  if(t>.27)for(const p of row){
    for(let i=0;i<3;i++){
      const v=clamp((t-.27-i*.056)/.59)
      if(v<=0||v>=1)continue
      c.save();c.globalAlpha*=Math.sin(v*Math.PI)
      const drift=(i%2?1:-1)*(.33+.114*Math.sin(9*v+i))
      feather(c,p.x+drift*z,sky+(p.y-sky)*v,.108*z,1.13*Math.sin(v*7+i))
      c.restore()
    }
  }
  if(guest&&t>=returnBeat)angel(c,guest.head,guest.foot,guest.z,t)
  c.restore()
}
