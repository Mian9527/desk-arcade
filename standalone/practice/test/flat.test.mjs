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

import {weapons} from '../weapons.mjs'
import {drawAttacks} from '../flat.mjs'
import {gesture,bento,accent} from '../attack-art.mjs'
const points=Array.from({length:48},(_,i)=>({x:i%8*100+50,y:Math.floor(i/8)*100+50,w:100,h:100}))
function frame(paths,t,still=false){
  const ops=[]
  const canvas=new Proxy({globalAlpha:1},{get:(o,k)=>o[k]??((...args)=>{
    assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)),String(k))
    ops.push([k,...args])
  })})
  drawAttacks(canvas,paths,points,t,still)
  return ops
}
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
  assert.deepEqual(flowers(.448),[['translate',163,237.5]])
  assert.deepEqual(flowers(.8),[['translate',450,227]])
  const petals=()=>ops(.92).filter(([k])=>k==='ellipse').length
  assert.equal(petals(),12)
  p.kind='miss'
  assert.equal(petals(),0)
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

test('太极图从前掌移向对手，阴阳两点在飞行和命中时都能看清',()=>{
  const p={weapon:weapons[12],start:0,end:.7,finish:.98,from:17,to:18}
  const positions=[.15,.47,.7].map(t=>{
    const ops=frame([p],t)
    assert.deepEqual(ops.filter(([k,x,y,r])=>k==='arc'&&r===.146).map(op=>op[2]),[-.5,.5])
    return ops.find(([k])=>k==='translate')[1]
  })
  assert.ok(positions[0]<positions[1]&&positions[1]<positions[2])
})

test('2D 武器在持握时就能靠轮廓区分，反向也可播放到收招',()=>{
  const outlines=new Set()
  for(const weapon of weapons){
    const path={weapon,start:0,end:.7,finish:.98,from:17,to:19}
    for(const reverse of [false,true]){
      if(reverse){path.from=19;path.to=17}
      for(const t of [.15,.35,.52,.7,.84]){
        const ops=frame([path],t)
        assert.ok(ops.length>3,weapon.name+' '+t)
        assert.equal(ops.filter(a=>a[0]==='save').length,ops.filter(a=>a[0]==='restore').length)
      }
    }
    const shape=frame([path],.15).filter(([k])=>['arc','ellipse','lineTo','quadraticCurveTo','fillRect'].includes(k))
    assert.ok(shape.length>1,weapon.name)
    outlines.add(JSON.stringify(shape))
  }
  assert.equal(outlines.size,weapons.length)
  assert.deepEqual(frame([],0),[])
})

import {drawBeat} from '../bursts.mjs'
import {effectPlan} from '../effects.mjs'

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
