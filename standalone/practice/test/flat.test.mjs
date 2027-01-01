import test from 'node:test'
import assert from 'node:assert/strict'
import {attackPaths} from '../flat.mjs'

const strike=(type,from,to,extra={})=>({type,from,to,n:8,source:1,target:2,side:0,...extra})
const units=[{uid:1,id:0,side:0,pos:17},{uid:2,id:2,side:1,pos:18},{uid:3,id:3,side:1,pos:19}]

test('平面棋盘逐次播放同拍普攻，沿上一目标弹射，跳过大招和反伤',()=>{
  const fx=[strike('hit',17,18),strike('reflect',18,17,{source:2,target:1}),
    strike('ball',18,19,{target:3}),strike('skill',17,18,{span:1}),strike('ball',17,18),
    strike('miss',17,19,{target:3,n:0,text:'闪'}),strike('crit',18,17,{source:2,target:1})]
  const before=structuredClone(fx)
  const paths=attackPaths({units,fx})
  assert.deepEqual(paths.map(p=>[p.weapon.id,p.from,p.to,p.label]),[
    [0,17,18,'−8'],[0,18,19,'−8'],[0,17,19,'闪避'],[2,18,17,'暴击 −8']])
  assert.equal(paths[0].end,paths[1].start)
  assert.ok(paths[2].start>=paths[1].end)
  assert.ok(paths.every(p=>0<=p.start&&p.start<p.end&&p.end<1))
  assert.deepEqual(fx,before)
})

import {weapons,wigPose,rocketRam} from '../weapons.mjs'
import {drawAttacks,palmPose} from '../flat.mjs'
import {gesture,bento,accent} from '../attack-art.mjs'
test('探头轻啄仅命中时闪出三颗金星，闪避和收势不留星',()=>{
  const stars=(q,r,miss=false)=>{
    let count=0
    const c=new Proxy({globalAlpha:1,fill(){if(this.fillStyle==='#ffc126')count++}},
      {get:(o,k)=>o[k]??(()=>{})})
    accent(c,weapons[55],{x:12,y:40},{x:80,y:40},q,r,60,miss)
    return count
  }
  assert.equal(stars(.99,0),0)
  assert.equal(stars(1,.15),3)
  assert.equal(stars(1,.15,true),0)
  assert.equal(stars(1,.9),0)
  assert.equal(stars(1,.15),3)
})
const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
test('全梨以赴左右及纵向均双拳各画一次，命中三圈、闪避无波纹，回拖一致',()=>{
  for(const [from,to] of [[17,18],[18,17],[17,25]]){
    const art={body:{},fists:[{},{}]}
    points[from].pearArt=art
    const path={from,to,start:0,end:.6,finish:1,weapon:weapons[41]}
    const draw=(t,kind='hit')=>frame([{...path,kind}],t)
    try{
      const hit=draw(.72)
      for(const fist of art.fists)assert.equal(hit.filter(([op,img])=>op==='drawImage'&&img===fist).length,1)
      const body=t=>draw(t).find(([op])=>op==='translate')
      assert.ok(body(.38)[2]<body(.12)[2])
      assert.deepEqual(body(.68),body(.6))
      assert.ok(body(.84)[2]<body(1)[2]||to===25)
      assert.ok(Math.hypot(body(.6)[1]-body(0)[1],body(.6)[2]-body(0)[2])>30)
      assert.deepEqual(body(1),body(0))
      assert.equal(hit.filter(([op])=>op==='ellipse').length,3)
      for(const ops of [draw(.31),draw(.72,'miss'),draw(1)])
        assert.ok(!ops.some(([op])=>op==='ellipse'))
      assert.deepEqual(draw(.72),hit)
    }finally{delete points[from].pearArt}
  }
})

function frame(paths,t,still=false){
  const ops=[]
  const canvas=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
    ops.push([k,...args])
    if(k==='createRadialGradient')return {addColorStop(offset,color){
      assert.ok(offset>=0&&offset<=1)
      ops.push(['addColorStop',offset,color])
    }}
  })})
  drawAttacks(canvas,paths,points,t,still)
  return ops
}
test('猫爪回勾只在命中后留下三道弯痕，闪避和回拖无残留',()=>{
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[37],from,to,start:0,end:.7,finish:1}
    const traces=(t,kind='hit')=>frame([{...path,kind}],t).filter(([op])=>op==='quadraticCurveTo')
    assert.equal(traces(.69).length,0)
    const hit=traces(.76)
    assert.equal(hit.length,3)
    assert.equal(traces(.76,'miss').length,0)
    assert.equal(traces(.99).length,0)
    assert.deepEqual(traces(.76),hit)
  }
})
test('彗尾发射悬浮点头，命中展开星环，闪避和回拖不残留',()=>{
  assert.ok(gesture('rocket',.21,0)[2]<0)
  assert.ok(gesture('rocket',.64,0)[2]>0)
  assert.ok(gesture('rocket',.42,0)[1]>.1)
  assert.equal(gesture('rocket',1,1)[1],0)
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[35],from,to,start:0,end:.7,finish:1}
    const draw=(t,kind='hit')=>frame([{...path,kind}],t)
    const flight=draw(.54)
    assert.ok(draw(.78).length>draw(.78,'miss').length)
    assert.deepEqual(draw(.54),flight)
    assert.deepEqual(draw(.99),draw(.99,'miss'))
  }
})

test('轨道摘星在金环上方起星，摘下回拉再送出，底座全程不腾空',()=>{
  for(const [from,to,dir] of [[17,19,1],[19,17,-1]]){
    const path={weapon:weapons[50],from,to,start:0,end:1,finish:1.4,kind:'hit'}
    const starAt=t=>{
      const [,x,y]=frame([path],t).filter(([op])=>op==='translate').at(-1)
      return [(x-points[from].x)*dir,y-points[from].y]
    }
    const high=starAt(.12),pick=starAt(.3),pull=starAt(.46),send=starAt(.6)
    assert.ok(high[1]<-30&&pick[0]>24)
    assert.ok(pull[0]<pick[0]&&pull[1]>pick[1]+10)
    assert.ok(send[0]>pull[0]+15)
    for(const q of [.12,.3,.46,.6,.83,1])assert.equal(gesture('mirror',q,0)[1],0)
  }
})

test('轨道摘星蓄力亮起星盘，离手后星核带环，闪避和收招不撕开星空',()=>{
  const path={weapon:weapons[50],from:19,to:17,start:0,end:.7,finish:1}
  const draw=(t,kind='hit')=>frame([{...path,kind}],t)
  const rings=ops=>ops.filter(([op])=>op==='ellipse')
  assert.ok(rings(draw(.28)).length>rings(draw(.61)).length)
  assert.ok(rings(draw(.61)).length>=2)
  assert.ok(draw(.76).some(([op])=>op==='createRadialGradient'))
  assert.equal(rings(draw(.76,'miss')).length,0)
  assert.equal(rings(draw(1)).length,0)
  assert.deepEqual(draw(.76),draw(.76,'crit'))
})

test('轨道摘星从出手侧飞到目标，只有命中才散开星尘，回拖一致',()=>{
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[50],from,to,start:0,end:.7,finish:1}
    const draw=(t,kind='hit')=>frame([{...path,kind}],t)
    const dust=ops=>ops.filter(([op])=>op==='arc')
    const flight=draw(.53)
    assert.ok(flight.some(([op])=>op==='quadraticCurveTo'))
    assert.equal(dust(draw(.8)).length,12)
    assert.equal(dust(draw(.8,'miss')).length,0)
    assert.equal(dust(draw(1)).length,0)
    assert.deepEqual(draw(.53),flight)
  }
})

test('点歌飞盘在命中后绽开八枚音符，闪避、收势和回拖不残留',()=>{
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[29],from,to,start:0,end:.7,finish:1}
    const notes=(t,kind='hit')=>frame([{...path,kind}],t).filter(([k])=>k==='bezierCurveTo')
    assert.equal(notes(.55).length,0)
    assert.equal(notes(.82).length,8)
    assert.equal(notes(.82,'miss').length,0)
    assert.equal(notes(.996).length,0)
    assert.equal(notes(.73,'crit').length,8)
  }
})

test('甜心高音的爱心环只在命中后绽开，镜像和纵向回拖一致',()=>{
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[21],from,to,start:0,end:.7,finish:1,kind:'hit'}
    const hearts=(t,kind='hit')=>frame([{...path,kind}],t).filter(([k])=>k==='bezierCurveTo')
    const trail=hearts(.58)
    assert.ok(trail.length>0)
    assert.equal(hearts(.82).length,16)
    assert.equal(hearts(.82,'miss').length,0)
    assert.deepEqual(hearts(.58),trail)
  }
})

test('双拳封门两道拳影同时合拢，闪避不画冲击波，倒放不残留',()=>{
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[20],from,to,start:0,end:.7,finish:1,kind:'hit'}
    const hands=t=>frame([path],t).filter(([k])=>k==='translate').slice(0,4)
    const flight=hands(.53)
    assert.equal(flight.length,4)
    assert.notDeepEqual(flight[1],flight[3])
    const hit=hands(.7)
    assert.deepEqual(hit[1],hit[3])
    assert.equal(hit[1][1],points[to].x)
    assert.ok(frame([path],.78).some(([k])=>k==='arc'))
    assert.ok(!frame([{...path,kind:'miss'}],.78).some(([k])=>k==='arc'))
    assert.deepEqual(hands(.53),flight)
  }
})

test('星刃切镜压身后交叉切出，胶片仅在命中后散开，重绘一致',()=>{
  const path={weapon:weapons[23],from:17,to:18,start:0,end:.6,finish:1,kind:'hit'}
  const strips=ops=>ops.filter(([op])=>op==='fillRect').length
  assert.ok(gesture('scissors',.25,0)[1]<0)
  assert.equal(strips(frame([path],.57)),0)
  const hit=frame([path],.68)
  assert.ok(strips(hit)>0)
  assert.equal(strips(frame([{...path,kind:'miss'}],.68)),0)
  assert.equal(strips(frame([path],.99)),0)
  assert.deepEqual(frame([path],.68),hit)
})

test('双手胸传平面单球回接，纵向与镜像可重绘，闪避不出冲击圈',()=>{
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[24],from,to,start:0,end:.72,finish:.97,kind:'hit'}
    const at=t=>frame([path],t)
    const rings=ops=>ops.filter(([k,x,y,r])=>k==='arc'&&r<1&&r!==.142)
    const back=at(.81)
    assert.ok(rings(back).length>0)
    assert.equal(rings(frame([{...path,kind:'miss'}],.81)).length,0)
    for(const t of [.1,.29,.5,.72,.81,.95]){
      assert.equal(at(t).filter(([k,x,y,r])=>k==='arc'&&x===0&&y===0&&r===.142).length,1)
    }
    assert.deepEqual(at(.81),back)
    assert.deepEqual(at(.98),[])
  }
})

test('节拍冲拳双手独立，拳影离手后才放大，闪避无命中文字和音符',async()=>{
  const {beatHook}=await import('../beat-hook.mjs')
  const art={gloves:[{},{}]}
  function frame(q,r,miss=false){
    const gloves=[],notes=[],words=[]
    const c=new Proxy({globalAlpha:1,fillText(word){words.push(word)},drawImage(g){gloves.push(g)},ellipse(...args){notes.push(args)}},
      {get:(o,k)=>o[k]??(()=>{})})
    beatHook(c,art,[{x:12,y:100},{x:40,y:100}],{x:135,y:88},q,r,100,miss,1)
    return [gloves,notes.length,words]
  }
  const positions=[]
  const brush=new Proxy({globalAlpha:1,translate(x,y){positions.push([x,y])}},{get:(o,k)=>o[k]??(()=>{})})
  beatHook(brush,art,[{x:12,y:100},{x:40,y:100}],{x:235,y:88},1,0,100,false,1)
  assert.ok(Math.hypot(positions[1][0]-12,positions[1][1]-100)<46,'拳套不随目标距离拉长手臂')
  assert.deepEqual(frame(.54,0),[[art.gloves[1],art.gloves[0]],0,[]])
  assert.deepEqual(frame(.91,0),[[art.gloves[1],art.gloves[0],art.gloves[0]],0,[]])
  assert.deepEqual(frame(1,.19)[2],['砰！'])
  assert.deepEqual(frame(1,.19,true)[2],[])
  assert.equal(frame(1,.19)[1],10)
  assert.equal(frame(1,.19,true)[1],0)
  assert.deepEqual(frame(1,1),[[],0,[]])
})

test('泄压冲撞从头顶交替喷气，闪避不出命中环',()=>{
  for(const [from,to] of [[17,18],[18,17],[17,25]]){
    const path={weapon:weapons[27],from,to,start:0,end:.7,finish:1,kind:'hit'}
    const jet=t=>frame([path],t).filter(([op])=>op==='bezierCurveTo')
    const jets=jet(.105)
    assert.ok(jets.length>0&&jets.every(op=>op[6]<0))
    assert.ok(jets[0][5]*jet(.28)[0][5]<0)
    const rings=kind=>frame([{...path,kind}],.725).filter(([op])=>op==='ellipse')
    assert.ok(rings('hit').length>rings('miss').length)
    assert.deepEqual(jet(.105),jets)
  }
})

test('图鉴 21–58 各有身体动作，收招回到原位，前后拖动不改变姿势',()=>{
  const poses=new Set()
  for(const w of weapons.slice(20)){
    const at=q=>gesture(w.shape,q,0)
    const seq=[.12,.29,.46,.68,.87].map(at)
    assert.ok(seq.flat().every(Number.isFinite),w.name)
    assert.deepEqual(at(.29),seq[1])
    assert.ok(gesture(w.shape,1,1).every(n=>Math.abs(n)<1e-8),w.name)
    poses.add(JSON.stringify(seq))
  }
  assert.equal(poses.size,38)
})

test('饭盒煎蛋只有一份，夹起后贴到对手脸上，闪避擦过，收招清除',()=>{
  const art={},a={x:40,y:100},b={x:280,y:120}
  function take(q,r,miss=false){
    const calls=[]
    bento(new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>calls.push([k,...args]))}),a,b,q,r,100,miss,art)
    return calls
  }
  assert.ok(take(.45,0).find(([op])=>op==='translate')[2]<a.y)
  assert.ok(gesture('pan',.34,0)[2]<0&&gesture('pan',.55,0)[2]>0)
  const center=(q,r,miss)=>take(q,r,miss).find(([op])=>op==='translate')
  assert.ok(center(.34,0)[1]<a.x&&center(.51,0)[1]>a.x)
  assert.ok(center(1,.52)[2]>b.y+18)
  assert.ok(center(1,.52,true)[1]>b.x&&center(1,.52,true)[2]<b.y)
  assert.deepEqual(center(1,.2),center(1,.05))
  const hit=take(1,.1)
  assert.deepEqual(hit.filter(([op])=>op==='translate'),[['translate',b.x,b.y]])
  assert.deepEqual(hit.filter(([op])=>op==='drawImage').map(op=>op[1]),[art])
  assert.ok(take(1,.1,true).find(([op])=>op==='translate')[2]<b.y-40)
  assert.deepEqual(take(1,.8),[])
})

test('座钟敲响后在命中位置散出十二道刻度，闪避不显示命中刻度',()=>{
  const ticks=miss=>{
    let count=0
    const c=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??(()=>{if(k==='lineTo')count++})})
    accent(c,weapons[47],points[17],points[19],1,.2,100,miss)
    return count
  }
  assert.equal(ticks(false),12)
  assert.equal(ticks(true),0)
})

test('凤舞长袖只放出一朵牡丹，命中在脸前散开，闪避不散花',()=>{
  const p={weapon:weapons[19],from:17,to:20,start:0,end:.8,finish:1}
  const ops=t=>frame([p],t)
  const flowers=t=>ops(t).filter(([k])=>k==='translate')
  assert.equal(flowers(.3).length,0)
  assert.equal(flowers(.8*.49).length,0,'旋身未完，牡丹仍在袖上')
  assert.deepEqual(flowers(.448),[['translate',163,237.5]])
  assert.deepEqual(flowers(.8),[['translate',450,227]])
  const petals=()=>ops(.92).filter(([k])=>k==='ellipse').length
  assert.equal(petals(),12)
  p.kind='miss'
  assert.equal(petals(),0)
  assert.ok(flowers(.84)[0][1]>450,'闪避时花继续飞过对手')
})

test('御球飞剑在鞘口裁去未抽出的剑身，离鞘后绕场上一人一周，再刺中目标',()=>{
  const p={weapon:weapons[18],from:17,to:20,start:0,end:.8,finish:1}
  const ops=q=>frame([p],q*.8)
  const pose=q=>ops(q).filter(([op])=>op==='translate').at(-1).slice(1)
  assert.ok(ops(.12).some(([op])=>op==='clip'))
  assert.ok(pose(.12)[0]<.37&&pose(.24)[0]>.37)
  assert.ok(!ops(.25).some(([op])=>op==='clip'))
  assert.ok(pose(.45)[1]<-.9&&pose(.56)[0]<-.9&&pose(.68)[1]>0)
  assert.ok(Math.hypot(...pose(.34).map((n,i)=>n-pose(.79)[i]))<1e-6)
  const [x,y]=pose(1),a=ops(1).filter(([op])=>op==='rotate').at(-1)[1]
  assert.ok(Math.abs(x+.37*Math.cos(a)+p.weapon.origin[0]-3)<1e-6)
  assert.ok(Math.abs(y+.37*Math.sin(a)+.5-p.weapon.origin[1])<1e-6)
  const returning=(r,path=p)=>frame([path],p.end+(p.finish-p.end)*r)
  const hilt=r=>returning(r).filter(([op])=>op==='translate').at(-1)?.slice(1)
  assert.ok(hilt(.45)?.[1]<-.1)
  assert.ok(returning(.88).some(([op])=>op==='clip'))
  assert.ok(hilt(.88)[0]<.37&&hilt(.88)[0]>0)
  assert.equal(hilt(.88)[1],0)
  assert.ok(hilt(.98)[0]<0)
  const flash=ops=>ops.filter(([op,x,y])=>op==='translate'&&x>2&&y<0)
  assert.equal(flash(returning(.08)).length,2,'命中同时绘制剑光和飞剑')
  assert.equal(flash(frame([{...p,kind:'miss'}],.816)).length,1,'闪避只有飞剑')
  const mid=returning(.45)
  ops(.12)
  returning(.93)
  assert.deepEqual(returning(.45),mid)
  const reversed={...p,from:p.to,to:p.from}
  const sheathing=returning(.88,reversed)
  assert.ok(sheathing.some(([op])=>op==='clip'))
  assert.deepEqual(sheathing.filter(([op])=>op==='translate').at(-1).slice(1),hilt(.88))
})

test('图鉴可独立画出每件手持武器，绘制不会改变下一个缩略图的坐标系',async()=>{
  const {drawWeaponIcon}=await import('../flat.mjs')
  const shapes=new Set()
  for(const weapon of weapons){
    const ops=[]
    const c=new Proxy({},{get:(o,k)=>o[k]??((...args)=>ops.push([k,...args]))})
    drawWeaponIcon(c,weapon)
    assert.equal(ops[0][0],'save')
    assert.equal(ops.at(-1)[0],'restore')
    assert.ok(ops.some(([op])=>op==='stroke'),weapon.name)
    shapes.add(JSON.stringify(ops))
  }
  assert.equal(shapes.size,58)
})

test('读谱人五线谱铺向目标，命中才散出五枚小音符，回拖重绘一致',()=>{
  const p={weapon:weapons[54],from:20,to:17,start:0,end:.6,finish:1}
  const draw=(t,kind='hit')=>frame([{...p,kind}],t)
  const flight=draw(.45)
  assert.ok(flight.filter(([op,x])=>op==='lineTo'&&x<-2).length>=5)
  const notes=ops=>ops.filter(([op,,,rx])=>op==='ellipse'&&rx===.038).length
  assert.equal(notes(draw(.74)),5)
  assert.equal(notes(draw(.74,'miss')),0)
  assert.deepEqual(draw(.45),flight)
})

test('2D 读谱人两次点拍只放出一枚跳线音符，极简不残留投射物',()=>{
  const reader={uid:7,id:54,boss:12,side:1,pos:20}
  const [p]=attackPaths({units:[...units,reader],fx:[strike('hit',20,17,{source:7,target:1,side:1})]})
  const poses=(t,still=false)=>frame([p],p.end*t,still).filter(([op])=>op==='translate')
  assert.equal(poses(.48).length,0)
  assert.equal(poses(.6,true).length,0)
  const hops=[.625,.75,.875].map(t=>poses(t)[0])
  assert.ok(hops[0][1]>hops[1][1]&&hops[1][1]>hops[2][1])
  assert.ok(hops[0][2]<hops[1][2]-8&&hops[2][2]<hops[1][2]-8)
})

test('借力推掌双向收拳、单掌送出再归位，气浪只随命中出现',()=>{
  for(const side of [-1,1]){
    const start=palmPose(0,0,side),load=palmPose(.28,0,side),push=palmPose(.56,0,side)
    assert.ok(load.sink>.07&&push.lean*side>.1)
    assert.equal(push.hands.filter(h=>h.open===1&&h.x*side>.34).length,1)
    assert.deepEqual(palmPose(1,1,side),start)
    const p={weapon:weapons[12],start:0,end:.7,finish:1,from:17,to:17+side}
    const wave=(t,extra)=>frame([{...p,...extra}],t).some(([op,x,y,r])=>op==='arc'&&r>20)
    assert.ok(wave(.74))
    assert.ok(!wave(.74,{kind:'miss'})&&!wave(.74,{blocked:true})&&!wave(.52))
  }
})

test('太极图从前掌移向对手，阴阳两点在飞行和命中时都能看清',()=>{
  const p={weapon:weapons[12],start:0,end:.7,finish:.98,from:17,to:18}
  const positions=[.15,.47,.7].map(t=>{
    const ops=frame([p],t)
    assert.deepEqual(ops.filter(([k,x,y,r])=>k==='arc'&&r===.146).map(op=>op[2]),[-.5,.5])
    return ops.find(([k])=>k==='translate')[1]
  })
  assert.ok(positions[0]<positions[1]&&positions[1]<positions[2])
})

test('紫电双拳的紫眼圈只在命中后出现，闪避、格挡和回拖不留印',()=>{
  const path={weapon:weapons[3],start:0,end:.6,finish:1,from:17,to:19,kind:'hit'}
  const mark=(t,extra)=>frame([{...path,...extra}],t).some(([op,x,y])=>op==='translate'&&x>3&&y<2.5)
  assert.ok(mark(.78))
  assert.ok(!mark(.78,{kind:'miss'}))
  assert.ok(!mark(.78,{blocked:true}))
  assert.ok(!mark(.333))
})

test('藤歌儿的八分音符只在命中后震开声波，回拖和闪避不残留',()=>{
  const p={weapon:weapons[7],start:0,end:.7,finish:.98,from:17,to:19,kind:'hit'}
  for(const [from,to] of [[17,19],[19,17]]){
    Object.assign(p,{from,to})
    const flight=frame([p],.52)
    assert.ok(flight.some(([op])=>op==='ellipse'))
    const hit=frame([p],.79)
    assert.ok(hit.some(([op,x,y,r])=>op==='arc'&&x===0&&y===0&&r>0))
    assert.ok(!frame([{...p,kind:'miss'}],.79).some(([op,x,y])=>op==='arc'&&x===0&&y===0))
    assert.deepEqual(frame([p],.52),flight)
  }
})

test('贴脸刷屏双向依次弹字，命中碎成像素，闪避及回拖无碎光',()=>{
  for(const [from,to] of [[17,19],[19,17]]){
    const path={weapon:weapons[34],start:0,end:.7,finish:.98,from,to}
    const labels=t=>frame([path],t).filter(([k])=>k==='fillText').map(op=>op[1])
    const pixels=(t,kind)=>frame([{...path,kind}],t).filter(([k])=>k==='fillRect')
    assert.deepEqual(labels(.09),['666'])
    assert.deepEqual(labels(.17),['666','哈哈哈'])
    assert.deepEqual(labels(.7),['666','哈哈哈','前方高能'])
    assert.equal(pixels(.76).length,24)
    assert.deepEqual(pixels(.76,'miss'),[])
    assert.deepEqual(pixels(.45),[])
    assert.deepEqual(labels(.92),[])
    assert.deepEqual(pixels(.76),pixels(.76))
  }
})

test('2D 武器按立牌动作和画布轮廓区分，反向也可播放到收招',()=>{
  const outlines=new Set()
  for(const weapon of weapons){
    const path={weapon,start:0,end:.7,finish:.98,from:17,to:19}
    for(const reverse of [false,true]){
      if(reverse){path.from=19;path.to=17}
      for(const t of [.15,.35,.52,.7,.84]){
        const ops=frame([path],t)
        // 假发和机甲鸡蓄力时移动 SVG，离手后才在画布上画轨迹。
        if(t===.15&&weapon.shape==='comb')assert.ok(wigPose(t/path.end,0,false).lean<0)
        else if(t===.15&&weapon.shape==='piston')assert.ok(rocketRam(t/path.end,0,false).guard>0)
        else assert.ok(ops.length>3,weapon.name+' '+t)
        assert.equal(ops.filter(a=>a[0]==='save').length,ops.filter(a=>a[0]==='restore').length)
      }
    }
    const pose=weapon.shape==='comb'?Object.values(wigPose(.15/path.end,0,false)):
      weapon.shape==='piston'?Object.values(rocketRam(.15/path.end,0,false)):gesture(weapon.shape,.15/path.end,0)
    const shape=[.15,.35,.52,.7].map(t=>frame([path],t).filter(([k])=>
      ['arc','ellipse','lineTo','quadraticCurveTo','fillRect','drawImage'].includes(k)))
    assert.ok(shape[0].length>1||pose?.some(v=>Math.abs(v)>.0001),weapon.name)
    assert.ok(shape.flat().length>1,weapon.name)
    outlines.add(JSON.stringify([shape[0],pose]))
  }
  assert.equal(outlines.size,weapons.length)
  assert.deepEqual(frame([],0),[])
})

test('橙龙特技拳双向接触后才弹字，闪避与回拖不残留',()=>{
  for(const [from,to] of [[17,18],[18,17]]){
    const path={weapon:weapons[8],from,to,start:0,end:.7,finish:.98,kind:'hit',damage:8}
    const words=t=>frame([path],t).some(([op,text])=>op==='fillText'&&text==='DUANG!')
    const back=frame([path],.32)
    assert.equal(words(.69),false)
    assert.equal(words(.7),true)
    assert.deepEqual(frame([path],.32),back)
    path.kind='miss';path.damage=0
    assert.equal(words(.73),false)
  }
})

import {drawBeat} from '../bursts.mjs'
import {effectPlan} from '../effects.mjs'
import {sample as ramSample} from '../showcase.mjs'

test('重拍一条先喊卡再落章，只有真实回能才卷片，回拖可复现',()=>{
  const plan=effectPlan(ramSample(32).after.fight,'full')
  const read=t=>{
    const words=[],strips=[]
    const c=new Proxy({fillText:v=>words.push(v),lineTo:(x,y)=>strips.push([x,y])},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return {words,strips}
  }
  assert.ok(read(.15).words.includes('卡！'))
  assert.ok(read(.57).words.includes('NG'))
  const reel=read(.73)
  assert.ok(reel.words.includes('重拍一条！'))
  assert.ok(reel.strips.length>=32)
  assert.deepEqual(read(.99).strips,[])
  assert.deepEqual(read(.73),reel)
  plan.main.events.find(e=>e.type==='energy').n=0
  assert.ok(read(.73).strips.length<32)
  plan.main.events=plan.main.events.filter(e=>e.type!=='energy')
  assert.ok(read(.73).strips.length<32)
})

test('鸽子导演平面合拍先翻日历再盖章，极简不出现翻页与印章',()=>{
  const plan=effectPlan(ramSample(13,'duet',15).after.fight,'full')
  const read=t=>{
    const words=[]
    const c=new Proxy({fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return words
  }
  assert.ok(read(.45).includes('29'))
  for(const t of [.401,.44,.53,.55,.59,.645])assert.equal(read(t).filter(s=>/^\d\d$/.test(s)).length,1)
  assert.ok(!read(.62).includes('延期'))
  assert.equal(read(.72).filter(v=>v==='延期').length,1)
  assert.ok(!read(.25).includes('延期'))
  plan.still=true
  assert.ok(!read(.72).includes('延期'))
})

test('鸽子导演平面停表只跟随实际命中，单目标不补第二座钟',()=>{
  const plan=effectPlan(ramSample(13).after.fight,'full')
  const read=t=>{
    const words=[]
    const c=new Proxy({fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return words.filter(word=>word==='明天一定').length
  }
  assert.deepEqual([.42,.72,.84,.42].map(read),[0,1,2,0])
  plan.main.events=plan.main.events.slice(0,2)
  assert.equal(read(.84),1)
  plan.still=true
  assert.equal(read(.84),0)
})

test('影流三连平面两斩交叉，第三击三道紫痕，无召唤记录不画影子',()=>{
  const plan=effectPlan(ramSample(37).after.fight,'full')
  const read=t=>{
    const cuts=[],shadows=[]
    const c=new Proxy({globalAlpha:1,ellipse:(x,y)=>shadows.push([x,y]),stroke(){cuts.push(this.strokeStyle)}},
      {get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return [cuts.filter(x=>x==='#ef83ff').length,shadows.length]
  }
  assert.deepEqual(read(.68),[2,2])
  assert.deepEqual(read(.86),[3,2])
  assert.deepEqual(read(.68),[2,2])
  plan.main.events=plan.main.events.slice(0,1)
  assert.deepEqual(read(.86),[0,0])
})
test('剪出第三个我平面只按真实出生格立影，无第二击时不画紫色交叉斩',()=>{
  const plan=effectPlan(ramSample(23,'duet',26).after.fight,'full')
  const copies=plan.main.events.filter(e=>e.type==='egg').map(e=>e.target)
  const actions=plan.attacks.filter(p=>copies.includes(p.source))
  assert.equal(actions.length,2)
  assert.ok(actions.every(p=>p.start>=.74&&p.end<1))
  const read=t=>{
    const shadows=[],cuts=[]
    const c=new Proxy({globalAlpha:1,ellipse:(x,y)=>shadows.push([x,y]),stroke(){cuts.push(this.strokeStyle)}},
      {get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return {shadows,cuts}
  }
  const shade=read(.632)
  assert.equal(shade.shadows.length,2)
  assert.ok(read(.79).cuts.includes('#c28aff'))
  assert.deepEqual(read(.632),shade)
  plan.main.events=plan.main.events.filter(e=>e.source===plan.main.source)
  assert.equal(read(.632).shadows.length,1)
  assert.ok(!read(.79).cuts.includes('#c28aff'))
})

test('一刀剪掉平面只在吸能记录后出现光流，打断、收势与回拖无残留',()=>{
  const plan=effectPlan(ramSample(23).after.fight,'full')
  const read=t=>{
    const dots=[]
    const c=new Proxy({globalAlpha:1,arc:(x,y)=>dots.push([x,y])},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return dots
  }
  assert.deepEqual(read(.6),[])
  const flow=read(.8)
  assert.ok(flow.length>0)
  assert.deepEqual(read(1),[])
  assert.deepEqual(read(.8),flow)
  delete plan.main.events.find(e=>e.type==='slash').mana
  assert.deepEqual(read(.8),[])
})

test('左右声道在平面按角色接唱，合唱双音符只落到实际回能者',()=>{
  const plan=effectPlan(ramSample(7,'duet',13).after.fight,'full')
  const read=t=>{
    const fills=[],words=[]
    const c=new Proxy({fill(){fills.push(this.fillStyle)},fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return {words,notes:fills.filter(v=>v==='#a6fa63').length}
  }
  assert.deepEqual(read(.17).words,['L 啊','R'])
  assert.deepEqual(read(.33).words,['L','R 哈'])
  assert.deepEqual(read(.61).words,['L 啊','R 哈'])
  assert.equal(read(.89).notes,3)
  plan.main.events.pop()
  assert.equal(read(.89).notes,2)
  assert.deepEqual(read(.17).words,['L 啊','R'])
})

test('听声辨瓜只给真实眩晕目标画星星，两颗瓜籽按回能记录折返',()=>{
  const plan=effectPlan(ramSample(5,'duet',6).after.fight,'full')
  const read=t=>{
    const fills=[],words=[]
    const c=new Proxy({fill(){fills.push(this.fillStyle)},fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return {words,stars:fills.filter(v=>v==='#ffdf58').length,seeds:fills.filter(v=>v==='#281731').length}
  }
  assert.deepEqual(read(.12).words,['咚！'])
  assert.deepEqual(read(.24).words,['咚！'])
  assert.deepEqual(read(.51).words,['熟了！','保熟'])
  assert.equal(read(.81).stars,5)
  assert.equal(read(.81).seeds,7)
  plan.main.events=plan.main.events.filter(e=>e.type!=='stun')
  assert.equal(read(.81).stars,0)
  plan.main.events.pop()
  assert.equal(read(.81).seeds,11)
  assert.deepEqual(read(.12).words,['咚！'])
})

test('哨声循环按眩晕和护盾记录分别绘制，不给免疫目标加星星',()=>{
  const plan=effectPlan(ramSample(5,'duet',5).after.fight,'full')
  const draw=()=>{
    const fills=[]
    const c=new Proxy({fill(){fills.push(this.fillStyle)}},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,.86)
    return [fills.filter(v=>v==='#fff4ae').length,fills.filter(v=>v==='#28d4ff29').length]
  }
  assert.deepEqual(draw(),[2,2])
  plan.main.events.splice(plan.main.events.findIndex(e=>e.type==='stun'),1)
  assert.deepEqual(draw(),[1,2])
  plan.main.events=plan.main.events.filter(e=>e.type!=='shield')
  assert.deepEqual(draw(),[1,0])
})

test('再练两年半穿钟才分出金球，回能落地后双环亮起，倒放一致',()=>{
  for(const id of [22,26]){
    const plan=effectPlan(ramSample(id,'duet',23).after.fight,'full')
    const frame=t=>{
      const balls=[],rings=[]
      let depth=0
      const c=new Proxy({globalAlpha:1,save(){depth++},restore(){depth--},
        fill(){if(['#e98718','#1271ce'].includes(this.fillStyle))balls.push(this.fillStyle)},
        ellipse(x,y,r,h){if(h===r*.33&&r>0)rings.push([x,y,r])}
      },{get:(o,k)=>o[k]??(()=>{})})
      drawBeat(c,plan,points,t)
      assert.equal(depth,0)
      return {balls,rings}
    }
    assert.deepEqual(frame(.32).balls,['#1271ce'])
    const split=frame(.55)
    assert.deepEqual(split,{balls:['#e98718','#1271ce'],rings:[]})
    const end=frame(.88)
    assert.deepEqual(end.balls,[])
    assert.equal(end.rings.length,2)
    assert.deepEqual(frame(.55),split)
  }
})

test('再练两年无人退场时区分纯治疗、溢出转盾和满体力只加盾',async()=>{
  const {step}=await import('../rules.mjs')
  for(const lost of [240,10,0]){
    const {before}=ramSample(22)
    for(const u of before.fight.units)if(!u.side)u.hp=u.max-(u.id===14?lost:0)
    const plan=effectPlan(step(before,'tick').fight,'full')
    const read=t=>{
      const labels=[],colors=[]
      const c=new Proxy({globalAlpha:1,fillText:v=>labels.push(v),stroke(){colors.push(this.strokeStyle)}},
        {get:(o,k)=>o[k]??(()=>{})})
      drawBeat(c,plan,points,t)
      return {labels,heal:colors.includes('#68ffc2'),shield:colors.includes('#9dfaff')}
    }
    const result=read(.73)
    assert.equal(result.heal,lost>0)
    assert.equal(result.shield,lost<216)
    assert.deepEqual(result.labels,[lost===240?'+216':lost===10?'+10 · 盾 +206':'盾+216'])
    assert.deepEqual(read(.42),{labels:[],heal:false,shield:false})
    assert.deepEqual(read(.73),result)
  }
})

test('歌瓶救场逐个跟随回能记录，倒带双残影和重播只作用于我方',()=>{
  const plan=effectPlan(ramSample(5,'cue').after.fight,'full')
  const board=points.map(p=>({...p,tapeImage:{width:300,height:410}}))
  const read=t=>{
    const words=[]
    let echoes=0
    const c=new Proxy({drawImage(){echoes++},fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,board,t)
    return {words,echoes}
  }
  const paused=read(.13),reversed=read(.41)
  assert.equal(paused.words.filter(w=>w==='Ⅱ').length,3)
  assert.equal(reversed.echoes,6)
  assert.deepEqual(read(.69),{words:['▶','▶','▶'],echoes:0})
  assert.deepEqual(read(.89),{words:['×2','×2','×2'],echoes:0})
  assert.deepEqual(read(.41),reversed)
  plan.main.events.pop()
  assert.equal(read(.41).echoes,4)
})

test('歌瓶平面配音按顺序变调，爆音才显示一次伤害与充能，回拖不残留',()=>{
  const plan=effectPlan(ramSample(5).after.fight,'full')
  const read=t=>{
    const words=[]
    const c=new Proxy({fillText:text=>words.push(text)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return words
  }
  assert.deepEqual(read(.12),['我来配！'])
  assert.deepEqual(read(.35),['啊↗'])
  assert.deepEqual(read(.54),['啊↘'])
  assert.deepEqual(read(.61),['啊！！！',...plan.labels.map(v=>v.label)])
  assert.deepEqual(read(.35),['啊↗'])
})

test('草原拳击赛平面每拳只显示本次的伤害和治疗，回看不累积',()=>{
  const plan=effectPlan(ramSample(25,'duet',7).after.fight,'full')
  const read=t=>{
    const words=[]
    const c=new Proxy({fillText:v=>words.push(v)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t/1.19)
    return words
  }
  const expected=[['哈！','−48','+46'],['嘿！','−48','+46'],['嚯！','−48','+46']]
  assert.deepEqual(read(.1),[])
  for(const [i,t] of [.38,.62,.91].entries())assert.deepEqual(read(t+.001),expected[i])
  assert.deepEqual(read(.381),expected[0])
})

test('天堂级返场的白翼先收起，光环在落地后消散，无复活时只出现治疗光柱',()=>{
  const plan=effectPlan(ramSample(7,'cue').after.fight,'full')
  const draw=t=>{
    const strokes=[]
    const c=new Proxy({stroke(){strokes.push(this.strokeStyle)}},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return ['#fff1a1','#deb86a','#ca7416'].map(color=>strokes.includes(color))
  }
  assert.deepEqual(draw(.5),[true,false,false])
  assert.deepEqual(draw(.63),[true,true,true])
  assert.deepEqual(draw(.84),[true,false,true])
  assert.deepEqual(draw(.99),[false,false,false])
  assert.deepEqual(draw(.63),[true,true,true])
  plan.main.events=plan.main.events.filter(e=>e.type!=='revive')
  assert.deepEqual(draw(.63),[true,false,false])
})

test('草原开嗓在平面棋盘只给实际治疗目标开花，回放不凭空加盾',()=>{
  const plan=effectPlan(ramSample(7).after.fight,'full')
  const draw=t=>{
    const amounts=[],colors=[]
    const c=new Proxy({fill(){colors.push(this.fillStyle)},fillText(v){amounts.push(v)}},
      {get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return {amounts,flowers:colors.filter(v=>v==='#ffae16').length,
      wards:colors.filter(v=>v==='rgba(22,112,85,.49)').length}
  }
  const start=draw(.22)
  assert.deepEqual(start,{amounts:[],flowers:0,wards:0})
  const hit=draw(.8)
  assert.deepEqual(hit.amounts,['+90','+90','+10'])
  assert.ok(hit.flowers>=15)
  assert.equal(hit.wards,1)
  const original=plan.main
  plan.main={...original,events:original.events.filter(e=>e.type!=='shield')}
  assert.equal(draw(.8).wards,0)
  plan.main=original
  assert.deepEqual(draw(.22),start)
  assert.deepEqual(draw(.8),hit)
})

test('2D 受击信息与接触帧同步，极简仍能辨认暴击、闪避和格挡',()=>{
  for(const [event,label] of [[strike('crit',17,18),'暴击 −8'],[strike('miss',17,18,{n:0,text:'闪'}),'闪避'],
    [strike('hit',17,18,{n:0,blocked:8,text:'挡'}),'格挡']]){
    const fight={units,fx:[event],turns:[[1,'attack',2]],beat:1}
    const tags=(t,detail='focus')=>{
      const results=[]
      const c=new Proxy({fillText:text=>results.push(text)},{get:(o,k)=>o[k]??(()=>{})})
      drawBeat(c,effectPlan(fight,detail),points,t)
      return results
    }
    assert.deepEqual(tags(.5),[])
    assert.deepEqual(tags(.74),[label])
    assert.deepEqual(tags(.81,'quiet'),[label])
  }
})

import {vitalTracks} from '../flat.mjs'

test('2D 血条按实际掉血和回血反推，连击、护盾、复活都不提前结算',()=>{
  const f={units:[units[0],{...units[1],hp:13,max:40},{...units[2],hp:0,max:40}],
    fx:[strike('hit',17,18,{n:10,blocked:5}),strike('heal',18,18,{source:2,n:3}),
        strike('crit',17,18,{n:20}),strike('revive',18,18,{source:2,n:13}),
        strike('hit',17,19,{target:3,n:11}),strike('out',17,19,{target:3,n:0})]}
  const paths=attackPaths(f)
  const tracks=vitalTracks(f,paths)
  const hp=(uid,t)=>tracks.find(tr=>tr.unit.uid===uid).value(t)
  assert.equal(hp(2,0),27)
  assert.equal(hp(2,paths[0].end),17)
  assert.equal(hp(2,paths[1].end-.001),20)
  assert.equal(hp(2,1),13)
  assert.equal(hp(3,paths[2].end-.001),11)
  assert.equal(hp(3,paths[2].end),0)
  assert.deepEqual(vitalTracks(f,[]),[])
})

test('多人集火时，后一个攻击者的致命一击必须落在前一个攻击者的弹射之后',()=>{
  const f={units:[...units,{uid:4,id:12,side:0,pos:20}],fx:[
    strike('hit',17,18),strike('ball',18,19,{target:3}),strike('hit',20,18,{source:4}),
    strike('hit',17,18),strike('crit',20,18,{source:4})]}
  const paths=attackPaths(f)
  for(let i=1;i<paths.length;i++)assert.ok(paths[i].end>paths[i-1].end)
  assert.ok(paths.at(-1).end<=.81)
})

test('开拍甩片双向出手，命中才碎散，闪避和结束不残留',()=>{
  for(const [from,to] of [[17,19],[19,17]]){
    const film=(t,kind='hit')=>frame([{weapon:weapons[32],from,to,start:0,end:.7,finish:1,kind}],t)
      .filter(([op])=>op==='fillRect')
    assert.deepEqual(film(.2),[])
    assert.ok(film(.29).length>10)
    const hit=film(.74)
    assert.ok(hit.length>0)
    assert.deepEqual(film(.74,'miss'),[])
    assert.deepEqual(film(1),[])
    assert.deepEqual(film(.74),hit)
  }
})

test('杂波插播左右抖两次，屏幕雪花在发射后消失，命中干扰可重绘',()=>{
  const signs=[]
  for(let i=1;i<38;i++){
    const dir=Math.sign(gesture('antenna',i/100,0)[2])
    if(dir&&dir!==signs.at(-1))signs.push(dir)
  }
  assert.deepEqual(signs,[1,-1,1,-1])
  const path={weapon:weapons[28],from:17,to:19,start:0,end:.7,finish:1,kind:'hit'}
  const bars=(t,kind='hit')=>frame([{...path,kind}],t).filter(([k])=>k==='fillRect')
  assert.ok(bars(.14).length>30)
  const hit=bars(.76)
  assert.ok(hit.length>0)
  assert.deepEqual(bars(.76,'miss'),[])
  assert.deepEqual(bars(1),[])
  assert.deepEqual(bars(.76),hit)
})

test('信号丢失的平面试招按日志标记目标，未命中者不显示雪花提示',()=>{
  const {after}=ramSample(28)
  const plan=effectPlan(after.fight,'full')
  const targets=after.fight.fx.filter(e=>e.type==='bolt').map(e=>points[e.to].x)
  function labels(t){
    const seen=[]
    const c=new Proxy({globalAlpha:1,fillText(text,x){if(text==='无信号')seen.push(x)}},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return seen
  }
  assert.deepEqual(labels(.61),[])
  assert.deepEqual(labels(.72),targets)
  assert.deepEqual(labels(1),[])
  assert.deepEqual(labels(.72),targets)
})

test('原地爆气平面气浪只在爆开后出现，保留两次命中和一次撞阻，回拖清空',()=>{
  const plan=effectPlan(ramSample(27,'skill').after.fight,'full')
  assert.deepEqual(plan.main.airHits.map(h=>h.crash),[false,true,false])
  const rings=t=>{
    const arcs=[]
    const c=new Proxy({arc:(...args)=>arcs.push(args)},{get:(o,k)=>o[k]??(()=>{})})
    drawBeat(c,plan,points,t)
    return arcs.filter(a=>a[2]>.5)
  }
  assert.equal(rings(.4).length,0)
  const wave=rings(.65)
  assert.ok(wave.length>=4)
  assert.equal(rings(1).length,0)
  assert.deepEqual(rings(.65),wave)
})
test('粒粒开花平面命中散花，闪避无花，反向及纵向重绘一致',()=>{
  for(const [from,to] of [[17,19],[19,17],[17,25]]){
    const path={weapon:weapons[36],from,to,start:0,end:.7,finish:1}
    const draw=(t,kind='hit')=>frame([{...path,kind}],t)
    const flight=draw(.46)
    assert.ok(flight.some(([op])=>op==='bezierCurveTo'))
    assert.ok(draw(.8).length>draw(.8,'miss').length)
    assert.deepEqual(draw(.46),flight)
    assert.deepEqual(draw(.999),draw(.999,'miss'))
  }
})
