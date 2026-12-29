import {heroes} from '../../roster.mjs'
import {dunkRim} from './motion.mjs'

const team=['中分队','镜像队']
const name=id=>id===0?'中分篮球手':heroes[id].name

// 合拍的 target 是搭档，电击和突袭也会改换目标。只读本次出手的首个攻击落点。
export function callout({focus:a,units}){
  if(!a)return null
  const attack=a.fx.find(e=>e.type!=='skill'&&e.type!=='duet'&&units.get(e.target)?.side===1-a.side)
  const source=name(a.id)+(a.type==='duet'?' × '+name(units.get(a.target).id):'')
  const skill=a.dunk?'螺旋暴扣':a.fx[0].text
  const target=attack?name(units.get(attack.target).id):'召唤蛋壳仔'
  return {side:a.side,source,skill,target,victim:attack?.target??null}
}

const ink='#13132e',white='#fffaf1',gold='#ffda71'
const sides=[
  {light:'#73f6ff',accent:'#38ddff',deep:'#105488'},
  {light:'#ffad7f',accent:'#ff754a',deep:'#8a303d'}
]
const font='"Microsoft YaHei","PingFang SC",sans-serif'

function polygon(c,fill,...vertices){
  c.fillStyle=fill
  c.beginPath()
  c.moveTo(vertices[0],vertices[1])
  for(let i=2;i<vertices.length;i+=2)c.lineTo(vertices[i],vertices[i+1])
  c.closePath()
  c.fill()
}

function text(c,label,x,y,size,tint=white,slant=false,number=false){
  c.save()
  c.translate(x,y)
  if(slant)c.transform(1,0,-.14,1,0,0)
  c.font='900 '+size+'px '+(number?'"Arial Black",Arial,sans-serif':font)
  c.fillStyle=tint
  c.fillText(String(label),0,0)
  c.restore()
}

function emblem(c){
  c.save()
  c.translate(-128,0)
  c.rotate(-.6)
  c.beginPath()
  c.arc(0,0,20,0,Math.PI*2)
  c.fillStyle='#ff9637'
  c.fill()
  c.clip()
  c.beginPath()
  c.moveTo(-20,0);c.lineTo(20,0)
  c.moveTo(0,-20);c.lineTo(0,20)
  for(const y of [-8,8]){
    c.moveTo(-20,y*2)
    c.quadraticCurveTo(0,0,20,y*2)
  }
  c.strokeStyle=ink
  c.lineWidth=2.6
  c.stroke()
  c.restore()
}

// 颜色和方向双重区分阵营。八格只代表开场主力，分身和援军不计入。
function squad(c,side,count){
  const dir=side?1:-1,{light,deep,accent}=sides[side]
  c.save()
  c.scale(dir,1)
  polygon(c,'#09091fc9',211,-32,564,-32,539,41,211,41)
  const gradient=c.createLinearGradient(260,0,550,0)
  gradient.addColorStop(0,'#161a3f')
  gradient.addColorStop(1,deep)
  polygon(c,gradient,213,-33,564,-33,539,34,213,34)
  polygon(c,light,230,-33,564,-33,563,-30,230,-30)
  polygon(c,accent,230,30,542,30,540,34,230,34)
  for(let i=0;i<3;i++){
    const offset=548+i*14
    c.globalAlpha=1-i*.27
    polygon(c,accent,offset+24,-33,offset+33,-33,offset+9,34,offset,34)
  }
  c.globalAlpha=1
  polygon(c,light,266,-33,358,-33,339,34,250,34)
  polygon(c,accent,250,34,339,34,343,20,256,25)
  for(let i=0;i<8;i++){
    const p=384+i*16.5
    polygon(c,i<count?light:'#ffffff3a',p,14,p+13,14,p+10,21,p-3,21)
  }
  c.restore()
  text(c,count,dir*305,2,53,ink,true,true)
  text(c,team[side],dir*474,-9,26)
  text(c,'主力',dir*396,-8,17,light)
}

function header(c,ctx,notice){
  c.save()
  c.translate(960,60)
  squad(c,0,ctx.alive[0])
  squad(c,1,ctx.alive[1])
  const color=notice?sides[notice.side].accent:'#595980'
  polygon(c,'#060823bd',-289,-40,289,-40,263,49,-263,49)
  polygon(c,color,-287,-43,287,-43,263,44,-263,44)
  polygon(c,'#10102d',-282,-41,282,-41,259,40,-259,40)
  if(notice){
    const {side,source,skill,target}=notice
    const light=sides[side].light
    for(const dir of [-1,1]){
      c.save()
      c.scale(dir,1)
      for(const p of [214,234]){
        polygon(c,p===214?light:color,p,-24,p+11,-24,p-2,0,p+4,24,p-7,24,p-15,0)
      }
      c.restore()
    }
    text(c,skill,0,-11,35,gold,true)
    text(c,team[side]+' · '+source+'  →  '+target,0,23,18,light)
    const action=ctx.focus
    const charge=Math.min(1,(ctx.time-action.start)/(action.impact-action.start))
    c.fillStyle=gold
    c.fillRect(-258,40,516*(ctx.reduced?1:charge),4)
  }else{
    emblem(c)
    text(c,'球出道',-44,-1,35,white,true)
    c.fillStyle='#615e82'
    c.fillRect(36,-14,2,28)
    text(c,ctx.ended?'终  场':'第 '+ctx.beat+' 拍',110,0,24,gold)
  }
  c.restore()
}

function finish(c,ctx){
  const winner=ctx.match.result.won?0:1
  c.save()
  c.translate(960,305)
  polygon(c,gold,-350,-65,350,-65,307,65,-307,65)
  polygon(c,ink,-344,-61,344,-61,305,58,-305,58)
  polygon(c,sides[winner].accent,-332,-55,-280,-55,-301,47)
  polygon(c,sides[winner].accent,332,-55,280,-55,301,47)
  text(c,team[winner]+'胜出',0,-5,64,gold,true)
  c.restore()
}

function hoop(ctx,arena,width,height){
  if(!ctx.focus?.dunk||ctx.reduced||!arena.project)return null
  const p=arena.project(dunkRim(arena,ctx.focus))
  return {x:p.x*1920/width,y:p.y*1080/height}
}

// 将头顶和表情投影到 1920×1080 的逻辑画布。在前后两张牌重叠时让出脸和篮圈。
export function markers(ctx,arena,width,height,rim=hoop(ctx,arena,width,height)){
  const bars=[],faces=[]
  const v=arena.point(0),sx=1920/width,sy=1080/height
  for(const [uid,m] of arena.models){
    const u=ctx.units.get(uid)
    if(!u?.hp||!m.visible)continue
    const h=m.userData.height*m.scale.y
    v.copy(m.position)
    v.y+=h
    v.z-=.17*h
    const p=arena.project(v)
    if(!p.visible)continue
    const x=p.x*sx,y=p.y*sy
    faces.push({uid,x,y:y+(u.summon?23:37)})
    if(u.summon)continue
    bars.push({uid,x,y:y-14,side:u.side,hp:Math.min(1,u.hp/u.max),
      energy:Math.min(1,u.mp/100),active:ctx.focus?.uid===uid||
        (ctx.focus?.type==='duet'&&ctx.focus.target===uid)})
  }
  for(const m of bars){
    const near=(p,w,h)=>Math.abs(m.x-p.x)<w&&Math.abs(m.y-p.y)<h
    m.bar=!(rim&&near(rim,110,80)) &&
      !faces.some(p=>p.uid!==m.uid&&near(p,67,31))&&
      !bars.some(p=>p.uid!==m.uid&&(p.active&&!m.active||p.active===m.active&&p.uid<m.uid)&&near(p,78,20))
  }
  return bars
}

function paintBar(c,m){
  const {hp,energy,side,active}=m
  const tint=sides[side].accent
  const x=Math.round(m.x-35),y=Math.round(m.y-5)
  c.fillStyle=active?gold:'#b1b7d994'
  c.fillRect(x-3,y-3,76,16)
  c.fillStyle='#101225'
  c.fillRect(x-2,y-2,74,14)
  c.fillStyle='#393b52'
  c.fillRect(x,y,70,6)
  const fill=Math.max(1,Math.round(70*hp))
  c.fillStyle=tint
  c.fillRect(x,y,fill,6)
  c.fillStyle=sides[side].light
  c.fillRect(x,y,fill,2)
  c.fillStyle=energy>=1||active?gold:'#dfedff'
  c.fillRect(x,y+8,active?70:Math.round(70*energy),2)
  if(active||energy>=1){
    c.save()
    c.translate(x+(side?79:-9),y+5)
    polygon(c,ink,0,-11,10,0,0,11,-10,0)
    polygon(c,gold,-1,-7,5,-7,1,-1,5,-1,-4,8,-1,1,-5,1)
    c.restore()
  }
}

// 连击只累加已命中的部分，正文只保留两个不同受击目标。
// 使用真实受击格投影，退场后浮字不会跟随下一个占据这个格子的角色。
export function feedback(ctx,arena,width,height,bars,rim=hoop(ctx,arena,width,height)){
  const groups=new Map()
  for(const e of ctx.events){
    if(!e.damage||e.type==='reflect')continue
    if(ctx.time-e.time>.5)continue
    const last=groups.get(e.target)
    if(last?.action===e.action){
      last.value+=e.n
      continue
    }
    groups.set(e.target,{action:e.action,target:e.target,time:e.time,pos:e.to,
      value:e.n,big:e.action.rise!=null,crit:e.type==='crit'})
  }
  const importance=p=>(p.big?300:0)+(p.crit?90:0)+p.value
  const out=[]
  if(!groups.size)return out
  const extras=[]
  for(const u of ctx.units.values()){
    if(!u.summon||!u.hp)continue
    const actor=arena.models.get(u.uid)
    if(!actor?.visible)continue
    const pos=actor.position.clone()
    const h=actor.userData.height*actor.scale.y
    pos.y+=.72*h
    pos.z-=.13*h
    const point=arena.project(pos)
    extras.push({x:point.x*1920/width,y:point.y*1080/height})
  }
  for(const hit of [...groups.values()].sort((a,b)=>importance(b)-importance(a))){
    const age=ctx.time-hit.time
    const progress=age/(hit.big?.46:.32)
    if(progress>=1)continue
    const p=arena.point(hit.pos)
    p.y=ctx.units.get(hit.target).summon?.72:1.1
    const projected=arena.project(p)
    const x=projected.x*1920/width,y=projected.y*1080/height
    const dy=ctx.reduced?0:-22*progress
    const dir=hit.action.side?-1:1
    const offsets=[[dir*80,1],[-dir*80,1],[0,-57],[dir*99,39],[-dir*99,39],[0,79]]
    for(const [dx,offset] of offsets){
      const spot={x:x+dx,y:y+dy+offset}
      if(spot.y<125||spot.y>=965)continue
      const overlaps=(m,w,h)=>Math.abs(spot.x-m.x)<w&&Math.abs(spot.y-m.y)<h
      if(rim&&overlaps(rim,108,83)||out.some(m=>overlaps(m,84,39)))continue
      if(extras.some(m=>overlaps(m,68,40)))continue
      if(bars.some(m=>Math.abs(spot.x-m.x)<76&&spot.y>m.y-25&&spot.y<m.y+90))continue
      out.push({...spot,target:hit.target,text:hit.value?'−'+hit.value:'挡',
        color:!hit.value?'#95f4ff':hit.big||hit.crit?gold:white,
        size:hit.big?31:23,alpha:ctx.reduced?1:Math.min(1,(1-progress)*3.1)})
      break
    }
    if(out.length===2)break
  }
  return out
}

function paintHit(c,n){
  c.save()
  c.globalAlpha=n.alpha
  c.translate(n.x,n.y)
  c.transform(1,0,-.13,1,0,0)
  c.font='900 '+n.size+'px "Arial Black",'+font
  c.strokeStyle=ink
  c.lineWidth=6
  c.lineJoin='round'
  c.strokeText(n.text,0,0)
  c.fillStyle=n.color
  c.fillText(n.text,0,0)
  c.restore()
}

export function createHUD({canvas,arena}){
  const c=canvas.getContext('2d')
  function update(ctx){
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    const dpr=Math.min(globalThis.devicePixelRatio||1,2,Math.sqrt(3700000/(width*height)))
    const w=Math.round(width*dpr),h=Math.round(height*dpr)
    if(w!==canvas.width||h!==canvas.height){
      canvas.width=w
      canvas.height=h
    }
    c.setTransform(w/1920,0,0,h/1080,0,0)
    c.clearRect(0,0,1920,1080)
    c.textAlign='center'
    c.textBaseline='middle'
    const notice=callout(ctx)
    const rim=hoop(ctx,arena,width,height)
    const bars=markers(ctx,arena,width,height,rim)
    for(const bar of bars)if(bar.bar)paintBar(c,bar)
    for(const hit of feedback(ctx,arena,width,height,bars,rim))paintHit(c,hit)
    header(c,ctx,notice)
    if(ctx.ended)finish(c,ctx)
    return notice
  }
  return {update,dispose(){c.clearRect(0,0,1920,1080)}}
}
