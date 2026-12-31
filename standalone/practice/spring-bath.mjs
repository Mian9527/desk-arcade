// 结算帧固定在演出的 2/3 处，两段时间各自归一，兼容同拍多个施法者。
export const bathHit=2/3
const tau=Math.PI*2
const clamp=t=>Math.max(0,Math.min(1,t))
const smooth=t=>{t=clamp(t);return t*t*(3-2*t)}
export function bathTime(a,time){
  return time<a.impact?bathHit*clamp((time-a.start)/(a.impact-a.start)):
    bathHit+(1-bathHit)*clamp((time-a.impact)/(a.finish-a.impact))
}

// 旧记录只有治疗与护盾，不能从治疗量推断曾经眩晕。
export function bathResult(head,events){
  const own=kind=>events.find(e=>e.type===kind&&e.source===head.source&&e.n>0)
  const heal=own('heal')
  return {guest:head.bath??(heal&&{uid:heal.target,pos:heal.to}),shield:!!own('shield')}
}

function oval(c,x,y,w,h,fill,edge,line=.014,angle=0){
  c.beginPath();c.ellipse(x,y,w,h,angle,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=line;c.stroke()}
}
function glint(c,x,y,r,color,n=4){
  c.beginPath()
  for(let i=0;i<2*n;i++){
    const a=i*Math.PI/n-Math.PI/2,d=i%2?r*(n===4?.29:.51):r
    c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d)
  }
  c.closePath()
  c.fillStyle=color;c.fill()
  if(n===5){c.strokeStyle='#a45016';c.lineWidth=.013;c.stroke()}
}
function citrus(c,x,y,k){
  c.save();c.translate(x,y);c.scale(k,k)
  oval(c,0,0,.08,.065,'#f68213','#874117',.012)
  oval(c,-.008,-.012,.065,.047,'#ffad15')
  oval(c,-.035,-.026,.019,.009,'#fff6b3',null,0,-.43)
  oval(c,.032,-.069,.045,.018,'#78cc36','#265928',.009,-.28)
  oval(c,0,.049,.104,.02,null,'#ecffff',.01)
  c.restore()
}
export function pool(c,t,z,p,stunned,cooking=false){
  const rise=smooth((t-.13)/.23),drain=smooth((t-.6)/.23),size=rise*(1-drain)
  if(!size)return
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.save();c.translate(0,-.18*size);c.scale(size,size)
  oval(c,0,.18,.68,.228,'#0e273c65')
  oval(c,0,.078,.64,.24,'#314755','#202638',.025)
  // 后沿只画肩线外侧，两端接回前沿，不横穿泡澡的队员。
  function stone(i){
    const a=i*tau/16,x=.609*Math.cos(a),y=.229*Math.sin(a)
    const w=.09+.05*Math.abs(Math.sin(a)),h=.069+(i%3)*.013
    const angle=.24*Math.sin(i*2)
    oval(c,x,y,w,h,'#536579','#26354a',.018,angle)
    oval(c,x,y-.025,w*.94,h*.72,i%2?'#95a5aa':'#a8b1ad',null,0,angle)
    oval(c,x-.02,y-.055,w*.55,.014,'#e2e4d7',null,0,angle)
  }
  for(const i of cooking?[9,10,11,12,13,14,15]:[9,10,14,15])stone(i)
  // 浅色水面覆盖下半身，水线以下保留衣摆的透色。
  oval(c,0,0,.61,.222,'#168da8','#a4fff6',.016)
  oval(c,0,-.188,.35,.088,'#88eeeac4','#cdffff',.013)
  oval(c,0,.025,.55,.184,'#45cecf')
  oval(c,0,-.135,.34,.046,null,'#d3ffff',.015)
  oval(c,0,.052,.45,.126,'#6ae7dc')
  for(let i=0;i<3;i++){
    const phase=(t*4+i/3)%1
    oval(c,0,.008,.19+.34*phase,.065+.1*phase,null,'#dafffeb0',.013)
  }
  if(!cooking)for(const [i,x] of [-.4,.34,.1].entries()){
    const y=[-.04,-.065,.125][i]+.016*Math.cos(t*27+i)
    citrus(c,x+.041*Math.sin(t*9+i),y,i===2?.76:1)
  }
  for(let i=0;i<=8;i++)stone(i)
  c.restore()
  for(let i=0;i<5;i++){
    const q=(t*1.8+i*.37)%1,x=(i%2?1:-1)*(.28+.078*(i%3)),y=-.2-.6*q
    c.save();c.globalAlpha*=size*Math.sin(q*Math.PI)
    c.beginPath();c.moveTo(x,y)
    c.bezierCurveTo(x+.14,y-.16,x-.14,y-.18,x+.04,y-.36)
    for(const [w,color] of [[.096,'#f2ffff42'],[.036,'#fffef4dd']]){
      c.strokeStyle=color;c.lineWidth=w;c.stroke()
    }
    c.restore()
  }
  if(!cooking&&t>.54){
    const burst=clamp((t-.54)/.29)
    for(let i=0;i<7;i++){
      c.save();c.globalAlpha*=Math.sin(burst*Math.PI)*.56
      const dx=(i%2?1:-1)*(.25+.1*(i%3))
      oval(c,dx,-.24-burst*(.83+.11*(i%3)),.075,.12,'#eaffff88')
      c.restore()
    }
  }
  if(stunned){
    const scatter=smooth((t-bathHit)/.14)
    c.globalAlpha*=1-scatter
    for(let i=0;i<3;i++){
      const a=i*tau/3+6*t
      glint(c,(.35+scatter*.31)*Math.cos(a),-.99+.085*Math.sin(a)-scatter*.36,
        .091*(1-scatter),'#ffda34',5)
    }
  }
  c.restore()
}

function returnWater(c,t,z,p,b){
  const q=clamp((t-.465)/(bathHit-.465))
  if(q<=0)return
  const tail=smooth((t-.63)/.14)
  if(tail<1){
    const dir=Math.sign(b.x-p.x)||1
    const point=v=>[
      p.x+(b.x-p.x)*v+dir*z*(.34*(1-v)+.11*Math.sin(tau*v)),
      p.y+(b.y-p.y)*v-z*(.16*(1-v)+.32*Math.sin(Math.PI*v)+.044*Math.sin(3*tau*v-14*t))
    ]
    for(const [w,color] of [[.132,'#008fc5b5'],[.091,'#56e9f5'],[.026,'#ecffff']]){
      c.beginPath()
      for(let i=0;i<=32;i++)c.lineTo(...point(tail+(q-tail)*i/32))
      c.strokeStyle=color;c.lineWidth=w*z;c.stroke()
    }
    for(let i=0;i<12;i++){
      const [x,y]=point(tail+(q-tail)*i/11),d=z*(i===11?.076:.018+.011*(i%3))
      oval(c,x,y+(i===11?0:Math.sin(i*4+t*31)*z*.095),d,d,i===11?'#7beeff':'#e5ffff','#78ddff',.008*z)
    }
  }
  if(t<bathHit)return
  const r=(t-bathHit)/(1-bathHit),s=.555+.064*Math.sin(6*r)*Math.exp(-3*r)
  c.save();c.translate(b.x,b.y);c.scale(z*s,z*s)
  c.globalAlpha*=1-smooth((r-.65)/.35)
  oval(c,0,0,1,1,'#55d9ff24','#169ad9',.077)
  oval(c,0,0,.99,.99,null,'#caffff',.041)
  c.beginPath();c.arc(0,0,.87,3.48,4.32);c.strokeStyle='#ffffff';c.lineWidth=.064;c.stroke()
  c.beginPath();c.arc(0,0,.87,.51,1.56);c.strokeStyle='#74fff4';c.lineWidth=.04;c.stroke()
  glint(c,.78,-.59,.16,'#ffffea')
  c.restore()
}
export function bathScene(c,t,fruit,center,z,foot,h,stunned,shield){
  if(!fruit||!center||!z||t<=0||t>=1)return
  c.save();c.lineCap='round';c.lineJoin='round'
  const glow=smooth(t/.17)*(1-smooth((t-.42)/.23))
  if(glow){
    c.save();c.translate(fruit.x,fruit.y);c.scale(z*glow,z*glow)
    for(let i=1;i<=5;i++)oval(c,0,0,.046*i,.043*i,'#ffbf4024')
    oval(c,0,0,.112,.078,null,'#fff09b',.019)
    for(let i=0;i<6;i++){
      const a=i*tau/6+t*3
      glint(c,.216*Math.cos(a),.16*Math.sin(a),i%2?.038:.058,'#fff3ad')
    }
    c.restore()
  }
  if(foot&&h)pool(c,t,h,foot,stunned)
  if(shield)returnWater(c,t,z,foot??center,center)
  c.restore()
}
