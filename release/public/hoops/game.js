'use strict';
(()=>{
 const H=Hoops,$=id=>document.getElementById(id),canvas=document.querySelector('canvas');
 const draw=createCourt(canvas),modal=$('modal'),keys=[...document.querySelectorAll('.keys button')];
 let store;
 try{store=window.localStorage}catch{}
 const saved=H.load(store);
 globalThis.window?.ArcadeSolo?.track?.('sport',()=>g);
 let league=saved.game,team=league?.team||0,g=null,playing=false,event=-1,mode='home',last=0,bank=0,saveAt=0;
 let sound=true,ctx,wins=0,champions=0;
 $('notice').textContent=saved.error||'';
 try{
  sound=store.getItem('hoops.sound')!=='off';
  const r=JSON.parse(store.getItem('hoops.record'));
  if([r?.wins,r?.champions].every(n=>Number.isSafeInteger(n)&&n>=0))({wins,champions}=r);
 }catch{}
 function write(k,v){
  try{store.setItem('hoops.'+k,v)}catch{$('notice').textContent='本机存储不可写，记录仅本次有效'}
 }
 function persist(){
  if(!g||g.stage<0)return;
  league=g;saveAt=g.time+2;
  if(!H.save(store,g))$('notice').textContent='无法保存联赛，请保留本页。进度仅本次有效。';
  else $('notice').textContent='';
 }
 function unlock(){
  if(!sound)return;
  try{
   ctx||=new (window.AudioContext||window.webkitAudioContext)();
   if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  }catch{}
 }
 const tunes={start:[392,522],rush:[230,340],fake:[496,296],tap:[316],pass:[360,468],catch:[170],turn:[252,168],shoot:[380,528],rim:[153,103],block:[191,86,60],score:[440,554,659],win:[392,494,587,784,988],lose:[330,294,196],bounce:[103]};
 function beep(name){
  if(!sound||!ctx)return;
  (tunes[name]||tunes.tap).forEach((hz,i)=>{
   const o=ctx.createOscillator(),a=ctx.createGain(),t=ctx.currentTime+i*.078;
   o.type=hz>300?'triangle':'sine';o.frequency.setValueAtTime(hz,t);o.frequency.exponentialRampToValueAtTime(hz*(hz<200?.45:1.04),t+.09);
   a.gain.setValueAtTime(.001,t);a.gain.linearRampToValueAtTime(name==='bounce'?.045:.112,t+.008);
   a.gain.exponentialRampToValueAtTime(.001,t+.145);o.connect(a);a.connect(ctx.destination);o.start(t);o.stop(t+.15);
  });
 }
 function setSound(){
  $('audio').textContent='音效 '+(sound?'开':'关');$('audio').setAttribute('aria-pressed',String(sound))
 }
 setSound();
 $('audio').onclick=()=>{sound=!sound;setSound();write('sound',sound?'on':'off');unlock();beep('start');$('audio').blur()};
 function menu(){
  const t=H.teams[team];
  $('style').textContent=t[5];$('team').textContent=t[0];$('duo').textContent='07 '+t[1]+'　/　23 '+t[2];
  $('resume').hidden=!league||league.winner===0&&league.stage===4;
  if(league)$('resume').querySelector('span').textContent=H.teams[league.team][0]+' · 第 '+(league.stage+1)+' 站 · '+(league.winner===1?'再战':league.winner===0?'选强化':league.score.join(' : '));
  $('record').textContent='关键球胜场 '+wins+'　 /　联赛冠军 '+champions;
 }
 $('prev').onclick=()=>{team=(team+2)%3;menu()};
 $('next').onclick=()=>{team=(team+1)%3;menu()};
 menu();
 const down=new Set(),touches=new Map();
 let vector={x:0,y:0},stick=null,shotSource=null,waiting=false;
 function center(){
  vector={x:0,y:0};stick=null;$('pad').firstElementChild.style.transform='';
 }
 function stopInput(){
  center();down.clear();touches.clear();shotSource=null;waiting=false;
  keys.forEach(k=>k.classList.remove('pressed'));
  if(g?.aim&&!g.turn){g.aim=false;g.charge=0}
 }
 function active(on){
  playing=on;window.ArcadeSolo?.active(on);
  if(!on)stopInput();
  $('pause').hidden=!on;
 }
 function panel(type,label,title,body,actions){
  mode=type;active(false);
  $('heading').textContent=title;$('label').textContent=label;
  $('body').innerHTML=body;
  $('actions').replaceChildren();
  for(const [caption,fn] of actions){
   const el=document.createElement('button');el.textContent=caption;
   if(!$('actions').childElementCount)el.className='primary';
   el.onclick=fn;$('actions').append(el);
  }
  // Keep chat and the native B-key memo above a passive pause panel.
  $('veil').hidden=type!=='pause';
  if(modal.open)modal.close();
  if(type==='pause')modal.open=true;
  else modal.showModal();
  if(!document.activeElement?.closest('#arcade-chat,input,textarea,select,[contenteditable],dialog:not(#modal)'))
   $('actions').firstChild.focus({preventScroll:true});
  modal.scrollTop=0;
 }
 function home(){
  active(false);modal.close();$('veil').hidden=true;mode='home';g=null;$('game').hidden=true;$('home').hidden=false;menu();
 }
 function resume(){
  if(document.hidden||document.querySelector('dialog[open]:not(#modal)'))return;
  modal.close();$('veil').hidden=true;document.activeElement?.blur();mode='play';unlock();last=performance.now();bank=0;active(true);render();
 }
 function start(state){
  stopInput();g=state;team=g.team;event=-1;
  $('game').hidden=false;$('home').hidden=true;
  $('goal').textContent='先到 '+g.target+' 分';
  $('us').textContent=H.teams[team][0];$('them').textContent=H.teams[g.opponent][0];
  $('stage').textContent=g.stage<0?'关键球　/　决胜局':(g.stage+1)+' / 5　'+H.teams[g.opponent][5];
  $('boost').hidden=g.stage<0;
  $('boost').textContent=H.perks.map((s,i)=>s+' +'+g.boost[i]).join('　');
  if(g.winner>=0){render();result(false);return}
  if(g.aim&&!g.turn){g.aim=false;g.charge=0}
  persist();resume();
 }
 const quick=()=>start(H.create({team}));
 const newLeague=()=>start(H.create({team,stage:0}));
 const restart=()=>start(H.create({team,stage:g.stage,boost:g.boost}));
 $('quick').onclick=quick;
 $('league').onclick=()=>{
  if(!$('resume').hidden)panel('confirm','街区联赛','重新开赛？','新赛季将替换当前联赛进度，历史冠军次数保留。',[['继续联赛',()=>start(league)],['重新开赛',newLeague],['返回选队',home]]);
  else newLeague();
 };
 $('resume').onclick=()=>start(league);
 function showPause(){
  panel('pause',g.stage<0?'关键球':'街区联赛 · 第 '+(g.stage+1)+' 站','暂停中',
   g.stage<0?'比赛时钟已停止。':$('notice').textContent||'本场已自动保存，可从主菜单继续联赛。',[['继续比赛',resume],['查看玩法',help],['重开本场',restart],['返回选队',home]]);
 }
 function pause(){
  if(!playing)return;
  active(false);persist();showPause();
 }
 function help(){
  if(playing){active(false);persist()}
  panel('help','半场 2 对 2　/　单人','球场手册',
   '<p><b>移动</b>　操控青色箭头球员。方向键或 WASD 移动，空格冲刺。也能拖动球场或摇杆，按右侧动作键。</p>'+
   '<p><b>进攻</b>　按住 J，指针到绿色区松开。篮下出手更快。轻点 J 骗跳，横移甩开防守再投。K 传球后自动切入，再按可回传。L 呼叫挡拆，绕过队友或传给顺下的他。</p>'+
   '<p><b>防守</b>　靠近持球人，看到蓄力条按 J 跳起封盖，K 切人，L 近身抢断。投出后跟随黄圈，站到落点自动抢板，起跳能先拿球。</p>'+
   '<p><b>计分</b>　弧外 3 分，弧内 2 分。换权要先运球或传出弧线，进攻限时 16 秒。进球后对方弧外开球。先达目标即胜。</p>'+
   '<p><b>联赛</b>　连闯五站，每过一站选一项强化。落败可重试本场。联赛在本机自动保存，关键球不影响联赛。按 P 或 Esc 暂停。</p>',[[g?'返回暂停':'知道了',g?showPause:home]]);
  window.ArcadeSolo?.guide?.('#heading');
 }
 $('help').onclick=help;$('pause').onclick=pause;
 modal.addEventListener('cancel',e=>{
  e.preventDefault();
  if(mode==='help')g?showPause():home();
  else if(mode==='confirm')home();
 });
 function result(fresh){
  const win=g.winner===0,short=g.stage<0,champ=win&&g.stage===4;
  active(false);
  if(fresh){
   if(win&&short)wins++;
   if(champ)champions++;
   write('record',JSON.stringify({wins,champions}));persist();
  }
  let body='<p><b>'+H.teams[g.team][0]+'　'+g.score.join(' : ')+'　'+H.teams[g.opponent][0]+'</b></p>';
  const rows=['命中 / 出手','篮板','抢断','盖帽'];
  for(const [n,i] of [0,2,3,4].entries()){
   const value=t=>i?g.stats[t][i]:g.stats[t].slice(0,2).join(' / ');
   body+='<div class="line"><b>'+value(0)+'</b>'+rows[n]+'<b>'+value(1)+'</b></div>';
  }
  const actions=[];
  if(win&&!short&&!champ){
   body+='<p>下一站 · '+H.teams[g.opponent+1][5]+'<br>任选一项全队强化，持续至赛季结束。</p>';
   ['投篮命中','跑动速度','盖帽与篮板'].forEach((s,i)=>actions.push([H.perks[i]+' +'+(g.boost[i]+1)+'　'+s,()=>start(H.next(g,i))]));
  }else actions.push([short?'再来一球':champ?'新赛季':'再战本场',short?quick:champ?newLeague:restart]);
  actions.push(['返回选队',home]);
  panel('result',short?'关键球':'街区联赛 · 第 '+(g.stage+1)+' 站',champ?'五站全胜 · 街区冠军':win?'拿下比赛！':'惜败 · 再战一场',body,actions);
 }
 function set(el,s){if(el.textContent!==s)el.textContent=s}
 function render(){
  const p=g.players[g.control],def=g.turn===1,loose=g.ball&&g.ball.type!=='pass',holder=g.players[g.owner],focus=holder||p;
  if(event!==g.event){event=g.event;beep(g.sound)}
  set($('left'),String(g.score[0]));set($('right'),String(g.score[1]));
  set($('clock'),g.clock<4?g.clock.toFixed(1):String(Math.ceil(g.clock)));
  $('clock').style.color=g.clock<4?'#ff7245':'';
  set($('phase'),loose?'争抢篮板':def?'防守 · 电脑持球':g.clear?'换权 · 先出线':'我方进攻');
  set($('player'),p.name+'　'+(p.id?'23':'07'));
  const close=H.dist(focus)<110;
  const hint=g.freeze>0?'准备开球 · '+(def?'盯紧对手':'我方球权'):
   loose?'赶到篮下，落点亮起时起跳抢板':
   g.clear?(def?'封住外线，贴身抢断':'运球或传球到黄色弧线外'):
   def?(g.aim?'对手准备出手，立刻起跳！':'贴身干扰，等对手抬手再跳'):
   g.order==='roll'?'队友顺下！传球后快速上篮':
   g.catchTime>0?'接球加成 · 快投或回传切入队友':
   (close?'上篮':H.dist(focus)>=H.ARC?'三分':'两分')+' · '+(g.aim?'指针到绿色区松开':'按住投篮，绿区松开');
  set($('hint'),hint);
  $('zone').style.left=((H.ideal(focus)-.07)/1.18*100)+'%';
  $('needle').style.left=Math.min(99,g.charge/1.18*100)+'%';
  const labels=[loose?'起跳抢板':def?'起跳盖帽':'按住投篮',def||loose?'切换球员':'传球',def||loose?(p.swipe?'冷却中':'抢断'):'叫挡拆',p.rest?'冲刺 '+p.rest.toFixed(1):'冲刺'];
  keys.forEach((k,i)=>set(k.querySelector('span'),labels[i]));
  draw(g);
 }
 const map={KeyJ:'shot',KeyK:'pass',KeyL:'pick',Space:'dash'};
 const moves=['ArrowLeft','ArrowUp','ArrowRight','ArrowDown','KeyW','KeyA','KeyS','KeyD'];
 function press(k,id){
  if(!playing)return;
  if(k==='shot'){
   if(shotSource!==null)return;
   shotSource=id;waiting=g.freeze>0||(!g.turn&&g.ball?.type==='pass');
   if(waiting)return;
  }
  H.command(g,k);
 }
 function release(id){
  if(id===shotSource){
   shotSource=null;waiting=false;
   if(playing)H.command(g,'up');
  }
 }
 const ignore=e=>e.isComposing||e.altKey||e.metaKey||e.ctrlKey||e.target.closest?.('#arcade-chat,input,textarea,select,button,a,[contenteditable],dialog')||document.querySelector('dialog[open]');
 window.addEventListener('keydown',e=>{
  if(!playing||ignore(e))return;
  const k=e.code;
  if(!map[k]&&!moves.includes(k)&&!['Escape','KeyP'].includes(k))return;
  e.preventDefault();if(e.repeat)return;
  if(k==='Escape'||k==='KeyP'){pause();return}
  down.add(k);if(map[k])press(map[k],k);
 });
 window.addEventListener('keyup',e=>{
  down.delete(e.code);
  if(!playing)return;
  if(ignore(e)){
   if(shotSource===e.code)stopInput();
   return;
  }
  release(e.code);
 });
 function pointer(el,onPress,onMove){
  el.addEventListener('pointerdown',e=>{
   if(!playing||e.button!==0)return;
   e.preventDefault();el.setPointerCapture(e.pointerId);onPress(e);
  });
  if(onMove)el.addEventListener('pointermove',onMove);
  for(const ev of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(ev,e=>{
   if(stick?.id===e.pointerId)center();
   const btn=touches.get(e.pointerId);
   if(btn){btn.classList.remove('pressed');touches.delete(e.pointerId);release(e.pointerId)}
  });
  el.addEventListener('contextmenu',e=>e.preventDefault());
 }
 keys.forEach(el=>pointer(el,e=>{
  touches.set(e.pointerId,el);el.classList.add('pressed');press(el.dataset.key,e.pointerId);
 }));
 function drag(e){
  if(stick?.id!==e.pointerId)return;
  const dx=e.clientX-stick.x,dy=e.clientY-stick.y;
  const d=Math.hypot(dx,dy),r=Math.max(d,30);
  vector=d<5?{x:0,y:0}:{x:dx/r,y:dy/r};
  $('pad').firstElementChild.style.transform='translate('+vector.x*28+'px,'+vector.y*28+'px)';
 }
 for(const el of [canvas,$('pad')])pointer(el,e=>{
  if(stick)return;
  const r=el.getBoundingClientRect();
  stick={id:e.pointerId,x:el===canvas?e.clientX:r.left+r.width/2,y:el===canvas?e.clientY:r.top+r.height/2};drag(e);
 },drag);
 for(const type of ['blur','arcade-pause','pagehide'])window.addEventListener(type,pause);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
 document.addEventListener('focusin',e=>{if(playing&&e.target.closest?.('#arcade-chat,input,textarea,select,[contenteditable]'))pause()});
 const held=(a,b)=>Number(down.has(a)||down.has(b));
 function frame(now){
  if(playing){
   bank+=Math.min(.12,(now-last)/1000);last=now;
   const input={x:vector.x+held('ArrowRight','KeyD')-held('ArrowLeft','KeyA'),y:vector.y+held('ArrowDown','KeyS')-held('ArrowUp','KeyW')};
   const before=g.time;
   while(bank>=H.DT&&g.winner<0){
    if(waiting&&!g.freeze&&g.ball?.type!=='pass'){
     waiting=false;
     if(!g.turn||g.live===0)H.command(g,'shot');
    }
    H.step(g,input);bank-=H.DT;
   }
   if(g.owner!==-1&&!g.freeze&&!g.aim&&Math.floor(before*9/Math.PI)!==Math.floor(g.time*9/Math.PI))beep('bounce');
   render();
   if(g.winner!==-1)result(true);
   else if(g.stage>=0&&g.time>=saveAt)persist();
  }
  requestAnimationFrame(frame);
 }
 active(false);requestAnimationFrame(frame);
})();
