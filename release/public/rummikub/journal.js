'use strict';
const RummikubLog=(()=>{
 const R=typeof module!=='undefined'?require('./engine.js'):window.Rummikub;
 const clone=R.copy,same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const check=(ok,msg='记录缺失、乱序或内容不一致，不能继续此局')=>{if(!ok)throw Error(msg);};
 function draftOK(s,draft){
  if(draft===null)return true;
  if(s.phase!=='play'||s.turn!==0||!Array.isArray(draft)||draft.length>106||draft.some(g=>!Array.isArray(g)||!g.length))return false;
  const all=draft.flat(),allowed=new Set([...s.groups.flat(),...s.hands[0]]);
  if(all.length>106||all.some(id=>!Number.isInteger(id)||!allowed.has(id))||new Set(all).size!==all.length||s.groups.flat().some(id=>!all.includes(id)))return false;
  if(!s.opened[0]&&s.groups.some(g=>!draft.some(h=>same([...g].sort((a,b)=>a-b),[...h].sort((a,b)=>a-b)))))return false;
  return true;
 }
 function start(s,at=Date.now()){
  return {schema:1,game:'rummikub',version:R.VERSION,id:s.id,seed:s.seed,players:s.players,seats:['human',...Array(s.players-1).fill('bot')],count:1,
   frames:[{seq:0,at,action:{type:'start'},state:clone(s),draft:null}]};
 }
 function append(log,action,state,draft=null,at=Date.now()){
  const previous=log.frames.at(-1);check(previous.state.phase==='play');
  if(action.type==='edit'){check(same(state,previous.state));check(draftOK(state,draft));}
  else {check(draft===null);check(same(R.apply(previous.state,action),state));}
  const row={seq:log.count,at:Math.max(at,previous.at),action:clone(action),state:clone(state),draft:clone(draft)};
  return {...log,count:log.count+1,frames:[...log.frames,row]};
 }
 function restore(log){
  check(log?.schema===1&&log?.version===R.VERSION&&log?.game==='rummikub','记录版本不兼容，不能继续此局');
  check(typeof log.id==='string'&&log.id.length>0&&log.id.length<=80&&Number.isInteger(log.count)&&log.count>0&&log.count<=25000&&Array.isArray(log.frames)&&log.frames.length===log.count);
  check(Number.isInteger(log.players)&&log.players>=2&&log.players<=4);
  check(Array.isArray(log.seats)&&same(log.seats,['human',...Array(log.players-1).fill('bot')]));
  let state=R.create(log.seed,{players:log.players},log.id),draft=null;const states=[];
  for(let i=0;i<log.frames.length;i++){
   const f=log.frames[i];check(f&&f.seq===i&&Number.isSafeInteger(f.at)&&f.at>=0&&(!i||f.at>=log.frames[i-1].at)&&f.action);
   if(!i)check(f.action.type==='start'&&f.draft===null);
   else if(f.action.type==='edit')check(state.phase==='play'&&draftOK(state,f.draft));
   else {check(f.draft===null);try{state=R.apply(state,f.action);}catch{throw Error('记录中的动作无效，不能继续此局');}}
   check(same(f.state,state));draft=f.draft;states.push(clone(state));
  }
  return {state:clone(state),draft:clone(draft),states,complete:state.phase==='end',lastStep:log.count-1};
 }
 const prefix='arcade.rummikub.v1.match.',current='arcade.rummikub.v1.current';
 function save(storage,log){
  // One atomic write for the record; advance runtime only after this succeeds.
  storage.setItem(prefix+log.id,JSON.stringify(log));storage.setItem(current,log.id);
 }
 function read(storage,id){const raw=storage.getItem(prefix+id);check(raw!==null);const log=JSON.parse(raw);check(log.id===id);restore(log);return log;}
 function list(storage){
  const out=[];for(let i=0;i<storage.length;i++){
   const k=storage.key(i);if(!k?.startsWith(prefix))continue;
   try{const log=JSON.parse(storage.getItem(k));const last=log.frames?.at(-1);out.push({id:k.slice(prefix.length),at:log.frames?.[0]?.at||0,complete:last?.state?.phase==='end',steps:log.count});}catch{out.push({id:k.slice(prefix.length),at:0,broken:true});}
  }return out.sort((a,b)=>b.at-a.at);
 }
 function pending(storage){
  const id=storage.getItem(current);
  const rows=list(storage).filter(x=>!x.complete&&!x.broken);
  return rows.find(x=>x.id===id)||rows[0];
 }
 // Use the recorded draw, never the rack's current presentation order.
 function freshTile(log,index){
  for(let i=index;i>0;i--){
   const before=log.frames[i-1].state,action=log.frames[i].action;
   if(before.turn!==0||action.type==='edit')continue;
   return action.type==='draw'?before.pool[0]??null:null;
  }
  return null;
 }
 return {start,append,restore,draftOK,save,read,list,pending,current,freshTile};
})();
if(typeof module!=='undefined')module.exports=RummikubLog;else window.RummikubLog=RummikubLog;
