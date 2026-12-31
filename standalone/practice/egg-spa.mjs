import {pool,bathHit} from './spring-bath.mjs'

const tau=Math.PI*2
const clip=t=>Math.max(0,Math.min(1,t))
const ease=t=>{t=clip(t);return t*t*(3-2*t)}
const mix=(a,b,r)=>a+(b-a)*r
export const serving=t=>t>0&&t<.89
export function cookPose(t){
  const open=ease(t/.2)*(1-ease((t-.55)/.29))
  return {open,push:open*.5,tilt:.13*Math.sin(tau*2*t)*open,nod:.06*Math.sin(tau*t)*open}
}

// 老录像不含解晕标记，只按本招边界内有效的治疗和加盾归并。
export function eggTargets(head,events){
  const byId=new Map((head.eggGuests??[]).map(v=>[v.uid,{...v}]))
  for(const e of events){
    if(e.source!==head.source||!e.n||!['heal','shield'].includes(e.type))continue
    const v=byId.get(e.target)??{uid:e.target,pos:e.to}
    v[e.type]=e.n
    byId.set(e.target,v)
  }
  return [...byId.values()]
}

function oval(c,x,y,w,h,fill,edge,line=.016,rotation=0){
  c.beginPath();c.ellipse(x,y,w,h,rotation,0,tau)
  if(fill){c.fillStyle=fill;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=line;c.stroke()}
}

function golden(c,x,y,k,angle){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(k,k)
  oval(c,0,0,.17,.193,'#ffdb473d')
  c.beginPath();c.moveTo(0,-.15)
  c.bezierCurveTo(.09,-.15,.19,.14,0,.14)
  c.bezierCurveTo(-.19,.14,-.09,-.15,0,-.15)
  c.fillStyle='#ffaf17';c.fill()
  for(const [w,col] of [[.038,'#fff6ac'],[.018,'#a84905']]){
    c.lineWidth=w;c.strokeStyle=col;c.stroke()
  }
  oval(c,-.012,-.025,.077,.098,'#ffe456')
  oval(c,-.046,-.059,.021,.04,'#fffdf0',null,0,.48)
  c.restore()
}

function serve(c,t,z,source,well,art){
  const pinch=ease(t/.102),lift=ease((t-.09)/.079),drop=ease((t-.156)/.153)
  const back=ease((t-.301)/.153),boil=ease((t-.34)/.091)
  const x=mix(source.x,well.x,drop),y=mix(source.y,well.y,drop)-z*(.19*lift*(1-drop)+.15*Math.sin(Math.PI*drop))
  const restore=ease((t-.76)/.13)
  if(boil<1||restore){
    c.save()
    if(restore){c.translate(source.x,source.y);c.scale(z*restore,z*restore)}
    else{c.translate(x,y);c.scale(z,z);c.rotate(.13*Math.sin(6*drop));c.globalAlpha*=1-boil}
    if(art)c.drawImage(art,-.168,-.091,.336,.182)
    else{
      oval(c,0,0,.157,.077,'#fff9e7','#8d380c')
      oval(c,0,-.017,.066,.045,'#ffac11','#ba4f0a')
    }
    c.restore()
  }
  if(t>.275&&t<.5){
    c.save();c.translate(well.x,well.y);c.scale(z,z)
    c.globalAlpha*=ease((t-.275)/.052)*(1-ease((t-.43)/.07))
    for(let i=0;i<12;i++){
      const q=(t*7+.381*i)%1
      oval(c,.38*Math.sin(2.4*i),.07-.36*q,.015+.031*q,.015+.031*q,'#fffb','#dcffff',.011)
    }
    c.restore()
  }
  const grip=pinch*(1-back),sx=mix(source.x+.19*z,x,grip),sy=mix(source.y+.007*z,y,grip)
  for(const d of [-1,1]){
    const gap=.022+.024*grip+.029*drop*(1-back)
    for(const [width,col] of [[.039,'#411a12'],[.024,'#ffac23'],[.007,'#fff6ad']]){
      c.strokeStyle=col;c.lineWidth=width*z
      c.beginPath();c.moveTo(sx+d*gap*z,sy)
      c.lineTo(sx+z*(.07+.12*grip+d*(gap+.012)),sy-z*(.126+.194*grip))
      c.stroke()
    }
  }
}

function heart(c,x,y,k){
  c.save();c.translate(x,y);c.scale(k,k)
  c.beginPath();c.moveTo(0,.12)
  c.bezierCurveTo(-.28,-.063,-.066,-.18,0,-.058)
  c.bezierCurveTo(.066,-.18,.28,-.063,0,.12)
  c.fillStyle='#ff447a';c.fill();c.lineWidth=.018;c.strokeStyle='#fff4e3';c.stroke()
  oval(c,-.072,-.056,.022,.013,'white',null,0,-.74)
  c.restore()
}

function receive(c,t,p,guest){
  const r=clip((t-bathHit)/(1-bathHit)),fade=1-ease((r-.61)/.39)
  c.save();c.translate(p.x,p.y);c.scale(p.z,p.z)
  if(guest.stunned&&r<.4){
    const scatter=ease(r/.4)
    c.save();c.globalAlpha*=1-scatter
    for(let i=0;i<3;i++){
      const a=t*8+i*tau/3
      c.beginPath()
      for(let k=0;k<10;k++){
        const b=k*tau/10-Math.PI/2,d=k%2?.04:.092
        c.lineTo(Math.cos(a)*(.31+scatter*.37)+d*Math.cos(b),-.34+.075*Math.sin(a)-scatter*.35+d*Math.sin(b))
      }
      c.closePath();c.fillStyle='#ffdc22';c.fill();c.lineWidth=.013;c.strokeStyle='#a45300';c.stroke()
    }
    c.restore()
  }
  if(t>=bathHit){
    c.globalAlpha*=fade
    if(guest.shield){
      c.save();c.translate(0,.15);const s=.82+.18*ease(r/.26);c.scale(s,s)
      c.beginPath();c.moveTo(0,-.58)
      c.bezierCurveTo(.41,-.58,.83,.57,0,.57)
      c.bezierCurveTo(-.83,.57,-.41,-.58,0,-.58)
      c.fillStyle='#ffe46d30';c.fill()
      for(const [w,col] of [[.059,'#f2910b'],[.026,'#fff6ae']]){
        c.lineWidth=w;c.strokeStyle=col;c.stroke()
      }
      oval(c,-.23,-.33,.028,.112,'#fffde5',null,0,.55)
      c.restore()
    }
    heart(c,.29+.092*Math.sin(5*r),-.08-.49*r,.6+.68*ease(r/.23))
    if(r>.16)heart(c,-.32,-.32*r,.68*ease((r-.16)/.18))
  }
  c.restore()
}

export function eggScene(c,t,palms,source,guests,art){
  if(!palms||!source||!palms.z||t<=0||t>=1)return
  const z=palms.z
  const well={x:mix(palms.x,source.x,.5),y:Math.max(palms.y+.59*z,source.y+.95*source.z)}
  c.save();c.lineCap='round';c.lineJoin='round'
  pool(c,.13+.76*t,z,{x:well.x,y:well.y+.18*z},false,true)
  if(serving(t))serve(c,t,source.z,source,well,art)
  for(const [i,guest] of guests.entries()){
    const p=guest.point
    if(!p)continue
    const lane=i-(guests.length-1)*.5
    if(t>.365&&t<bathHit){
      const fly=clip((t-.452)/(bathHit-.452)),rise=ease((t-.365)/.087)
      const path=q=>{
        const arc=Math.sin(Math.PI*q)
        return [mix(well.x+.277*z*lane*rise,p.x,q)+z*.07*lane*arc,
          mix(well.y-z*.15*rise,p.y,q)-z*(.32+.07*lane)*arc]
      }
      const [x,y]=path(fly)
      if(fly>0)for(let j=1;j<=3;j++){
        const r=z*Math.sin(Math.PI*fly)*.033/j
        oval(c,...path(Math.max(0,fly-j*.061)),r,r,'#fff3a5')
      }
      golden(c,x,y,z*rise*(1-.55*ease((fly-.83)/.17)),.21*lane+.32*Math.sin(fly*tau))
    }
    receive(c,t,p,guest)
  }
  c.restore()
}
