import {createDunk} from './dunk.mjs'
import {throws} from './throws.mjs'
import {strokes,tau,band,ramp,pulse} from './strokes.mjs'

function coil(brush,actor,t,a){
  const p=actor.position
  const u=ramp(t,a.rise,a.peak)
  const weight=pulse(u*.84)*(1-ramp(t,a.peak,a.release))
  if(weight<.001)return
  const dir=a.side?-1:1
  const cap=a.dunk?.71:.45
  // 宽而淡的彩带托住一条窄亮边，合拍两人仍在同一批次内。
  for(let j=0;j<2;j++)for(let edge=0;edge<2;edge++){
    const color=edge?(j?0xfff5bf:0xe2fbff):j?0xffbd46:band(a.side)
    for(let i=0;i<=23;i++){
      const v=i/23,s=pulse(v)*weight
      const angle=dir*tau*(u*1.9+v*.8+j*.52)
      const r=(.33+.21*s)*(j?.97:1.05)
      const h=Math.max(.025,p.y+.18-(1-v)*cap)+edge*.033*s
      const x=Math.cos(angle),z=Math.sin(angle)
      const w=(edge?.016:.055)*s
      brush.step(i===0,p.x+x*r,h,p.z+z*r,
        x*w*.3,w,z*w*.3,color,s*(edge?.96:.68))
    }
  }
}

function slam(brush,a,t,cells,center,rim,spark){
  if(t<a.impact)return
  const u=ramp(t,a.impact,a.impact+.48)
  const span=1-(1-u)*(1-u)
  brush.ring(center,.028,.18+.98*span,.059*(1-u),0xffa331,(1-u)*.94)
  brush.ring(center,.033,.11+.87*span,.021*(1-u),0xfff3a2,1-u)
  const flash=ramp(t,a.impact,a.impact+.29)
  if(flash<1){
    // 中心冲击踏在地格，亮边和碎光跟随受力中的篮框。
    rim.updateWorldMatrix(true,false)
    const r=.309+.26*flash,w=.023*(1-flash)
    for(let i=0;i<=44;i++){
      const x=Math.cos(i*tau/44),z=Math.sin(i*tau/44)
      spark.set(x*r,.031,z*r).applyMatrix4(rim.matrixWorld)
      brush.step(i===0,spark.x,spark.y,spark.z,x*w,0,z*w,0xfff7a4,1-flash)
    }
    for(let i=0;i<8;i++){
      const v=i*tau/8+.23
      const d=.19+.07*(i%3)
      const x=Math.cos(v),z=Math.sin(v)
      const distance=.358+flash*.52
      spark.set(x*distance,.024+.134*pulse(flash),z*distance).applyMatrix4(rim.matrixWorld)
      brush.ray(spark,d*x,.073*(i%3-1),d*z,.034*(1-flash),i%2?0xff9f19:0xfff8bd,1-flash)
    }
  }
  for(let i=0;i<a.fx.length;i++){
    const e=a.fx[i]
    if(e.type!=='ball'||a.at[i]<=a.impact)continue
    const when=a.at[i],age=t-when
    if(age<-.115||age>.31)continue
    const target=cells[e.to]
    const p=ramp(t,when-.115,when)
    if(p<1){
      const src=cells[e.from]
      const dx=target.x-src.x,dz=target.z-src.z
      const f=Math.max(0,p-.55)
      spark.set(src.x+dx*f,.13,src.z+dz*f)
      brush.ray(spark,dx*(p-f),0,dz*(p-f),.104,0xffcf52,.87)
    }else{
      const v=age/.31
      brush.ring(target,.04,.20+.49*v,.042*(1-v),0xffd765,1-v)
    }
  }
}

// 落点只取本帧已结算的事件，包含嵌在攻击或绝招中的被动触发。
function eightImpacts(brush,ctx,cells,spark){
  for(const head of ctx.events){
    if(head.type!=='eight')continue
    const storm=head.text==='篮球风暴',rage=head.text==='断带狂暴',relay=head.text==='连续演出'
    const color=storm?0xff982d:rage?0xff4363:relay?0xff7ddc:0x61ffec
    for(const e of ctx.events){
      if(e.action!==head.action||e.i<=head.i||e.i>head.i+head.span)continue
      if(storm?e.type!=='ball':rage?e.type!=='cheer':relay?e.type!=='energy':!['shield','egg'].includes(e.type))continue
      const u=ramp(ctx.time,e.time,e.time+.43)
      if(u>=1)continue
      const p=cells[e.to],r=.21+.27*u
      for(let i=0;i<3;i++){
        const angle=tau*(i/3+u*.4)
        brush.ring(p,.05+(relay?.8*u:0),r,.032,color,1-u,angle,1.38)
        if(storm||rage){
          const x=Math.cos(angle)*r,z=Math.sin(angle)*r
          spark.set(p.x+x,.08,p.z+z)
          brush.ray(spark,x*.28,.52*(1-u),z*.28,.038,color,1-u)
        }
      }
    }
  }
}

export function createEffects(T,arena){
  const root=new T.Group()
  root.name='arena-effects'
  arena.scene.add(root)
  const dunk=createDunk(T,arena,root)
  const cells=Array.from({length:48},(_,p)=>arena.point(p))
  const volley=throws(T,arena,root,cells)
  const targets=strokes(T,root,'target-rings',320,-4)
  const trails=strokes(T,root,'spin-trails',210,5)
  const impact=strokes(T,root,'court-impact',640,6)
  const spark=new T.Vector3()
  const marks=new Set()
  // 赛制由主持人触发。援助技的初始目标可能是寻路用的敌人，两者都按真实落点画。
  function markRecipients(a,alpha,color){
    marks.clear()
    if(a.type!=='twist')marks.add(a.from)
    if(a.slides)for(const s of a.slides)marks.add(s.to)
    for(let i=1;i<a.fx.length;i++){
      const e=a.fx[i]
      marks.add(e.text==='断电'?e.from:e.to)
    }
    for(const pos of marks){
      if(marks.size<=6)targets.ring(cells[pos],.023,.39,.019,color,alpha)
      else for(let j=0;j<2;j++)targets.ring(cells[pos],.023,.38,.021,color,alpha,j*Math.PI-.40,.8)
    }
  }
  function update(ctx){
    const {focus:a,time:t,reduced}=ctx
    targets.begin()
    trails.begin()
    impact.begin()
    const rim=dunk(ctx)
    volley(ctx)
    if(ctx.match.live&&!reduced)eightImpacts(impact,ctx,cells,spark)
    if(a){
      const center=cells[a.to],caster=arena.models.get(a.uid)
      const energy=reduced?1:1-ramp(t,a.impact,a.finish)
      const global=ctx.match.live&&a.type==='twist'
      const aid=ctx.match.live&&!a.dunk&&a.type!=='duet'&&a.fx.every(e=>
        (!e.n&&e.text!=='挡')||e.type==='heal'||e.type==='revive'||e.type==='shield'||e.type==='energy')
      if(global||aid)markRecipients(a,.8*energy,global?0xdcafff:band(a.side))
      else{
        targets.ring(cells[a.from],.019,.43,.018,band(a.side),.9*energy)
        targets.ring(center,.021,.46,.022,a.dunk?0xffce49:band(a.side),.78*energy)
      }
      if(!reduced&&!global){
        coil(trails,caster,t,a)
        if(a.type==='duet')coil(trails,arena.models.get(a.target),t,a)
        if(a.dunk)slam(impact,a,t,cells,center,rim,spark)
      }
    }
    targets.end()
    trails.end()
    impact.end()
  }
  function dispose(){
    root.removeFromParent()
    const resources=new Set()
    root.traverse(m=>{
      if(!m.isMesh)return
      if(m.isInstancedMesh)resources.add(m)
      resources.add(m.geometry)
      resources.add(m.material)
    })
    for(const resource of resources)resource.dispose()
  }
  return {update,dispose}
}
