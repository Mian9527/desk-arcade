import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from '../../../release/public/office/three.js'
import {start,step} from '../rules.mjs'
import {sample} from '../showcase.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createStage} from '../live/stage.mjs'
import {createLiveHUD} from '../live/hud.mjs'

// 用正式摄影机和武器位置，记录玩家看到的色条、字幕和角标。
function monitor(t){
  class Display{
    constructor({canvas}){this.domElement=canvas}
    setDrawingBufferSize(w,h,r){
      this.domElement.width=Math.floor(w*r)
      this.domElement.height=Math.floor(h*r)
    }
    render(){}
    dispose(){}
  }
  const print={width:48,height:64,data:new Uint8Array(48*64*4).fill(255)}
  const arena=createStage({...T,WebGLRenderer:Display},{canvas:{},venue:new T.Group(),load:async()=>print})
  const rects=[],labels=[]
  let viewWidth
  const painter=new Proxy({
    createRadialGradient(...geometry){return this.createLinearGradient('radial',...geometry)},
    createLinearGradient(...geometry){return {stops:[geometry],addColorStop(...args){this.stops.push(args)}}},
    clearRect(){rects.length=labels.length=0},
    setTransform(k){this.zoom=k*viewWidth/canvas.width},
    fillRect(x,y,w,h){rects.push({x,y,w,h,color:this.fillStyle?.stops??this.fillStyle,zoom:this.zoom})},
    fillText(text,x,y){labels.push({text,x,y,zoom:this.zoom})}
  },{get:(target,prop)=>target[prop]??(()=>{})})
  const canvas={getContext:()=>painter}
  const hud=createLiveHUD({canvas,arena})
  t.after(()=>{hud.dispose();arena.dispose()})
  const draw=(ctx,width=1380,height=860,prop=null)=>{
    viewWidth=width
    arena.resize(width,height)
    arena.draw(ctx,{})
    if(prop){
      prop.visible=true
      arena.weapons.push(prop)
    }
    hud.update(ctx,{width,height})
    const health=rects.filter(r=>r.y>60&&['#56eeff','#ff896b'].includes(r.color))
    return {labels:[...labels],rects:[...rects],health}
  }
  return {arena,canvas,draw}
}

function scrimmage(beat){
  let s=start('hud-crowd',4039655719,'studio')
  for(const [action,value] of [['pick',0],['eight','球场'],['switchMove',[18,26]],
    ['setBoss',12],['move',[18,11]],['fight']])s=step(s,action,value)
  for(let i=1;i<beat;i++)s=step(s,'tick')
  return createLiveScore(s,step(s,'tick'))
}

test('八人对读谱人普攻交错时，血条绕开读谱人的谱本与握柄，中线密排也能读血量',async t=>{
  const {arena,draw}=monitor(t),score=scrimmage(1)
  await arena.prepare(score)
  const ctx=score.at(.407)
  const {health}=draw(ctx)
  const boss=arena.models.get(-99)
  const book=arena.project(boss.localToWorld(new T.Vector3(0,.43,-.07)))
  for(const {x,y,w,h,zoom} of health){
    assert.ok(Math.abs((x+w/2)*zoom-book.x)>w*zoom/2+18||
      Math.abs((y+h/2)*zoom-book.y)>h*zoom/2+7,'血条挡住读谱人手中谱本')
  }
  assert.ok(health.length>=15,'17 个在场单位仅画出 '+health.length+' 根血条')
  assert.deepEqual(draw(score.at(.407)).health,health)
})

test('护盾在生命槽之上有独立刻度，能量在下方，极简回看不盖住伤害后的剩余血量',async t=>{
  const {arena,draw}=monitor(t)
  const {after}=sample(9)
  const score=createLiveScore(null,after)
  await arena.prepare(score)
  const {health,rects}=draw(score.at(0,true))
  const shields=rects.filter(r=>r.color==='#c396ff')
  assert.ok(shields.length)
  for(const shield of shields){
    const hp=health.find(r=>r.x===shield.x&&Math.abs(shield.y-r.y)<7)
    assert.ok(hp)
    assert.ok(shield.y+shield.h<=hp.y,'护盾压住了体力')
    const mp=rects.find(r=>r.x===hp.x&&r.y>hp.y&&r.y-hp.y<9&&['#ffdd67','#fff9ee'].includes(r.color))
    assert.ok(mp&&mp.y>=hp.y+hp.h)
  }
})

test('鸡群挤在同列也能识别所有存活的读谱目标，退到点名前没有残留标记',async t=>{
  const {arena,draw}=monitor(t)
  let before=step(start('hud-lock',1,'studio'),'pick',8)
  for(const [a,v] of [['band',2],['setBoss',12],['fight'],['tick'],['tick']])before=step(before,a,v)
  const after=step(before,'tick')
  const score=createLiveScore(before,after)
  await arena.prepare(score)
  const cast=score.events.find(e=>e.scoreCall==='warning')
  const locks=ctx=>draw(ctx).labels.filter(l=>l.text==='锁')
  const end=score.at(score.duration)
  const visible=after.fight.scoreCall.targets.filter(id=>end.units.get(id).hp>0)
  assert.equal(visible.length,7)
  assert.equal(locks(end).length,visible.length)
  assert.equal(locks(score.at(cast.time-.001)).length,0)
  assert.deepEqual(locks(score.at(score.duration,true)),locks(end))
})

test('普通屏按实战画布余量细绘字幕，持续慢帧撤采样后不再多画，放大不突破预算',async t=>{
  const {arena,canvas,draw}=monitor(t),score=scrimmage(3)
  await arena.prepare(score)
  const frame=score.at(.410)
  const {labels}=draw(frame)
  assert.ok(labels.some(l=>l.text==='两年半降临'))
  assert.ok(labels.some(l=>l.text.includes('篮球风暴')))
  assert.ok(canvas.width>1380&&canvas.width<=arena.renderer.domElement.width)
  for(let i=0;i<20;i++)arena.frameInterval(50)
  draw(frame)
  assert.equal(canvas.width,1380)
  assert.equal(canvas.height,860)
  draw(frame,3840,2160)
  assert.ok(canvas.width*canvas.height<=3700000)
})

test('满能量除金色外也用更粗的能量条提示，起跳到出手后只看当时蓄能',async t=>{
  const {arena,draw}=monitor(t),score=scrimmage(3)
  await arena.prepare(score)
  const cast=score.beats[0].actions.find(a=>a.type==='cast')
  const before=score.at(cast.release-.001),after=score.at(cast.release+.001)
  // 其他人的普攻会同时充能。仅改变施法者的能量作对照，定位他在两帧各自的能量条。
  function casterBar(ctx,rects){
    const units=new Map(ctx.units)
    units.set(cast.uid,{...units.get(cast.uid),mp:50})
    const control=draw({...ctx,units}).rects
    const changed=rects.filter((r,i)=>r.w!==control[i].w)
    assert.equal(changed.length,1)
    return changed[0]
  }
  const {rects}=draw(before)
  const charged=rects.filter(r=>r.color==='#ffdd67'&&r.y>60)
  const charging=rects.filter(r=>r.color==='#fff9ee'&&r.y>60&&r.w>0)
  assert.ok(charged.length&&charging.length)
  assert.ok(Math.min(...charged.map(r=>r.h))>Math.max(...charging.map(r=>r.h)))
  const full=casterBar(before,rects)
  assert.ok(charged.includes(full))
  const spentRects=draw(after).rects
  const empty=casterBar(after,spentRects)
  assert.equal(empty.color,'#fff9ee')
  assert.equal(empty.w,0)
  assert.ok(empty.h<full.h)
  const spent=spentRects.filter(r=>r.color==='#ffdd67'&&r.y>60)
  assert.ok(spent.length<charged.length)
  assert.deepEqual(draw(before).rects,rects)
})

test('火花从头顶飞过不会抖动血条，真正的飞行物经过仍有避让',async t=>{
  const {arena,draw}=monitor(t),score=scrimmage(1)
  await arena.prepare(score)
  const ctx=score.at(.407)
  const initial=draw(ctx).health
  const particle=new T.Mesh(new T.SphereGeometry(.14))
  t.after(()=>{particle.geometry.dispose();particle.material.dispose()})
  const boss=arena.models.get(-99)
  particle.position.copy(boss.position)
  particle.position.y+=boss.userData.height+.14
  particle.position.z-=.17*boss.userData.height
  const observe=name=>{
    particle.name=name
    return draw(ctx,1380,860,particle).health
  }
  assert.notDeepEqual(observe('attack-shot'),initial)
  assert.deepEqual(observe('attack-spark'),initial)
})
