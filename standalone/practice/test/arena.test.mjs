import {test} from 'node:test'
import assert from 'node:assert/strict'
globalThis.matchMedia=()=>({matches:false})
const {mountArena,arenaFrame}=await import('../arena.mjs')
import {start,step} from '../rules.mjs'

function scene(){
  const actions=[]
  const root=Object.assign(new EventTarget(),{ownerDocument:new EventTarget(),querySelector:()=>null,
    closest:()=>null,dataset:{}})
  const api=mountArena(root,a=>actions.push(a),()=>true)
  function click(act){
    const e=new Event('click')
    root.closest=q=>q.includes('data-act')?{dataset:{act}}:null
    root.dispatchEvent(e)
  }
  const players=[{seat:0,name:'<一>'},{seat:1,name:'二'}]
  const match={mode:'coop',seat:0,round:1,rounds:10,phase:'prepare',players,team:null}
  const state={seat:0,players,match}
  api.update(state)
  return {api,state,match,root,actions,click}
}

test('联机选队长仅提交本人动作，断线和回放只读',()=>{
  const {root,api,state,click,actions}=scene()
  assert.match(root.innerHTML,/篮球练习生/)
  assert.doesNotMatch(root.innerHTML,/<一>/)
  click('captain:0')
  api.update({...state,paused:true})
  click('captain:1')
  api.update({...state,replay:true})
  click('captain:2')
  assert.deepEqual(actions,[{type:'captain',id:0}])
  api.destroy()
})

test('合作只允许移动本人三排与候场，装备与招募按索引提交',()=>{
  const {api,state,match,click,actions,root}=scene()
  const team=match.team=step(start('a',42),'pick',0)
  team.squad[0].pos=1
  team.squad[1].pos=10
  match.players[1].squad=[{uid:11,id:7,star:1,pos:24,gear:[]}]
  api.update(state)
  assert.match(root.innerHTML,/藤歌儿/)
  click('cell:1');click('cell:24')
  assert.deepEqual(actions,[])
  api.update({...state,paused:true})
  api.update(state)
  click('cell:1');click('cell:48')
  click('part:0');click('cell:10')
  click('buy:0');click('ready')
  assert.deepEqual(actions,[{type:'move',input:[1,48]},{type:'equip',input:[0,10]},{type:'buy',input:0},{type:'ready'}])
  api.destroy()
})

import {createMatch,applyMatch,viewMatch} from '../match.mjs'

test('双人实战第三拍救场，结束后能核对名次与收官战',()=>{
  const {api,root,actions,click}=scene()
  const players=[1,2].map(seat=>({seat,name:'练习生'+seat}))
  let m=createMatch({mode:'coop',id:'net',seed:42,players})
  function paint(){
    api.update({match:viewMatch(m,1),players,seat:1})
  }
  for(const seat of [1,2]){
    m=applyMatch(m,seat,{type:'captain',id:seat-1})
    paint()
    m=applyMatch(m,seat,{type:'ready'})
  }
  paint()
  click('cue')
  assert.deepEqual(actions,[])
  for(let i=0;i<3;i++){m=applyMatch(m,0,{type:'tick'});paint()}
  click('cue');click('skip')
  assert.deepEqual(actions,[{type:'cue'},{type:'skip'}])
  m=applyMatch(m,1,actions[0])
  paint()
  for(let i=0;i<500&&m.phase!=='done';i++){
    m=applyMatch(m,0,{type:m.phase==='fight'?'tick':'timeout'})
    paint()
  }
  assert.equal(m.phase,'done')
  assert.ok(root.innerHTML.includes(m.reason))
  assert.doesNotMatch(root.innerHTML,/第 [12] 名/)
  assert.match(root.innerHTML,/共同(通过|失败)/)
  api.destroy()
})


test('八人赛中淘汰后只能观战，按最终名次排序，复盘不再提交',()=>{
  const {api,root,actions,click}=scene()
  const players=Array.from({length:8},(_,i)=>({seat:i+1,name:'选手'+(i+1)}))
  let m=createMatch({mode:'producer',id:'p',seed:584,players})
  let spectated=false
  for(let i=0;i<600&&m.phase!=='done';i++){
    m=applyMatch(m,0,{type:m.phase==='fight'?'tick':'timeout'})
    const out=m.players.find(p=>p.rank&&m.phase==='fight')
    api.update({match:viewMatch(m,out?.seat||1),players,seat:out?.seat||1})
    if(out){
      spectated=true
      click('cue');click('skip')
    }
  }
  assert.equal(spectated,true)
  assert.equal(actions.length,0)
  assert.equal(m.phase,'done')
  const ranks=Array.from(root.innerHTML.matchAll(/第 (\d+) 名/g),m=>+m[1])
  assert.equal(ranks.length,8)
  assert.deepEqual(ranks,ranks.toSorted((a,b)=>a-b))
  api.destroy()
})

test('拖放招募与队员换位可取消，装备已满时选槽换装',()=>{
  const {root,api,state,match,actions,click}=scene()
  const team=match.team=step(start('b',5),'pick',0)
  team.squad[0].pos=1
  team.squad[0].gear=[3,4]
  team.squad[1].pos=10
  api.update(state)
  const doc=root.ownerDocument
  const pointer=(type,x)=>Object.assign(new Event(type),{button:0,pointerId:1,clientX:x,clientY:120})
  function drag(act,pos,abort=false){
    root.closest=q=>q.includes('data-act')?{dataset:{act}}:null
    doc.elementFromPoint=()=>({closest:q=>q.includes('data-pos')?{dataset:{pos}}:null})
    root.dispatchEvent(pointer('pointerdown',0))
    doc.dispatchEvent(pointer('pointermove',200))
    doc.dispatchEvent(pointer(abort?'pointercancel':'pointerup',200))
  }
  drag('buy:0',9)
  drag('cell:1',10)
  drag('cell:1',9,true)
  drag('buy:0',27)
  click('part:0');click('cell:1')
  assert.match(root.innerHTML,/替换/)
  click('swapGear:1')
  assert.deepEqual(actions,[{type:'deploy',input:[0,9]},{type:'move',input:[1,10]},{type:'swapGear',input:[0,1,1]}])
  api.destroy()
})



test('选人和布阵共享准备时限，暂停冻结，回放隐藏计时',()=>{
  const {api,state,root}=scene()
  api.update({...state,remainingMs:89650})
  assert.ok(root.innerHTML.includes('90 秒'))
  state.match.team=step(start('a',43),'pick',0)
  api.update({...state,remainingMs:37550,paused:true})
  assert.ok(root.innerHTML.includes('38 秒'))
  api.update({...state,replay:true})
  assert.ok(!root.innerHTML.includes('data-countdown'))
  api.destroy()
})

test('队友选角前离席时单独展示中止战报，房主无法继续选角',()=>{
  const {api,click,root,actions}=scene()
  const players=[1,2].map(seat=>({seat,name:'队员'+seat}))
  const m=applyMatch(createMatch({mode:'coop',id:'quit',seed:1,players}),0,{type:'forfeit',seat:2})
  api.update({match:viewMatch(m,1),players:[players[0]],seat:1})
  assert.match(root.innerHTML,/合作中止/)
  assert.match(root.innerHTML,/已离席/)
  assert.doesNotMatch(root.innerHTML,/共同失败/)
  click('captain:0')
  assert.deepEqual(actions,[])
  api.destroy()
})


import {createLiveScore} from '../live/score.mjs'
import {createPlayer} from '../live/play.mjs'
import {connectLive} from '../live/connect.mjs'

test('合作多招同拍按联机剩余时间播完普攻与暴扣，聚焦和落筐声不丢，普通短拍不加速',async t=>{
  const players=[1,2].map(seat=>({seat,name:'队员'+seat}))
  let m=createMatch({id:'live',mode:'coop',players,seed:45})
  for(const {seat} of players)m=applyMatch(m,seat,{type:'captain',id:0})
  m=applyMatch(m,0,{type:'timeout'})
  const states=[arenaFrame(viewMatch(m,1))]
  for(let i=0;i<6;i++){
    m=applyMatch(m,0,{type:'tick'})
    states.push(arenaFrame(viewMatch(m,1),states.at(-1)))
  }
  let now=0,frame
  const renders=[],sounds=[]
  const env={document:Object.assign(new EventTarget(),{hidden:false,
    createElement:()=>Object.assign(new EventTarget(),{style:{},setAttribute(){},remove(){}})}),
    matchMedia:()=>Object.assign(new EventTarget(),{matches:false}),
    performance:{now:()=>now},setTimeout,clearTimeout,
    requestAnimationFrame(fn){frame=fn;return 1},cancelAnimationFrame(){frame=null},
    ResizeObserver:class{observe(){}disconnect(){}}
  }
  const arena={resize(){},prepare(){now+=85},draw(ctx,options){renders.push({ctx,speed:options.speed})},cancel(){},dispose(){}}
  const live=connectLive({
    load:async()=>({createLiveView:opts=>createPlayer(()=>arena,()=>({update(){},dispose(){}}),opts,env)}),
    sound:(...args)=>sounds.push(args),onError:assert.fail
  },env)
  t.after(()=>live.hide())
  const host={clientWidth:1200,clientHeight:810,replaceChildren(){}}
  const score=createLiveScore(states[4],states[5])
  assert.ok(score.duration/1.6>.75)
  await live.show(host,states[4],states[5],{speed:1.6,detail:'focus',beatDeadline:750})
  for(;now<724;){
    now+=16
    const run=frame
    frame=null
    run?.(now)
  }
  assert.equal(renders.at(-1).ctx.time,score.duration)
  assert.ok(renders.some(({ctx})=>!ctx.reduced&&ctx.focus?.dunk))
  const attacks=score.beats[0].actions.filter(a=>a.type==='attack')
  assert.ok(attacks.length>0)
  for(const a of attacks)assert.ok(renders.some(({ctx})=>ctx.actions.some(b=>b.type==='attack'&&b.uid===a.uid)))
  const basket=sounds.filter(([,,clip])=>clip==='basket')
  assert.equal(basket.length,1)
  const dunk=score.beats[0].actions.find(a=>a.dunk)
  assert.equal(basket[0][3],(dunk.finish-dunk.start)*1000/renders.at(-1).speed)
  await live.show(host,states[5],states[6],{speed:1.6,detail:'focus',beatDeadline:now+750})
  assert.equal(renders.at(-1).speed,1.6)
  await live.show(host,states[4],states[5],{speed:1.6,detail:'focus'})
  assert.equal(renders.at(-1).speed,1.6)
})

test('对方或队友在同拍救场，3D 演出不消耗本人次数，不因另一桌动作重播',()=>{
  for(const mode of ['coop','producer']){
    const players=[1,2,3,4].slice(0,mode==='coop'?2:4).map(seat=>({seat,name:'队员'+seat}))
    let m=createMatch({id:'live',mode,players,seed:45})
    for(const {seat} of players)m=applyMatch(m,seat,{type:'captain',id:0})
    m=applyMatch(m,0,{type:'timeout'})
    for(let i=0;i<3;i++)m=applyMatch(m,0,{type:'tick'})
    const before=arenaFrame(viewMatch(m,1))
    const partner=mode==='coop'?2:viewMatch(m,1).opponent
    m=applyMatch(m,partner,{type:'cue'})
    const view=viewMatch(m,1)
    const during=arenaFrame(view,before)
    assert.equal(view.battle.cues,1)
    assert.ok(createLiveScore(before,during).match.frames[0].actions.some(a=>a.type==='cue'))
    if(mode==='producer'){
      const other=players.find(p=>![1,partner].includes(p.seat))
      m=applyMatch(m,other.seat,{type:'cue'})
      const after=arenaFrame(viewMatch(m,1),during)
      assert.equal(createLiveScore(during,after).match.frames[0].actions.length,0)
    }
  }
})
