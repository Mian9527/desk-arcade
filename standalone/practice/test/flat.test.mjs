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
  const tilt=t=>frame([p],p.end*t).find(([op])=>op==='rotate')[1]
  assert.ok(tilt(.1)<tilt(.24)-.4&&tilt(.4)<tilt(.5)-.4)
  assert.equal(poses(.48).length,1)
  assert.equal(poses(.6,true).length,1)
  const hops=[.625,.75,.875].map(t=>poses(t)[1])
  assert.ok(hops[0][1]>hops[1][1]&&hops[1][1]>hops[2][1])
  assert.ok(hops[0][2]<hops[1][2]-8&&hops[2][2]<hops[1][2]-8)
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
