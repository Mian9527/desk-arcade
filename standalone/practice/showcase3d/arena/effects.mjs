import {createDunk} from './dunk.mjs'
import {throws} from './throws.mjs'
import {strokes,tau,band,ramp,pulse} from './strokes.mjs'

function powerLines(brush,actor,t,a){
  const p=actor.position
  const charge=ramp(t,a.start,a.rise),up=ramp(t,a.rise,a.peak)
  const weight=charge*(1-up*up)
  if(weight<.001)return
  const spread=.74-.39*charge+.11*up
  for(const side of [-1,1])for(let i=0;i<3;i++){
    const x=p.x+side*(spread+i*.085)
    const top=p.y+.48+.14*i
    const length=.28+.48*up
    const color=[band(a.side),0xfff5bf,0xffbd46][i]
    const w=.033*weight
    brush.step(true,x+side*.12,top, p.z,0,0,0,color,0)
    brush.step(false,x,top-length*.6,p.z,w,0,0,color,.94*weight)
    brush.step(false,x-side*.065,Math.max(.025,top-length),p.z,0,0,0,color,0)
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
  // 按同屏暴扣峰值复用球和篮架，回拖时只按当前动作重建姿态。
  const dunks=[createDunk(T,arena,root)]
  const cells=Array.from({length:48},(_,p)=>arena.point(p))
  const volley=throws(T,arena,root,cells)
  const targets=strokes(T,root,'target-rings',48*52,-4)
  const trails=strokes(T,root,'power-lines',48*18,5)
  const impact=strokes(T,root,'court-impact',4096,6)
  const spark=new T.Vector3()
  const marks=new Set(),marked=new Set()
  function mark(pos,y,r,w,color,alpha,short=false){
    if(alpha<=.001||marked.has(pos))return
    marked.add(pos)
    if(short)for(let j=0;j<2;j++)targets.ring(cells[pos],y,r,w,color,alpha,j*Math.PI-.40,.8)
    else targets.ring(cells[pos],y,r,w,color,alpha)
  }
  // 赛制由主持人触发。援助技的初始目标可能是寻路用的敌人，两者都按真实落点画。
  function markRecipients(a,alpha,color){
    marks.clear()
    if(a.type!=='twist')marks.add(a.from)
    if(a.slides)for(const s of a.slides)marks.add(s.to)
    for(let i=1;i<a.fx.length;i++){
      const e=a.fx[i]
      marks.add(e.text==='断电'?e.from:e.to)
    }
    for(const pos of marks)mark(pos,.023,.39,.019,color,alpha,marks.size>6)
  }
  function update(ctx){
    const {time:t,reduced,casts=ctx.focus?[ctx.focus]:[]}=ctx
    let used=0
    marked.clear()
    targets.begin()
    trails.begin()
    impact.begin()
    volley(ctx)
    if(ctx.match.live&&!reduced)eightImpacts(impact,ctx,cells,spark)
    for(const a of casts){
      const center=cells[a.to],caster=arena.models.get(a.uid)
      const energy=(reduced?1:1-ramp(t,a.impact,a.finish))*(a===ctx.focus?1:.65)
      const global=ctx.match.live&&a.type==='twist'
      const aid=ctx.match.live&&!a.dunk&&a.type!=='duet'&&a.fx.every(e=>
        (!e.n&&e.text!=='挡')||e.type==='heal'||e.type==='revive'||e.type==='shield'||e.type==='energy')
      if(global||aid)markRecipients(a,.8*energy,global?0xdcafff:band(a.side))
      else{
        mark(a.from,.019,.43,.018,band(a.side),.9*energy)
        mark(a.to,.021,.46,.022,a.dunk?0xffce49:band(a.side),.78*energy)
      }
      if(!reduced&&!global){
        powerLines(trails,caster,t,a)
        if(a.type==='duet')powerLines(trails,arena.models.get(a.target),t,a)
        if(a.dunk){
          const dunk=dunks[used++]??=createDunk(T,arena,root)
          slam(impact,a,t,cells,center,dunk(ctx,a),spark)
        }
      }
    }
    for(;used<dunks.length;used++)dunks[used](ctx,null)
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
