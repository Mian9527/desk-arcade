import {pincers} from './live/prints.mjs'

// 每个目标独立数拍，保留原有事件顺序以及跟随伤害的退场、反伤等事件。
const beats=[.25,.49,.75]
export function rhythmHits(events,uid){
  const counts=new Map(),hits=[]
  events.forEach((event,i)=>{
    if(event.type!=='wave'||event.source!==uid)return
    const n=counts.get(event.target)||0
    if(n>=beats.length)return
    counts.set(event.target,n+1)
    hits.push({event,i,end:beats[n],damage:event.n})
  })
  return hits
}
const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x)
export function deckPose(t){
  let lean=0,nod=0
  const hands=[0,1].map(i=>{
    let lift=0,press=0
    beats.forEach((beat,j)=>{
      const d=t-beat,both=j===2
      const up=smooth((d+.205)/.11)*(1-smooth((d+.095)/.095))
      const down=smooth((d+.09)/.09)*(1-smooth(d/.145))
      if(!i){
        lean+=(j===0?1:j===1?-1:0)*(.14*down-.054*up)
        nod+=(both?1.28:1)*(.245*down-.09*up)
      }
      if(i!==j&&!both)return
      lift+=up*(both?1.22:1)
      press+=down*(both?1.25:1)
    })
    const s=i?-1:1
    return {x:s*(.052*press-.047*lift),y:.105*lift-.128*press,turn:s*(.43*press-.31*lift)}
  })
  return {hands,lean,nod}
}

export function deckScene(c,t,foot,z){
  c.save()
  c.translate(foot.x,foot.y)
  c.scale(z,z)
  c.lineCap='round'
  const alpha=c.globalAlpha
  beats.forEach((beat,i)=>{
    const q=(t-beat)/.245
    if(q<0||q>=1)return
    const heavy=i===2,color=['#45f7ff','#ff53ca','#ffdf58'][i]
    const r=.24+(heavy?1.49:1.23)*(1-(1-q)**3)
    c.globalAlpha=alpha*(1-q*q)
    c.strokeStyle=color
    c.lineWidth=heavy?.056:.038
    c.beginPath()
    // 把立牌身后的弧段藏起来，避免光圈盖住下压的钳子。
    const gap=Math.asin(Math.min(1,.36/r))
    c.ellipse(0,0,r,r*.39,0,-Math.PI/2+gap,Math.PI*1.5-gap)
    c.stroke()
    c.lineWidth=.012
    c.strokeStyle='#fff'
    c.stroke()
    c.strokeStyle=color
    c.lineWidth=heavy?.031:.022
    c.beginPath()
    for(let k=0;k<40;k++){
      const a=k*Math.PI/20,x=r*Math.cos(a),y=r*.39*Math.sin(a)
      if(y<0&&Math.abs(x)<.36)continue
      const h=(heavy?.22:.14)*(.23+.77*Math.sin(3*a+q*5)**2)
      c.moveTo(x,y)
      c.lineTo(x,y-h)
    }
    c.stroke()
  })
  c.restore()
}

export function flatDeck(arena,main,hits){
  const face=pos=>arena.querySelector('[data-pos="'+pos+'"] .token .face')
  const actor=face(main.origin),hands=actor?.querySelectorAll('[data-pincer]')||[]
  const targets=new Map(hits.filter(h=>h.damage).map(h=>[h.event.to,face(h.event.to)]))
  return (t,pose=deckPose(t))=>{
    if(actor){
      actor.style.rotate=t>=1?'':-pose.lean+'rad'
      actor.style.translate=t>=1?'':'0 '+pose.nod*19+'%'
    }
    hands.forEach((hand,i)=>{
      const {x,y}=pincers[i],p=pose.hands[i]
      const X=x+420*p.x,Y=y-420*p.y
      hand.previousElementSibling.setAttribute('x2',X)
      hand.previousElementSibling.setAttribute('y2',Y)
      hand.setAttribute('transform','translate('+X+' '+Y+') rotate('+(-p.turn*180/Math.PI)+') translate('+-x+' '+-y+')')
    })
    for(const [pos,target] of targets)if(target){
      const hit=hits.find(h=>h.event.to===pos&&h.damage&&t>=h.end&&t<h.end+.15)
      target.style.rotate=hit ? .16*Math.sin((t-hit.end)*42)+'rad':''
    }
  }
}
