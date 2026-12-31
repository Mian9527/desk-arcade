// 满血队员没有 heal 事件，按这一拍记录的加速期限补齐。
export function peonyTeam(f,head,events){
  const healed=new Set(events.filter(e=>e.type==='heal'&&e.source===head.source).map(e=>e.target))
  return f.units.filter(u=>u.side===head.side&&(healed.has(u.uid)||u.hp>0&&u.haste>=f.beat+2))
}

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const q=clamp(x);return q*q*(3-2*q)}
const tau=Math.PI*2
export const bloomAt=.67
export const claps=[.34,.358,.401,.44,.461,.515,.533,.577,.608,.637,.673,.711,.76,.783,.842]
export function danceTime(a,t){
  return t<a.impact?bloomAt*clamp((t-a.start)/(a.impact-a.start)):
    bloomAt+(1-bloomAt)*clamp((t-a.impact)/(a.finish-a.impact))
}
export function courtDance(t){
  const spread=ease((t-.04)/.21)*(1-ease((t-.58)/.23))
  return {angle:1.27*spread,turn:ease((t-.17)/.36),bow:.24*Math.sin(Math.PI*ease((t-.72)/.28))}
}

const gold='#ffe18a'
export function petal(c,x,y,r,a,color){
  c.save()
  c.translate(x,y);c.rotate(a);c.scale(r,r)
  c.beginPath();c.moveTo(0,0)
  c.bezierCurveTo(-.17,-.33,-.54,-.98,-.09,-1)
  c.quadraticCurveTo(.02,-.9,.14,-1)
  c.bezierCurveTo(.54,-.91,.22,-.31,0,0)
  c.fillStyle=color;c.fill()
  c.lineWidth=.034;c.strokeStyle=gold;c.stroke()
  c.restore()
}
function peony(c,p,r,t,large){
  if(r<1)return
  c.save();c.translate(p.x,p.y);c.scale(r,.43*r)
  for(let j=0;j<(large?3:2);j++){
    const n=(large?14:9)-j*2
    for(let i=0;i<n;i++)petal(c,0,0,1-j*.22,tau*i/n+j*.3+t*.6,['#ae0c40','#f13252','#ff8b85'][j])
  }
  c.fillStyle=gold;c.beginPath();c.arc(0,0,.23,0,tau);c.fill()
  c.restore()
}
function speedRing(c,p,z,t){
  c.save();c.translate(p.x,p.y);c.scale(z,z*.45)
  c.strokeStyle='#ff9e0c';c.lineWidth=.068
  c.beginPath();c.arc(0,0,.42,0,tau);c.stroke()
  c.strokeStyle='#fff5af';c.lineWidth=.027;c.stroke()
  c.fillStyle='#fff5af'
  for(let i=0;i<3;i++){
    c.rotate(tau/3)
    const a=t*8
    c.beginPath();c.arc(0,0,.48,a-.86,a);c.stroke()
    c.save();c.rotate(a);c.beginPath();c.moveTo(.42,0);c.lineTo(.54,0);c.lineTo(.48,.14);c.fill();c.restore()
  }
  c.restore()
}
export function peonyScene(c,t,foot,crown,team,z){
  if(t<=0||t>=1||!z)return
  c.save()
  c.globalAlpha*=1-ease((t-.86)/.14)
  const flash=Math.sin(Math.PI*clamp(t/.27))
  if(flash>0){
    c.save();c.translate(crown.x,crown.y);c.rotate(t*4)
    c.fillStyle='#fffac5';c.shadowColor='#ff9c12';c.shadowBlur=z*.09
    c.beginPath()
    for(let i=0;i<16;i++){
      const a=tau*i/16,r=flash*z*(i%2?.035:.165)
      c.lineTo(r*Math.cos(a),r*Math.sin(a))
    }
    c.fill();c.restore()
  }
  const open=ease((t-.14)/.26)
  // 前排紧贴主舞时让花影透出队友的脸。
  const crowded=team.some(p=>p.y>foot.y+.25*z&&p.y<foot.y+1.25*z&&Math.abs(p.x-foot.x)<.52*z)
  c.save()
  if(crowded)c.globalAlpha*=.32
  peony(c,foot,z*open*(.76-.43*ease((t-.48)/.23)),t,true)
  c.restore()
  for(let i=0;i<18&&open>0;i++){
    const u=clamp((t-.23-i%5*.033)/.53)
    if(u===0||u===1)continue
    const a=i*2.4+t*3
    petal(c,foot.x+z*(.48+.58*u)*Math.cos(a),foot.y+z*(.21*Math.sin(a)-4*u*(1-u)*(1.07+i%4*.13)),
      z*.116*Math.sin(Math.PI*u),a+u*6,i%2?'#ff4160':'#ffabb3')
  }
  for(const [i,p] of team.entries()){
    const delay=i*.085/Math.max(1,team.length-1)
    for(let j=0;j<4;j++){
      const u=clamp((t-.36-delay-j*.024)/.30)
      if(!u||u===1)continue
      const h=Math.sin(Math.PI*u)
      petal(c,foot.x+(p.x-foot.x)*u+z*.23*h*Math.cos(j*2+u*4),
        foot.y+(p.y-foot.y)*u-z*h*(.63+j*.14),z*.135*h,u*7+j,j%2?'#ff6382':'#f9274a')
    }
    if(t<bloomAt)continue
    const grow=ease((t-bloomAt-delay)/.095)
    if(p!==foot)peony(c,p,z*.34*grow,t,false)
    speedRing(c,p,z*(.75+.25*grow),t)
  }
  c.restore()
}
