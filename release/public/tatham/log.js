/* Complete local action records for the MIT-licensed Tatham adapters. */
(function(root,factory){'use strict';const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.TathamLog=api;})(globalThis,()=>{
 'use strict';
 const games=['bridges','net','lightup','loopy','galaxies'],MAX_BYTES=8*1024*1024;
 const fail=m=>{throw Error(m)};
 // An accidental corruption checksum, not an authentication mechanism.
 const checksum=value=>{let n=2166136261;for(const c of JSON.stringify(value)){n^=c.charCodeAt(0);n=Math.imul(n,16777619)}return(n>>>0).toString(16)};
 // Only cache checksums of immutable, locally created records with scalar fields.
 // Parsed imports and old saves are always verified before use.
 const verified=new WeakSet();
 function seal(v){
  const row={...v,check:checksum(v)};
  if(!v.action||Object.values(v.action).every(value=>typeof value!=='object')){
   if(v.action)row.action=Object.freeze({...v.action});
   verified.add(Object.freeze(row));
  }
  return row;
 }
 const body=v=>{const {check,...data}=v;return data};
 const result=(status,assisted)=>status===1?(assisted?'assisted':'won'):'playing';
 function create(game,save,{matchId,level,engine,now=Date.now()}={}){
  const meta={schema:1,game,matchId,level,engine,started:now};
  const log={...meta,initial:seal({...meta,save,status:0,result:'playing',elapsed:0}),events:[],length:0,tail:null};
  validate(log);return log;
 }
 function validate(log,{game,engine}={},encoded){
  if(!log||log.schema!==1)fail('不支持的记录版本');
  if(!games.includes(log.game)||(game&&game!==log.game))fail('游戏记录不匹配');
  if(typeof log.engine!=='string'||!log.engine||(engine&&engine!==log.engine))fail('引擎版本不匹配，不能还原');
  if(typeof log.matchId!=='string'||!/^[a-zA-Z0-9-]{1,100}$/.test(log.matchId))fail('无效局号');
  if(!['easy','normal','hard'].includes(log.level)||!Number.isFinite(log.started)||!Array.isArray(log.events)||log.events.length>50000)fail('记录格式错误');
  let previous=log.initial;
  const meta={schema:log.schema,game:log.game,matchId:log.matchId,level:log.level,engine:log.engine,started:log.started};
  if(!previous||Object.keys(meta).some(k=>previous[k]!==meta[k])||previous.elapsed!==0||previous.status!==0||previous.result!=='playing')fail('初始局面损坏');
  function state(s){if(typeof s.save!=='string'||!s.save||s.save.length>MAX_BYTES||(!verified.has(s)&&s.check!==checksum(body(s))))fail('记录校验失败');}
  state(previous);
  for(let i=0;i<log.events.length;i++){
   const e=log.events[i];
   if(!e||e.seq!==i+1||e.prev!==previous.check||!e.action||typeof e.action.type!=='string'||!Number.isFinite(e.elapsed)||e.elapsed<previous.elapsed||![0,1].includes(e.status)||!['playing','won','assisted','abandoned'].includes(e.result)||previous.result!=='playing')fail('步骤缺失、乱序或结束状态错误');
   if(e.result!==result(e.status,e.action.type==='solve')&&e.result!=='abandoned')fail('结算状态错误');
   if(e.result==='abandoned'&&(e.action.type!=='abandon'||e.status!==0))fail('中止记录错误');
   state(e);previous=e;
  }
  if(log.length!==log.events.length||log.tail!==(log.events.at(-1)?.check??null))fail('步骤不完整');
  if((encoded??JSON.stringify(log)).length>MAX_BYTES)fail('记录过大，无法继续保存本局');
  return log;
 }
 function append(log,action,save,status=0,now=Date.now()){
  const previous=log.events.at(-1)||log.initial;
  if(previous.result!=='playing')fail('本局已经结束');
  if(save===previous.save&&action.type!=='abandon')return log;
  const event=seal({seq:log.events.length+1,prev:previous.check,action,save,status,elapsed:Math.max(previous.elapsed,now-log.started),result:action.type==='abandon'?'abandoned':result(status,action.type==='solve')});
  const next={...log,events:[...log.events,event],length:event.seq,tail:event.check};validate(next);return next;
 }
 function at(log,step){if(!Number.isInteger(step)||step<0||step>log.events.length)fail('无效步骤');return step===0?log.initial:log.events[step-1]}
 function key(game,id){return'arcade.tatham.'+game+'.round.'+id}
 function persist(storage,log){const text=JSON.stringify(log);validate(log,{},text);try{storage.setItem(key(log.game,log.matchId),text);storage.setItem('arcade.tatham.'+log.game+'.current',log.matchId)}catch{fail('本机存档失败，已暂停操作。请释放存储空间后重试。')}}
 function parse(text,options){if(typeof text!=='string'||text.length>MAX_BYTES)fail('记录文件过大');let log;try{log=JSON.parse(text)}catch{fail('记录文件无法读取')}return validate(log,options)}
 function read(storage,game,id,options={}){return parse(storage.getItem(key(game,id)),{...options,game})}
 return{create,append,validate,at,key,persist,parse,read,MAX_BYTES};
});
