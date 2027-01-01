const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const pulse=(t,a,b)=>t<=a||t>=b?0:Math.sin(Math.PI*(t-a)/(b-a))
const tau=Math.PI*2
export const pearHit=.67
export function pearTime(a,time){
  return time<a.impact?pearHit*clamp((time-a.start)/(a.impact-a.start)):
    pearHit+(1-pearHit)*clamp((time-a.impact)/(a.finish-a.impact))
}

// 救场只按本次加速记录选人，治疗和解晕分别核对实际事件及出招前状态。
export function cheerTeam(events,source,before=[]){
  return events.filter(e=>e.type==='cheer'&&e.source===source).map(e=>({
    uid:e.target,pos:e.to,stunned:before.some(u=>u.uid===e.target&&u.stun>0),
    heal:events.find(h=>h.type==='heal'&&h.source===source&&h.target===e.target&&h.n>0)
  }))
}

export function cheerPose(t){
  const thump=pulse(t,.045,.25)**2+pulse(t,.26,.465)**2
  const open=ease((t-.46)/.17)*(1-ease((t-.84)/.16))
  return {thump,open,lift:.055*open-.026*thump,lean:.18*open-.085*thump}
}

export function cheerScene(c,art,at,team,z,t){
  if(t>=1||!team.length)return
  const {open,thump}=cheerPose(t),top=at(0,1),chest=at(0,.46)
  const wave=clamp((t-.54)/.4),age=clamp((t-pearHit)/(1-pearHit))
  c.save()
  c.lineCap=c.lineJoin='round'
  c.globalAlpha*=1-ease((t-.89)/.11)
  if(wave>0&&wave<1){
    const radius=Math.max(...team.map(v=>Math.hypot(v.x-chest.x,v.y-chest.y)),z)
    for(let i=0;i<3;i++){
      const u=clamp(wave*1.36-i*.18)
      if(!u||u>=1)continue
      c.save();c.globalAlpha*=(1-u)*.95
      c.beginPath();c.ellipse(chest.x,chest.y,radius*u*1.3,radius*u*.93,0,0,tau)
      c.strokeStyle=i===1?'#fff9bb':'#ffbc14';c.lineWidth=z*.044;c.stroke();c.restore()
    }
  }
  for(const v of team){
    const h=v.h||z
    if(v.stunned&&age<.47){
      const split=age/.47
      c.save();c.globalAlpha*=1-split
      for(let i=0;i<3;i++){
        const a=t*10+i*tau/3
        c.save();c.translate(v.x+Math.cos(a)*h*(.28+.26*split),v.y-h*(1.26+.12*split)+Math.sin(a)*h*(.072+.15*split))
        c.rotate(t*6+i)
        c.fillStyle='#ffef4c';c.strokeStyle='#823800';c.lineWidth=.016*h
        for(let j=0;j<5;j++){
          c.rotate(tau/5);c.beginPath()
          const d=split*h*.23
          c.moveTo(d,0)
          c.lineTo(d+.035*h,-.025*h);c.lineTo(d+.1*h,0);c.lineTo(d+.035*h,.025*h)
          c.closePath();c.fill();c.stroke()
        }
        c.restore()
      }
      c.restore()
    }
    if(t<pearHit)continue
    c.save();c.translate(v.x,v.y);c.scale(h,h)
    if(v.heal){
      const y=-1.25*ease(age/.19),g=c.createLinearGradient(0,0,0,y-.01)
      g.addColorStop(0,'#28fa95b3');g.addColorStop(.72,'#51ffaf42');g.addColorStop(1,'#51ffaf00')
      c.fillStyle=g;c.fillRect(-.36,y,.72,-y)
      for(const s of [-1,1]){
        c.fillStyle='#a4ffbd';c.fillRect(s*.34,y,.018,-y)
        const b=-.26-((age*1.34+(s+1)*.19)%1)
        c.fillRect(s*.28-.078,b-.023,.156,.046);c.fillRect(s*.28-.023,b-.078,.046,.156)
      }
    }
    for(let i=0;i<3;i++){
      c.strokeStyle=i===1?'#fff9af':'#ffc324';c.lineWidth=.037
      c.beginPath();c.ellipse(0,-.03-i*.053,.49,.15,age*-.22,age*10+i*2,age*10+i*2+3.4);c.stroke()
    }
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(s*.28,.04);c.quadraticCurveTo(s*.59,-.05,s*.41,-.45-.09*Math.cos(18*age));c.stroke()
    }
    c.restore()
  }
  if(art)for(const s of [-1,1]){
    const fx=s>0?470:179,fy=s>0?336:309
    const home=at(fx/627-.5,1-fy/627),arm=at(s*.139,.45)
    const hand=at(s*(.105+.026*s),.43)
    const x=home.x+(hand.x-home.x)*thump+s*.24*z*open
    const y=home.y+(hand.y-home.y)*thump-.23*z*open
    if(open>0){
      for(const [width,color] of [[.14,'#2c1722'],[.108,'#e89217'],[.063,'#ffda48']]){
        c.strokeStyle=color;c.lineWidth=z*width;c.beginPath();c.moveTo(arm.x,arm.y)
        c.quadraticCurveTo(x-s*.065*z,arm.y+.056*z*open,x,y);c.stroke()
      }
    }
    c.save();c.translate(x,y);c.rotate(s*(.26*open-.3*thump))
    c.drawImage(art.fists[s>0?1:0],-fx*z/627,-fy*z/627,z,z);c.restore()
  }
  if(thump>.55){
    c.strokeStyle='#ffdc42';c.lineWidth=.027*z
    for(let i=0;i<8;i++){
      const a=i*tau/8,x=Math.cos(a)*z*thump,y=Math.sin(a)*z*thump
      c.beginPath();c.moveTo(chest.x+.05*x,chest.y+.05*y);c.lineTo(chest.x+.19*x,chest.y+.19*y);c.stroke()
    }
  }
  if(open>.02){
    c.save();c.translate(top.x,top.y-.25*z);c.rotate(-.075);c.scale(open,open)
    c.font='1000 '+Math.max(17,.27*z)+'px "Microsoft YaHei",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.lineWidth=.066*z;c.strokeStyle='#72300d';c.fillStyle='#ffe151'
    c.strokeText('还有谁！',0,0);c.fillText('还有谁！',0,0);c.restore()
  }
  c.restore()
}

export function pearCast(events,unit){
  if(!unit)return
  const hit=events.find(e=>e.type==='burst'&&e.source===unit.uid)
  const shield=events.find(e=>e.type==='shield'&&e.source===unit.uid&&e.target===unit.uid)
  return {hit,shield,power:clamp(1-unit.hp/unit.max)}
}

export function pearRush(t){
  if(t>=1)return {guard:0,clap:0,load:0,drive:0,punch:0,lean:0,dip:0}
  const clap=pulse(t,.06,.24)**2+pulse(t,.24,.42)**2
  const guard=ease(t/.13)*(1-ease((t-.82)/.18))
  const load=ease((t-.36)/.14)*(1-ease((t-.5)/.12))
  const drive=ease((t-.49)/.18)*(1-ease((t-.71)/.24))
  const punch=ease((t-.56)/.11)*(1-ease((t-.71)/.16))
  const lean=.17*drive-.15*load+.038*clap
  return {guard,clap,load,drive,punch,lean,dip:.035*clap+.16*load+.06*drive}
}

export function pearScene(c,art,at,target,z,side,t,cast){
  if(!art||t>=1)return
  const {guard,clap,load,punch}=pearRush(t),{power,hit,shield}=cast
  const chest=at(0,.46),foot=at(0,0),top=at(0,1)
  const fire=ease((t-.1)/.28)*(1-ease((t-.63)/.24))
  c.save()
  c.lineJoin=c.lineCap='round'
  function rays(p,n,r,angle,color){
    c.strokeStyle=color;c.lineWidth=.019*z
    for(let i=0;i<n;i++){
      const a=angle+tau*i/n,x=r*Math.cos(a),y=r*Math.sin(a)
      c.beginPath();c.moveTo(p.x+.48*x,p.y+.48*y);c.lineTo(p.x+x,p.y+y);c.stroke()
    }
  }
  if(fire){
    c.save();c.globalAlpha*=fire
    for(const s of [-1,1])for(let i=0;i<6;i++){
      const phase=t*32+i*2+s,x=foot.x+s*z*(.18+.043*i)
      const y=foot.y-z*(.04+i*.061),h=z*(.14+.24*power+.08*Math.cos(phase))*(1+i*.07)
      c.beginPath();c.moveTo(x,y)
      c.quadraticCurveTo(x+s*z*.18,y-h*.34,x+s*z*(.08+.07*Math.sin(phase)),y-h)
      c.quadraticCurveTo(x+s*.035*z,y-h*.28,x-.055*s*z,y)
      c.fillStyle=['#fb3b19ac','#ff9a11d9','#fff17c'][i%3];c.fill()
    }
    c.restore()
  }
  for(const s of [-side,side]){
    const fx=s>0?470:179,fy=s>0?336:309
    const home=at(fx/627-.5,1-fy/627),arm=at(s*.15,.44)
    const hand=at(s*(.218-.12*clap)-(s===side?side*.087*load:0),.47+.016*clap)
    const out=s===side?punch:0
    const reach=Math.min(1,.18*z/(Math.hypot(target.x-hand.x,target.y-hand.y)||1))
    const x=home.x+(hand.x-home.x)*guard+out*reach*(target.x-hand.x)
    const y=home.y+(hand.y-home.y)*guard+out*reach*(target.y-hand.y)
    if(out>.05){
      c.save();c.globalAlpha*=out
      for(const d of [-1,0,1]){
        c.strokeStyle=d?'#ff9719':'#fff193';c.lineWidth=z*(d?.038:.072)
        c.beginPath();c.moveTo(x,y+d*.09*z)
        c.lineTo(x+(target.x-x)*out,y+(target.y-y)*out+d*.045*z);c.stroke()
      }
      c.restore()
    }
    if(out>.01){
      for(const [w,color] of [[.154,'#552118'],[.123,'#f28919'],[.065,'#ffe671']]){
        c.beginPath();c.moveTo(arm.x,arm.y);c.lineTo(x,y)
        c.lineWidth=w*z;c.strokeStyle=color;c.stroke()
      }
    }
    c.save();c.translate(x,y);c.rotate(side*.9*out)
    const scale=1-(s<0?.17*guard:0)+out*(.22+.22*power)
    c.scale(scale,scale)
    c.drawImage(art.fists[s>0?1:0],-fx*z/627,-fy*z/627,z,z)
    c.restore()
  }
  for(const start of [.15,.33])if(t>=start&&t<start+.092){
    rays(chest,8,z*(.09+1.25*(t-start)),.2,'#fff686')
  }
  if(t>.285&&t<.61){
    c.save();c.globalAlpha*=ease((t-.285)/.053)*(1-ease((t-.53)/.08))
    c.translate(top.x,top.y-.18*z);c.rotate(-.085)
    c.font='1000 '+Math.max(13,.159*z)+'px "Microsoft YaHei",sans-serif'
    c.textAlign='center';c.textBaseline='middle'
    c.lineWidth=.046*z;c.strokeStyle='#752008';c.fillStyle='#fff39a'
    c.strokeText('干就完了！',0,0);c.fillText('干就完了！',0,0);c.restore()
  }
  if(hit?.n>0&&t>=pearHit&&t<.88){
    const u=(t-pearHit)/.21,r=z*(.29+.2*power)*(.8+.32*ease(u/.3))
    c.save();c.globalAlpha*=1-ease((u-.42)/.58)
    rays(target,13,r*1.48,.13,'#ffd041')
    c.translate(target.x,target.y);c.scale(side*r,r);c.rotate(-.18)
    c.lineWidth=.068;c.strokeStyle='#ae490d';c.fillStyle='#ffba1c'
    const pad=(x,y,w,h)=>{
      c.beginPath();c.roundRect(x,y,w,h,.115);c.fill();c.stroke()
    }
    pad(-.62,-.22,1.21,.84)
    c.fillStyle='#fff197'
    for(let i=0;i<4;i++)pad(-.69+.342*i,-.61+.045*Math.abs(i-1),.33,.55)
    pad(-.76,-.12,.83,.35)
    c.restore()
  }
  if(shield?.n>0&&t>.77){
    const u=ease((t-.77)/.16)
    c.save();c.globalAlpha*=u*(1-ease((t-.95)/.05))
    c.translate(chest.x,chest.y);c.scale(z*(.75+.25*u),z*(.75+.25*u))
    c.beginPath();c.moveTo(0,-.58);c.lineTo(.48,-.39)
    c.quadraticCurveTo(.5,.29,0,.56);c.quadraticCurveTo(-.5,.29,-.48,-.39);c.closePath()
    c.fillStyle='#ffd34826';c.fill()
    c.lineWidth=.022+.043*power;c.strokeStyle='#ffaf14';c.stroke()
    c.lineWidth=.013;c.strokeStyle='#fff4ae';c.stroke();c.restore()
  }
  c.restore()
}
