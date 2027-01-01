const clamp=x=>Math.max(0,Math.min(1,x))
function smooth(x){
  const t=clamp(x)
  return t*t*(3-2*t)
}

// 指尖发令后保持判罚姿势，直到牌面拍实。逐帧纯计算，回拖无残影。
export function refereeLean(q,r){
  return (-.16*smooth(q/.36)+.39*smooth((q-.36)/.21)-.075*smooth((q-.57)/.21))*(1-smooth(r/.83))
}

// 判罚徽记使用局部坐标，红牌、金印、护盾共用，左右阵营都正向阅读。
export function refereeBadge(c,tier,x,y,r){
  if(!(r>0)||(tier!==2&&tier!==3))return
  c.save();c.translate(x,y);c.scale(r,r);c.lineJoin='round'
  const blue=tier===2,trim=blue?'#6bfaff':'#ffd449'
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    if(blue){
      for(let i=0;i<2;i++){
        const dx=i*.33
        c.beginPath();c.moveTo(.38+dx,-.56);c.lineTo(.92+dx,0);c.lineTo(.38+dx,.56)
        c.lineWidth=.31;c.strokeStyle='#071a51';c.stroke()
        c.lineWidth=.17;c.strokeStyle=trim;c.stroke()
      }
    }else{
      for(let i=0;i<5;i++){
        const a=-.87+.41*i
        c.beginPath();c.ellipse(.96*Math.cos(a),.86*Math.sin(a),.35,.135,a-1.04,0,Math.PI*2)
        c.fillStyle=i%2?'#ffb72c':'#fff59a';c.fill()
        c.lineWidth=.046;c.strokeStyle='#a2580c';c.stroke()
      }
    }
    c.restore()
  }
  disc(c,0,0,.65,'#20132c');disc(c,0,0,.57,trim);disc(c,0,0,.465,blue?'#153ca2':'#a51229')
  if(blue){
    for(const dy of [-.13,.13]){
      edge(c,-.28,dy+.09,0,dy-.09,.128,'white')
      edge(c,0,dy-.09,.28,dy+.09,.128,'white')
    }
  }else{
    c.beginPath()
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5-Math.PI/2,d=i%2?.2:.44
      c.lineTo(d*Math.cos(a),d*Math.sin(a))
    }
    c.closePath();c.fillStyle='#fff180';c.fill()
  }
  c.restore()
}

export function redCard(c,tip,target,q,r,z,miss,tier=1){
  if(!tip||!target||!z||r>=1)return
  const dir=target.x<tip.x?-1:1
  const flash=Math.sin(Math.PI*clamp((q-.38)/.31))
  const power=smooth(q/.36)*(1-smooth((q-.57)/.32))
  if(power){
    c.save()
    c.translate(tip.x,tip.y)
    const s=z*power*(.047+.058*flash)
    c.scale(s,s)
    for(const [radius,color] of [[2.1,'#ff123429'],[1.42,'#ff102d55'],[.91,'#ff1532'],[.61,'#ffae63'],[.34,'#fffceb']]){
      c.beginPath();c.arc(0,0,radius,0,Math.PI*2);c.fillStyle=color;c.fill()
    }
    c.rotate(-.21)
    c.fillStyle='#fffbe2'
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2)
      c.beginPath();c.moveTo(-.18,0);c.lineTo(0,(i%2?2.25:1.47)*flash);c.lineTo(.18,0);c.fill()
    }
    c.restore()
  }
  if(q<=.51)return
  const flip=smooth((q-.51)/.37),slam=clamp((q-.78)/.22)**2
  const burst=Math.sqrt(clamp(r/.86)),fade=smooth((r-.14)/.24)
  c.save()
  c.translate(target.x,target.y)
  c.scale(z,z)
  if(miss)c.translate(dir*(.32+.45*r),.42*r)
  if(r>0&&!miss){
    c.save()
    c.globalAlpha*=1-smooth(r/.62)
    for(const i of [0,1]){
      c.beginPath();c.ellipse(0,.08,.19+.53*burst,.062+.22*burst,-.16*dir,0,Math.PI*2)
      c.lineWidth=i?.014:.062;c.strokeStyle=i?'#ffeb9a':tier===2?'#138fff':tier===3?'#ffc229':'#ff213e';c.stroke()
    }
    c.restore()
  }
  if(fade<1){
    c.save()
    c.globalAlpha*=(1-fade)*clamp((q-.51)/.08)
    // 先在对手肩外翻正，再斜拍到胸前，牌角避开五官。
    c.translate(-dir*(.04*(1-flip)+.34*(1-slam)),-.112*(1-slam)**2+.018*Math.sin(Math.PI*clamp(r/.17)))
    c.rotate(dir*(-.48+.39*flip+.22*slam))
    c.scale(.08+.92*flip, .73+.27*flip)
    c.lineJoin='round'
    function face(x,y,w,h,color,width){
      c.lineWidth=width;c.strokeStyle=c.fillStyle=color
      c.strokeRect(x,y,w,h);c.fillRect(x,y,w,h)
    }
    face(-.135,-.185,.27,.39,'#540e27',.035)
    face(-.135,-.196,.27,.39,'#ffdd84',.019)
    face(-.124,-.185,.248,.37,'#ef1026',.014)
    c.fillStyle='#ff4750'
    c.beginPath();c.moveTo(-.125,-.183);c.lineTo(.125,-.183);c.lineTo(.125,-.11);c.lineTo(-.125,.045);c.fill()
    c.fillStyle='#bd0925';c.fillRect(-.126,.143,.252,.041)
    c.fillStyle='#ffdb9a';c.fillRect(-.104,-.16,.068,.012)
    refereeBadge(c,tier,0,0,.158)
    if(r>0&&!miss){
      c.globalAlpha*=.65*(1-smooth(r/.17))
      c.fillStyle='#fff9ca';c.fillRect(-.13,-.19,.26,.38)
    }
    c.restore()
  }
  if(r>.14&&!miss){
    const t=clamp((r-.14)/.86)
    c.globalAlpha*=clamp(t*9)*(1-smooth((t-.43)/.57))
    for(let i=0;i<18;i++){
      const angle=i*2.4,d=(.19+.43*Math.sqrt(t))*(.55+.15*(i%4))
      c.save()
      c.translate(Math.cos(angle)*d,Math.sin(angle)*d*.77+.36*t*t)
      c.rotate(angle+t*(i%2?5:-6))
      c.scale(.5+.5*Math.abs(Math.cos(i+t*8)),1)
      c.fillStyle=['#ff1737',tier===2?'#5debff':tier===3?'#fff6ab':'#ff7456','#ffcf69'][i%3]
      c.beginPath();c.moveTo(-.024,-.049);c.lineTo(.036,-.02);c.lineTo(.012,.063);c.lineTo(-.03,.02);c.fill()
      c.restore()
    }
  }
  c.restore()
}

// 当场罚下。冲击时刻取自护盾事件，前后两段各自归一，快进或倒放不积累状态。
export const whistleAt=.34
export function verdictTime(a,time){
  return time<a.impact?.65*clamp((time-a.start)/(a.impact-a.start)):
    .65+.35*clamp((time-a.impact)/(a.finish-a.impact))
}
export function verdictPose(t){
  const breath=smooth(t/.32)-smooth((t-.32)/.105)
  const blow=smooth((t-.32)/.105)-smooth((t-.56)/.21)
  const point=smooth((t-.69)/.11)-smooth((t-.83)/.17)
  return {lean:.16*breath-.13*blow-.095*point,lift:smooth((t-.055)/.21)-smooth((t-.51)/.245)}
}
const circle=Math.PI*2
function disc(c,x,y,r,fill){
  c.beginPath();c.arc(x,y,r,0,circle);c.fillStyle=fill;c.fill()
}
function edge(c,x,y,u,v,w,color){
  c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
export function whistle(c,beak,chest,t,z,dir,tier=1){
  const trim=tier===2?'#52ecff':tier===3?'#ffce32':'#ffdb67'
  const {lift}=verdictPose(t)
  if(lift<=0)return
  const x=(beak.x-chest.x)/z,y=(beak.y-chest.y)/z
  const px=x*lift+dir*.055*Math.sin(lift*Math.PI),py=(y+.079)*lift
  c.save()
  c.translate(chest.x,chest.y);c.scale(z,z)
  c.globalAlpha*=clamp(lift*7)
  // 原哨位由裁判章盖住，金绳两端始终接在领口。
  disc(c,0,0,.088,'#321731');disc(c,0,0,.076,'#ffca57');disc(c,0,0,.06,'#a21132')
  for(const s of [-1,1]){
    edge(c,s*.079,-.107,px,py,.022,'#43192b')
    edge(c,s*.079,-.107,px,py,.009,trim)
  }
  refereeBadge(c,tier,0,0,.142)
  c.translate(px,py);c.scale(dir,1);c.rotate(.72*(1-lift)-.23)
  const flare=smooth((t-.2)/.14)*(1-smooth((t-.39)/.15))
  if(flare){
    disc(c,.09,0,.107*flare,'#ff991946')
    if(tier>1)for(let j=1;j<=2;j++){
      c.beginPath();c.arc(.09,0,(.18+j*.095)*flare,-.7,.7)
      c.lineWidth=.032;c.strokeStyle=trim;c.stroke()
    }
    for(let i=-2;i<=2;i++)edge(c,.09,0,.09+(.18-.031*Math.abs(i))*flare,i*.064*flare,.015,'#ffdc50')
  }
  edge(c,0,0,.09,0,.073,'#28152a');edge(c,0,0,.09,0,.052,'#ffe5b2')
  disc(c,.074,0,.062,'#2d1c34');disc(c,.074,0,.049,tier>1?trim:'#b998a7')
  disc(c,.074,0,.032,'#432437');disc(c,.071,-.007,.025*flare,'#fff488')
  edge(c,.038,-.021,.082,-.036,.013,'#fff7dd')
  c.restore()
}

function anger(c,p,t,z){
  if(!p||t<=0||t>=1)return
  const size=z*(.107+.032*Math.sin(Math.PI*clamp(t*5)))*smooth(t*6)*(1-smooth((t-.72)/.28))
  c.save();c.translate(p.x,p.y);c.scale(size,size);c.rotate(-.21+.09*Math.sin(t*16))
  for(let i=0;i<4;i++){
    c.rotate(Math.PI/2)
    c.beginPath();c.moveTo(.17,.86);c.quadraticCurveTo(.2,.22,.86,.17)
    c.lineWidth=.49;c.strokeStyle='#fff2bc';c.stroke()
    c.lineWidth=.28;c.strokeStyle='#ee1638';c.stroke()
  }
  c.restore()
}

function cardWall(c,t,tier){
  const lock=smooth((t-.53)/.12),fade=smooth((t-.74)/.23)
  const pulse=Math.sin(Math.PI*clamp((t-.65)/.19))
  c.save()
  c.globalAlpha*=1-smooth((t-.88)/.12)
  for(const i of [-2,2,-1,1,0]){
    const rise=smooth((t-.39-.039*(2-Math.abs(i)))/.175)
    if(!rise)continue
    c.save()
    c.globalAlpha*=rise*(.96-.68*lock+.15*pulse)*(1-fade)
    c.translate(i*(.237-.048*lock),-.235*rise-.121*Math.abs(i)*rise+.045*lock)
    c.rotate(i*(.31-.17*lock))
    c.scale(1-.12*Math.abs(i),rise)
    c.lineWidth=.032;c.strokeStyle='#901530';c.strokeRect(-.103,-.181,.206,.362)
    c.fillStyle='#ed1232';c.fillRect(-.103,-.181,.206,.362)
    c.lineWidth=.014;c.strokeStyle='#ffda64';c.strokeRect(-.103,-.181,.206,.362)
    refereeBadge(c,tier,0,0,.113)
    edge(c,-.074,-.148,.018,-.148,.015,'#ffdf9d')
    c.restore()
  }
  if(lock){
    c.globalAlpha*=lock
    c.beginPath();c.moveTo(0,.047)
    c.quadraticCurveTo(.52,-.04,.54,-.64);c.lineTo(.37,-.73)
    c.quadraticCurveTo(.31,-.4,0,-.43)
    c.quadraticCurveTo(-.31,-.4,-.37,-.73);c.lineTo(-.54,-.64)
    c.quadraticCurveTo(-.52,-.04,0,.047)
    c.fillStyle='#f418341c';c.fill()
    c.lineWidth=.049+.021*pulse;c.strokeStyle=tier===2?'#0088e9':tier===3?'#ffa105':'#d61a3b9f';c.stroke()
    c.lineWidth=.015;c.strokeStyle='#ffda63';c.stroke()
    for(const s of [-1,1]){
      edge(c,s*.38,-.71,s*.51,-.64,.024,'#fff9cc')
      disc(c,s*.395,-.706,.022+.033*pulse,'#fff8bd')
    }
    disc(c,0,-.083,.077,'#ffde78');disc(c,0,-.083,.056,'#cc1933')
    edge(c,-.022,-.084,.022,-.084,.021,'#ffe7ae')
    refereeBadge(c,tier,0,-.14,.29*lock)
  }
  c.restore()
}

export function verdictScene(c,t,z,foot,beak,chest,targets,dir,tier=1){
  if(!foot||!beak||!chest||!z||t<=0||t>=1)return
  c.save();c.lineJoin='round';c.lineCap='round'
  whistle(c,beak,chest,t,z,dir,tier)
  for(let i=0;i<2;i++){
    const q=clamp((t-whistleAt-.07*i)/.335)
    if(!q||q===1)continue
    c.save();c.translate(beak.x,beak.y+(.1+.24*q)*z);c.scale(z,z)
    c.globalAlpha*=(1-q)**1.4
    // 上沿在吹哨者身后，头部前方留空。
    const gap=Math.asin(Math.min(1,.29/(.17+1.93*q)))
    c.beginPath();c.ellipse(0,.41*q,.17+1.93*q,.105+.57*q,0,-Math.PI/2+gap,1.5*Math.PI-gap)
    c.lineWidth=.052;c.strokeStyle=tier===2?'#24cfff':tier===3?'#ffb529':'#fa133c';c.stroke()
    c.lineWidth=.014;c.strokeStyle='#ffdf72';c.stroke()
    c.restore()
  }
  if(t>.39){
    c.save();c.translate(foot.x,foot.y);c.scale(z,z);cardWall(c,t,tier);c.restore()
    for(const p of targets)anger(c,p,(t-.43)/.49,z)
  }
  c.restore()
}
