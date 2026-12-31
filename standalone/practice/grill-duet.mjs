import {note} from './sing-shot.mjs'
import {deckPose,flatDeck} from './lobster-deck.mjs'

// 只读实际命中。每名对手的第一下同拍落下，反伤和退场跟随触发它们的那一下。
export function grillHits(events,uid){
  const counts=new Map(),hits=[]
  for(const [i,event] of events.entries()){
    if(event.type!=='wave'||event.source!==uid)continue
    const beat=counts.get(event.target)||0
    counts.set(event.target,beat+1)
    hits.push({event,i,beat,damage:event.n})
  }
  const step=Math.min(.145,.36/Math.max(1,...Array.from(counts.values(),n=>n-1)))
  for(const h of hits)h.end=.49+h.beat*step
  return hits
}
const clamp=x=>Math.max(0,Math.min(1,x))
const pulse=(q,a,b)=>Math.sin(Math.PI*clamp((q-a)/(b-a)))
export function grillPose(t,lead){
  if(lead)return deckPose(Math.min(1,t*1.82))
  const wind=pulse(t,0,.18),sing=pulse(t,.13,.52),call=pulse(t,.42,.86)
  return {lean:.12*wind-.19*sing+.09*call,nod:-.16*wind+.23*sing+.1*call,
    turn:-.34*wind+.39*sing-.22*call}
}

// 按原画手套、指挥棒的外沿分层，围绕袖口转动。
export function recordSwing(q){
  return -.31*pulse(q,0,.34)+.44*pulse(q,.265,.64)-.077*pulse(q,.64,1)
}

function layers(image){
  const path=new Path2D('M5 83H29L45 165Q65 175 56 207L51 222Q37 239 14 223L4 196L16 167L26 166Z')
  return ['destination-out','destination-in'].map(mode=>{
    const layer=document.createElement('canvas')
    layer.width=296;layer.height=424
    const c=layer.getContext('2d')
    c.drawImage(image,0,0,296,424)
    c.globalCompositeOperation=mode
    c.fill(path)
    return layer
  })
}
// 伸出的手套以袖口为轴轻抬，裁掉原位置，避免叠出第二只手。
function palmLayer(base){
  const path=new Path2D('M205 221L210 201L238 164H296V248H228L215 239Z')
  const [back,palm,sheet]=['destination-out','destination-in',null].map(mode=>{
    const canvas=document.createElement('canvas')
    canvas.width=296;canvas.height=424
    const c=canvas.getContext('2d')
    if(mode){c.drawImage(base,0,0);c.globalCompositeOperation=mode;c.fill(path)}
    return canvas
  })
  const c=sheet.getContext('2d')
  return angle=>{
    c.clearRect(0,0,296,424);c.drawImage(back,0,0)
    c.save();c.translate(216,225);c.rotate(-angle);c.drawImage(palm,-216,-225);c.restore()
    return sheet
  }
}
export function conductor(T,model,image,assets){
  let hand,body,setLayer,active=false
  let raise,resting
  const print=model.getObjectByName('uv-print')
  return (t,swing=null,palm=0)=>{
    active=swing!=null||t!=null&&t>0&&t<1
    if(active&&!hand){
      const [base,arm]=layers(image)
      resting=base
      body=new T.CanvasTexture(base)
      body.premultiplyAlpha=true
      body.anisotropy=4
      const map=new T.CanvasTexture(arm)
      map.colorSpace=T.SRGBColorSpace
      const paint=new T.MeshBasicMaterial({map,alphaTest:.26,side:T.DoubleSide})
      // 由立牌 UV 反推实际像素间距，兼容自适应缩放和镜像。
      const {position:p,uv}=print.geometry.attributes
      let i=1
      while(i<p.count&&Math.abs(uv.getY(i)-uv.getY(0))<.15)i++
      const h=(p.getY(i)-p.getY(0))/(uv.getY(i)-uv.getY(0)),w=h*296/424
      const x=39/296,y=1-222/424
      const plane=new T.PlaneGeometry(w,h)
      plane.translate((.5-x)*w,(.5-y)*h,0)
      hand=new T.Mesh(plane,paint)
      hand.name='grill-baton'
      hand.position.set(p.getX(0)+(x-uv.getX(0))*w,p.getY(0)+(y-uv.getY(0))*h,.032)
      print.add(hand)
      for(const asset of [body,map,paint,plane])assets.add(asset)
      // 只裁掉本次合拍中指挥棒原位置的透明外沿，另一方的同名角色仍用原外壳。
      const shell=model.getObjectByName('acrylic-cut')
      const original=shell.material,cut=original.clone()
      cut.uniforms.ink.value=original.uniforms.ink.value
      cut.fragmentShader=original.fragmentShader.replace('vec3 N=normalize(n)',
        'if(st.x<.172 && st.y>.603 && st.y<.82) discard; vec3 N=normalize(n)')
      assets.add(cut)
      const intact=print.material,solo=intact.clone()
      solo.uniforms.ink.value=body
      assets.add(solo)
      setLayer=on=>{
        shell.material=on?cut:original
        print.material=on?solo:intact
      }
    }
    if(hand){
      if(palm||body.image!==resting){
        if(palm)raise??=palmLayer(resting)
        body.image=palm?raise(palm):resting
        body.needsUpdate=true
      }
      setLayer(active)
      hand.visible=active
      hand.rotation.z=active?-(swing??grillPose(t,false).turn):0
    }
  }
}

export function flatGrill(arena,main,hits,src){
  const deck=flatDeck(arena,main,hits)
  const face=arena.querySelector('[data-pos="'+main.partner+'"] .token .face')
  const paint=face&&batonPainter(face,src)
  return t=>{
    deck(t,grillPose(t,true))
    paint?.(t>=1?null:grillPose(t,false))
  }
}

export function batonPainter(face,src){
  const background=face?.style.backgroundImage,position=face?.style.position
  const image=new Image()
  image.src=src
  let art,sheet,raise
  return pose=>{
    if(!pose){
      if(sheet){face.style.backgroundImage=background;face.style.position=position;sheet.remove();sheet=art=null}
      return
    }
    if(!art&&image.complete&&image.naturalWidth){
      art=layers(image)
      sheet=document.createElement('canvas')
      sheet.width=424;sheet.height=424
      sheet.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
      face.style.position='relative'
      face.style.backgroundImage='none'
      face.append(sheet)
    }
    if(!sheet)return
    const c=sheet.getContext('2d')
    c.clearRect(0,0,424,424)
    c.save()
    c.translate(212,212+28*pose.nod)
    c.rotate(-pose.lean)
    c.translate(-148,-212)
    if(pose.palm)raise??=palmLayer(art[0])
    c.drawImage(pose.palm?raise(pose.palm):art[0],0,0)
    c.translate(39,222);c.rotate(pose.turn)
    c.drawImage(art[1],-39,-222)
    c.restore()
  }
}

export function flame(c,x,y,w,h){
  c.save()
  c.translate(x,y);c.scale(w,h)
  for(const color of ['#ff4815','#ffbc19','#fff7a6']){
    c.beginPath()
    c.moveTo(-.5,0)
    c.bezierCurveTo(-.85,-.4,-.15,-.5,-.22,-1)
    c.bezierCurveTo(.02,-.94,.25,-.58,.18,-.4)
    c.lineTo(.45,-.62)
    c.bezierCurveTo(.49,-.31,.77,-.19,.45,0)
    c.quadraticCurveTo(0,.26,-.5,0)
    c.fillStyle=color;c.fill()
    c.scale(.61,.64)
  }
  c.restore()
}
function grill(c,x,y,z,age,heat){
  if(age<-.075||age>.145)return
  c.save()
  c.translate(x,y)
  const scale=z*clamp(1+age/.075)
  c.scale(scale,scale)
  c.globalAlpha*=clamp((.145-age)/.053)
  c.fillStyle='#351730';c.strokeStyle='#ff9739';c.lineWidth=.024
  c.beginPath()
  c.roundRect(-.45,-.1,.9,.19,.06)
  c.fill();c.stroke()
  c.strokeStyle='#f5ce98';c.lineWidth=.015
  for(let j=-4;j<=4;j++){
    c.beginPath();c.moveTo(j*.088-.034,.04);c.lineTo(j*.088+.034,-.07);c.stroke()
  }
  if(heat>0){
    const hot=clamp(1-heat/.15)
    for(let k=-2;k<=2;k++)flame(c,k*.16,-.04,.185,(.26+.19*Math.cos(k*2+heat*32)**2)*hot)
    c.fillStyle='#fff18e'
    for(let j=0;j<10;j++){
      const x=(j%2?1:-1)*(.27+heat*1.8+.09*Math.sin(j*13))
      c.fillRect(x,-.25-heat*(1.5+j*.31),.026,.04)
    }
  }
  c.restore()
}

export function grillScene(c,t,z,claw,mic,hits){
  if(!hits.length||t>=1)return
  c.save()
  c.lineCap='round'
  const dir=Math.sign(hits[0].p.x-claw.x)||1
  const join={x:claw.x+.32*z*dir,y:claw.y-.18*z}
  for(let i=0;i<4;i++){
    const u=(t-.06-i*.042)/.17
    if(u<0||u>1)continue
    const x=mic.x+(join.x-mic.x)*u,y=mic.y+(join.y-mic.y)*u-.73*z*Math.sin(Math.PI*u)
    note(c,x,y,.151*z,'#ffda43',.24*Math.cos(i+u*4))
  }
  for(let i=0;i<3;i++){
    const q=(t-.09-i*.065)/.18
    if(q<0||q>1)continue
    c.strokeStyle=i===1?'#ff53ca':'#4dffff';c.lineWidth=.033*z
    c.beginPath()
    c.ellipse(claw.x+(join.x-claw.x)*q,claw.y+(join.y-claw.y)*q,z*(.13+.13*q),z*.075,-.2,0,Math.PI*2)
    c.stroke()
  }
  for(const {event,p,end,beat} of hits){
    if(!beat){
      const q=(t-.27)/.22
      if(q>0&&q<1){
        const point=u=>({x:join.x+(p.x-join.x)*u,y:join.y+(p.y-join.y-.12*z)*u-.38*z*Math.sin(Math.PI*u)})
        for(const [color,w] of [['#ee4526',.17],['#ffbd25',.107],['#fffaae',.04]]){
          c.strokeStyle=color;c.lineWidth=z*w;c.beginPath()
          for(let i=0;i<=12;i++){
            const b=point(Math.max(0,q-i*.028))
            c.lineTo(b.x,b.y)
          }
          c.stroke()
        }
        for(let j=1;j<=4;j++){
          const u=q-.065*j
          if(u<0)continue
          const ember=point(u)
          flame(c,ember.x,ember.y,z*.13,z*(.12+.09*Math.sin(j+q*18)**2))
        }
        const tip=point(q)
        flame(c,tip.x,tip.y+.09*z,z*.31,z*.41)
        note(c,tip.x,tip.y,z*.14,'#fff4a7',.25)
      }
      const group=hits.filter(h=>h.event.target===event.target)
      const last=group.findLast(h=>h.end<=t)
      grill(c,p.x,p.y,z,t<end?t-end:Math.max(0,t-group.at(-1).end),last?t-last.end+.001:0)
    }
  }
  c.restore()
}
