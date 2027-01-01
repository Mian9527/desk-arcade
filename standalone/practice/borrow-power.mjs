// 同一拍里的扣能、伤害和充能保持同步，回流和转送只在命中后演示。
export const powerHit=.46
const ramp=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)))
const smooth=u=>u*u*(3-2*u)
export function powerTime(a,time){
  return time<a.impact?powerHit*ramp(time,a.start,a.impact):
    powerHit+(1-powerHit)*ramp(time,a.impact,a.finish)
}
export function powerPose(t){
  const wind=smooth(ramp(t,0,.19))*(1-smooth(ramp(t,.19,.32)))
  const punch=smooth(ramp(t,.19,.32))*(1-smooth(ramp(t,.49,.71)))
  return {lean:.2*punch-.14*wind,turn:.34*wind-.29*punch}
}
export function powerFlow(events,uid,t){
  const bolt=events.find(e=>e.source===uid&&e.type==='bolt')
  const gift=events.find(e=>e.source===uid&&e.type==='energy'&&e.n>0)
  const back=gift?ramp(t,powerHit,.69):0
  return {bolt,gift,beam:ramp(t,.26,powerHit),back,
    send:gift&&gift.target!==uid?ramp(t,.69,.84):0,
    glow:(.48*ramp(t,0,.21)+.52*back)*(1-ramp(t,.83,1))}
}

export function powerScene(c,t,z,pack,fist,events,uid,point){
  if(!pack||!fist||!z||t<=0||t>=1)return
  const {bolt,gift,beam,back,send,glow}=powerFlow(events,uid,t)
  const blue='#42dfff',gold='#ffca32',green='#46ffac'
  c.save()
  c.lineJoin=c.lineCap='round'
  function stroke(path,color,width){
    c.beginPath()
    c.moveTo(path[0].x,path[0].y)
    for(const p of path.slice(1))c.lineTo(p.x,p.y)
    c.strokeStyle=color;c.lineWidth=z*width;c.stroke()
  }
  function light(p,color,r){
    if(r<=0)return
    for(const [k,fill] of [[1,color+'44'],[.63,color+'99'],[.29,'#fff']]){
      c.beginPath();c.arc(p.x,p.y,z*r*k,0,Math.PI*2);c.fillStyle=fill;c.fill()
    }
  }
  // 金色脉冲沿蓝色放电路径折返，再沿腕部回到背包。
  function wire(a,b,color,u,tail,bend=0){
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy)||1
    const at=q=>{
      const n=q*12,i=Math.floor(n)
      const jag=j=>j===0||j===12?0:(j%2?1:-1)*Math.min(.073*z,len*.05)*(.83+.2*Math.cos(j*7))
      const d=jag(i)*(1-n+i)+jag(i+1)*(n-i)
      const curve=bend*4*q*(1-q)
      return {x:a.x+dx*q-dy*d/len+z*curve,y:a.y+dy*q+dx*d/len}
    }
    const path=[at(tail)]
    for(let i=1;i<12;i++)if(i/12>tail&&i/12<u)path.push(at(i/12))
    path.push(at(u))
    stroke(path,color+'60',.087)
    stroke(path,color,.043)
    stroke(path,'#fff',.016)
    return at
  }
  light(pack,back>.68?gold:blue,.165*glow)
  if(t<.33)light(fist,blue,.12*ramp(t,.09,.26))
  const enemy=bolt&&point(bolt)
  if(enemy&&beam>0&&t<(gift ? .69 : .54)){
    const fade=gift?back:ramp(t,powerHit,.54)
    const path=wire(fist,enemy,blue,beam,0)
    if(back>0){
      const u=ramp(back,0,.8)
      wire(fist,enemy,gold,1-u*.68,1-u)
      light(path(1-u),gold,.14)
      if(back>.76){
        const tip=wire(fist,pack,gold,ramp(back,.76,1),0,-.13)
        light(tip(ramp(back,.76,1)),gold,.1)
      }
    }else light(path(beam),blue,.105*(1-fade))
  }
  if(gift&&back===1){
    const ally=point(gift)
    if(ally){
      if(send>0&&t<.91){
        // 从侧面绕到胸前，避免由上而下送电时穿过接收者的脸。
        const bend=(ally.x<pack.x?-1:1)*(ally.y>pack.y ? 1.08 : .38)
        const tip=wire(pack,ally,green,send,ramp(t,.84,.91),bend)
        light(tip(send),green,.13)
      }
      const ready=gift.target===uid ? .69 : .82
      if(t>ready){
        const a=ramp(t,ready,ready+.04)*(1-ramp(t,.94,1))
        c.translate(ally.x,ally.y-z*(.04+.055*a))
        c.scale(z*a*1.36,z*a*1.36)
        c.fillStyle='#073b39';c.fillRect(-.16,-.097,.32,.194)
        c.strokeStyle=green;c.lineWidth=.019;c.strokeRect(-.16,-.097,.32,.194)
        c.fillStyle=green;c.fillRect(.16,-.04,.04,.08)
        for(let i=0;i<3;i++)c.fillRect(-.131+i*.092,-.067,.074,.134)
        c.fillStyle='#fff';c.beginPath();c.moveTo(.05,-.16);c.lineTo(-.078,.018)
        c.lineTo(-.009,.018);c.lineTo(-.043,.16);c.lineTo(.08,-.025);c.lineTo(.012,-.025);c.fill()
      }
    }
  }
  c.restore()
}
