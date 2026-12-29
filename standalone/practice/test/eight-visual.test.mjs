import test from 'node:test'
import assert from 'node:assert/strict'
import {onAir} from '../commentary.mjs'
import {beatTime} from '../broadcast.mjs'
import {createLiveScore} from '../live/score.mjs'
import {createLiveHUD} from '../live/hud.mjs'
import {drawBeat} from '../bursts.mjs'
import * as T from '../../../release/public/office/three.js'
import {createEffects} from '../showcase3d/arena/effects.mjs'

const titles=['篮球风暴','连续演出','机甲继承','再孵化','断带狂暴']

test('八人招有独立播报和阅读时间，嵌在绝招中也可识别',()=>{
  for(const text of titles){
    const fight={beat:2,fx:[{type:'skill',text:'普通绝招'},{type:'eight',text}],units:[]}
    assert.ok(onAir({fight}).includes(text))
    assert.equal(beatTime(fight,4),640)
  }
})

test('三维转播只在事件到达后显示八人招，定格回看和减少动态效果保留标志',()=>{
  const labels=[]
  const c=new Proxy({clearRect(){labels.length=0},fillText(v){labels.push(v)}},{get:(o,k)=>o[k]??(()=>{})})
  const hud=createLiveHUD({canvas:{getContext:()=>c},arena:{models:new Map()}})
  const show=ctx=>{
    hud.update(ctx,{width:920,height:590})
    return labels.join(' ')
  }
  const before={phase:'battle',seq:0,rival:{},fight:{units:[{uid:1,id:0,pos:1,hp:10,side:0}],beat:1}}
  for(const text of titles){
    const fx=[{type:'eight',text,source:1,target:1,side:0,from:1,to:1,span:0}]
    const after={...before,seq:1,fight:{...before.fight,beat:2,fx,turns:[]}}
    const score=createLiveScore(before,after)
    assert.ok(!show(score.at(0)).includes(text))
    assert.ok(show(score.at(score.events[0].time)).includes(text))
    assert.ok(show(createLiveScore(null,after).at(0,true)).includes(text))
    assert.ok(!show(score.at(0)).includes(text))
  }
})

test('二维静态回看也能用轮廓区分八人招，不依赖运动轨迹',()=>{
  const paths=new Set()
  for(const title of titles){
    const points=[]
    const c=new Proxy({},{get:(o,k)=>o[k]??((...args)=>points.push([k,...args]))})
    const main={title,type:'eight',origin:0}
    drawBeat(c,{main,still:true,marks:[],labels:[],trails:[]},[{x:70,y:70,w:140,h:140}],.81)
    paths.add(JSON.stringify(points))
  }
  assert.equal(paths.size,titles.length)
})

test('三维球场逐个标记风暴命中格，减少动态和倒带到触发前均无残影',()=>{
  const scene=new T.Scene(),point=p=>new T.Vector3(p%8,0,Math.floor(p/8))
  const effects=createEffects(T,{scene,point,models:new Map()})
  const marker=scene.getObjectByName('court-impact')
  const head={type:'eight',text:'篮球风暴',span:3,to:0}
  const fx=[head,...[2,4,6].map(to=>({type:'ball',to}))]
  const action={fx}
  const events=fx.map((e,i)=>({...e,i,time:.1,action}))
  const draw=(time,reduced=false)=>effects.update({match:{live:true},actions:[],events:events.filter(e=>e.time<=time),time,reduced})
  draw(.17)
  assert.ok(marker.visible)
  const {index,attributes,drawRange}=marker.geometry
  const xs=Array.from({length:drawRange.count},(_,i)=>attributes.position.getX(index.getX(i)))
  for(const x of [2,4,6])assert.ok(xs.some(p=>Math.abs(p-x)<.25))
  draw(.17,true)
  assert.ok(!marker.visible)
  draw(.08)
  assert.ok(!marker.visible)
  effects.dispose()
})
