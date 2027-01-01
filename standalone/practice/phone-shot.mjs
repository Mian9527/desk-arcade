// 飞来一机。用两段对局时间采样，拖回任意一帧都不依赖前一帧。
const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
export function phonePose(q,r){
  const load=ease(q/.23)*(1-ease((q-.23)/.15))
  const toss=ease((q-.22)/.18)*(1-ease((q-.48)/.49))
  const catchUp=Math.sin(Math.PI*clamp((r-.81)/.19))
  const out=clamp((q-.36)/.64),back=ease((r-.13)/.72)
  const travel=out*(1-back)
  return {load,toss,travel,back,lean:.173*load-.19*toss+.061*catchUp,
    arc:Math.sin(Math.PI*travel)*(back?-.105:.19),
    roll:2*Math.PI*(out-back)+.64*travel-.39*load,
    flip:Math.PI*(ease(q/.16)+2*out-3*back)}
}

// 雷菌的耳机声纹与发布会灯冠。相位只依赖当前播放时间。
export function broadcast(c,star,x,y,r,t){
  if(!(star>1&&r>0))return
  c.save();c.translate(x,y);c.scale(r,r)
  c.lineCap='round';c.lineJoin='round'
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    if(star===2){
      for(let i=0;i<3;i++){
        c.beginPath();c.arc(0,0,.72+i*.24,-.68,.68)
        c.strokeStyle='#071f56';c.lineWidth=.178;c.stroke()
        c.strokeStyle=i===1?'#ff8721':'#53eeff'
        c.lineWidth=.075+.051*Math.sin(t*29-i)**2;c.stroke()
      }
    }else{
      for(let i=0;i<3;i++){
        const dx=.64+i*.21,dy=.48+.28*i+.13*Math.sin(22*t+i)
        c.beginPath();c.moveTo(dx,.32);c.lineTo(dx,-dy+.24);c.lineTo(dx+.27,-dy)
        c.strokeStyle='#572004';c.lineWidth=.195;c.stroke()
        c.strokeStyle=i===1?'#ff9e00':'#ffec67';c.lineWidth=.106;c.stroke()
        c.fillStyle='#62ffff';c.fillRect(dx+.17,-dy-.1,.2,.2)
      }
      c.beginPath();c.moveTo(.58,.13);c.lineTo(1.48,-.21);c.lineTo(1.12,.22);c.lineTo(1.32,.19);c.lineTo(.72,.66);c.lineTo(.94,.27);c.closePath()
      c.strokeStyle='#702607';c.lineWidth=.1;c.stroke();c.fillStyle='#ffbf25';c.fill()
    }
    c.restore()
  }
  c.restore()
}

export function phoneLight(c,hand,hit,phone,q,r,z,miss,star=1){
  if(!hand||!hit||!phone||!(z>0))return
  const {travel,load,back}=phonePose(q,r)
  c.save()
  c.translate(phone.x,phone.y)
  c.scale(z,z)
  broadcast(c,star,0,0,.22*Math.min(1,load+travel*5),q+r)
  if(load>.01){
    c.globalAlpha*=load
    c.fillStyle='#fff9c9'
    const x=-.09+.18*ease(q/.27)
    c.fillRect(x-.052,-.126,.104,.009)
    c.fillRect(x-.005,-.163,.01,.086)
  }else if(travel>0&&travel<1){
    const dx=hit.x-hand.x,dy=hit.y-hand.y
    const length=Math.min(.85,Math.hypot(dx,dy)/z*(back?1-travel:travel))
    c.rotate(Math.atan2(dy,dx)+(back?Math.PI:0))
    c.globalAlpha*=Math.min(1,travel*7)*(back?.64:.96)
    for(const s of [-1,1]){
      const y=s*.078
      c.beginPath()
      c.moveTo(-.052,y)
      c.quadraticCurveTo(-length*.45,y*1.6,-length,y+.09)
      c.quadraticCurveTo(-length*.45,y*1.3,-.052,y-.036)
      c.fillStyle=s<0?'#ff6900':star===2?'#36eaff':star===3?'#ffec56':'#ffbd39'
      c.fill()
    }
  }
  c.restore()
  if(miss||q<1||r>=.76)return
  c.save()
  c.translate(hit.x,hit.y)
  c.scale(z,z)
  const u=r/.76,k=1-(1-u)**3
  c.globalAlpha*=1-ease((u-.47)/.53)
  broadcast(c,star,0,0,.29+.33*k,q+r)
  for(let i=0;i<12;i++){
    c.save()
    c.rotate(i*Math.PI/6+.23)
    c.fillStyle=i%2?'#fff5bb':'#ff7900'
    c.beginPath()
    c.moveTo(.04+k*.29,-.023)
    c.lineTo(.24+k*(i%2?.24:.41),0)
    c.lineTo(.04+k*.29,.023)
    c.fill()
    c.restore()
  }
  // 相机、短信、相册的像素图标。
  const icons=[[4,31,27,31,0],[31,17,31,8,16],[1,9,21,31,31]]
  icons.forEach((rows,i)=>{
    c.save()
    c.rotate(-1.07+i*1.24)
    c.translate(0,-.12-k*(i===1?.36:.29))
    c.rotate(1.07-i*1.24+(i-1)*k)
    c.fillStyle=['#ff6000','#13bc91','#369eff'][i]
    c.fillRect(-.063,-.063,.126,.126)
    c.fillStyle='white'
    rows.forEach((bits,y)=>{
      for(let x=0;x<5;x++)if(bits&(16>>x))c.fillRect((x-2.5)*.018,(y-2.5)*.018,.019,.019)
    })
    c.restore()
  })
  c.restore()
}

export function flatPhone(c,hand,hit,q,r,z,sign,miss,star=1){
  const f=phonePose(q,r)
  if(hand.size){
    const a=-sign*f.lean,cos=Math.cos(a),sin=Math.sin(a)
    z=hand.size*1.2
    hand={x:hand.x+hand.dx*cos-hand.dy*sin,y:hand.y+hand.dx*sin+hand.dy*cos}
  }
  const x=hand.x+(hit.x-hand.x)*f.travel
  const y=hand.y+(hit.y-hand.y)*f.travel-z*f.arc
  phoneLight(c,hand,hit,{x,y},q,r,z,miss,star)
  c.save()
  c.translate(x,y)
  c.rotate(.25+sign*f.roll)
  const face=Math.cos(f.flip)
  c.scale(z*Math.max(.16,Math.abs(face)),z)
  c.fillStyle=star===3?'#ffde46':star===2?'#21cbff':'#241b34'
  c.fillRect(-.084,-.154,.168,.308)
  c.fillStyle='#ff6900'
  c.fillRect(-.074,-.144,.148,.288)
  if(face>0){
    c.fillStyle='#191931'
    c.fillRect(-.064,-.134,.093,.087)
    c.fillStyle='#a3edff'
    for(const [a,b] of [[-.044,-.11],[-.044,-.08],[-.01,-.11]])c.fillRect(a,b,.021,.021)
    c.translate(0,.077)
  }
  c.fillStyle='#fff'
  for(const a of [-.05,-.022,.006,.038])c.fillRect(a,-.026,.012,.052)
  c.fillRect(-.05,-.026,.068,.012)
  c.restore()
}
