const clamp=x=>Math.max(0,Math.min(1,x))
const pulse=x=>x<=0||x>=1?0:Math.sin(Math.PI*x)

// 救场只读取实战已产生的退位和眩晕，免控、抵挡和替补都不重新判定。
export function boundaryEvents(events,source){
  const own=events.filter(e=>e.source===source)
  return {stuns:own.filter(e=>e.type==='stun'),moves:own.filter(e=>e.type==='steam'&&e.text==='退')}
}

export function boundaryPose(q){
  const sweep=clamp((q-.42/1.19)/(.48/1.19))
  const stamp=pulse((q-.09)/.085)
  return {travel:sweep*sweep*(3-2*sweep),stamp,lift:.13*pulse(q/.13),
    lean:-.13*pulse(q/.14)+.19*pulse((q-.116)/.22),shock:pulse((q-.90/1.19)/.22)}
}

// cell 返回每行格心的地面投影，透视球场和俯视棋盘使用同一股气浪。
export function boundaryScene(c,wall,q,z,foot,tip,cell,head,side){
  if(!z||!foot||!tip||q<=0||q>=1)return
  const dir=side?-1:1,{travel,shock}=boundaryPose(q)
  const mix=(a,b,f)=>a+(b-a)*f
  const row=r=>{
    const a=cell(r*8),b=cell(r*8+7),t=.5+dir*(3/7)*travel
    return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t)}
  }
  const top=row(0),bottom=row(5),angle=Math.atan2(bottom.y-top.y,bottom.x-top.x)
  const center={x:(top.x+bottom.x)/2,y:(top.y+bottom.y)/2-.32*z}
  const puff=(x,y,r,color)=>{
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,2*Math.PI);c.fill()
  }
  c.save()
  c.lineJoin=c.lineCap='round'
  const stamp=clamp((q-.13)/.17)
  if(stamp>0&&stamp<1){
    c.save();c.globalAlpha*=1-stamp
    c.beginPath();c.ellipse(foot.x,foot.y,z*(.24+.73*stamp),z*(.08+.27*stamp),0,0,Math.PI*2)
    c.strokeStyle='#fff5ab';c.lineWidth=.05*z;c.stroke();c.restore()
  }
  if(q>.13&&q<.39){
    const front=clamp((q-.13)/.13),tail=clamp((q-.25)/.14)
    for(let i=0;i<=24;i++){
      const u=mix(tail,front,i/24),rise=Math.sin(Math.PI*u)
      const x=mix(tip.x,center.x,u)-.08*z*rise
      const y=mix(tip.y,center.y,u)-z*rise*(.57+.044*Math.sin(19*u-60*q))
      const r=z*(.038+.119*u)*(1-tail)*clamp(front*4)
      puff(x,y,r*1.24,'#4cddd7c9');puff(x,y-r*.22,r,'#efffffeb')
    }
  }
  const grow=clamp((q-.215)/.135)
  if(grow>0&&q<.78){
    c.save();c.globalAlpha*=clamp((.78-q)/.09)*grow
    c.translate(center.x,center.y);c.rotate(angle-Math.PI/2)
    const half=(Math.hypot(bottom.x-top.x,bottom.y-top.y)*.5+.39*z)*grow
    const width=z*(.30+.084*Math.sin(23*q))
    for(let j=0;j<5;j++){
      c.beginPath();c.moveTo(0,-half);c.lineTo(0,half)
      c.lineWidth=width*(2.2-j*.47);c.strokeStyle=j===4?'#d6ffff':'#27dcd947';c.stroke()
    }
    for(let j=0;j<=44;j++){
      const f=j/44,v=(2*f-1)*half,wave=34*f-36*q
      const r=z*(.068+.048*Math.sin(wave)**2)*grow
      const x=dir*(.077*Math.cos(wave)-.06)*z
      puff(x,v,r*1.48,'#9ffbff91');puff(x,v,r,'#f6ffffec')
      if(j%3===0){
        c.beginPath();c.moveTo(x,v);c.lineTo(x-dir*z*(.22+.46*travel+.12*Math.cos(wave)),v)
        c.strokeStyle='#c9ffffbd';c.lineWidth=z*.018;c.stroke()
      }
    }
    c.restore()
    const reveal=clamp((q-.27)/.07)*clamp((.74-q)/.10)
    if(reveal){
      c.save();c.translate(center.x,center.y);c.rotate(-.12)
      c.scale(z*reveal/100,z*reveal/100)
      c.textAlign='center';c.textBaseline='middle';c.font='1000 100px "Microsoft YaHei",sans-serif'
      c.strokeStyle='#882312';c.lineWidth=17;c.strokeText('退',0,0)
      c.strokeStyle='#fff3ba';c.lineWidth=11;c.strokeText('退',0,0)
      c.fillStyle='#ed2b1b';c.fillText('退',0,0);c.restore()
    }
  }
  if(shock>0)for(const e of wall.stuns){
    const p=head(e)
    if(!p)continue
    for(let j=0;j<3;j++){
      const a=2*Math.PI*j/3+19*q
      c.save();c.translate(p.x+z*.25*Math.cos(a),p.y+z*.08*Math.sin(a))
      c.rotate(a);c.scale(z*shock,z*shock)
      c.beginPath()
      for(let k=0;k<10;k++){
        const r=k%2?.056:.129
        c.lineTo(r*Math.cos(k*Math.PI/5),r*Math.sin(k*Math.PI/5))
      }
      c.closePath();c.strokeStyle='#863716';c.lineWidth=.021;c.stroke();c.fillStyle='#ffea44';c.fill()
      c.restore()
    }
  }
  c.restore()
}

// 每股汽都重新取战报中的目标。反伤、格挡、复活不制造额外喷气。
export function kettleHits(events,source){
  const hits=[]
  let count=0,jet,crash
  for(const [i,event] of events.entries()){
    if(event.source!==source)continue
    if(event.type==='steam'){
      jet={i,event,damage:event.n,end:.32+.24*count++}
      hits.push(jet)
      crash=null
    }else if(event.type==='burst'&&jet&&event.target===jet.event.target){
      crash={i,event,damage:event.n,end:jet.end+.052,crash:true,stun:false}
      hits.push(crash)
    }else if(event.type==='stun'&&crash&&event.target===crash.event.target)crash.stun=true
  }
  return hits
}

export function kettlePose(hits,q){
  const load=pulse(q/.2)
  let lean=-.14*load,heat=load
  for(const h of hits)if(!h.crash){
    const u=q-h.end
    lean+=.21*pulse((u+.17)/.14)-.11*pulse((u+.03)/.10)
    heat=Math.max(heat,pulse((u+.18)/.24))
  }
  return {lean,heat,lid:Math.round(5*heat*Math.sin(17*Math.PI*q)**2)}
}

export function kettleScene(c,hits,q,z,tip,head,point){
  if(!tip||!head||!z)return
  const {heat}=kettlePose(hits,q)
  c.save()
  c.translate(tip.x,tip.y)
  c.scale(z,z)
  c.lineCap=c.lineJoin='round'
  const circle=(x,y,r,fill)=>{
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill()
  }
  const cx=(head.x-tip.x)/z,cy=(head.y-tip.y)/z
  if(heat>0){
    c.save();c.globalAlpha*=heat
    for(let j=0;j<3;j++)circle(cx,cy,.22+j*.046,'#ff321936')
    for(const d of [-1,1]){
      c.beginPath();c.moveTo(cx+d*.12,cy-.18)
      c.quadraticCurveTo(cx+d*.22,cy-.24,cx+d*.17,cy-.31-.08*heat)
      c.strokeStyle='#ffb243';c.lineWidth=.018;c.stroke()
    }
    c.restore()
  }
  for(const h of hits){
    const age=q-h.end
    if(age<-.14||age>.17)continue
    const dest=point(h.event)
    if(!dest)continue
    const x=(dest.x-tip.x)/z,y=(dest.y-tip.y)/z
    c.save()
    if(h.crash){
      if(age>=0){
        const t=clamp(age/.15)
        c.globalAlpha*=1-t*t
        for(let i=0;i<12;i++){
          const ang=i*Math.PI/6,dx=Math.cos(ang),dy=Math.sin(ang)
          c.beginPath();c.moveTo(x+dx*t*.38,y+dy*t*.38)
          c.lineTo(x+dx*(.11+t*.46),y+dy*(.11+t*.46))
          c.strokeStyle=i%2?'#ff5735':'#fff080';c.lineWidth=.031;c.stroke()
        }
        c.beginPath();c.arc(x,y,.12+.4*t,0,Math.PI*2)
        c.strokeStyle='#fff8ca';c.lineWidth=.032*(1-t);c.stroke()
        if(h.stun)for(let j=0;j<3;j++){
          const angle=j*2*Math.PI/3+4*t
          c.save();c.translate(x+.26*Math.cos(angle),y-.52+.075*Math.sin(angle))
          c.rotate(angle);c.beginPath()
          for(let i=0;i<10;i++){
            const r=i%2?.035:.084
            c.lineTo(r*Math.cos(i*Math.PI/5),r*Math.sin(i*Math.PI/5))
          }
          c.closePath();c.fillStyle='#ffed49';c.strokeStyle='#8d3309';c.lineWidth=.015;c.stroke();c.fill();c.restore()
        }
      }
    }else if(age<.065){
      const front=clamp(1+age/.14),tail=clamp((age+.045)/.11)
      const arch=x>0?.49:.18
      const top=p=>p*y-4*arch*p*(1-p)
      c.globalAlpha*=clamp((.065-age)/.05)
      const count=Math.max(20,Math.ceil(Math.hypot(x,y)*12))
      for(let j=0;j<=count;j++){
        const p=tail+(front-tail)*j/count,r=(.035+.077*p)*clamp(front*7)
        const v=top(p)+.022*Math.sin(22*p-55*age)
        circle(p*x,v,r*1.15,'#60e5ddaa')
        circle(p*x,v-.017,r,'#f6ffffef')
      }
      const size=.35*clamp(front*4)*(1+.17*pulse((age+.03)/.065))
      if(size>0){
        c.translate(front*x,top(front));c.rotate(-.13)
        c.font='1000 '+size+'px "Microsoft YaHei",sans-serif'
        c.textAlign='center';c.textBaseline='middle'
        c.strokeStyle='#8a1b16';c.lineWidth=.069;c.strokeText('退',0,0)
        c.strokeStyle='#fff7ce';c.lineWidth=.045;c.strokeText('退',0,0)
        c.fillStyle='#f32d1a';c.fillText('退',0,0)
      }
    }
    c.restore()
  }
  c.restore()
}
