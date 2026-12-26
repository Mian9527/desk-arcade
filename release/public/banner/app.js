'use strict';
const R=Banner,A=Art,$=s=>document.querySelector(s);
const home=$('#home'),lobby=$('#lobby'),war=$('#war'),final=$('#final'),modal=$('#modal'),nick=$('#nick');
const icons={
 back:'M21 12H3m8-8-8 8 8 8',close:'M5 5l14 14M5 19 19 5',chat:'M3 4h18v13h-9l-6 4v-4H3zM7 9h10M7 13h5',
 book:'M12 6q-4-4-10-2v15q6-2 10 2 4-4 10-2V4q-6-2-10 2v15',
 flag:'M5 22V3q4-3 8 0t8 0v11q-4 3-8 0t-8 0',
 fx:'M3 4h18v16H3zM3 9h18M8 4 5 9m9-5-3 5m9-5-3 5m-7 3 5 2.5L10 17z',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 edit:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',enter:'M13 4h7v16h-7M3 12h12l-5-5m5 5-5 5',
 quill:'M3 21 18 6M7 17V9l6-6h9v8l-4 4h-6l1 2z',
 gear:'M2 6h8m4 0h8M2 18h4m5 0h11M9 3h5v6H9zM6 15h5v6H6z',
 sword:'M2 2l5 1 11 11-4 4L3 7zM12 20l8-8m-4 4 6 6M22 2l-5 1-3 3 4 4 3-3zM6 14l4 4M4 12l8 8m-4-4-6 6',
 log:'M4 3h16v18H4zM8 8h8M8 12h8M8 16h5',coin:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6l4 6-4 6-4-6z',
 castle:'M3 3v6l2 2v10h5v-5h4v5h5V11l2-2V3h-4v4h-3V3h-4v4H7V3z',
 zoom:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6M7 10h6m-3-3v6',
 next:'M4 5l10 7-10 7zM19 5v14',check:'M3 12l6 6L21 5',
 copy:'M9 7V3h12v14h-3M3 7h12v14H3z',undo:'M9 4 2 11l7 7M3 11h10q8 0 8 9',
 shield:'M12 2 3 5v6q0 7 9 11 9-4 9-11V5z',plus:'M4 12h16m-8-8v16'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(el=>el.outerHTML=icon(el.dataset.icon));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const button=(doIt,label,cls='',attr='')=>'<button data-do="'+doIt+'" class="'+cls+'" '+attr+'>'+label+'</button>';
const read=(k,session=false)=>{try{return (session?sessionStorage:localStorage).getItem(k)}catch{return null}};
const save=(k,val,session=false)=>{try{(session?sessionStorage:localStorage).setItem(k,val)}catch{}};
const portrait=i=>'<span class="portrait" style="background-position:'+((i%4)*100/3)+'% '+(Math.floor(i/4)*100/3)+'%"></span>';
const teamFlag=s=>'<span class="flag" style="--army:'+A.team[s]+'">'+icon('flag')+'</span>';
const modes={duel:'双人决斗',tri:'三方混战',free:'四方混战',teams:'双人组队 · 2v2'};
const counts={duel:2,tri:3,free:4,teams:4};
const sides=o=>o.mode==='teams'?[0,2,1,3]:[0,1,2,3].slice(0,counts[o.mode]);
const intent=new URLSearchParams(location.search).get('room');
let state,ws,pending=false,away=false,audio,due=0,toastTimer,turnTimer,artReady=false;
let prefs={map:0,gold:500,seconds:180,mode:'duel'};
try{
 const v=JSON.parse(read('banner-options'));
 if(v&&Object.hasOwn(modes,v.mode)&&R.validMap(v.map)&&[300,500,800,1200].includes(v.gold)&&[0,90,180,300].includes(v.seconds))prefs=v;
}catch{}
let sound=read('banner-sound')!=='off',fx=read('banner-fx')!=='off';
nick.value=read('banner-name')||'';
function switches(){
 const b=$('[data-do=sound]'),v=$('[data-do=fx]');
 b.innerHTML=icon(sound?'sound':'mute');b.title=sound?'关闭音效':'开启音效';b.setAttribute('aria-pressed',sound);
 v.innerHTML=icon('fx');v.title=fx?'关闭战斗动画':'开启战斗动画';v.classList.toggle('off',!fx);v.setAttribute('aria-pressed',fx);
}
function tone(type){
 if(!audio||!sound||document.hidden||!$('#pad').hidden)return;
 const notes={hire:[392,523,659],win:[392,523,659,784,1046],lose:[392,311,262,196],turn:[523,659,784],tap:[392],hit:[135,76,43],take:[440,659,880]}[type]||[330];
 notes.forEach((pitch,i)=>{
   const osc=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime+i*(type==='hit' ? .035 : .085);
   osc.type=type==='hit'?'sawtooth':'triangle';osc.frequency.value=pitch;
   osc.connect(vol);vol.connect(audio.destination);vol.gain.setValueAtTime(.15,t);vol.gain.exponentialRampToValueAtTime(.0001,t+.26);osc.start(t);osc.stop(t+.27);
 });
}
const feedback=$('#toast');
function toast(msg){
 clearTimeout(toastTimer);
 const el=feedback;
 (modal.open?modal:document.body).append(el);
 el.hidden=false;el.textContent=msg;
 toastTimer=setTimeout(()=>el.hidden=true,2600);
}
function show(title,body,cls=''){
 if(modal.contains(feedback)){feedback.hidden=true;document.body.append(feedback)}
 modal.scrollTop=0;
 modal.className=cls;modal.innerHTML='<div class="head"><h2>'+title+'</h2>'+button('close',icon('close'),'icon','aria-label="关闭"')+'</div>'+body;
 if(!modal.open)modal.showModal();
}
const bridgeRules='守到第六轮敌军行动结束。任何敌军在 B5 主城落脚即败，击破敌方统帅也要守满六轮。守城得 A，E3 前哨村从未失守则得 S。';
function briefing(){
 show('双桥河谷 · 六回合守桥战',
  '<div class="dispatch"><h3>'+icon('shield')+' 守住西岸</h3><p>'+bridgeRules+'</p>'+
  '<p>赤旗先锋正沿 G3 北桥逼近。第三轮开始，突骑、卫剑士和长弓手将从 G7 南桥切入。第二轮留意红旗。</p>'+
  '<div class="squad">'+[0,1,1,2].map(portrait).join('')+'<b>苍蓝守军<br>300 金</b></div>'+
  '<p>可先在空城征兵，再让统帅回防。想保村，就让卫剑士驻守 E3，长弓手在侧翼掩护。</p></div>'+
  '<div class="row">'+button('close','返回')+button('bridge','出兵守桥','gold')+'</div>');
}
function handBook(){
 const troops=Object.values(R.types).map(t=>'<div class="unitRow">'+portrait(t.pic)+'<div><h4>'+t.name+' <small>'+(t.cost?t.cost+' 金':'召唤')+'　'+stats(t)+'</small></h4><p>'+t.tip+'</p></div></div>').join('');
 show('王旗战纪 · 玩法','<div class="guide"><h3 data-manual>胜利条件</h3><p>单人战役 · 六回合守桥战　'+bridgeRules+'第二轮南桥升旗，第三轮敌援军抵达。</p><p>自由对战与联机　让敌人同时失去统帅和所有城堡。攻下最后一座城堡时，若敌方统帅还活着，他仍能夺城。组队局中最后存活的阵营获胜。</p>'+
 '<h3>第一回合</h3><p>点卫剑士，再点蓝色范围内的村庄，选择占领。点空城堡招兵，新兵当回合就能行动。点「结束回合」交给下一方。用右键或 Esc 撤销还没确认的行军。</p>'+
 '<h3>进攻和反击</h3><p>每支部队每回合行动一次，点所在格可原地行动。长弓手在 1–2 格内都能反击，含斜角。投石机不能反击，其余部队只能相邻反击。反击按挨打后的剩余生命计算，阵亡时无法还手。</p>'+
 '<p>每方开始行动时，各单位的基础攻击在区间内确定，直到该方结束行动。点敌军查看威胁范围，点红框目标预览本次伤害。进攻和反击各得 1 点经验，击杀得双倍。每 2 点升一级，最高 5 级，每级攻防各加 2。墓碑保留一轮。</p>'+
 '<h3>地形和补给</h3><p>村庄每轮 +35 金币，城堡 +60，从第二轮起结算。站在友方据点或圣坛上，己方回合开始时回复 20 生命。每方上限 16 支部队，含一个统帅席位。卫剑士与统帅能占村、修复废墟，只有统帅能夺城。</p>'+
 '<div class="atlas">'+Object.values(R.terrain).map(([t,c,d])=>'<span>'+t+'　'+(Number.isFinite(c)?c+' 步　防 +'+d:'陆军禁行')+'</span>').join('')+'</div>'+
 '<p>裂谷只有飞兵可以通过，深水仅潮灵和飞兵可以通过。两种地形上的墓碑均不能召唤骸卫。</p>'+
 '<h3>联机</h3><p>联机随机决定先手，组队时第一、二位玩家同队，第三、四位玩家同队。开战时空位由电脑补齐。连续两次超时会由电脑接管，可随时收回指挥。掉线 30 秒内可在原标签页刷新恢复。按 B 切换随手记，联机计时继续。</p><h3>兵种</h3>'+troops+'</div><button class="manualDone" data-do="close">知道了</button>','book');
}
function preview(cv,o){
 if(artReady&&cv)A.preview(cv,R.create(R.colors.slice(0,counts[o.mode]),o));
}
function homeCard(){
 $('#mapName').textContent=R.maps[prefs.map];
 $('#modeName').textContent=modes[prefs.mode]+' · '+prefs.gold+' 金币';
 preview($('#thumbnail'),prefs);
}
function setup(){
 const opts=state?.opts||prefs;
 const opt=(v,s,chosen)=>'<option value="'+v+'" '+(chosen===v?'selected':'')+'>'+s+'</option>';
 const options=(key,title,pairs)=>'<label>'+title+'<select id="opt-'+key+'">'+pairs.map(([v,s])=>opt(v,s,opts[key])).join('')+'</select></label>';
 const body='<form id="settings"><canvas id="sample"></canvas><small id="mapHint"></small>'+
  options('map','战场',R.maps.map((t,i)=>[i,t]))+
  options('mode','模式',Object.entries(modes).filter(([k])=>counts[k]>=(state?.users.length||1)))+
  options('gold','初始金币',[300,500,800,1200].map(v=>[v,v]))+
  options('seconds','联机回合时限',[[90,'90 秒'],[180,'3 分钟'],[300,'5 分钟'],[0,'不限时']])+
  '<button class="gold">确认</button></form>';
 show('战局设置',body,'setupDialog');
 const sample=()=>{
   const o=getOptions(),hint=R.mapHint(o.map);
   $('#mapHint').hidden=!hint;
   $('#mapHint').textContent=hint?'19 × 17 · '+hint:'';
   preview($('#sample'),o);
 };
 $('#settings').onchange=sample;sample();
}
function getOptions(){
 return {map:+$('#opt-map').value,mode:$('#opt-mode').value,gold:+$('#opt-gold').value,seconds:+$('#opt-seconds').value};
}
function joinBox(code=''){
  ArcadeRoomEntry.join({name:nick.value,code,submit(name,value){nick.value=name;enter('join',value)}});
}
function invite(){
 const field=document.createElement('input');
 field.value=location.origin+'/banner/?room='+state.code;
 field.style.cssText='position:fixed;left:-9999px';document.body.append(field);field.select();
 let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();
 if(ok)toast('邀请链接已复制');else show('邀请链接','<input readonly value="'+field.value+'">');
}
function lobbyView(){
 const {opts:o,users,host,code}=state;
 lobby.innerHTML=ArcadeLobby.render({code,host,me:state.me,users,max:counts[o.mode],fill:counts[o.mode],setup:'setup',
   summary:[R.maps[o.map],modes[o.mode],o.gold+' 金币',o.seconds?o.seconds+' 秒':'不限时',...(o.mode==='teams'?['蓝绿同盟 · 红紫同盟']:[])]});
}
function finalView(g){
 const winner=g.winner,win=g.players[state.me].team===winner,b=g.bridge;
 const result=b?(win?'守桥成功 · '+b.grade:'城防失守'):(win?'凯旋':'败北');
 const review=b?'<p>六回合守桥战 · '+(win?'B5 坚守六轮':esc(g.history[0].text))+'<br>'+
   (b.saved?(win?'E3 前哨村全程在手':'E3 前哨村尚在'): 'E3 前哨村曾失守')+'</p>':'';
 final.innerHTML='<div class="panel report"><h2>'+result+'</h2><p>'+R.maps[g.map]+' · 第 '+g.round+' 轮</p>'+
 review+'<div class="score"><span>阵营</span><span>击破</span><span>占领</span><span>军费</span></div>'+
 g.players.map((p,i)=>'<div class="score '+(p.team===winner?'winner':'')+'"><b>'+teamFlag(i)+esc(p.name)+'</b><span>'+p.kills+'</span><span>'+p.captures+'</span><span>'+p.spent+'</span></div>').join('')+
 '<div class="row">'+button('record','战报')+(b?button('quit','返回菜单')+button('again','重试战役','gold'):state.host?button('again',state.solo?'再战一局':'返回房间','gold'):button('quit','离开房间'))+'</div></div>';
}
function view(target){
 for(const el of [home,lobby,war,final])el.hidden=el!==target;
 document.body.classList.toggle('inside',target!==home);
 document.body.classList.toggle('fighting',target===war);
 $('#exit').classList.toggle('hallReturn',target===home);
 $('#exit span').textContent=target===home?'‹ 返回街机厅':target===war?'菜单':'离开';
 $('#topInfo').textContent=target===war?R.maps[state.game.map]+' · 第 '+state.game.round+' 轮':'';
 $('#chatBtn').hidden=!state?.code;
}
function toggleChat(show){
 $('#chat').hidden=!show;
 if(show){
   const s=$('#chatBtn sup');s.textContent='';s.hidden=true;
   const log=$('#messages');log.scrollTop=log.scrollHeight;
   if(matchMedia('(pointer:fine)').matches)$('#message').focus();
 }else $('#message').blur();
}
function receiveChat(m){
 if(!state?.code)return;
 const log=$('#messages'),row=document.createElement('div'),author=document.createElement('b'),bubble=document.createElement('span');
 author.style.color=A.light[m.seat];author.textContent=(m.mine?'我':m.name)+'　';bubble.textContent=m.text;
 row.append(author,bubble);log.append(row);
 if(log.childElementCount>100)log.firstElementChild.remove();
 log.scrollTop=log.scrollHeight;
 if(m.mine&&$('#message').value.trim()===m.text)$('#message').value='';
 if(!m.mine&&($('#chat').hidden||!$('#pad').hidden)){
   const badge=$('#chatBtn sup');badge.hidden=false;badge.textContent=Math.min(100,Number(badge.textContent)+1);
 }
}
function clearRoom(){
 state=null;pending=false;save('banner-ticket','',true);modal.close();Duel.stop();toggleChat(false);
 $('#messages').replaceChildren();$('#message').value='';$('#chatBtn sup').textContent='';$('#chatBtn sup').hidden=true;
 lobby.replaceChildren();final.replaceChildren();view(home);homeCard();history.replaceState(null,'','/banner/');
}
function connect(){
 if(away||ws?.readyState===0||ws?.readyState===1)return;
 const socket=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/banner/play','arcade.v2');
 window.ArcadeChat?.attach(socket);
 socket.onopen=()=>{
   const ticket=read('banner-ticket',true)||state?.ticket;
   if(ticket)send('resume',{ticket});
 };
 socket.onclose=()=>{
   if(ws!==socket||away)return;
   pending=false;
   if(state)toast('连接中断，正在恢复座位…');
   setTimeout(connect,1450);
 };
 socket.onmessage=e=>{
   if(socket!==ws)return;
   const m=JSON.parse(e.data);
   if(m.type==='error'){pending=false;toast(m.message);return}
   if(m.type==='chat')return receiveChat(m);
   if(m.type==='gone'){clearRoom();toast(m.reason);return}
   if(m.type!=='room')return;
   m.ticket??=state?.ticket;
   const prev=state,old=prev?.game,g=m.game;
   if(!prev||!old&&g||old&&!g||g?.phase==='end'&&old?.phase!=='end')modal.close();
   state=m;pending=false;if(m.ticket!==prev?.ticket)save('banner-ticket',m.ticket,true);due=m.remaining?Date.now()+m.remaining:0;
   $('#backTurn').hidden=!g||g.phase!=='play'||g.turn!==state.me;
   if(!g){view(lobby);lobbyView();return}
   if(g.phase==='end'){
     view(final);finalView(g);
     if(old?.phase!=='end')tone(g.winner===g.players[m.me].team?'win':'lose');
     if(m.ev?.kind==='attack'&&fx&&artReady)lastClash(g,m.ev);
     return;
   }
   view(war);redrawRoom(prev,m);
 };
}
function send(op,fields={}){
 if(ws?.readyState!==1){toast('正在连接，请稍后再试');connect();return false}
 ws.send(JSON.stringify({op,rev:state?.rev,...fields}));return true;
}
ArcadeLobby.identity();
function enter(op,code){
 const name=nick.value.trim();
 if(op!=='solo'&&!name){toast('请输入昵称');nick.focus();return}
 save('banner-name',name);send(op,{...prefs,name,code,face:ArcadeLobby.face()});
}
function quit(){
 if(ws?.readyState===1){send('leave');ws.close();ws=null}
 clearRoom();connect();
}
function leaveMenu(){
 if(!state)return;
 if(state.game?.phase!=='play'){quit();return}
 const solo=state.solo;
 show('战局菜单','<div class="stack">'+button('close','继续对战','gold')+button('manual','查看军书')+button('record','查看战报')+
  (solo||state.game.players[state.me].out?'':button('resign','投降'))+
  button('leaveConfirm',solo?'结束本局':'离开房间','danger')+'</div>');
}
function notes(on){
 if(on)modal.close();
 $('main').hidden=on;$('#pad').hidden=!on;document.title=on?'随手记':'王旗战纪';$('link[rel=icon]').href=on?'data:,':'/mark.svg';
 if(on){$('textarea').value=read('hall-notes')||'';$('textarea').focus()}
}
$('textarea').oninput=e=>save('hall-notes',e.target.value);
$('#exit').onclick=e=>{if(state){e.preventDefault();leaveMenu()}};
function record(){
 show('战报','<div class="records">'+(state.game.history.map(h=>'<p><small>第 '+h.round+' 轮</small>'+esc(h.text)+'</p>').join('')||'<p>双方正在集结。</p>')+'</div>');
}
const ops={
 brief:briefing,bridge:()=>send('solo',{campaign:'bridge',name:nick.value.trim()}),
 manual:handBook,setup,solo:()=>enter('solo'),create:()=>enter('create'),joinBox:()=>joinBox(),copy:invite,start:()=>send('start'),
 quit,again:()=>send('again'),close:()=>modal.close(),record,notes:()=>notes(true),return:()=>notes(false),
 leaveConfirm:()=>show('离开战场？','<p>'+(state.solo?'本局进度不会保留。':'离席后电脑将接手军队，无法再次入座。')+'</p><div class="row">'+button('close','取消')+button('quit','离开','danger')+'</div>'),
 resign:()=>show('确认投降？','<p>你将失去全部领地和部队。</p><div class="row">'+button('close','取消')+button('giveUp','投降','danger')+'</div>'),
 giveUp:()=>{modal.close();issue({kind:'resign'})},
 chat:()=>toggleChat($('#chat').hidden),sound:()=>{sound=!sound;save('banner-sound',sound?'on':'off');switches();tone('tap')},
 fx:()=>{fx=!fx;save('banner-fx',fx?'on':'off');switches();toast(fx?'战斗动画已开启':'战斗动画已关闭');if(!fx)Duel.stop()}
};
document.addEventListener('click',e=>{
 if(!audio&&window.AudioContext)audio=new AudioContext();
 const b=e.target.closest('button[data-do]');if(!b)return;
 ops[b.dataset.do]?.(b);
});
document.addEventListener('submit',e=>{
 e.preventDefault();
 switch(e.target.id){
   case 'settings':
     prefs=getOptions();save('banner-options',JSON.stringify(prefs));modal.close();homeCard();
     if(state?.host&&!state.game)send('settings',prefs);
     break;
   case 'compose':{
     const text=$('#message').value.trim();
     if(text&&send('chat',{text}))$('#message').focus();break;
   }
 }
});
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.metaKey||e.altKey||e.ctrlKey)return;
 if(e.key==='Escape'&&!$('#pad').hidden){notes(false);return}
 if(modal.open)return;
 if(e.key==='Escape'&&!$('#chat').hidden){toggleChat(false);return}
 if(e.target.matches('input,textarea,select')||e.repeat)return;
 if(e.code==='KeyB'){e.preventDefault();notes(true);return}
 if(!$('#pad').hidden)return;
 if(e.key==='Escape'&&!war.hidden){if(!$('#scene').hidden)Duel.stop();else if(!undo())leaveMenu();return}
 if(!war.hidden&&e.code==='KeyN')ops.next();
});
window.addEventListener('pagehide',()=>{away=true;ws?.close()});
window.addEventListener('pageshow',e=>{if(e.persisted){away=false;connect()}});
function boot(){
switches();homeCard();
if(/^\d{4}$/.test(intent)&&!read('banner-ticket',true))joinBox(intent);
A.ready.then(()=>{
 artReady=true;homeCard();
 if(!lobby.hidden)lobbyView();
 if(!war.hidden)redrawRoom(null,state);
 if($('#sample'))preview($('#sample'),getOptions());
}).catch(()=>toast('地图资源加载失败，请刷新重试'));
connect();
}
