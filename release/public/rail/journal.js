'use strict'
globalThis.RailLog=(()=>{
 const version=2
 const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
 // Non-cryptographic checksum detects accidental edits and incomplete writes.
 function seal(log){let n=2166136261;const {stamp,updated,...body}=log
  for(const c of canonical(body)){n=Math.imul(n^c.charCodeAt(0),16777619)}
  return (n>>>0).toString(16)
 }
 const same=(a,b)=>canonical(a)===canonical(b)
 const vector=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite)
 function stateOK(s){
  check(s&&['bid','trade','build','report','final'].includes(s.phase))
  if(s.phase==='final'){check(vector(s.end,4));return}
  check(Number.isInteger(s.t)&&s.t>=0&&s.t<8&&s.key===[s.t,s.phase,s.player].join('-'))
  for(const k of ['cash','bank','m','fast','boss','last','prev','scores','book','sold','values','floor'])check(vector(s[k],4))
  check(vector(s.stock,12)&&s.h?.length===4&&s.h.every(r=>vector(r,4)))
  for(const k of ['seating','live','future','city','costs','gated','deals'])check(Array.isArray(s[k]))
  check(s.phase==='bid'?s.bids===null:Array.isArray(s.bids)&&s.bids.length===4)
  if(s.phase==='report'){
   for(const k of ['routes','marketOrders','quotes','buildOrder'])check(Array.isArray(s[k]))
   for(const k of ['charges','newCost','made','plans','dividend'])check(vector(s[k],4))
  }
 }

 const check=ok=>{if(!ok)throw Error('记录不完整或版本不兼容，无法还原')}
 // Snapshot after each confirmed action. Completed reports are stored only once.
 function snapshot(s){
  const {history,...frame}=s
  return JSON.parse(JSON.stringify(frame))
 }
 function start(seed,people,mode){
  const first=Rail.run(seed,people,{})
  const log={game:'rail',version,id:Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16).padStart(8,'0')).join(''),
   created:Date.now(),seed,rng:'wave-v7',people,network:mode==='联机',mode:mode==='联机'?'联机':people===1?'人机':'同屏',
   seats:[0,1,2,3].map(i=>i<people?'玩家':'电脑'),initial:snapshot(first),steps:[],last:0,status:'可续局'}
  log.stamp=seal(log);return log
 }
 // One deterministic scenario, using the same auctions, trade matching and routes as normal play.
 const lessonInputs=[{0:3},4,{c:1,p:15},{0:9},true,{c:1,p:23},{1:13},1,{}, {sell:{c:0,p:5}},{1:11},true]
 function lesson(){const a={...start(310,1),mode:'教学',lesson:true};a.stamp=seal(a);return a}
 function matches(step,input){
  const target=lessonInputs[step]
  if(target===input)return true
  if(!input||typeof input!=='object'||!target||typeof target!=='object')return false
  return Object.keys(target).length===Object.keys(input).length&&Object.keys(target).every(k=>JSON.stringify(input[k])===JSON.stringify(target[k]))
 }
 function frames(log){
  check(log&&log.stamp===seal(log))
  check(/^[0-9a-f]{32}$/.test(log.id)&&Number.isInteger(log.seed)&&log.seed>0&&log.seed<1e9&&Number.isFinite(log.created))
  check(same(log.seats,[0,1,2,3].map(i=>i<log.people?'玩家':'电脑')))
  check(log.mode===(log.lesson?'教学':log.network?'联机':log.people===1?'人机':'同屏'))
  check(log.game==='rail'&&log.version===version&&log.rng==='wave-v7'&&log.initial?.t===0&&log.initial.phase==='build')
  check(Array.isArray(log.steps)&&log.steps.length===log.last&&log.people>=1&&log.people<=4)
  const list=[],history=[]
  function add(frame){
   stateOK(frame)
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
  if(log.result){
   check(log.status==='已完成'&&same(log.result.scores,end.end))
   check(log.result.reason===(log.lesson?'教学完成':'八轮结束'))
   check(same(log.result.winners,log.lesson?[]:end.end.flatMap((v,i)=>Math.max(...end.end)-v<1e-7?[i]:[])))
  }else check(log.status==='可续局')
  return list
 }
 function read(log){
  return {state:frames(log).at(-1),moves:Object.fromEntries(log.steps.map(e=>[e.key,e.action]))}
 }
 function act(log,action){
  const {state:s,moves}=read(log)
  check(s.phase!=='final'&&action!=null)
  if(log.lesson)check(matches(log.last,action))
  // A continuation must reproduce the saved boundary and completed adjudications.
  // Read-only replay above always consumes recorded frames without running AI.
  check(same(snapshot(Rail.run(log.seed,log.people,moves)),snapshot(s)))
  check(same(Rail.run(log.seed,log.people,moves).history,s.history))

  const after=log.lesson&&log.last===lessonInputs.length-1
   ?{phase:'final',end:s.scores}
   :snapshot(Rail.run(log.seed,log.people,{...moves,[s.key]:action}))
  stateOK(after)
  log.steps.push({seq:++log.last,key:s.key,actor:s.player,round:s.t+1,phase:s.phase,action:structuredClone(action),after})
  if(after.phase==='final'){
   log.status='已完成'
   log.result={scores:after.end,winners:log.lesson?[]:after.end.flatMap((v,i)=>Math.max(...after.end)-v<1e-7?[i]:[]),reason:log.lesson?'教学完成':'八轮结束'}
  }
  log.stamp=seal(log)
 }
 function migrate(old){
  if(old?.version===version){read(old);return old}
  check(old?.version===1&&old.game==='rail'&&old.rng==='wave-v7')
  check(Number.isInteger(old.people)&&old.people>=1&&old.people<=4&&Number.isInteger(old.seed))
  const fresh=old.lesson?lesson():start(old.seed,old.people)
  check(same(old.initial,fresh.initial)&&same(old.seats,fresh.seats)&&old.mode===fresh.mode)
  check(old.steps?.length===old.last)
  for(const e of old.steps){
   const state=read(fresh).state
   check(e.key===state.key&&e.seq===fresh.last+1&&e.actor===state.player&&e.phase===state.phase&&e.round===state.t+1)
   act(fresh,e.action);check(same(e.after,fresh.steps.at(-1).after))
  }
  check(same(old.result,fresh.result)&&old.status===fresh.status&&/^[0-9a-f]{32}$/.test(old.id)&&Number.isFinite(old.created))
  fresh.id=old.id;fresh.created=old.created
  if(Number.isFinite(old.updated))fresh.updated=old.updated
  fresh.stamp=seal(fresh);return fresh
 }
 return {start,frames,act,read,lesson,matches,migrate}
})()
