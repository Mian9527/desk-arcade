'use strict';
(()=>{
 const css=document.createElement('link');css.rel='stylesheet';css.href='style.css';document.head.append(css);
 const rules=document.querySelector('header #rules');
 if(rules){
  rules.classList.add('arcadeGuideTrigger');
  rules.title='玩法规则';rules.setAttribute('aria-label','玩法');
  rules.setAttribute('aria-haspopup','dialog');rules.setAttribute('aria-controls','guide');
  rules.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><use href="/guide-help.svg#help"/></svg><span>玩法</span>';
 }
 const sound=document.createElement('button');
 sound.type='button';sound.id='sound';rules?.after(sound);
 const beep=bindPuzzleSound(sound,'rummikub');
 const learn=document.createElement('a');
 learn.id='learnStar';learn.href='./?solo=1&tutorial=1';learn.textContent='新手教学 · 4 关';
 document.querySelector('#entry a.gold')?.after(learn);
 let draft,history=[],key;
 window.ArcadeRender=({$,room,g,can,submit,name})=>{
  const me=room.me;
  const state={...g,hands:Array.from({length:room.count},(_,i)=>i===me?g.tiles:[]),pool:Array(g.remaining)};
  if(key!==room.code+'-'+g.step+'-'+me||g.phase==='end'){draft=null;history=[];key=room.code+'-'+g.step+'-'+me}
  $('field').hidden=false;
  $('prompt').textContent=room.ready?'摆好后在牌架上方提交。':'等待重连';
  starDesk($('field'),state,me,can&&room.ready,a=>{submit('answer',{data:a});beep()},(groups,label)=>{
   if(label==='撤销一步')history.pop();else history.push(draft??state.groups);
   draft=groups;
  },draft,history,g.finish||(!room.ready?'等待重连':'轮到 '+name(g.turn)),g.freshTile);
 };
 window.ArcadeRender.stop=()=>{key=null};
})();
