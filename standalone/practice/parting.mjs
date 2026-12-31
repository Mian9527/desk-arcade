import {wigCut} from './live/prints.mjs'

// u23 的四角星沿指尖分离，手指和手腕留在原画上。
const bladeCut='M7 153L31 134L30 103L58 125L90 127L68 149L69 159L52 153L41 156L36 161Z'
const clip=(x,a,b)=>Math.max(0,Math.min(1,(x-a)/(b-a)))
const ease=t=>t*t*(3-2*t)
const pulse=(x,a,b)=>Math.sin(Math.PI*clip(x,a,b))

export function partingHits(events,dog,editor){
  const first=events.findIndex(e=>e.type==='slash'&&e.source===dog)
  if(first<0)return null
  const hit=events[first]
  const second=events.findIndex(e=>e.type==='slash'&&e.source===editor&&e.target===hit.target)
  return {first,second,hit}
}

export function partingPose(pair,time,at,start=0,finish=1){
  const one=at?.[pair.first]??.62,two=pair.second<0?one:at?.[pair.second]??.74
  const q=clip(time,start,one),r=clip(time,two,finish)
  const flight=ease(clip(q,.4,1)),back=ease(clip(r,.42,.94))
  const star=pair.second<0?0:ease(clip(time,start+.4*(one-start),two))
  const returnStar=ease(clip(r,.12,.88))
  return {hair:flight-back,blade:star*(1-returnStar),
    twist:ease(clip(flight,.08,.78))+ease(clip(back,.12,.89)),
    spin:star+returnStar,lean:-.17*pulse(q,0,.39)+.28*pulse(q,.26,.68)-.09*pulse(r,.74,1),
    silver:clip(time,one-.08,two+.14*(finish-two)),green:pair.second<0?0:clip(time,two-.08,two+.16*(finish-two)),
    fade:1-ease(clip(r,.14,.49)),back,returnStar}
}

export const partingFrame=(a,time)=>partingPose(a.parting,time,a.at,a.start,a.finish)

export function bindParting(main,stand,points,src){
  const pair=partingHits(main.events,main.source,main.partnerUid)
  const dog=stand(main.origin)?.querySelector('.face'),editor=stand(main.partner)?.querySelector('.face')
  const wig=dog?.querySelector('[data-wig]')
  if(!pair||!wig||!editor)return
  const art={},images=[16,23].map(id=>{
    const image=new Image()
    image.src=src(id)
    return image
  })
  const background=editor.style.backgroundImage
  const home=points[main.origin],dir=Math.sign(points[pair.hit.to].x-home.x)||(main.side?-1:1)
  const z=dog.clientHeight||home.h
  return t=>{
    if(!art.wig&&images[0].naturalWidth)art.wig=splitPrint(images[0],true)
    if(!art.blade&&images[1].naturalWidth)Object.assign(art,splitPrint(images[1],false))
    const p=partingPose(pair,t)
    home.parting={art,p,pair,dir,z}
    dog.style.rotate=t>=1?'':dir*p.lean+'rad'
    editor.style.rotate=t>=1?'':dir*p.lean*.72+'rad'
    wig.style.visibility=p.hair>0&&art.wig?'hidden':''
    if(p.blade>0&&art.blade){
      if(!art.empty.parentNode){
        art.empty.style.cssText='width:100%;height:100%;object-fit:contain'
        editor.style.backgroundImage='none'
        editor.append(art.empty)
      }
    }else if(art.empty?.parentNode){
      art.empty.remove();editor.style.backgroundImage=background
    }
  }
}

export function splitPrint(image,isHair){
  if(!image?.naturalWidth)return
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  const path=new Path2D(isHair?wigCut:bladeCut)
  canvas.width=isHair?220:84
  canvas.height=isHair?112:62
  ctx.translate(isHair?-47:-6,isHair?-13:-101)
  ctx.clip(path);ctx.drawImage(image,0,0)
  if(isHair)return canvas
  const empty=document.createElement('canvas'),pen=empty.getContext('2d')
  empty.width=image.naturalWidth;empty.height=image.naturalHeight
  pen.drawImage(image,0,0)
  pen.globalCompositeOperation='destination-out'
  pen.fill(path)
  return {empty,blade:canvas}
}

export function partingScene(c,p,art,from,hand,head,z,dir){
  const draw=(image,x,y,w,h,turn,color)=>{
    if(!image)return
    c.save();c.translate(x,y);c.rotate(turn)
    c.shadowColor=color;c.shadowBlur=.065*z
    c.drawImage(image,-w*z/2,-h*z/2,w*z,h*z)
    c.restore()
  }
  const u=p.hair,v=p.blade
  if(v>0){
    // 回旋到敌人外侧再反切，回程从下方绕开假发。
    const arc=Math.sin(Math.PI*v)
    const reach=p.returnStar>0?v:Math.min(1,v/.68)
    const flank=p.returnStar>0?.38*arc:.86*pulse(v,.26,1)
    const x=hand.x+(head.x-hand.x)*reach+dir*z*flank
    const y=hand.y+(head.y+.36*z-hand.y)*v+z*arc*(p.returnStar>0?.45:.16)
    draw(art.blade,x,y,.2+.2*arc,.15+.15*arc,-dir*6*Math.PI*p.spin,'#3fffa0')
  }
  if(u>0){
    const arc=Math.sin(Math.PI*u)
    const x=from.x+(head.x-from.x)*u-dir*.56*z*arc
    const y=from.y+(head.y-from.y)*u-z*arc*(p.back>0?.68:.4)
    draw(art.wig,x,y,.51+.1*u+.09*arc,.26+.05*u+.046*arc,dir*2*Math.PI*p.twist,'#d9eeff')
  }
  if(!p.fade||!p.silver)return
  c.save();c.translate(head.x,head.y+.36*z);c.scale(z*dir,z)
  c.globalAlpha*=p.fade;c.lineCap='round'
  for(const [s,t,color] of [[1,p.silver,'#b7dcff'],[-1,p.green,'#40ff9e']]){
    if(!t)continue
    c.beginPath();c.moveTo(-s*.53,-.4);c.lineTo(s*(1.06*t-.53),.8*t-.4)
    c.shadowBlur=z*.08;c.shadowColor=c.strokeStyle=color;c.lineWidth=.063;c.stroke()
    c.strokeStyle='#fff';c.lineWidth=.023;c.stroke()
  }
  c.restore()
}
