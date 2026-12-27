'use strict';
(()=>{
 const E=TwMah, $=id=>document.getElementById(id);
 const root=$('stage'), guide=$('guide'), confirm=$('confirm');
 const modes={1:'单局快打',4:'一圈小聚',16:'四圈长桌'};
 const labels={pass:'过',win:'胡牌',pong:'碰',chi:'吃',hidden:'暗杠',add:'加杠',kong:'明杠',drop:'打出'};
 const num=n=>n>0?'+'+n:n;
 const key=n=>'twmah.v1.'+n;
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const button=(op,text,cls='',disabled=false)=>`<button data-op="${op}" class="${cls}" ${disabled?'disabled':''}>${text}</button>`;
 const slot={};
 globalThis.window?.ArcadeSolo?.track?.('tiles',()=>s);
 globalThis.ArcadeTable?.watch(()=>({state:s,engine:E,names:E.names}));
 let s,rule='south',overlay='',fast=false,ordered=true,mute=false,audio,timer,pending,selected=-1,hint='',hand=[];
 function read(k){
  try{return localStorage.getItem(k)}catch{return null}
 }
 function store(k,v){
  try{localStorage.setItem(k,v)}
  catch{$('notice').textContent='当前无法保存，进度只保留到本次离开。'}
 }
 for(const n of [1,4,16]){
  const raw=read(key(n));
  if(!raw)continue;
  const q=E.decode(raw);
  if(q?.limit===n)slot[n]=q;
  else $('notice').textContent='一份进度无法读取，已跳过。';
 }
 mute=read('twmah.mute')==='yes';
 function sound(){
  $('sound').textContent=mute?'音效 关':'音效 开';
 }
 function ring(f=478){
  if(mute||!window.AudioContext)return;
  try{
   audio??=new AudioContext();
   if(audio.state==='suspended')audio.resume().catch(()=>{});
   const o=audio.createOscillator(),g=audio.createGain();
   o.type='triangle';o.frequency.value=f;g.gain.value=.055;
   g.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.14);
   o.connect(g).connect(audio.destination);o.start();o.stop(audio.currentTime+.15);
  }catch{}
 }
 function tile(t){
  if(t<0)return '<span class="bone mj-stone back" aria-hidden="true"></span>';
  const name=E.label(t),face=window.MJTiles.face(name);
  return `<span class="bone mj-stone t${Math.floor(t/9)}" role="img" title="${name}" aria-label="${name}">${face}</span>`;
 }
 const group=a=>'<span class="group">'+a.map(tile).join('')+'</span>';
 $('demo').innerHTML=[[0,1,2],[10,11,12],[18,18,18],[27,27,27],[15,16,17],[32,32]].map(group).join('');
 const caption=q=>E.rules[q.rule].name+' · '+modes[q.limit];
 const wind=q=>E.winds[Math.floor(q.rotation/4)];
 function menu(){
  const r=E.rules[rule];
  const slots=[1,4,16].map(n=>{
   const q=slot[n];
   if(!q||q.result?.done)return '';
   return button('load:'+n,'继续'+caption(q)+'　·　第 '+q.handNo+' 局 ›','resume');
  }).join('');
  root.innerHTML=`<section class="welcome">
    <div class="picture"><div><small>茶　楼　夜　话</small><h1>台湾十六张</h1><span>五组一对　✿　自动补花</span></div></div>
    <div class="options"><h2>月下选桌</h2>
     <div class="regions">${Object.entries(E.rules).map(([k,v])=>`<button data-op="region:${k}" aria-pressed="${rule===k}">${v.name}</button>`).join('')}</div>
     <div class="tags"><span>天胡 ${r.heaven} 台</span><span>人胡 ${r.human} 台</span><span>${r.loose?'宽平胡 · 正花不计':'严平胡 · 正花 1 台'}</span></div>
     <p>首局由你坐庄。四次换庄为一圈，庄家胡牌或流局会连庄。</p>
     ${button('start:1','单局快打　→','gold')}
     <div class="long">${button('start:4','一圈小聚')+button('start:16','四圈长桌')}</div>
     ${slots}
     <small>三种时长分别存档　·　单人对电脑　·　家庭积分</small>
    </div></section>`;
 }
 function expose(i,open){
  return s.players[i].melds.map(m=>group(m.k==='hidden'&&i&&!open?[-1,-1,-1,-1]:E.tiles(m))).join('');
 }
 function seat(p,i){
  const flowers=p.flowers.map(t=>`<span class="${(t-34)%4===E.seat(s,i)?'special':''}">✿${E.label(t)}</span>`).join('');
  const last=s.last?.i===i&&s.phase==='claim';
  return `<section class="seat s${i} ${i===s.turn?'turn':''}">
    <div class="person"><b>${E.winds[E.seat(s,i)]}</b>${E.names[i]}${s.dealer===i?'<i>庄</i>':''}<strong>${num(s.scores[i])}</strong></div>
    <div class="exposed">${i?group(p.hand.map(()=>-1)):''}${expose(i,false)}</div>
    <div class="flowers">${flowers}</div>
    <div class="river ${last?'lit':''}">${(p.lastOut?.length?'<span class="seat-discard" data-front="'+i+'" aria-label="最近出牌">'+ p.lastOut.map(t=>tile(t)).join('')+'</span>':'')}${p.river.map(tile).join('')}</div></section>`;
 }
 function action(a){
  if(a.k==='pass')return '过';
  if(a.k==='win'&&s.phase==='play')return '自摸';
  if(a.k==='chi')return '吃 '+E.tiles(a).map(E.label).join('');
  return labels[a.k]+' '+E.label(a.t);
 }
 function ready(){
  const p=s.players[0],a=hand.slice();
  if(selected!==-1)a.splice(selected,1);
  const waits=E.waits(a,p.melds);
  if(!waits.length)return selected===-1?'':'弃后尚未听牌';
  const v=E.view(s,0);
  return '可听 '+waits.map(t=>E.label(t)+'×'+(4-v.known[t])).join('　');
 }
 function table(){
  const mine=s.turn===0,play=s.phase==='play',p=s.players[0];
  const canPick=mine&&play,legal=mine?E.legal(s):[];
  const drawn=canPick&&s.drawn!==-1;
  hand=p.hand.slice();
  if(drawn)hand.pop();
  if(ordered)hand.sort((a,b)=>a-b);
  if(drawn)hand.push(s.drawn);
  const chosen=hand[selected];
  const msg=mine?(play?(selected===-1?'选一张牌，再点一次打出':'选中 '+E.label(chosen)):(s.phase==='rob'?'可以抢杠':'轮到你响应')):E.names[s.turn]+' 思考中…';
  const pieces=hand.map((t,i)=>`<button class="pick ${drawn&&i===hand.length-1?'drawn':''}" aria-label="第${i+1}张 ${E.label(t)}" aria-pressed="${selected===i}" data-op="pick:${i}" ${!canPick||t===s.block?'disabled':''}>${tile(t)}</button>`).join('');
  const actions=legal.map((a,i)=>a.k==='drop'?'':button('move:'+i,action(a),a.k==='win'?'gold':'')).join('');
  root.innerHTML=`<article class="game">
   <div class="line"><b>${caption(s)}</b><span>${wind(s)}风圈 · 第 ${s.handNo} 局 · 连 ${s.streak}</span>
    ${button('record','牌谱')+button('speed',fast?'快速':'常速')}</div>
   <div class="felt">${s.players.map(seat).join('')}
    <div class="hub"><div>可摸 <strong>${E.left(s)}</strong> 张</div>
     ${s.last?`<div class="focus">${tile(s.last.t)}<small>${E.names[s.last.i]}${s.phase==='rob'?' 加杠':' 上手'}<br>${E.label(s.last.t)}</small></div>`:'<div class="moon">月</div>'}
     <small>尾牌留 16 张</small>
    </div>
   </div>
   <div class="prompt" role="status"><b>${hint||msg}</b><span>${ready()||escape(s.events[0])}</span></div>
   <div class="hand">${pieces}</div>
   <div class="commands">${button('sort',ordered?'理牌 ✓':'原序')+button('hint','提示','',!mine)+actions+(canPick?button('drop','打出','gold',selected===-1):'')}</div>
  </article>`;
  for(const river of root.querySelectorAll('.river'))river.scrollTop=river.scrollHeight;
 }
 function results(){
   globalThis.ArcadeShowdown?.solo(s,E,E.names,{tiles:true});
  const r=s.result, win=r.winner, self=win===r.from;
  const label=win<0?'流局':E.names[win]+' · '+(r.special||(self?'自摸':r.rob?'抢杠胡':'胡牌'));
  const total=Math.max(...s.scores);
  const summary=r.done?(s.scores.every(n=>n===total)?'全桌平局':E.names.filter((_,i)=>s.scores[i]===total).join('、')+' 获胜'):r.rotate?'下局换庄':'下局连庄';
  const main=win<0?'':`<section>
   <div class="finishhand">${r.special?group(s.players[win].flowers):expose(win,true)+r.sets.map(group).join('')+group([r.eye,r.eye])}</div>
   <p>${r.lines.map(([title,n])=>escape(title)+' '+n+' 台').join('　')||'无台'}　<b>共 ${r.tai} 台</b></p>
   ${r.bills.map(b=>`<small>${E.names[b.i]} → ${E.names[win]}　底 3 ＋ 台 ${r.tai} ＋ 庄连 ${b.bonus} ＝ ${b.total} 分</small>`).join('')}
  </section>`;
  root.innerHTML=`<section class="panel finish"><small>${caption(s)} · 第 ${s.handNo} 局</small><h2>${label}</h2>${main}
  <table><thead><tr><th>座位</th><th>本局</th><th>累计</th></tr></thead>
  <tbody>${[0,1,2,3].sort((a,b)=>s.scores[b]-s.scores[a]).map(i=>`<tr><td>${E.names[i]}</td><td>${num(r.delta[i])}</td><td>${num(s.scores[i])}</td></tr>`).join('')}</tbody></table>
  <strong>${summary}</strong>
  <div class="commands">${button('home','返回菜单')+button(r.done?'again':'next',r.done?'再来一桌':'下一局','gold')}</div></section>`;
 }

 function paint(){
  clearTimeout(timer);
  const active=!!s&&!s.result&&!overlay;
  $('pause').hidden=!active;
  window.ArcadeSolo?.active(active);
  if(!s)return menu();
  if(s.result)return results();
  if(overlay){
   const detail=overlay==='record'?'最近六步':'茶歇一下';
   root.innerHTML=`<section class="panel"><h2>${detail}</h2>
    <p>${caption(s)} · 第 ${s.handNo} 局</p>
    ${overlay==='record'?s.events.map(x=>'<p>'+escape(x)+'</p>').join(''):'<p>牌局已暂停，回到牌桌后继续。</p>'}
    <div class="commands">${button('continue','继续对局','gold')+button('home','返回菜单')}</div></section>`;
   return;
  }
  table();
  if(s.turn!==0)timer=setTimeout(()=>{
   if(!overlay&&!document.hidden&&s&&!s.result)play(E.auto(s));
  },fast?140:640);
 }
 function advance(){
  overlay='';hint='';selected=-1;
  slot[s.limit]=s;store(key(s.limit),E.encode(s));paint();
 }
 function begin(n){s=E.start(rule,n);advance()}
 function play(m){
  E.act(s,m);ring(s.result?760:365);advance();
 }
 function choose(i){
  if(i<0||i>=hand.length||hand[i]===s.block)return;
  if(selected===i)return play({k:'drop',t:hand[i]});
  selected=i;hint='';ring();table();
 }
 function pause(){
  if(s&&!overlay&&!s.result){overlay='pause';paint()}
 }
 // Pause and history replace the table, so the shared table guard is inactive.
 function confirmExit(exit){
  if(document.querySelector('#arc-table-leave'))return;
  const dialog=document.createElement('dialog');
  dialog.id='arc-table-leave';
  dialog.setAttribute('aria-labelledby','tw-leave-title');
  dialog.innerHTML='<h2 id="tw-leave-title">离开牌桌？</h2><p>本局尚未结束，确定离开当前牌桌吗？</p>'+
   '<div><button type="button" autofocus>取消</button><button type="button">确认离开</button></div>';
  const [cancel,leave]=dialog.querySelectorAll('button');
  cancel.onclick=()=>dialog.close();
  leave.onclick=()=>{dialog.close();exit()};
  dialog.onclose=()=>dialog.remove();
  document.body.append(dialog);
  dialog.showModal();
 }
 window.addEventListener('click',e=>{
  if(!overlay||!s||s.result||e.defaultPrevented||e.button!==0||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
  const link=e.target.closest?.('#bar a[href="./"]');
  if(!link||link.hasAttribute('download')||link.target&&link.target!=='_self')return;
  e.preventDefault();
  confirmExit(()=>location.assign(link.href));
 });
 function act(id){
  const [op,x]=id.split(':'),n=Number(x);
  switch(op){
   case 'region':rule=x;ring();break;
   case 'load':s=slot[n];rule=s.rule;return advance();
   case 'start':
    if(slot[n]&&!slot[n].result?.done){
     pending=n;confirm.returnValue='no';confirm.showModal();return;
    }
    return begin(n);
   case 'home':{
    const home=()=>{s=null;overlay='';paint()};
    return overlay&&!s.result?confirmExit(home):home();
   }
   case 'continue':overlay='';break;
   case 'again':return begin(s.limit);
   case 'next':E.next(s);return advance();
   case 'record':overlay='record';break;
   case 'speed':fast=!fast;break;
   case 'sort':ordered=!ordered;selected=-1;hint='';break;
   case 'move':return play(E.legal(s)[n]);
   case 'pick':return choose(n);
   case 'drop':return choose(selected);
   case 'hint':{
    const a=E.auto(s);
    selected=a.k==='drop'?hand.indexOf(a.t):-1;
    hint='建议'+action(a);
    break;
   }
  }
  paint();
 }
 confirm.addEventListener('close',()=>{if(confirm.returnValue==='yes')begin(pending)});
 $('sound').onclick=()=>{mute=!mute;store('twmah.mute',mute?'yes':'no');sound();ring()};
 $('pause').onclick=pause;
 $('help').onclick=()=>{pause();guide.showModal();guide.scrollTop=0};
 root.addEventListener('click',event=>{
  const btn=event.target.closest('button[data-op]');
  if(btn&&!btn.disabled)act(btn.dataset.op);
 });
 window.addEventListener('blur',pause);
 window.addEventListener('arcade-pause',pause);
 window.addEventListener('keydown',e=>{
  if(!s||s.result||e.repeat||e.isComposing||e.altKey||e.metaKey||e.ctrlKey||document.querySelector('dialog[open]')||
     e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))return;
  if(e.key==='Escape'||e.code==='KeyP'){
   e.preventDefault();return overlay?act('continue'):pause();
  }
  if(overlay||s.turn!==0)return;
  if(e.code==='KeyH')return act('hint');
  if(e.key===' '&&s.phase!=='play'&&!e.target.closest('button,a')){
   e.preventDefault();return play({k:'pass'});
  }
  if(s.phase!=='play')return;
  if(e.key==='Enter'&&selected!==-1&&!e.target.closest('button,a')){
   e.preventDefault();return choose(selected);
  }
  if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
   e.preventDefault();
   const delta=e.key==='ArrowRight'?1:-1;
   let i=selected<0?(delta>0?-1:0):selected;
   for(let n=0;n<hand.length;n++){
    i=(i+delta+hand.length)%hand.length;
    if(hand[i]!==s.block){
     if(i!==selected)choose(i);
     break;
    }
   }
  }
 });
 sound();paint();
})();
