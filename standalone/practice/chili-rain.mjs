import {flame} from './grill-duet.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))

export function chiliPose(t,side){
  const up=smooth(t/.19),flick=smooth((t-.16)/.13),rest=smooth((t-.32)/.38)
  return {turn:-.68*(up-flick)+.12*(flick-rest),lift:.1*(flick-rest),
    lean:(side?-1:1)*(.1*(up-flick)-.14*(flick-rest)),nod:-.14*(flick-rest),reach:flick-rest}
}

function pepper(c,x,y,r,a){
  c.save();c.translate(x,y);c.rotate(a);c.scale(r,r)
  c.beginPath();c.moveTo(-.33,-.62)
  c.bezierCurveTo(-.8,.22,.16,.91,.69,.86)
  c.bezierCurveTo(.11,.34,.49,-.42,.25,-.64)
  c.quadraticCurveTo(-.07,-.86,-.33,-.62)
  c.fillStyle='#f32719';c.fill();c.lineWidth=.084;c.strokeStyle='#791525';c.stroke()
  c.beginPath();c.moveTo(-.18,-.46);c.quadraticCurveTo(-.3,-.14,-.03,.23)
  c.strokeStyle='#ffcd63';c.stroke()
  c.beginPath();c.moveTo(-.02,-.65);c.lineTo(.07,-.98)
  c.strokeStyle='#87cc39';c.lineWidth=.21;c.stroke()
  c.restore()
}

export function chiliRing(c,p,z,age,last=false){
  if(age<0||age>=1)return
  c.save();c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=last?1-smooth((age-.62)/.38):1
  const pulse=Math.sin(Math.PI*clamp(age/.78))
  for(const [width,col] of [[.065,'#ee301880'],[.024,'#ffb52d']]){
    c.beginPath();c.ellipse(0,0,.37,.122,0,0,2*Math.PI)
    c.strokeStyle=col;c.lineWidth=width;c.stroke()
  }
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5+.46*age
    flame(c,.36*Math.cos(a),.119*Math.sin(a),.076+.04*pulse,
      (.08+.051*Math.sin(i*13+age*16)**2)+pulse*(.13+.19*Math.abs(Math.cos(a))))
  }
  c.restore()
}

export function chiliScene(c,t,z,tip,feet){
  if(t<=0||t>=1||!feet.length)return
  const xs=feet.map(p=>p.x),left=Math.min(...xs)-z*.34,right=Math.max(...xs)+z*.34
  const x=(left+right)/2,y=Math.max(z*.26,Math.min(...feet.map(p=>p.y))-z*1.14)
  const span=Math.max(z*.83,(right-left)/2)
  if(t<.5){
    for(let i=0;i<40;i++){
      const u=(t-.16-.085*(i%7)/6)/.245
      if(u<0||u>1)continue
      const dx=tip.x+(x+span*Math.sin(i*7)-tip.x)*u
      const dy=tip.y+(y-tip.y)*u-z*(.44+.38*Math.cos(i*3)**2)*Math.sin(Math.PI*u)
      c.fillStyle=i%3?'#ff4920':'#ffc73a'
      c.beginPath();c.arc(dx,dy,z*(.013+.009*(i%3)),0,Math.PI*2);c.fill()
    }
  }
  const cloud=smooth((t-.26)/.17)*(1-smooth((t-.54)/.24))
  if(cloud>0){
    c.save();c.globalAlpha*=cloud
    for(let j=0;j<3;j++)for(let i=-5;i<=5;i++){
      const wave=i*2.2+t*21+j
      const r=z*(.088+.06*(1-Math.abs(i)/6)+.037*Math.sin(wave))
      c.fillStyle=['#90102b','#dc291d','#ff621c'][j]
      c.beginPath();c.ellipse(x+i*span*.18*cloud,y+z*(.061*j+.045*Math.cos(wave)),
        span*.18,r*(1-.23*j),0,0,Math.PI*2);c.fill()
    }
    for(let i=-3;i<=3;i++)pepper(c,x+i*.244*span*cloud,y+z*(.04+.055*Math.sin(i*3+t*18)),.083*z,i*.85+t*7)
    c.restore()
  }
  feet.forEach((p,i)=>{
    for(let j=-1;j<=1;j++){
      const u=(t-.405-.041*(i%3)-.039*(j+1))/.244
      if(u<=0||u>=1)continue
      const px=p.x+z*(.26*j+.118*Math.sin(i+j+u*4))
      const py=y+(p.y-y)*u**1.5
      flame(c,px,py,.129*z,.3*z)
      pepper(c,px,py,z*.109,j*.46+.32*Math.cos(i+u*7))
    }
    const start=.649+.041*(i%3)
    if(t>=start)chiliRing(c,p,z,(t-start)/(1-start)*.985)
  })
}
