'use strict';
(()=>{
 const $=id=>document.getElementById(id),R=window.Rummikub,J=window.RummikubLog;
 let s,log,players=2,timer;
 const beep=bindPuzzleSound($('sound'),'rummikub');
 const name=i=>i?'电脑 '+i:'你';
 function warn(e){$('error').textContent='无法保存或读取本局，请检查浏览器存储。'+e.message;ArcadeKit.toast($('error').textContent,4000);}
 function persist(next){
  try{J.save(localStorage,next);log=next;s=log.frames.at(-1).state;$('error').textContent='';return true;}
  catch(e){warn(e);return false;}
 }
 function home(){
  clearTimeout(timer);$('play').hidden=true;$('home').hidden=false;
  document.querySelector('.hallReturn').hidden=false;ArcadeSolo.active(false);
  try{$('resume').hidden=!J.pending(localStorage);}catch(e){warn(e)}
 }
 function start(){
  const v=crypto.getRandomValues(new Uint32Array(5));
  if(persist(J.start(R.create(v[0],{players},Array.from(v.slice(1),n=>n.toString(16).padStart(8,'0')).join('')))))show();
 }
 function play(a){
  try{const next=R.apply(s,a);if(!persist(J.append(log,a,next)))return;beep();show();}
  catch(e){ArcadeKit.toast(e.message)}
 }
 function show(){
  const index=log.count-1;
  clearTimeout(timer);const f=log.frames[index];s=f.state;
  $('home').hidden=true;$('play').hidden=false;document.querySelector('.hallReturn').hidden=true;
  $('menu').textContent=s.result?'返回菜单':'菜单';
  $('status').textContent='第 '+s.round+' 轮 · '+(s.result?'已结束':name(s.turn)+'的回合')+' · 余 '+s.pool.length+' 张';
  $('seats').replaceChildren(...s.hands.map((hand,i)=>{
   const seat=document.createElement('span'),count=document.createElement('b');
   if(!s.result&&i===s.turn)seat.setAttribute('aria-current','true');
   count.textContent=hand.length+'张';
   seat.append(name(i),count);
   if(s.opened[i])seat.classList.add('opened');
   seat.title=name(i)+(s.opened[i]?' 已开门':' 尚未开门');
   return seat;
  }));
  const history=[];
  {
   let first=index;
   while(first>0&&log.frames[first].action.type==='edit')first--;
   for(let i=first+1;i<=index;i++){
    if(log.frames[i].action.label==='撤销一步')history.pop();
    else history.push(log.frames[i-1].draft??s.groups);
   }
  }
  starDesk($('desk'),s,0,!s.result&&s.turn===0,play,(draft,label)=>persist(J.append(log,{type:'edit',label},s,draft)),f.draft,history,s.result?'本局结束':name(s.turn)+' 正在整理牌组…',J.freshTile(log,index));
  $('result').hidden=!s.result;
  if(s.result){
   $('outcome').textContent=(s.result.reason==='blocked'?'全桌过牌 · ':'')+s.result.winners.map(name).join('、')+'获胜';
   $('scores').textContent=s.result.scores.map((v,i)=>name(i)+' '+Number(v.toFixed(2))+' 分（余牌 '+s.result.penalties[i]+' 点）').join('　');
  }
  ArcadeSolo.active(!s.result);
  if(!s.result&&s.turn)timer=setTimeout(()=>play(R.plan(s)),540);
 }
 document.querySelectorAll('[data-n]').forEach(b=>b.onclick=()=>{
  players=+b.dataset.n;document.querySelectorAll('[data-n]').forEach(c=>{c.classList.toggle('sel',b===c);c.setAttribute('aria-pressed',b===c)});
 });
 $('start').onclick=start;
 $('again').onclick=()=>{document.querySelector('[data-n="'+s.players+'"]').click();start()};
 $('resume').onclick=()=>{
  try{
   const row=J.pending(localStorage);
   if(!row){home();return;}
   log=J.read(localStorage,row.id);
   show();
  }catch(e){warn(e)}
 };
 $('menu').onclick=()=>{if(s.result)return home();clearTimeout(timer);$('pause').showModal()};
 $('continueBtn').onclick=()=>$('pause').close();
 $('pause').onclose=()=>{if(!$('play').hidden)show()};
 $('exit').onclick=()=>{home();$('pause').close()};$('back').onclick=home;
 $('help').onclick=()=>{clearTimeout(timer);$('guide').showModal();ArcadeSolo.guide('#guideTitle','#guideClose')};
 $('guideClose').onclick=()=>$('guide').close();
 $('guide').onclose=()=>{if(!$('play').hidden&&s.turn&&!s.result)show()};
 ArcadeSolo.track('cards',()=>s?{phase:s.phase,round:s.round,turn:s.turn,step:s.step,remaining:s.pool.length,players:s.hands.map(h=>h.length)}:null);
 home();
})();
