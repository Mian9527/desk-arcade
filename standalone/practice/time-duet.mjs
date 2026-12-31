import {orbitBody,orbitPose} from './orbit-shot.mjs'
import {sandLift} from './time-sand.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>{const p=clamp(x);return p*p*(3-2*p)}
const tau=Math.PI*2
export const chargeBeat=.68
export function duetTime(a,time){
  return time<a.impact?chargeBeat*clamp((time-a.start)/(a.impact-a.start)):
    chargeBeat+(1-chargeBeat)*clamp((time-a.impact)/(a.finish-a.impact))
}
export function duetPose(t){
  return orbitPose(clamp((t-.08)/.49),clamp((t-.57)/.28))
}

export function flatOrbit(c,p,z,t,dir){
  const pose=duetPose(t)
  if(p.sandPrint?.naturalWidth&&t<1){
    orbitBody(p.sandSheet.getContext('2d'),p.sandPrint,pose,dir)
    c.drawImage(p.sandSheet,p.x-z*4/11,p.y-z*(.5+pose.lift),z*8/11,z)
  }
  return {x:p.x,y:p.y-(.04+pose.lift)*z}
}

// 两球先后抵达同一个日志目标。第二颗只表现下一次复读，回能只结算一次。
export function duetScene(c,t,z,hand,chest,goal,foot,dir){
  if(!hand||!chest||!goal||!foot||!z||t<=0||t>=1)return
  const gold='#ffcc56',white='#fff7ce',blue='#69ecff'
  const x=(hand.x-chest.x)/z,y=(hand.y-chest.y)/z
  const tx=(goal.x-chest.x)/z,ty=(goal.y-chest.y)/z
  const fx=(foot.x-chest.x)/z,fy=(foot.y-chest.y)/z
  const cx=dir*Math.max(.58,Math.abs(x)*.385),cy=-.475
  c.save()
  c.transform(z,0,0,z,chest.x,chest.y)
  c.lineJoin=c.lineCap='round'
  function oval(px,py,r,h,color,w=0){
    c.beginPath();c.ellipse(px,py,r,h,0,0,tau)
    if(w){c.strokeStyle=color;c.lineWidth=w;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  function line(color,w,x1,y1,x2,y2){
    c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.strokeStyle=color;c.lineWidth=w;c.stroke()
  }
  function star(px,py,r,color){
    c.beginPath()
    for(let i=0;i<8;i++){
      const a=tau*i/8,d=i%2?r*.28:r
      c.lineTo(px+d*Math.cos(a),py+d*Math.sin(a))
    }
    c.closePath();c.fillStyle=color;c.fill()
  }
  const light=sandLift(t)
  if(light){
    oval(x,y,.11*light,.145*light,'#ffc74555')
    oval(x,y,.096*light,.123*light,gold,.013)
    for(let i=0;i<36;i++){
      const p=(t-i*.005)/.23
      if(p<0||p>1)continue
      oval(x+(cx-x)*p+.027*Math.sin(i*7),y+(cy-y)*p-.42*Math.sin(Math.PI*p)+.023*Math.cos(i*3),
        .013,.013,i%2?white:gold)
    }
  }
  const open=ease((t-.14)/.18),fade=1-ease((t-.54)/.19)
  if(open&&fade){
    c.save()
    c.translate(cx,cy);c.scale(open,open)
    c.globalAlpha*=fade
    oval(0,0,.36,.36,'#152353df')
    oval(0,0,.36,.36,gold,.021)
    oval(0,0,.328,.328,white,.006)
    for(let i=0;i<48;i++){
      const a=i*tau/48,r=i%4?.294:.246
      line(i%4?gold:white,i%4?.007:.017,r*Math.cos(a),r*Math.sin(a),.316*Math.cos(a),.316*Math.sin(a))
    }
    const a=-tau*(.25+ease((t-.24)/.28))
    line(gold,.022,0,0,.15,-.07)
    line(white,.017,0,0,.235*Math.cos(a),.235*Math.sin(a))
    oval(0,0,.033,.033,gold)
    c.restore()
  }
  function ball(px,py,r,echo){
    if(r<=0)return
    c.save()
    c.translate(px,py);c.rotate(dir*t*17);c.scale(r,r)
    oval(0,0,1,1,echo?'#e98718':'#1271ce')
    oval(-.19,-.2,.73,.73,echo?'#ffc149':'#239efb')
    const seam=echo?'#984606':'#11295e'
    for(const s of [-1,1]){
      c.beginPath();c.moveTo(-.76,s*.65);c.quadraticCurveTo(0,s*.18,.76,s*.65)
      c.strokeStyle=seam;c.lineWidth=.092;c.stroke()
    }
    line(seam,.09,-1,0,1,0);line(seam,.09,0,-1,0,1)
    oval(0,0,1,1,echo?white:gold,.11)
    star(-.52,-.59,.21,white)
    c.restore()
  }
  if(t<.45){
    const u=ease((t-.34)/.11),r=ease((t-.08)/.19)
    const bx=cx*u+dir*.091*duetPose(t).push*(1-u),by=cy*u*u
    ball(bx,by,.136*r,false)
    if(r)oval(bx,by,.193*r,.058*r,blue,.011)
  }else{
    for(const echo of [true,false]){
      const u=clamp((t-.45-(echo?.068:0))/.23)
      if(u>=1)continue
      const curve=p=>{
        const bend=Math.sin(p*Math.PI)
        return [cx+(tx-cx)*p+dir*(echo?.24:.06)*bend,cy+(ty-cy)*p+(echo?.39:.055)*bend]
      }
      const [bx,by]=curve(u)
      for(let i=1;i<12;i++){
        const [px,py]=curve(Math.max(0,u-i*.023))
        oval(px,py,.031-i*.002,.021-i*.001,echo?gold:blue)
      }
      ball(bx,by,.136*(1-ease((u-.8)/.2)),echo)
    }
  }
  if(t>=chargeBeat){
    c.globalAlpha*=1-ease((t-.85)/.15)
    for(const s of [-1,1]){
      const u=ease((t-chargeBeat-(s>0?.068:0))/.11)
      const r=(s>0?.49:.39)*u,color=s>0?gold:blue
      if(!u)continue
      oval(fx,fy,r,r*.33,color,.021)
      for(let i=0;i<6;i++){
        const a=i*tau/6+s*t*7
        star(fx+r*Math.cos(a),fy+r*.33*Math.sin(a),.049*u,i%2?white:color)
      }
    }
  }
  c.restore()
}
