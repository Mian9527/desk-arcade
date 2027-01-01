'use strict'
globalThis.RailLog=(()=>{
 const version=1
 const check=ok=>{if(!ok)throw Error('记录不完整或版本不兼容，无法还原')}
 // Snapshot after each confirmed action. Completed reports are stored only once.
 function snapshot(s){
  const {history,...frame}=s
  return JSON.parse(JSON.stringify(frame))
 }
 function start(seed,people){
  const first=Rail.run(seed,people,{})
  return {game:'rail',version,id:Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),
   created:Date.now(),seed,rng:'wave-v7',people,mode:people===1?'人机':'同屏',
   seats:[0,1,2,3].map(i=>i<people?'玩家':'电脑'),initial:snapshot(first),steps:[],last:0,status:'可续局'}
 }
 // One deterministic scenario, using the same auctions, trade matching and routes as normal play.
 const lessonInputs=[{0:3},4,{c:1,p:15},{0:9},true,{c:1,p:23},{1:13},1,{}, {sell:{c:0,p:5}},{1:11},true]
 function lesson(){return {...start(310,1),mode:'教学',lesson:true}}
 function matches(step,input){
  const target=lessonInputs[step]
  if(target===input)return true
  if(!input||typeof input!=='object'||!target||typeof target!=='object')return false
  return Object.keys(target).length===Object.keys(input).length&&Object.keys(target).every(k=>JSON.stringify(input[k])===JSON.stringify(target[k]))
 }
 function frames(log){
  check(log.game==='rail'&&log.version===version&&log.rng==='wave-v7'&&log.initial?.t===0&&log.initial.phase==='build')
  check(Array.isArray(log.steps)&&log.steps.length===log.last&&log.people>=1&&log.people<=4)
  const list=[],history=[]
  function add(frame){
   check(frame&&['bid','trade','build','report','final'].includes(frame.phase))
   if(frame.phase==='report'){check(frame.t===history.length);history.push(frame)}
   if(frame.phase==='final')check(history.length===(log.lesson?4:8)&&frame.end?.length===4)
   list.push({...frame,history:history.slice()})
  }
  add(log.initial)
  for(const [i,e] of log.steps.entries()){
   const prev=list.at(-1)
   check(e.seq===i+1&&e.key===prev.key&&prev.phase!=='final'&&e.actor===prev.player&&e.action!=null&&e.phase===prev.phase&&e.round===prev.t+1)
   if(log.lesson)check(matches(i,e.action))
   add(e.after)
  }
  const end=list.at(-1)
  check((end.phase==='final')===Boolean(log.result))
  if(log.result)check(JSON.stringify(log.result.scores)===JSON.stringify(end.end))
  return list
 }
 function read(log){
  return {state:frames(log).at(-1),moves:Object.fromEntries(log.steps.map(e=>[e.key,e.action]))}
 }
 function act(log,action){
  const {state:s,moves}=read(log)
  check(s.phase!=='final'&&action!=null)
  if(log.lesson)check(matches(log.last,action))
  const after=log.lesson&&log.last===lessonInputs.length-1
   ?{phase:'final',end:s.scores}
   :snapshot(Rail.run(log.seed,log.people,{...moves,[s.key]:action}))
  log.steps.push({seq:++log.last,key:s.key,actor:s.player,round:s.t+1,phase:s.phase,action:structuredClone(action),after})
  if(after.phase==='final'){
   log.status='已完成'
   log.result={scores:after.end,winners:log.lesson?[]:after.end.flatMap((v,i)=>Math.max(...after.end)-v<1e-7?[i]:[]),reason:log.lesson?'教学完成':'八轮结束'}
  }
 }
 return {start,frames,act,read,lesson,matches}
})()
