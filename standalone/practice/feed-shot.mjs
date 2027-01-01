import {kernel} from './royal.mjs'
import {feedSack} from './feed-sack.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const mix=(a,b,t)=>a+(b-a)*t
const tau=2*Math.PI
export const feedHit=.67

export function feedPose(t){
  const load=Math.sin(Math.PI*clamp(t/.16)),rise=Math.sin(Math.PI*clamp((t-.14)/.21))
  return {lift:.092*rise-.063*load,tilt:.116*load-.065*rise+.042*Math.sin(t*43)*rise}
}

// 仅消费本次施法的日志。满血不写治疗事件，场满不写出生事件。
export function feedEvents(events,source,times){
  const heals=[],eggs=[]
  events.forEach((event,i)=>{
    if(event.source!==source)return
    if(event.type==='heal')heals.push({event,end:times?.[i]??feedHit,damage:event.n})
    if(event.type==='egg')eggs.push({event,end:times?.[i]??Math.min(.87,feedHit+.11*eggs.length)})
  })
  return {heals,eggs}
}

export function feedScene(c,t,z,origin,events,point){
  if(!origin||!(z>0)||t<=0||t>=1)return
  const {heals,eggs}=events
  const bags=heals.slice(0,2)
  // 未发生治疗时只从实际破壳点取落点，不虚构队友或回血。
  if(bags.length<2&&eggs.length>bags.length)bags.push(...eggs.slice(bags.length,2))
  const targets=bags.map(b=>({...b,p:point(b.event)})).filter(b=>b.p).sort((a,b)=>a.p.x-b.p.x)
  c.save()
  c.lineCap=c.lineJoin='round'
  c.scale(z,z)
  const x=origin.x/z,y=origin.y/z
  function ring(x,y,r,color,w){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.arc(x,y,r,0,tau);c.stroke()
  }
  const rise=ease((t-.12)/.17),burst=ease((t-.265)/.105)
  const top=Math.max(.28,y-.46)
  if(t<.37){
    const r=.254*ease(t/.2)*(1-burst)
    const h=mix(y,top,rise)
    c.save();c.translate(x,h)
    for(let i=0;i<12;i++){
      c.rotate(tau/12)
      c.fillStyle=i%2?'#fff7af':'#ffb720'
      c.fillRect(-.012,r+.04,.024,(r*.35+.17*burst)*(1-burst))
    }
    if(r>.001)kernel(c,0,0,r,.22*Math.sin(t*57))
    if(burst>0)ring(0,0,.11+.46*burst,'#fff9af',.06*(1-burst))
    c.restore()
  }
  if(t>=.27)targets.forEach(({event,end,p},i)=>{
    const dir=targets.length===1?Math.sign(p.x-origin.x)||1:i?1:-1
    const tx=p.x/z,ty=p.y/z
    const u=clamp((t-.27)/.25),open=ease((t-.49)/.09)
    // 同列的前后排会在透视下重叠，给前排袋口多留半个身位。
    const offset=Math.abs(tx-x)<.55&&ty>y+.87?.56:.32
    const bx=mix(x,tx+dir*offset,ease(u))+dir*.38*Math.sin(Math.PI*u)
    const by=Math.max(.34,mix(top,ty-.79,ease(u))-.26*Math.sin(Math.PI*u))
    const size=.61*ease((t-.27)/.08)*(1-ease((t-end-.055)/.13))
    const turn=dir*(.38*Math.sin(Math.PI*u)-2.51*open)
    if(size>.001){
      c.save();c.translate(bx,by);c.rotate(turn);c.scale(size,size)
      feedSack(c,open);c.restore()
    }
    if(t>.53&&t<end+.19){
      for(let j=0;j<16;j++){
        const v=(t-.53-.011*j)/(end-.53)
        if(v<0||v>1)continue
        kernel(c,mix(tx+dir*(offset-.155),tx+dir*.13+.15*Math.sin(j*2.4),v),
          mix(by+.2,ty+.1+.1*Math.cos(j*3),v*v),.038+.011*(j%3),j+v*6)
      }
    }
    if(event.type!=='heal'||t<end)return
    const v=clamp((t-end)/(1-end))
    c.save();c.translate(tx,ty);c.globalAlpha*=1-ease((v-.55)/.45)
    c.save();c.scale(1,.4);ring(0,.73,.16+.36*ease(v*2),'#55ffc0',.043);c.restore()
    for(let j=0;j<6;j++){
      const a=j*tau/6+v*.56
      const px=.37*Math.cos(a),py=.26+.18*Math.sin(a)-v*.83
      c.fillStyle=j%2?'#62ff9b':'#d8ffac'
      c.fillRect(px-.056,py-.018,.112,.036);c.fillRect(px-.018,py-.056,.036,.112)
    }
    c.restore()
  })
  for(const {event,end} of eggs){
    const p=point(event),u=(t-end)/.21
    if(!p||u<0||u>=1)continue
    c.save();c.translate(p.x/z,p.y/z);c.globalAlpha*=1-u
    for(let i=0;i<8;i++){
      const a=tau*i/8,d=.17+.37*Math.sqrt(u)
      kernel(c,d*Math.cos(a),d*Math.sin(a)+.19*u*u,.05,a+u*5)
    }
    c.restore()
  }
  c.restore()
}
