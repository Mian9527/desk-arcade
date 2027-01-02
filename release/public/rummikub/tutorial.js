'use strict';
const StarLesson=(()=>{
 const R=typeof module==='object'?require('./engine.js'):window.Rummikub;
 const tasks=[
  ['顺子开门','选红色 10、11、12，点「新建牌组」，再点「完成出牌」。33 点达到首次出牌的 30 点要求。',[18,20,22]],
  ['搭一座星桥','选蓝色 3、5、7，新建牌组并完成出牌。星桥每张相差 2，不能用百搭。',[30,34,38]],
  ['同数异色','选红、蓝、橙三张 8，新建牌组并完成出牌。同组不能重复颜色。',[14,40,66]],
  ['接牌收官','选红色 13，点红色顺子下的「放入选牌」，再完成出牌。开门后可以接到公共牌组。',[24]]
 ];
 const key='arcade.lesson.rummikub.v1.';
 function start(id){return {id,mode:'tutorial',version:R.VERSION,schema:1,seat:0,at:Date.now(),count:0,events:[]};}
 function restore(log,index=log.count){
  const check=b=>{if(!b)throw Error('教学记录有缺失或版本不匹配');};
  check(log.mode==='tutorial'&&log.version===R.VERSION&&log.schema===1&&log.seat===0&&log.id&&Number.isSafeInteger(log.at)&&Array.isArray(log.events)&&log.events.length===log.count&&Number.isInteger(index)&&index>=0&&index<=log.count);
  let step=0,draft=[],groups=[],hand=tasks.flatMap(t=>t[2]),time=log.at;
  const state=()=>({hands:[hand],groups,opened:[step>0],pool:[],turn:0,phase:step===4?'end':'play'});
  for(let i=0;i<index;i++){
   const e=log.events[i],g=e.groups;
   check(step<4&&e.seq===i+1&&Number.isSafeInteger(e.at)&&e.at>=time&&typeof e.commit==='boolean'&&Array.isArray(g)&&g.every(a=>Array.isArray(a)&&a.length));
   time=e.at;
   const flat=g.flat(),old=groups.flat();
   check(flat.length===new Set(flat).size&&flat.every(n=>hand.includes(n)||old.includes(n))&&old.every(n=>flat.includes(n)));
   draft=g;
   if(e.commit){
    const move=R.checkPlay(state(),g),target=tasks[step][2];
    if(move.added.length!==target.length||!target.every(n=>move.added.includes(n))||
      !move.groups.some(a=>a.length===(step===3?4:3)&&target.every(n=>a.includes(n))&&(step!==3||a.includes(18))))throw Error(tasks[step][1]);
    hand=hand.filter(n=>!target.includes(n));groups=draft=move.groups;step++;
   }
  }
  return {step,draft,state:state()};
 }
 function add(log,groups,commit){
  const next={...log,count:log.count+1,events:[...log.events,{seq:log.count+1,at:Math.max(Date.now(),log.events.at(-1)?.at??log.at),commit,groups:R.copy(groups)}]};
  restore(next);return next;
 }
 return {key,start,restore,add,tasks};
})();
if(typeof module==='object')module.exports=StarLesson;
else (()=>{
 const T=StarLesson,$=id=>document.getElementById(id),root=$('lessonDesk'),current=T.key+'current';
 let log;
 function warn(e){$('lessonNotice').textContent=e.message;}
 function save(next){
  try{localStorage.setItem(T.key+next.id,JSON.stringify(next));localStorage.setItem(current,next.id);log=next;return true;}
  catch{warn(Error('教学进度保存失败，请检查本机存储空间。'));return false;}
 }
 function record(g,commit){
  try{if(!save(T.add(log,g,commit)))return false;$('lessonNotice').textContent='';if(commit)render();return true;}
  catch(e){warn(e);return false;}
 }
 function render(index=log.count){
  const {step,draft,state}=T.restore(log,index),task=T.tasks[step],live=index===log.count&&!!task;
  $('lessonStep').max=log.count;$('lessonStep').value=index;
  $('lessonCount').textContent='回看 '+index+' / '+log.count;
  $('lessonTitle').textContent=task?'第 '+(step+1)+' / 4 关 · '+task[0]:'教学完成 · 手牌已出完';
  $('lessonHint').textContent=task?task[1]:'四关全部通过。正式对局每人起手 14 张，先出完手牌获胜。';
  $('lessonLive').hidden=index===log.count;
  $('lessonAgain').hidden=!!task;$('lessonStart').hidden=!!task;
  root.hints=live?task[2]:[];
  starDesk(root,state,0,live,a=>record(a.groups,true),g=>record(g,false),draft,[],live?'':task?'正在回看教学步骤':'恭喜通关');

 }
 function fresh(){if(save(T.start(Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'))))render();}
 $('tutorial').onclick=()=>{
  $('home').hidden=true;$('lesson').hidden=false;document.querySelector('.hallReturn').hidden=true;
  $('lessonNotice').textContent='';
  try{
   const id=localStorage.getItem(current);
   if(!id)return fresh();
   log=JSON.parse(localStorage.getItem(T.key+id));if(log?.id!==id)throw Error('教学记录无法读取');
   render();
  }catch(e){root.replaceChildren();warn(e);$('lessonAgain').hidden=false;}
 };
 let direct=new URLSearchParams(location.search).get('tutorial')==='1';
 $('lessonExit').onclick=()=>{if(direct){location.href='./';return;}$('lesson').hidden=true;$('home').hidden=false;document.querySelector('.hallReturn').hidden=false;$('tutorial').focus();};
 $('lessonStep').oninput=e=>{if(log){$('lessonNotice').textContent='';render(+e.target.value);}};
 $('lessonLive').onclick=()=>render();
 $('lessonAgain').onclick=()=>{$('lessonNotice').textContent='';fresh();};
 $('lessonStart').onclick=()=>{if(direct){direct=false;history.replaceState(null,'','./?solo=1');$('lesson').hidden=true;}else $('lessonExit').click();$('start').click();};
 if(direct)$('tutorial').click();
})();
