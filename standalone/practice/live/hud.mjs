import {iconFrame} from '../icon-atlas.mjs'
import {actor} from '../rivals.mjs'
import {heroes} from '../roster.mjs'
import {dunkRim} from '../showcase3d/arena/motion.mjs'
import {drawEight,dubScene,marketScene,stuntScene,taijiScene} from '../bursts.mjs'
import {followVoice,puff,strike,duang,wingBurst,flyingSword,peonyDance} from '../flat.mjs'
import {accent,bento} from '../attack-art.mjs'
import {weapons,weapon,armId} from '../weapons.mjs'

const ink='#100e2a',gold='#ffdd67',white='#fff9ee'
const sides=['#56eeff','#ff896b']
const font='"Microsoft YaHei","PingFang SC",sans-serif'

function type(c,value,x,y,size,color,limit=1000){
  c.font='900 '+size+'px '+font
  c.fillStyle=color
  c.fillText(String(value),x,y,limit)
}

function ribbon(c,left,top,right,bottom,inset,color){
  c.fillStyle=color
  c.beginPath()
  c.moveTo(left,top)
  c.lineTo(right,top)
  c.lineTo(right-inset,bottom)
  c.lineTo(left+inset,bottom)
  c.closePath()
  c.fill()
}

// 面板只在转播层创建时配色，所有队伍、试招和复盘复用。
function palette(c){
  function gloss(top,bottom,hi,lo){
    const shade=c.createLinearGradient(0,top,0,bottom)
    if(!shade)return lo
    shade.addColorStop(0,hi)
    shade.addColorStop(1,lo)
    return shade
  }
  return {
    panel:gloss(6,56,'#26304e','#0c1026'),
    team:[gloss(10,46,'#a2ffff','#25def6'),gloss(10,46,'#ffc2a1','#ff775b')],
    title:gloss(-12,10,'#fffbdb','#ffd24e')
  }
}

// 数字区分主力和临时增援。只看当前帧，召唤与淘汰均在落点更新。
function teams(c,ctx,width,paint){
  const extra=[0,0]
  for(const u of ctx.units.values())if(u.summon&&u.hp>0)extra[u.side]++
  for(const side of [0,1]){
    const dir=side?-1:1,color=sides[side]
    c.save()
    c.translate(side?width:0,0)
    c.save()
    c.scale(dir,1)
    const length=extra[side]?145:109
    ribbon(c,8,13,length+1,51,9,'#05051c9e')
    ribbon(c,8,10,length,48,9,color)
    ribbon(c,11,11,length-2,46,8,paint.panel)
    ribbon(c,61,10,107,47,8,paint.team[side])
    ribbon(c,12,11,106,12,0,'#ffffff90')
    ribbon(c,14,15,17,25,0,color)
    ribbon(c,16,27,19,35,0,color)
    c.restore()
    type(c,side?'敌方':'我方',dir*41,29,16,white)
    type(c,ctx.alive[side],dir*84,29,25,ink,31)
    if(extra[side])type(c,'+'+extra[side],dir*119,29,15,gold,29)
    c.restore()
  }
}

function name(u){
  if(u.chick)return u.id===17?'机甲鸡':'小鸡'
  return (u.summon?'分身·':'')+actor(u).name
}

// 合拍的 target 是搭档，绝招的初始目标也可能只是用于寻路。
// 只宣告本次发招的首个落点，不能把击杀或回复数提前公布。
function destination(a,units){
  const events=a.fx.slice(1,a.fx[0].span+1).filter(e=>
    e.type!=='reflect'&&e.type!=='out'&&e.text!=='传球')
  const uid=e=>e.text==='断电'?e.source:e.target
  const victim=events.find(e=>units.get(uid(e))?.side===1-a.side)
  if(victim)return name(units.get(uid(victim)))
  const up=events.find(e=>e.type==='revive')
  if(up)return '复活'+name(units.get(up.target))
  const egg=events.find(e=>e.type==='egg'&&e.side===a.side)
  if(egg)return '召唤'+(egg.text==='破壳'?'小鸡':egg.text)
  const group=new Set(events.map(e=>e.target))
  if(group.size>1){
    const first=events.find(e=>e.target!==a.uid)
    return name(units.get(first.target))+'等'
  }
  const ally=events[0]?.target
  return ally===a.uid?'自身':units.has(ally)?name(units.get(ally)):''
}

function caption({focus:a,units,match}){
  const title=a.fx[0].text+(a.dunk?' · 蓄力爆扣':'')
  if(a.type==='twist')return {title,line:'临时赛制 · 全场生效',color:'#dcb5ff'}
  const u=units.get(a.uid)
  const kind=a.type==='duet'?'合拍':a.type==='cue'?'救场':u.boss!=null?'首领':'绝招'
  const source=a.type==='cue'?heroes[match.leader].name:
    name(u)+(a.type==='duet'?' × '+name(units.get(a.target)):'')
  const target=destination(a,units)
  const line=(a.side?'敌方':'我方')+kind+' · '+source+(target?' → '+target:'')
  return {title,line,color:sides[a.side]}
}

function callout(c,ctx,width,paint){
  const a=ctx.focus
  // 非连续回看只有拍末快照。连续播放时按命中顺序点亮，绝招中触发也不提前泄露。
  const eight=ctx.frame.still?ctx.frame.after.fx.findLast(e=>e.type==='eight'):
    ctx.sheet.events.findLast(e=>e.type==='eight'&&e.time<=ctx.time)
  const show=eight&&!a
  const together=eight&&a&&a.start<=eight.time
  if(!show&&!a)return
  const {title,line,color}=show?{title:eight.text,line:(eight.side?'敌方':'我方')+'八人羁绊',color:sides[eight.side]}:caption(ctx)
  c.save()
  c.translate(width/2,0)
  ribbon(c,-182,9,182,62,18,'#04041cbc')
  ribbon(c,-181,5,181,58,18,color)
  ribbon(c,-178,6.5,178,56,17,paint.panel)
  ribbon(c,-174,7,174,20,4,'#ffffff09')
  for(const dir of [-1,1]){
    c.save()
    c.transform(dir,0,-.34*dir,1,0,0)
    ribbon(c,186,5,191,58,0,color)
    ribbon(c,194,5,197,31,0,color+'92')
    c.restore()
  }
  c.save()
  c.translate(0,21)
  c.transform(1,0,-.10,1,0,0)
  type(c,title,together?-58:0,0,23,paint.title,together?190:310)
  c.restore()
  if(together){
    ribbon(c,44,11,161,32,4,paint.team[eight.side])
    type(c,(eight.side?'敌方':'我方')+'八人 · '+eight.text,102,22,13,ink,104)
  }
  type(c,line,0,44,13,color,308)
  if(show){
    const t=ctx.reduced||ctx.frame.still?1:Math.min(1,(ctx.time-eight.time)/.58)
    for(const dir of [-1,1])drawEight(c,title,dir*122,31,15,t)
  }else{
    const progress=ctx.reduced?1:Math.min(1,(ctx.time-a.start)/(a.impact-a.start))
    c.fillStyle=gold
    c.fillRect(-162,55,324*progress,3)
    if(progress>0&&progress<1){
      c.fillStyle=white
      c.fillRect(-163+324*progress,54,3,5)
    }
  }
  c.restore()
}

function badge(c,tag,x,y){
  c.fillStyle=tag==='锁'?'#ff9276':tag==='王'?gold:'#e5c0ff'
  c.beginPath()
  c.roundRect(x-8,y-8,16,16,tag==='锁'?8:4)
  c.fill()
  c.lineWidth=1.2
  c.strokeStyle=ink
  c.stroke()
  type(c,tag,x,y,12,ink)
}

// 侧挂的小表用一个朝向本人的箭头，状态放另一端，避免与旁边单位混淆。
function bar(c,{u,active,tag},x,y,w,dir){
  const left=Math.round(x-w/2),top=y-(u.shield>0?7:5)
  const color=sides[u.side],charged=u.mp>=100
  const full=Math.max(1,Math.round(w*Math.min(1,u.hp/u.max)))
  c.fillStyle='#0b0e24'
  c.beginPath()
  c.roundRect(left-2,top,w+4,y+7-top,2.5)
  c.fill()
  if(active){
    c.lineWidth=1.35
    c.strokeStyle=gold
    c.stroke()
  }
  c.fillStyle='#32374d'
  c.fillRect(left,y-3,w,5)
  c.fillStyle=color
  c.fillRect(left,y-3,full,5)
  c.fillStyle='#ffffff6b'
  c.fillRect(left,y-3,full,1)
  c.fillStyle='#0b102959'
  const tick=w>30?w/4:w/2
  for(let i=tick;i<full;i+=tick)c.fillRect(left+Math.round(i),y-3,1,5)
  c.fillStyle=charged?gold:white
  c.fillRect(left,y+3,Math.round(w*Math.min(1,u.mp/100)),charged?3:2)
  if(u.shield>0){
    c.fillStyle='#c396ff'
    c.fillRect(left,y-6,Math.max(3,Math.round(w*Math.min(1,u.shield/u.max))),2)
  }
  if(dir||active){
    const base=dir?(dir>0?left-1:left+w+1):x
    c.fillStyle=active?gold:color
    c.beginPath()
    c.moveTo(base+(dir?0:-3),y+(dir?-3:5))
    c.lineTo(base+(dir?0:3),y+(dir?3:5))
    c.lineTo(base-dir*5,y+(dir?0:8))
    c.fill()
  }
  if(tag){
    const side=dir||(u.side?1:-1)
    badge(c,tag,left+(side>0?w+9:-9),y)
  }
}

// 球会盘升、下落和缩小，篮圈也会被压弯。直接投影本帧模型，不另算轨迹。
function dubbing(c,ctx,arena,scale){
  if(ctx.reduced||ctx.time>=ctx.duration||!arena.models.size)return
  const at=(id,y,x=0)=>{
    const m=arena.models.get(id)
    if(!m)return
    const v=m.position.clone(),h=m.userData.height
    if(m.localToWorld)m.localToWorld(v.set(x*h,y*h,-.16*y*h))
    else v.y+=h*y
    const p=arena.project(v)
    return {x:p.x/scale,y:p.y/scale}
  }
  const a=ctx.focus
  if(a?.taiji){
    const kind=a.taiji==='taiBolt'?'bolt':'shield'
    const targets=a.fx.filter(e=>e.type===kind).map(e=>at(e.target,kind==='shield'?.18:.43)).filter(Boolean)
    const foot=at(a.uid,0),top=at(a.uid,1)
    if(foot&&top)taijiScene(c,a.taiji,at(a.uid,.55,-.23),at(a.target,.54),targets,
      (ctx.time-a.start)/(a.finish-a.start),Math.max(13,Math.abs(foot.y-top.y)*.235))
  }
  if(a?.stunt){
    const hits=[]
    for(const [i,e] of a.fx.entries()){
      if(e.type!=='burst'||e.source!==a.uid||ctx.time<a.at[i])continue
      const p=at(e.target,1.53)
      if(p){p.y-=40;p.x+=32}
      if(p)hits.push({p,age:(ctx.time-a.at[i])/.25})
    }
    const lead=a.stunt==='foam'?at(a.uid,.60,.24):at(a.uid,.65)
    stuntScene(c,a.stunt,lead,at(a.target,.7),(ctx.time-a.start)/(a.finish-a.start),hits,31)
  }
  if(a?.market){
    const fruit=[],healed=[]
    const origin=at(a.uid,1.43)
    if(origin&&a.market==='weigh')origin.x+=74
    for(const [i,e] of a.fx.entries()){
      const age=ctx.time-a.at[i]
      if(e.type==='melon'&&age>=0&&arena.point){
        const v=arena.point(e.to).clone()
        v.y+=.51
        const p=arena.project(v)
        fruit.push({p:{x:p.x/scale,y:p.y/scale},age:age/.29})
      }
      if(e.type==='heal'&&age>=0&&e.n>0){
        const pos=at(e.target,.75)
        if(pos)healed.push(pos)
      }
    }
    marketScene(c,a.market,origin,fruit,healed,(ctx.time-a.rise)/(a.finish-a.rise),31)
  }
  if(a?.dub){
    const singer=a.speaker??a.uid,mate=singer===a.uid?a.target:a.uid
    const targets=new Set()
    for(const e of a.fx.slice(1)){
      if(a.dub==='rewind'?e.type==='energy':ctx.units.get(e.target)?.side!==a.side)targets.add(e.target)
    }
    const progress=a.dub==='snap'?(ctx.time-a.impact)/(a.returnAt-a.impact):
      (ctx.time-a.rise)/(a.finish-a.rise)
    const lead=at(singer,1.29),partner=at(mate,1.29)
    if(a.speaker!=null&&lead&&partner&&Math.abs(lead.x-partner.x)<86){
      const sign=lead.x<=partner.x?-1:1
      lead.x+=sign*60
      partner.x-=sign*60
    }
    const receivers=[...targets].map(id=>at(id,1.35)).filter(Boolean)
    if(a.dub==='knock'||a.dub==='pitch'){
      for(const p of receivers)p.y-=34
    }
    dubScene(c,a.dub,progress,lead,partner,receivers,29)
  }
  for(const move of ctx.actions){
    if(move.type==='attack'&&ctx.time>move.start&&ctx.time<move.finish){
      const w=weapon(ctx.units.get(move.uid))
      if(w?.id>=20||w?.shape==='silk'||w?.shape==='sword'||w?.melee&&w.id>=9){
        const [x,y]=w.origin,base=at(move.uid,0),top=at(move.uid,1)
        const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
        const rest=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
        if(base&&top&&w.id>=20){
          const model=arena.models.get(move.uid),shot=model.userData.flight
          const v=shot?.visible&&shot.name==='attack-shot'?arena.project(shot.getWorldPosition(model.position.clone())):null
          const start=at(move.uid,y,x),z=Math.abs(top.y-base.y),miss=move.fx[0].type==='miss'
          if(w.shape==='pan'){
            if(rest<.67)bento(c,at(move.uid,.866,x),at(move.target,.78),q,rest,z,miss,model.userData.egg)
          }else{
            const height=({weight:.1,beak:.69,film:.72,keyboard:.74,glove:.72,pump:.65})[w.shape]??.43
            accent(c,w,start,at(move.target,height),q,rest,z,miss,v?{x:v.x/scale,y:v.y/scale}:null)
          }
        }else if(base&&top&&w.shape==='silk'){
          const face=at(move.target,.78),dir=face?.x<base.x?-1:1
          const cuff=at(move.uid,.625,.13*dir)
          peonyDance(c,at(move.uid,.895),cuff,face,q,rest,Math.abs(base.y-top.y),move.fx[0].type==='miss')
        }else if(base&&top&&w.shape==='sword'){
          flyingSword(c,at(move.uid,y,x),at(move.uid,y),at(move.target,.53),q,rest,Math.abs(base.y-top.y),move.fx[0].type==='miss')
        }else if(base&&top&&w.shape==='drill'){
          const model=arena.models.get(move.uid),pods=[]
          for(const i of [0,1]){
            const pod=model.getObjectByName?.('wing-pod-'+i)
            if(!pod)continue
            const v=arena.project(pod.getWorldPosition(model.position.clone()))
            pods.push({x:v.x/scale,y:v.y/scale})
          }
          wingBurst(c,pods,at(move.target,.43),q,rest,Math.abs(base.y-top.y),move.fx[0].type==='miss')
        }else if(base&&top)strike(c,w,at(move.uid,y,x),at(move.target,.43),q,rest,Math.abs(base.y-top.y),
          move.fx[0].type==='miss'||move.fx[0].text==='挡')
      }
    }
    if(move.type==='attack'&&move.id===8&&move.fx[0].n>0&&ctx.time>=move.impact){
      const demo=ctx.frame.after.demoAttack
      duang(c,at(move.target,demo?1.19:1.4),(ctx.time-move.impact)/(move.finish-move.impact),demo?48:25)
    }
    if(move.type==='attack'&&move.id===6&&ctx.time>=move.start&&ctx.time<move.impact){
      const [x,y]=weapons[armId.melon].origin
      const mouth=at(move.uid,y,x),top=at(move.uid,1),base=at(move.uid,0)
      if(mouth)puff(c,mouth,(ctx.time-move.start)/(move.impact-move.start),Math.abs(base.y-top.y),move.side?-1:1)
    }
    if(move.type!=='attack'||move.id!==5||ctx.time<move.start||ctx.time>=move.finish)continue
    const start=at(move.uid,.57),end=at(move.target,.69)
    if(!start||!end)continue
    const q=Math.min(1,(ctx.time-move.start)/(move.impact-move.start))
    const rest=Math.max(0,(ctx.time-move.impact)/(move.finish-move.impact))
    const miss=move.fx[0].type==='miss'||move.fx[0].text==='挡'
    if(miss)end.y-=60
    followVoice(c,start,end,q,rest,ctx.frame.after.demoAttack?46:25,miss)
  }
}

function projectDisc(arena,mesh,scale,height){
  if(!mesh?.visible)return null
  const world=mesh.getWorldPosition(mesh.position.clone())
  const p=arena.project(world)
  const {radius,tube=0}=mesh.geometry.parameters
  const r=(radius+tube)*mesh.getWorldScale(mesh.scale.clone()).x
  const eye=world.applyMatrix4(arena.camera.matrixWorldInverse)
  const depth=-eye.z,focal=height*arena.camera.projectionMatrix.elements[5]/2
  // 由球的近缘估算外接圆，计入离轴投影和发光描边。
  const extent=focal*r*eye.length()/(depth*(depth-r))+4
  return {x:p.x/scale,y:p.y/scale,extent}
}

// 读谱可以嵌在另一人的绝招中间。逐拍回放从拍前状态读到当前时刻，
// 直接跳转只看那一拍已保存的结果，拖回去也不会沿用上次画出的标记。
function lockedTargets({frame,sheet,time}){
  const before=frame.before.scoreCall,after=frame.after.scoreCall
  if(!before&&!after)return
  if(frame.still)return after?.status==='warning'?after.targets:undefined
  const last=sheet.events.findLast(e=>e.scoreCall&&e.time<=time)
  if(last)return last.scoreCall==='warning'?after?.targets:undefined
  return before?.status==='warning'?before.targets:undefined
}

// 用本帧三维坐标投到同一张等比例画布，保留脸、球和篮筐，再分配体力条与数字。
const gearSheets=new Map()
function wornGear(c,{gear,x,y,span,side},reserve){
  const size=16,width=gear.length*18-2
  const edge=span+width/2+3
  for(const [px,py] of [[x,y-19],[x+side*edge,y],[x-side*edge,y]]){
    if(!reserve(px,py,width/2+1,9))continue
    c.save()
    gear.forEach((id,i)=>{
      const {src,x:col,y:row}=iconFrame('gear',id)
      let sheet=gearSheets.get(src)
      if(!sheet){
        sheet=new Image()
        sheet.src=src
        gearSheets.set(src,sheet)
      }
      if(!sheet.complete||!sheet.naturalWidth)return
      const unit=sheet.naturalWidth/4,left=px-width/2+i*18,top=py-size/2
      c.beginPath()
      c.roundRect(left,top,size,size,3)
      c.fillStyle=id>=10?gold:'#eadbff'
      c.fill()
      c.strokeStyle=ink
      c.lineWidth=1.5
      c.stroke()
      c.drawImage(sheet,col*unit,row*unit,unit,unit,left,top,size,size)
    })
    c.restore()
    break
  }
}

function vitals(c,ctx,arena,scale,width,height,header,dunk){
  const a=ctx.focus,blocked=[],bars=[],racks=[]
  const targets=lockedTargets(ctx)
  const disc=a?.dunk&&!ctx.reduced&&projectDisc(arena,dunk.ball,scale,height)
  const reserve=(x,y,rx,ry)=>{
    if(y-ry<header||y+ry>height||x-rx<0||x+rx>width)return false
    if(disc&&Math.hypot(Math.max(0,Math.abs(x-disc.x)-rx),Math.max(0,Math.abs(y-disc.y)-ry))<disc.extent)return false
    if(blocked.some(v=>Math.abs(x-v.x)<rx+v.rx&&Math.abs(y-v.y)<ry+v.ry))return false
    blocked.push({x,y,rx,ry})
    return true
  }
  if(a?.dunk&&!ctx.reduced&&arena.models.size){
    const rim=arena.project(dunkRim(arena,a))
    blocked.push({x:rim.x/scale,y:rim.y/scale,rx:37,ry:32})
    const hoop=projectDisc(arena,dunk.rim,scale,height)
    if(hoop)blocked.push({x:hoop.x,y:hoop.y,rx:hoop.extent,ry:hoop.extent})
  }
  for(const mesh of arena.weapons??[]){
    // 只给实体留空间。火花、壳片和音符余波短暂穿过时，仪表不应跳位。
    if(!mesh.visible||mesh.name!=='attack-shot'&&mesh.name!=='attack-hand')continue
    if(mesh.name==='attack-hand'&&Math.abs(mesh.scale.y)<.34)continue
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere()
    const sphere=mesh.geometry.boundingSphere
    const center=mesh.localToWorld(sphere.center.clone())
    const p=arena.project(center)
    center.x+=sphere.radius*Math.max(Math.abs(mesh.scale.x),mesh.scale.y)
    const r=Math.abs(arena.project(center).x-p.x)/scale
    blocked.push({x:p.x/scale,y:p.y/scale,rx:r,ry:r})
  }
  for(const [uid,m] of arena.models){
    const u=ctx.units.get(uid)
    if(!u?.hp||!m.visible)continue
    const h=m.userData.height*m.scale.y
    const v=m.position.clone()
    v.y+=.70*h
    v.z-=.17*.70*h
    const face=arena.project(v)
    const closeup=ctx.frame?.after.demoAttack
    const pad=closeup?Math.abs(arena.project(v.clone().setX(v.x+.28*h)).x-face.x)/scale:0
    blocked.push({x:face.x/scale,y:face.y/scale,rx:pad||(u.id===10?15:21),ry:pad*.75||(u.id===10?10:14)})
    v.y+=.30*h
    v.z-=.17*.30*h
    const top=arena.project(v)
    if(!top.visible)continue
    const x=top.x/scale,y=Math.round(top.y/scale-9)
    // 后排持物在头顶和下一排的血条之间。密排时把前排的小表移往同队外侧。
    v.y-=.62*h
    v.z+=.17*.62*h
    const hands=arena.project(v)
    blocked.push({x:hands.x/scale,y:hands.y/scale,rx:u.summon?10:16,ry:u.summon?5:8})
    const w=u.summon?26:42
    const active=a&&a.type!=='twist'&&(a.uid===uid||a.type==='duet'&&a.target===uid)
    const stun=u.stun||ctx.time<ctx.duration&&ctx.events.some(e=>e.type==='stun'&&e.target===uid)
    const locked=targets?.includes(uid)
    const tag=locked?'锁':stun?'晕':u.boss!=null?'王':''
    bars.push({x,y,w,u,active,tag,priority:locked?4:active?3:tag?2:u.summon?0:1})
  }
  for(const m of bars.sort((a,b)=>b.priority-a.priority)){
    const {x,y,w,u,tag}=m
    const side=u.side?1:-1
    const place=(px,py,length,dir=0)=>{
      const span=length/2+(dir?6:3)
      const extra=tag?(dir?6:8):0
      if(!reserve(px+(dir||side)*extra,py,span+extra,tag?9:8))return false
      bar(c,m,px,py,length,dir)
      if(u.gear?.length)racks.push({gear:u.gear,x:px,y:py,span,side:dir||side})
      return true
    }
    if(place(x,y,w)||place(x,y+5,w))continue
    const length=u.summon?18:24
    const edge=u.summon?31:40
    // 沿前额找到空隙。只用当前投影决定位置，暂停、拖动与顺播结果一致。
    const aside=dir=>{
      const px=x+edge*dir
      return place(px,y+19,length,dir)||place(px,y+28,length,dir)||place(px,y+9,length,dir)
    }
    if(aside(side)||aside(-side)||!tag)continue
    // 极密阵型宁可只留角标，也不把锁移到邻格，更不能为展示体力丢失点名。
    for(const [dx,dy] of [[0,0],[25,6],[-25,6],[32,23],[-32,23]]){
      if(!reserve(x+dx*side,y+dy,9,9))continue
      badge(c,tag,x+dx*side,y+dy)
      break
    }
  }
  // 血条、锁定和眩晕优先占位。
  if(typeof Image!=='undefined')for(const rack of racks)wornGear(c,rack,reserve)
  return reserve
}

function feedback(c,ctx,arena,scale,reserve){
  if(ctx.reduced||ctx.time===ctx.duration||!ctx.events.length||!arena.models.size)return
  const hits=new Map()
  for(const e of ctx.events){
    const heal=e.type==='heal'||e.type==='revive'
    if(!heal&&!e.damage&&e.type!=='miss'||e.type==='reflect')continue
    const hit=hits.get(e.target)
    if(hit?.action===e.action&&heal===hit.heal){
      hit.total+=e.n
      continue
    }
    const big=e.action.rise!=null||e.type==='crit'
    hits.set(e.target,{action:e.action,at:e.time,pos:e.to,total:e.n,big,heal,type:e.type})
  }
  const weight=h=>(h.big?500:0)+h.total
  let shown=0
  for(const h of [...hits.values()].sort((a,b)=>weight(b)-weight(a))){
    const progress=(ctx.time-h.at)/(h.big?.46:.31)
    if(progress>=1)continue
    const value=h.total?(h.heal?'+':h.type==='crit'?'暴−':'−')+h.total:h.type==='miss'?'闪':'挡'
    const size=h.big?19:15,dir=h.action.side?-1:1
    const p=arena.point(h.pos)
    p.y=.9
    const spot=arena.project(p)
    const color=h.heal?'#90ffad':h.type==='miss'?'#73ffe9':!h.total?'#e5c0ff':h.big?gold:white
    const offset=ctx.frame?.after.demoAttack?104:48
    for(const [dx,dy] of [[offset,0],[-offset,0],[0,-60],[offset,-29],[-offset,-29],[offset,30],[-offset,30],[0,43]]){
      const x=spot.x/scale+dir*dx,y=spot.y/scale+dy-12*progress
      if(!reserve(x,y,Math.min(29,size*.32*value.length+4),size*.68))continue
      c.save()
      c.globalAlpha=Math.min(1,(1-progress)*3.2)
      c.font='900 '+size+'px "Arial Black",'+font
      c.lineJoin='round'
      c.lineWidth=4
      c.strokeStyle=ink
      c.strokeText(value,x,y,50)
      c.fillStyle=color
      c.fillText(value,x,y,50)
      c.restore()
      shown++
      break
    }
    if(shown===2)return
  }
}

export function createLiveHUD({canvas,arena}){
  const c=canvas.getContext('2d')
  const paint=palette(c)
  const dunk={ball:arena.scene?.getObjectByName('dunk-ball'),rim:arena.scene?.getObjectByName('dunk-rim')}
  function clear(){
    c.setTransform(1,0,0,1,0,0)
    c.clearRect(0,0,canvas.width,canvas.height)
  }
  function update(ctx,{width,height}){
    if(!width||!height||ctx.phase==='plan')return clear()
    // 窗口较小时加一档抗锯齿。直接读本帧球场分辨率，沿用同一次慢帧退档。
    const pixels=width*height
    const fine=pixels<=1600000&&arena.renderer?.domElement?.width>=width*1.25
    const ratio=Math.min(Math.max(globalThis.devicePixelRatio||1,fine?1.25:1),2,Math.sqrt(3700000/pixels))
    const w=Math.floor(width*ratio),h=Math.floor(height*ratio)
    if(w!==canvas.width||h!==canvas.height){
      canvas.width=w
      canvas.height=h
    }
    clear()
    const scale=Math.min(width/920,height/590,1.65)
    const banner=Math.max(scale,Math.min(width/720,height/465,.94))
    c.setTransform(w/width*scale,0,0,h/height*scale,0,0)
    c.textAlign='center'
    c.textBaseline='middle'
    const reserve=vitals(c,ctx,arena,scale,width/scale,height/scale,64*banner/scale,dunk)
    const a=ctx.focus
    if(a?.phone&&a.phone!=='scan'&&!ctx.reduced&&ctx.time>=a.rise&&arena.models.has(a.uid)){
      const tv=a.phone==='screen',voice=a.phone==='voice'
      const actor=arena.models.get(a.uid)
      const pos=actor.position.clone()
      pos.y+=actor.userData.height*1.33
      const p=arena.project(pos)
      const q=Math.min(1,(ctx.time-a.rise)/(a.impact-a.rise))
      const word=voice?(q<.34?'ARE':q<.68?'U':'OK!'):tv?'¥1999':a.phone==='band'?'免费送！':'保熟吗？'
      c.save()
      c.globalAlpha=Math.min(1,(a.finish-ctx.time)/.14)
      c.translate(Math.max(78,Math.min(width/scale-78,p.x/scale)),Math.max(105,p.y/scale))
      c.rotate(-.09)
      const size=voice?36+10*Math.sin(Math.PI*q*3)**2:30
      c.font='900 '+size+'px '+font
      c.lineWidth=7;c.strokeStyle=ink;c.lineJoin='round'
      c.strokeText(word,0,0)
      type(c,word,0,0,size,voice&&q>=.68?'#ff943a':gold)
      c.restore()
    }
    dubbing(c,ctx,arena,scale)
    feedback(c,ctx,arena,scale,reserve)
    c.setTransform(w/width*banner,0,0,h/height*banner,0,0)
    teams(c,ctx,width/banner,paint)
    callout(c,ctx,width/banner,paint)
  }
  return {update,dispose:clear}
}
