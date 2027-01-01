// 只认施法者对同一目标的两次重击。免晕、抵挡、反伤和复活都不能替代碰撞。
export function dragonHits(events,source){
  const first=events.findIndex(e=>e.source===source&&e.type==='burst')
  if(first<0)return null
  const target=events[first].target
  const crash=events.findIndex((e,i)=>i>first&&e.type==='burst'&&e.source===source&&e.target===target)
  const stun=crash>=0&&events.some((e,i)=>i>crash&&e.source===source&&e.target===target&&e.type==='stun')
  return {first,crash,target,stun}
}

const clamp=v=>Math.min(1,Math.max(0,v))
const ease=x=>{const t=clamp(x);return t*t*(3-2*t)}
const mix=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t})
const tau=Math.PI*2
export function dragonPose(a,time){
  const q=clamp((time-a.start)/(a.impact-a.start))
  const r=clamp((time-a.impact)/(a.finish-a.impact))
  const load=ease(q/.47)*(1-ease((q-.66)/.23))
  const punch=ease((q-.68)/.3)*(1-ease((r-.18)/.58))
  return {q,r,load,punch,lean:.165*load-.22*punch}
}

const dark='#672009',gold='#ffb70b',light='#fff8b1'
function line(c,pts,color,width,fill){
  c.beginPath();c.moveTo(pts[0],pts[1])
  for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function oval(c,x,y,w,h,color,angle=0){
  c.beginPath();c.ellipse(x,y,w,h,angle,0,tau);c.fillStyle=color;c.fill()
}

// 龙角、眉骨、上下颌与龙须随蓄力张开。局部坐标朝右，朝向由拳与目标的投影决定。
// 二星拳风带火舌，三星沿运动方向展开金边玉鳞。局部坐标朝右。
export function dragonWake(c,star,x,y,size,angle,phase){
  if(!(size>0)||(star!==2&&star!==3))return
  c.save();c.translate(x,y);c.rotate(angle);c.scale(size,size);c.lineJoin='round'
  for(let i=-1;i<=1;i++){
    c.save();c.rotate(i*.39)
    const tip=(i?.83:1.19)+.11*Math.sin(phase*19+i)
    if(star===2){
      line(c,[-.07,-.1,-.6,-.22,-.49,-.08,-tip,.07,-.55,.1,-.62,.19,-.07,.1],gold,.04,'#eb2531')
      line(c,[-.14,-.04,-tip*.72,.04,-.14,.05],light,.02,'#ff971a')
    }else{
      for(let j=1;j>=0;j--){
        const d=.28+j*.36
        line(c,[-d+.18,0,-d,-.16,-d-tip*.34,0,-d,.16],gold,.04,j?'#087e84':'#18e2c0')
        line(c,[-d+.08,-.02,-d,-.1,-d-.17,-.03],light,.03)
      }
    }
    c.restore()
  }
  c.restore()
}

// 拳面中心取自三张立牌，按各自原图比例采样。
export function dragonKnuckle(c,img,star,x,y,w,h){
  const sx=star===3?81:89
  c.drawImage(img,(sx-29)*img.naturalWidth/330,229*img.naturalHeight/432,
    58*img.naturalWidth/330,52*img.naturalHeight/432,x,y,w,h)
}

export function dragonHead(c,open,star=1){
  dragonWake(c,star,-.58,0,.99,0,open)
  for(const [color,width] of [[dark,.15],[gold,.1],[light,.036]]){
    line(c,[-.13,-.25,-.48,-.64,-.92,-.74,-1.16,-.99],color,width)
    line(c,[-.62,-.68,-.71,-.98],color,width)
  }
  line(c,[-.3,-.37,-1.23,-.54,-.89,-.19,-1.38,.03,-.91,.15,-1.15,.53,-.45,.32,-.06,.51,.36,.16],dark,.055,star===3?'#09b5a2':star===2?'#ed2920':'#ff7300')
  line(c,[-.43,-.23,-1,-.31,-.66,-.07,-1.05,.12,-.46,.08,-.75,.33,.06,.07],gold,.055,light)
  c.save();c.translate(-.24,.05);c.rotate(.12+.33*open)
  line(c,[0,0,.94,-.095,.83,.14,.24,.27,-.12,.15],dark,.045,gold)
  line(c,[.26,.06,.75,-.07,.54,.11],dark,.025,'#ed4830')
  line(c,[.7,-.02,.79,-.2,.84,0],dark,.026,'#fffdea')
  c.restore()
  line(c,[-.65,-.08,-.44,-.47,-.08,-.53,.28,-.32,.63,-.38,.78,-.21,.67,-.03,.14,-.02,-.2,.12],dark,.055,gold)
  line(c,[.4,-.06,.57,.17,.63,-.06],dark,.028,'white')
  line(c,[-.48,-.32,-.14,-.27,.16,-.16,-.15,-.09,-.37,-.15],dark,.039,'white')
  oval(c,-.065,-.18,.062,.079,'#481820')
  line(c,[-.9,-.58,-.38,-.51,.19,-.24,-.41,-.33],dark,.036,light)
  oval(c,.56,-.254,.083,.04,dark,-.36)
  c.beginPath();c.moveTo(.52,-.07);c.bezierCurveTo(.08,.06,-.14,.89,-1.46,.48+.18*open)
  c.strokeStyle=dark;c.lineWidth=.085;c.stroke();c.strokeStyle=light;c.lineWidth=.045;c.stroke()
}

function shock(c,p,z,u,crash){
  if(u<0||u>=1)return
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=1-ease((u-.32)/.68)
  const radius=(crash?.59:.42)*(.26+.74*ease(u*1.6))
  c.beginPath();c.arc(0,0,radius,0,tau)
  c.strokeStyle=crash?'#ff8116':gold;c.lineWidth=.078*(1-u);c.stroke()
  c.lineWidth=.025*(1-u);c.strokeStyle=light;c.stroke()
  for(let i=0;i<10;i++){
    c.rotate(tau/10)
    const r=radius*(i%2?.78:1.14)
    if(crash){
      const pts=[r*.26,0,r*.51,-.035,r*.68,.026,r,0]
      line(c,pts,'#49223a',.044);line(c,pts,light,.016)
      line(c,[r,.03,r+.076,.07,r+.035,-.03],dark,.014,i%2?gold:light)
    }else line(c,[r*.42,0,r,.028,r*.67,-.026],gold,.014,light)
  }
  c.restore()
}

export function dragonScene(c,{chest,fist,target,crash,stars,z,q,r,age,star=1}){
  if(!chest||!fist||!target||!z||q<=0||r>=1)return
  c.save();c.lineJoin='round';c.lineCap='round'
  const travel=ease((q-.635)/.365),curl=ease(q/.64),back=ease((r-.24)/.69)
  const dir=target.x<chest.x?-1:1
  const wrist=mix(fist,target,.34*travel)
  const nose=mix(mix(chest,wrist,curl),target,travel)
  const angle=Math.atan2(target.y-wrist.y,Math.abs(target.x-wrist.x))
  const size=z*(.087+.125*curl+.192*travel)
  const power=ease(q/.28)*(1-ease((r-.055)/.29))
  c.save();c.globalAlpha*=power
  const charge=Math.sin(Math.PI*clamp(q/.87))
  for(let i=0;i<7;i++){
    const a=q*10+i*tau/7,d=z*(.085+.14*(1-curl))
    const center=mix(chest,fist,curl)
    oval(c,center.x+Math.cos(a)*d,center.y+Math.sin(a)*d*.74,z*.044*charge,z*.013*charge,light,a)
  }
  // 由胸口绕腕而出，逐节绘制金鳞，远端向拳面收尖。
  for(let i=0;i<=24;i++){
    const t=i/24,p=t<.42?mix(chest,wrist,t/.42):mix(wrist,nose,(t-.42)/.58)
    const theta=t*tau*1.42-q*7
    const arc=Math.sin(Math.PI*t)
    const x=p.x+dir*z*.065*Math.cos(theta)*arc
    const y=p.y+z*(.112*Math.sin(theta)-.055*travel)*arc
    const w=z*(.019+.053*t)*(.62+.38*curl)
    oval(c,x,y,w*1.15,w,dark)
    oval(c,x,y,w*1.05,w*.84,i%3===0&&star>1?(star===3?'#00d4b4':'#ff3d21'):gold)
    oval(c,x,y-w*.3,w*.82,w*.32,light)
  }
  c.translate(nose.x,nose.y);c.scale(dir*size,size);c.rotate(angle*travel)
  c.translate(-.61,0);dragonHead(c,travel,star)
  if(star===3){
    line(c,[-.48,-.46,-.64,-1.17,-.26,-.88,-.12,-1.28,.06,-.81,.34,-.99,.14,-.41],gold,.055,'#006963')
    oval(c,-.14,-.69,.104,.149,light)
  }
  c.restore()
  if(q>=1&&r>.045)shock(c,target,z,(r-.045)/.4,false)
  if(crash&&age>=0){
    shock(c,crash,z,age,true)
    if(stars)for(let i=0;i<3;i++){
      const a=tau*(age+i/3),x=stars.x+Math.cos(a)*z*.27,y=stars.y+Math.sin(a)*z*.071
      c.save();c.translate(x,y);c.rotate(a);c.scale(z*.085,z*.085)
      const pts=[]
      for(let j=0;j<10;j++){const d=j%2?.44:1;pts.push(Math.cos(j*Math.PI/5)*d,Math.sin(j*Math.PI/5)*d)}
      line(c,pts,dark,.13,light);c.restore()
    }
  }
  if(r>.15)for(let i=0;i<12;i++){
    const t=clamp((back-i*.022)*1.33),p=mix(crash||target,chest,t)
    const h=Math.sin(Math.PI*t),w=z*.03*h
    if(h>0)oval(c,p.x,p.y+z*h*(.22*Math.sin(i*2.4)-.12),w*2,w,i%2?gold:light,-dir*.35)
  }
  c.restore()
}
