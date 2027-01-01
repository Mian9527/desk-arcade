import {flatDeck} from './lobster-deck.mjs'
import {flame} from './grill-duet.mjs'

const clamp=x=>Math.max(0,Math.min(1,x))
const smooth=x=>clamp(x)**2*(3-2*clamp(x))
const pulse=x=>Math.sin(Math.PI*clamp(x))

// 用来源区分面筋鸽的主击、龙虾的溅射。命中顺序来自战报，不重新选目标。
export function nightHits(events,bird,lobster){
  const hits=[]
  let row=-1
  for(const [i,event] of events.entries()){
    if(event.type!=='grill')continue
    const direct=event.source===bird
    if(direct)row++
    else if(event.source!==lobster||row<0)continue
    hits.push({i,event,direct,row,damage:event.n})
  }
  const gap=Math.min(.146,.31/Math.max(1,row))
  for(const h of hits)h.end=.45+gap*h.row+(h.direct?0:gap*.56)
  return hits
}

export function nightPose(t,lead,side=1){
  if(lead){
    const wind=smooth(t/.15)*(1-smooth((t-.15)/.115))
    const flick=smooth((t-.14)/.115)*(1-smooth((t-.28)/.32))
    return {lean:side*(.19*wind-.205*flick),nod:.09*flick-.12*wind,turn:-.47*wind-.08*flick,reach:flick}
  }
  const power=smooth((t-.18)/.16)*(1-smooth((t-.78)/.2))
  const wave=(t-.28)*Math.PI*12
  const hands=[1,-1].map(s=>{
    const sweep=Math.sin(wave+s*.85)
    return {x:s*(.067*sweep-.032)*power,y:power*.113*Math.cos(wave+s*.85),
      turn:s*.58*power*sweep}
  })
  return {hands,lean:power*.1*Math.sin(wave),nod:power*(.11+.09*Math.cos(wave))}
}

// 从原画分离握串的手，飞出的串只取手指以上的部分。
export function cutSkewer(image){
  const outline=new Path2D('M100 34H216L235 145L227 194L236 267L197 277L199 285Q264 287 253 350L241 396L215 429L155 429L155 393Q98 330 146 289L171 286L169 272L102 261Z')
  const [body,arm]=['destination-out','destination-in'].map(mode=>{
    const el=document.createElement('canvas')
    el.width=el.height=627
    const c=el.getContext('2d')
    c.drawImage(image,0,0,627,627)
    c.globalCompositeOperation=mode
    c.fill(outline)
    return el
  })
  const stick=document.createElement('canvas')
  stick.width=132;stick.height=252
  stick.getContext('2d').drawImage(arm,105,36,132,252,0,0,132,252)
  return {body,arm,stick}
}

export function nightArm(T,model,image,assets){
  let arm,swap
  const print=model.getObjectByName('uv-print')
  return (t,pose)=>{
    const on=!!pose||t!=null&&t>0&&t<1
    if(on&&!arm){
      const art=cutSkewer(image)
      model.userData.nightStick=art.stick
      const body=new T.CanvasTexture(art.body),map=new T.CanvasTexture(art.arm)
      body.premultiplyAlpha=true;body.anisotropy=4
      map.colorSpace=T.SRGBColorSpace
      const ink=print.material,base=ink.clone()
      base.uniforms.ink.value=body
      const acrylic=model.getObjectByName('acrylic-cut')
      const clear=acrylic.material,trim=clear.clone()
      trim.uniforms.ink.value=clear.uniforms.ink.value
      trim.fragmentShader=clear.fragmentShader.replace('vec3 N=normalize(n)',
        'if(st.x<.366 && st.y>.56) discard; vec3 N=normalize(n)')
      const {position:p,uv}=print.geometry.attributes
      let i=1
      while(i<p.count&&Math.abs(uv.getY(i)-uv.getY(0))<.15)i++
      const size=(p.getY(i)-p.getY(0))/(uv.getY(i)-uv.getY(0))
      const x=229/627,y=1-358/627
      const plane=new T.PlaneGeometry(size,size)
      plane.translate((.5-x)*size,(.5-y)*size,0)
      const paint=new T.MeshBasicMaterial({map,alphaTest:.27,side:T.DoubleSide})
      arm=new T.Mesh(plane,paint)
      arm.name='night-skewer'
      arm.position.set(p.getX(0)+(x-uv.getX(0))*size,p.getY(0)+(y-uv.getY(0))*size,.028)
      arm.userData.restY=arm.position.y
      print.add(arm)
      const tip=new T.Vector3((172-229)*size/627,(358-80)*size/627,0)
      model.userData.skewerBase=()=>arm.localToWorld(new T.Vector3(-49*size/627,108*size/627,0))
      model.userData.nightTip=()=>arm.localToWorld(tip.clone())
      for(const resource of [body,map,base,trim,plane,paint])assets.add(resource)
      swap=active=>{
        print.material=active?base:ink
        acrylic.material=active?trim:clear
        arm.visible=active
      }
    }
    if(!arm)return
    swap(on)
    const {turn,reach,lift=0}=pose??nightPose(t??0,true)
    arm.position.y=arm.userData.restY+lift*model.userData.height
    arm.rotation.set(.115*reach,0,-turn)
  }
}

export function flatNight(arena,main,hits,src,pose){
  const fan=!pose&&flatDeck(arena,{origin:main.partner},hits)
  const face=arena.querySelector('[data-pos="'+main.origin+'"] .token .face')
  const image=new Image()
  image.src=src
  let art,sheet
  const background=face?.style.backgroundImage,position=face?.style.position
  return t=>{
    if(fan)fan(t,nightPose(t,false))
    if(!face)return
    if(!art&&image.complete&&image.naturalWidth){
      art=cutSkewer(image)
      main.nightStick=art.stick
      sheet=document.createElement('canvas')
      sheet.width=sheet.height=810
      sheet.style.cssText='position:absolute;inset:-15%;width:130%;height:130%;pointer-events:none'
      face.style.position='relative'
      face.style.backgroundImage='none'
      face.append(sheet)
    }
    if(!art)return
    if(t>=1){face.style.position=position;face.style.backgroundImage=background;sheet.remove();return}
    const {lean,turn,reach,lift=0}=pose?pose(t,main.side):nightPose(t,true,main.side?-1:1)
    const c=sheet.getContext('2d')
    c.clearRect(0,0,810,810)
    c.save()
    c.translate(405,405);c.rotate(-lean);c.translate(-313,-313)
    c.drawImage(art.body,0,0)
    c.translate(229,358-627*lift);c.rotate(turn);c.scale(1,1-.07*reach)
    c.drawImage(art.arm,-229,-358)
    c.restore()
  }
}

function sparks(c,p,z,q){
  if(q<0||q>=1)return
  c.save()
  c.translate(p.x,p.y);c.scale(z,z)
  c.globalAlpha*=1-q
  c.strokeStyle='#ff8c1b';c.lineWidth=.033
  c.beginPath();c.ellipse(0,0,.16+.32*q,.07+.12*q,0,0,2*Math.PI);c.stroke()
  for(let j=-1;j<=1;j++)flame(c,j*.13,0,.19,(j?.32:.55)*(.63+pulse(q)))
  c.fillStyle='#ffdb65'
  for(let j=0;j<12;j++){
    const a=(j+1)*2.4
    c.fillRect((.23+.41*q)*Math.cos(a),-.24-q*(.34+.42*Math.sin(a)),.034,.049)
  }
  c.restore()
}

export function nightScene(c,t,z,source,fan,hits,stick){
  if(!hits.length||t>=1)return
  c.save()
  c.lineCap='round'
  const dir=Math.sign(hits[0].p.x-fan.x)||1
  for(let j=0;j<4;j++){
    const u=(t-.25-j*.133)/.215
    if(u<=0||u>=1)continue
    c.save()
    c.translate(fan.x+dir*z*(.22+.94*u),fan.y-.28*z*u)
    c.scale(dir*z,z)
    c.globalAlpha*=pulse(u)
    for(let i=-1;i<=1;i++){
      c.beginPath();c.moveTo(-.35,i*.09)
      c.quadraticCurveTo(.04,i*.21-.08,.32,i*.19)
      c.strokeStyle=i?'#43ebff':'#fff9bc';c.lineWidth=i?.025:.04;c.stroke()
    }
    c.restore()
  }
  let center
  for(const h of hits){
    const {direct,end,p,row}=h
    const age=t-end
    if(direct){
      center=h
      const start=.246+row*.015,q=clamp((t-start)/(end-start))
      if(stick&&q>0&&age<.157){
        const land={x:p.x-.09*z*dir,y:p.y-.26*z}
        const flight=u=>({x:source.x+(land.x-source.x)*smooth(u),
          y:source.y+(land.y-source.y)*u*u-z*(.8+.04*row)*pulse(u)**.82})
        const point=flight(q)
        c.save()
        c.globalAlpha*=smooth(q/.07)*(1-smooth((age-.08)/.077))
        if(q<1){
          c.strokeStyle='#ffad38';c.lineWidth=.038*z
          c.beginPath()
          for(let j=0;j<=8;j++){
            const b=flight(Math.max(0,q-j*.019));c.lineTo(b.x,b.y)
          }
          c.stroke()
        }
        c.translate(point.x,point.y)
        c.rotate(dir*(Math.PI*2*q+.5*q))
        c.scale(.45+.55*smooth(q/.19),.45+.55*smooth(q/.19))
        c.drawImage(stick,-.144*z,-.275*z,.288*z,.55*z)
        c.restore()
      }
      sparks(c,p,z,age/.18)
    }else if(center){
      const q=(t-center.end)/(end-center.end)
      if(q>=0&&q<1){
        const x=center.p.x+(p.x-center.p.x)*q,y=center.p.y+(p.y-center.p.y)*q-.29*z*pulse(q)
        c.beginPath();c.moveTo(x,y);c.lineTo(x+(center.p.x-p.x)*.14,y+(center.p.y-p.y)*.14)
        c.strokeStyle='#ff892b';c.lineWidth=.048*z;c.stroke()
        flame(c,x,y,z*.11,z*.19)
      }
      sparks(c,p,z*.61,age/.13)
    }
  }
  c.restore()
}
