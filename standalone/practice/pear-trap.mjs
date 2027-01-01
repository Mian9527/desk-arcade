const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=(q,a,b)=>q<=a||q>=b?0:Math.sin(Math.PI*(q-a)/(b-a))

// 同为 burst 的碰撞和追拳按来源区分。只播放实际发生的段落。
export function trapHits(events,pot,pear,f){
  const hits=[]
  let steam,crash,punch
  for(const [i,event] of events.entries()){
    const hit={i,event,damage:event.n}
    if(event.type==='steam'&&event.source===pot){
      steam={...hit,end:.34};hits.push(steam)
    }else if(steam&&event.target===steam.event.target){
      if(event.type==='burst'&&event.source===pot){
        crash={...hit,end:.56,crash:true};hits.push(crash)
      }else if(event.type==='burst'&&event.source===pear){
        punch={...hit,end:.68};hits.push(punch)
      }else if(event.type==='stun'){
        const h=event.source===pear?punch:event.source===pot?crash:null
        if(h)h.stun=true
      }
    }
  }
  if(!steam)return
  const start=steam.event.to,end=punch?.event.to??crash?.event.to??start
  const dir=Math.sign(start%8-steam.event.from%8)||(steam.event.side?-1:1)
  const blocked=!!crash||end%8+dir<0||end%8+dir>7||
    f.units.some(u=>u.hp&&u.uid!==pear&&u.pos===end+dir)
  const flank=end<8?1:end>=40?-1:Math.floor((f.units.find(u=>u.uid===pear)?.pos??end)/8)>=Math.floor(end/8)?1:-1
  return {hits,steam,crash,punch,start,end,dir,blocked,flank}
}

export function trapPose(data,t){
  const drive=data.punch?ease((t-.275)/.32)*(1-ease((t-.78)/.22)):0
  const hook=data.punch?ease((t-.57)/.11)*(1-ease((t-.70)/.095)):0
  const load=pulse(t,.43,.64),clap=pulse(t,.035,.205)**2
  const heat=pulse(t,0,.31)
  const jet=pulse(t,.17,.45)
  return {drive,hook,clap,heat,jet,load,
    lid:Math.round(5*heat*Math.sin(t*44)**2),
    tilt:data.dir*(.21*jet-.115*heat-.07*pulse(t,.4,.56)),
    arc:Math.sin(Math.PI*drive)*data.flank,
    lean:data.dir*(.13*load-.18*hook+.095*pulse(t,.21,.39)),
    dip:.12*pulse(t,.045,.30)+.09*load,
    slide:ease((t-.34)/.22)}
}

export function trapScene(c,d,t,z,tip,lid,at,art,first,last){
  if(!z||t<0||t>=1||!first||!last)return
  const {drive,hook,clap,heat,load,slide}=trapPose(d,t)
  const mix=(a,b,k)=>a+(b-a)*k
  const target={x:mix(first.x,last.x,slide),y:mix(first.y,last.y,slide)}
  c.save();c.lineCap=c.lineJoin='round'
  function puff(x,y,r,col){
    c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=col;c.fill()
  }
  function stroke(x,y,u,v,w,col){
    c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=w*z;c.stroke()
  }
  function word(text,x,y,k){
    if(k<=0)return
    c.save();c.translate(x,y);c.rotate(-.13);c.scale(k*z/100,k*z/100)
    c.font='1000 100px "Microsoft YaHei",sans-serif';c.textAlign='center';c.textBaseline='middle'
    c.strokeStyle='#762012';c.lineWidth=19;c.strokeText(text,0,0)
    c.strokeStyle='#fff8d7';c.lineWidth=10;c.strokeText(text,0,0)
    c.fillStyle=text==='进'?'#ff9d00':'#e82c20';c.fillText(text,0,0);c.restore()
  }
  if(heat&&lid){
    c.save();c.globalAlpha*=heat
    puff(lid.x,lid.y+.14*z,.27*z,'#ff40168c');c.restore()
  }
  if(t>.175&&t<.72&&tip){
    const front=ease((t-.175)/.165),tail=ease((t-.54)/.18)
    const n=Math.max(22,Math.ceil(16*Math.hypot(target.x-tip.x,target.y-tip.y)/z))
    const pos=k=>({x:mix(tip.x,target.x,k),y:mix(tip.y,target.y,k)-z*(d.dir>0?.54:.24)*Math.sin(k*Math.PI)})
    c.save();c.globalAlpha*=1-tail
    for(let i=0;i<=n;i++){
      const k=mix(tail,front,i/n),p=pos(k),r=z*(.038+.087*k)*clamp(front*6)
      const y=p.y+r*.24*Math.sin(23*k-54*t)
      puff(p.x,y,r*1.22,'#52e5e6bb');puff(p.x,y-r*.21,r,'#f5ffffdf')
    }
    const p=pos(front*.91)
    word('退',p.x,p.y-.11*z,.41*front*(1-ease((t-.36)/.105)))
    c.restore()
  }
  const waist=at(0,.42)
  if(drive>0&&drive<1){
    const k=pulse(t,.275,.595)+pulse(t,.78,1)
    for(let i=-1;i<=1;i++){
      const y=waist.y+i*.105*z
      stroke(waist.x,y,waist.x-(t>.78?-1:1)*d.dir*z*k*(i?.69:1.05),y+.08*z,.042,'#ff9d19b0')
    }
  }
  if(art)for(const s of [d.dir,-d.dir]){
    const fx=s>0?470:179,fy=s>0?336:309
    const fist=at(fx/627-.5,1-fy/627),shoulder=at(.14*s,.44)
    const guard=at(s*(.21-.104*clap-.07*load),.48)
    const ready=ease(t/.09)*(1-ease((t-.83)/.17))
    const forward=d.blocked?d.dir:-d.dir
    const extend=s===forward?hook:0
    const x=mix(mix(fist.x,guard.x,ready),last.x-forward*.155*z,extend)
    const y=mix(mix(fist.y,guard.y,ready),last.y,extend)
    const fire=ease((t-.095)/.08)*(1-ease((t-.69)/.13))
    if(fire)for(let i=0;i<7;i++){
      const v=i-3,h=z*fire*(.22+.10*Math.sin(i*9+t*49))
      const px=x+v*.044*z
      c.beginPath();c.moveTo(px-z*.052,y);c.quadraticCurveTo(px-.07*z,y-h*.64,px+.035*z,y-h)
      c.lineTo(px+.055*z,y);c.fillStyle=i%2?'#ff7116':'#ffd838';c.fill()
    }
    if(extend){
      const elbow=at(s*.22,.35)
      for(const [w,col] of [[.143,'#4a1714'],[.11,'#f8ad36']]){
        stroke(shoulder.x,shoulder.y,elbow.x,elbow.y,w,col)
        stroke(elbow.x,elbow.y,x,y,w,col)
      }
    }
    c.save();c.translate(x,y);c.rotate(-d.dir*.48*extend)
    const k=z*(1+.31*extend-.14*ready*(s<0))
    c.drawImage(art.fists[s>0?1:0],-fx*k/627,-fy*k/627,k,k);c.restore()
  }
  for(const hit of [d.crash,d.punch]){
    if(!hit)continue
    const u=(t-hit.end)/(hit.crash?.115:.19)
    if(u<0||u>=1)continue
    c.save();c.globalAlpha*=1-u*u
    const r=z*(.14+.46*ease(u))*(hit.crash?.68:1)
    c.beginPath();c.arc(last.x,last.y,r,0,Math.PI*2)
    c.strokeStyle='#ff5025';c.lineWidth=.056*z;c.stroke()
    c.strokeStyle='#ffef70';c.lineWidth=.025*z;c.stroke()
    for(let i=0;i<14;i++){
      const x=r*Math.cos(i*Math.PI/7),y=r*Math.sin(i*Math.PI/7)
      stroke(last.x+x,last.y+y,last.x+x*1.39,last.y+y*1.39,.025,i%2?'#ffa111':'#fff69a')
    }
    if(!hit.crash)word('进',last.x-d.dir*.56*z,last.y-.42*z,.41*(1+.16*pulse(u,0,.6)))
    c.restore()
  }
  const stun=d.hits.findLast(h=>h.stun&&t>=h.end)
  if(stun){
    const age=(t-stun.end)/(stun.crash?.13:.295)
    if(age<1)for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3+age*5
      c.save();c.translate(last.x+z*.26*Math.cos(a),last.y-z*(.67+.075*Math.sin(a)))
      c.rotate(a);c.scale(z,z);c.globalAlpha*=clamp((1-age)*5)
      c.beginPath()
      for(let j=0;j<10;j++){
        const r=j%2?.042:.096
        c.lineTo(r*Math.cos(j*Math.PI/5),r*Math.sin(j*Math.PI/5))
      }
      c.closePath();c.strokeStyle='#803215';c.lineWidth=.022;c.stroke()
      c.fillStyle='#fff356';c.fill();c.restore()
    }
  }
  if(t>.77&&lid)for(const s of [-1,1])for(let i=0;i<8;i++){
    const q=(t-.77)/.23-i*.038
    if(q<=0)continue
    c.save();c.globalAlpha*=pulse(q,0,1)*.58
    puff(lid.x+s*z*(.055+.06*Math.sin(q*6)),lid.y-z*.42*q,z*(.022+.032*q),'#eaffff')
    c.restore()
  }
  c.restore()
}
