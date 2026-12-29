import * as THREE from './three.js'
import {buildMatch} from './match.mjs'
import {saveTape,readTape} from './tape.mjs'
import {createTimeline} from './timeline.mjs'
import {createStage} from './stage.mjs'
import {createActors} from './actors.mjs'
import {createChoreo} from './choreo.mjs'
import {createVfx,createHud} from './basic.mjs'

const seeds=[23,5,37]
const params=new URLSearchParams(location.search)
const suffix=params.has('sandbox')?'-test-'+params.get('sandbox').replace(/[^\w-]/g,'').slice(0,48):''
const namespace='court-debut-demo-v1'+suffix
const canvas=document.querySelector('#court')
const curtain=document.querySelector('#curtain')
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const point=p=>new THREE.Vector3(p%8-3.5,0,Math.floor(p/8)-2.5)

function explain(text){
  curtain.hidden=false
  curtain.querySelector('b').textContent=text
}

function recording(seed){
  const key=namespace+'/'+seed
  let raw
  try{raw=localStorage.getItem(key)}catch{}
  if(raw){
    try{
      const m=readTape(raw)
      if(m.seed===seed)return m
    }catch(e){console.warn(e.message)}
  }
  const fresh=buildMatch(seed)
  try{localStorage.setItem(key,saveTape(fresh))}
  catch{console.warn('本机暂时无法保存，仍可重看这场比赛')}
  return fresh
}

function boot(){
  const root=document.querySelector('#hud')
  const models=new Map()
  let index=0,match=recording(seeds[index])
  let clock,fx,choreo,hud
  let frame=0,then=0,intro=0
  function redraw(){
    if(!frame&&!document.hidden)frame=requestAnimationFrame(draw)
  }
  const stage=createStage(canvas,match.spots,redraw)
  const {scene,camera,lens}=stage
  const actors=createActors(THREE)
  const options={scene,camera,models,point}
  function load(){
    choreo?.dispose()
    fx?.dispose()
    for(const model of models.values())scene.remove(model)
    models.clear()
    for(const u of match.frames.at(-1).after.units){
      const model=actors.make(u.id,u.side,{seed:u.uid*1.013})
      model.visible=false
      model.userData.neck=model.getObjectByName('neck')
      model.userData.radius=u.id===10?.64:1.06
      model.userData.offset=u.id===10?.33:[1,39,41].includes(u.id)?.64:.5
      models.set(u.uid,model)
      scene.add(model)
    }
    choreo=createChoreo(THREE,options)
    fx=createVfx(THREE,options)
    clock=createTimeline(match)
    intro=1.2
    then=0
    redraw()
  }
  function draw(now){
    frame=0
    if(document.hidden)return
    const elapsed=then?Math.max(0,Math.min((now-then)*.001,.1)):0
    then=now
    const dt=intro>0?0:clock.advance(elapsed)
    intro=Math.max(0,intro-elapsed)
    const ctx=clock.read()
    ctx.dt=dt
    ctx.reduced=reduced.matches
    ctx.camera=camera
    ctx.project=uid=>stage.head(models.get(uid))
    ctx.projectPoint=stage.project
    choreo.update(ctx)
    scene.updateMatrixWorld()
    fx.update(ctx)
    stage.draw(ctx,models)
    hud.update(ctx)
    curtain.hidden=true
    if(ctx.playing)redraw()
    else then=0
  }
  function act(fn){
    return (...args)=>{
      intro=0
      fn(...args)
      redraw()
    }
  }
  const controls={
    toggle:act(()=>clock.toggle()),
    speed:act(n=>clock.rate(n)),
    step:act(()=>clock.step()),
    restart:act(()=>{clock.restart();intro=.72;then=0}),
    next:act(()=>{
      const rate=clock.read().speed
      index=(index+1)%seeds.length
      match=recording(seeds[index])
      load()
      clock.rate(rate)
    }),
    rotate:lens.rotate,
    reset:lens.reset
  }
  load()
  hud=createHud({root,controls})
  document.addEventListener('visibilitychange',()=>{
    then=0
    if(document.hidden){cancelAnimationFrame(frame);frame=0}
    else redraw()
  })
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault()
    cancelAnimationFrame(frame)
    frame=0
    explain('球场灯光正在恢复')
  })
  canvas.addEventListener('webglcontextrestored',()=>{then=0;stage.resize()})
}

try{boot()}catch(error){
  console.error(error)
  explain('球场未能加载，请刷新页面并确认已开启硬件加速')
}
