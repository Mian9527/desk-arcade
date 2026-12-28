import {ParcelBoard} from './scene.js';
const P=Parcel,$=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const home=$('#home'),match=$('#match'),veil=$('#veil'),dialog=$('#modal'),pad=$('#pad'),stage=$('#stage');
const paths={
 back:'M20 12H4m7-7-7 7 7 7',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',speed:'M4 6l6 6-6 6m9-12 6 6-6 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01',
 team:'M10 8a3.4 3.4 0 1 1-6.8 0A3.4 3.4 0 1 1 10 8M1 20q0-6 6-6t6 6H1m13-15a3.5 3.5 0 1 1 0 7m2 2q6 0 6 6h-5',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 edit:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',pause:'M7 5h3v14H7zM15 5h3v14h-3z',close:'M6 6l12 12M6 18 18 6',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 flag:'M5 22V3c6-5 9 4 16 0v12c-7 4-10-5-16 0m0-6c6-5 9 4 16 0M10 3v11m6-9v11',switch:'M4 9q3-9 13-5l3 4h-6m6-5v5M20 15q-3 9-13 5l-3-4h6m-6 5v-5',
 copy:'M9 7V3h12v14h-3M3 7h12v14H3z',
 heart:'M12 21 3.6 13C-2 7.5 5 0 10 5l2 2 2-2C19 0 26 7.5 20.4 13z',
 play:'M6 3 21 12 6 21Z',tower:'M4 3h4v4h2V3h4v4h2V3h4v7l-2 2v9H6v-9l-2-2zm2 18h12m-8-1v-4h4v4',
 snow:'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1',
 return:'M10 4 2.5 11l7.5 7v-4c5.5 0 9.5 2.5 11.5 6C21.5 10 17 7 10 7z',
 box:'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 22V12m-5-7 10 5v4',
 coins:'M17 9a7 7 0 1 1-14 0 7 7 0 1 1 14 0M10 6v6m-4-3h8m4-1a7 7 0 1 1-10 9',
 down:'M6 9l6 6 6-6'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const escape=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const get=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const html=(el,s)=>{if(el._html!==s){el.innerHTML=s;el._html=s}};
const put=(el,s)=>{s=String(s);if(el.textContent!==s)el.textContent=s};
const show=(el,s)=>{el.hidden=!s;if(s)put(el,s)};
let sound=get('parcel-sound')==='1',audio,noticeTimer;
function soundUI(){
 for(const el of all('[data-act=sound]')){
  el.innerHTML=icon(sound?'sound':'mute');
  el.title=sound?'关闭音效':'打开音效';el.setAttribute('aria-label',el.title);
 }
}
function tone(hz,duration=.12,delay=0,end=hz,wave='sine'){
 if(!sound||!pad.hidden||document.hidden||!window.AudioContext)return;
 try{
  audio??=new AudioContext();
  if(audio.state==='suspended')audio.resume();
  const s=audio.currentTime+delay,o=audio.createOscillator(),v=audio.createGain();
  o.type=wave;o.frequency.setValueAtTime(hz,s);o.frequency.exponentialRampToValueAtTime(end,s+duration);
  v.gain.setValueAtTime(.096,s);v.gain.exponentialRampToValueAtTime(.0001,s+duration);
  o.connect(v);v.connect(audio.destination);o.start(s);o.stop(s+duration);
 }catch{}
}
function notice(s){
 clearTimeout(noticeTimer);show($('#toast'),s);noticeTimer=setTimeout(()=>show($('#toast'),''),1850);
}

let map=[0,1,2].includes(+get('parcel-map'))?+get('parcel-map'):0;
let level=get('parcel-level')&&P.levels[+get('parcel-level')]?+get('parcel-level'):0;
let size=get('parcel-size')==='4'?4:2;
let panel='',scene=null,game=null,state=null,me=0,watch=0,ws=null,host=false,turn=0,roomCode='';
let raf=0,paused=false,last=0,rest=0,shown=0,rate=1,latest=0,ended=false,dispatchUntil=0;
let scouting=false,returnHint='';
let slot=-1,kind=-1,hover=-1,over=-1,showTower='',targetOverride=-1,targetUntil=0;
const coin='<i class="coin"></i>',tip=$('#tip'),inspector=$('#inspector');
const maps=P.maps.map((m,id)=>{
 const tr=P.board(id);
 const path=tr.path.map((v,i)=>(i?'L':'M')+(v.x*5+55).toFixed(1)+' '+(v.z*4.6+30).toFixed(1)).join('');
 const a=tr.at(tr.len);
 return `<svg class="chart" aria-hidden="true" viewBox="0 0 110 60" preserveAspectRatio="none" style="background:${['#79c854','#efafc9','#326f80'][id]}"><path d="${path}" stroke="#70595560" style="stroke-width:12"/><path d="${path}" stroke="#ffdd9d" style="stroke-width:8"/><circle cx="${a.x*5+55}" cy="${a.z*4.6+30}" r="6" stroke="#fff7de" fill="#fd523a"/></svg>`;
});
function setup(){
 html($('#area'),maps[map]+P.maps[map].name);
 html($('#level'),icon('tower')+P.levels[level]+icon('switch'));
 html($('#size'),icon('team')+(size===2?'双人对决':'四人混战')+icon('switch'));
 $('#level').title='单人难度';
 $('#size').title='单人对局人数，空位由机器人补齐';
 set('parcel-map',map);set('parcel-size',size);set('parcel-level',level);
}
function modal(title,name,content,close='home',wide=false){
 scout(false);
 panel=name;tip.hidden=true;home.inert=match.inert=true;veil.hidden=false;veil.inert=!pad.hidden;
 dialog.dataset.screen=name;dialog.className=wide?'wide':'';
 dialog.innerHTML=`<div class="sheetHeading"><h2 id="headline">${title}</h2>${close?`<button class="exit" aria-label="关闭" data-act="${close}">${icon('close')}</button>`:''}</div>${content}`;dialog.scrollTop=0;
}
function dismiss(){
 panel='';veil.hidden=true;home.inert=match.inert=!pad.hidden;dialog.innerHTML='';delete dialog.dataset.screen;
}
function help(){
 modal('怪物快递 · 玩法','help',`<div class="manual" data-manual>
 <div>${icon('heart')}<p><b>守住邮局</b>每人有 20 点生命。撑过七波，生命最多的获胜。并列时依次比较攻破点数、寄件花费和消灭数。场上只剩一人就提前决胜。</p></div>
 <div>${icon('tower')}<p><b>建塔与升级</b>选底部的塔，再点地图上的 ＋。也可以先选地块。点击已有的塔可升级或出售，升至 3 级解锁特效。按 1 至 5 选塔。</p></div>
 <div>${icon('box')}<p><b>寄怪给对手</b>点右侧昵称选择对手，按住 Q 侦察。点怪物即可寄出。每 5 秒结算一次收入，寄怪能永久提高本局收入，最高 87。突破对方邮局每扣 1 点再赚 5 金币。</p></div>
 <div>${icon('return')}<p><b>拒收</b>按 F 或点击到件提示，支付整单寄怪价的 50%，退回在途最贵的一单。每局不限次数，同一包裹只能退一次。</p></div>
 <div>${icon('snow')}<p><b>全场急冻</b>空格冻住自己路上的怪物并扣除其最大生命的 14%，冷却 24 秒。Esc 打开菜单，B 切到随手记。联机时对战会继续。</p></div>
 </div><button data-act="home" class="go">知道了</button>`,'home',true);
}
ArcadeLaunchPanel({
  name:get('parcel-name')||ArcadeRoomEntry.nickname(),
  open:online,
  enterRoom:enter
});
function online(code='',preferred){
 const name=preferred||get('parcel-name')||ArcadeRoomEntry.nickname();
 modal('好友联机','online',ArcadeLobby.entry({name}));
 ArcadeLobby.identity();
 if(code)joinBox(code);else if(!name)$('#nick').focus();
}
function lobby(r){
 roundOff();map=r.map;setup();host=r.me===0;turn=0;roomCode=r.code;
 modal('房间 '+r.code,'lobby',ArcadeLobby.render({code:r.code,host,me:r.me,key:'act',leave:'home',
   users:r.names.map((name,i)=>({name,face:r.faces?.[i]})),fill:r.size,
   fields:{map:['地图',map,P.maps.map(m=>m.name)],size:['联机桌人数',r.size,{0:'仅真人',4:'电脑补至 4 人'}]},
   apply:v=>{
     if(+v.map!==r.map)send({op:'map',map:+v.map});
     if(+v.size!==r.size)send({op:'size',size:+v.size});
   }}),'',true);
}
async function invite(){
 const url=location.origin+'/parcel/?room='+roomCode;
 let ok=false;
 try{await navigator.clipboard.writeText(url);ok=true}catch{
  const a=document.createElement('textarea');a.value=url;a.style.cssText='position:fixed;opacity:0;left:0;top:0';
  document.body.append(a);a.select();try{ok=document.execCommand('copy')}catch{}a.remove();
 }
 if(ok)notice('邀请链接已复制');
 else if(panel==='lobby'){
  if(!$('#invite'))dialog.insertAdjacentHTML('beforeend','<input id="invite" aria-label="邀请链接" readonly>');
  $('#invite').value=url;$('#invite').select();notice('按 Ctrl + C 复制链接');
 }
}
function send(msg){if(ws?.readyState===1)ws.send(JSON.stringify(msg))}
function recordProgress(){
 if(game&&ws?.readyState===1)send({op:'journal',data:{phase:game.phase,map:game.map,time:Math.floor(game.time),wave:game.wave,loop:game.loop,winner:game.winner,players:game.players.map(p=>({hp:p.hp,cash:p.cash,income:p.income}))}});
}
setInterval(recordProgress,2000);
const seatKey='parcel-seat';
let seat=null,retryTimer,retryUntil=0;
function saveSeat(value){
 seat=value;
 try{
  if(value)sessionStorage.setItem(seatKey,JSON.stringify(value));
  else sessionStorage.removeItem(seatKey);
 }catch{}
}
function restoreSeat(){
 try{seat=JSON.parse(sessionStorage.getItem(seatKey))}catch{}
 if(seat?.ticket&&seat.code)reconnect();
}
function reconnect(){
 retryUntil||=Date.now()+30000;
 if(Date.now()>=retryUntil){stop();notice('重连超时，请重新进入房间');return}
 modal('正在重连','connecting','<div class="sub">正在恢复原座位…</div>');
 socket({op:'bind',code:seat.code,ticket:seat.ticket});
}
function disconnect(){
 clearTimeout(retryTimer);
 if(!ws)return;
 const prev=ws;ws=null;
 prev.onclose=prev.onmessage=prev.onerror=prev.onopen=null;prev.close();
}

function socket(enter){
 disconnect();
 const s=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/parcel/play','arcade.v2');
 window.ArcadeChat?.attach(s);
 s.onopen=()=>{if(ws===s)send(enter)};
 s.onmessage=e=>{
  if(ws!==s)return;
  const msg=JSON.parse(e.data);
  if(msg.ticket){
   roomCode=msg.code;saveSeat({code:roomCode,ticket:msg.ticket});retryUntil=0;
  }
  if(msg.type==='removed'){stop();notice(msg.message);return}
  if(msg.type==='error'){
   if(panel==='connecting'&&enter.op==='bind'){stop();notice(msg.message);return}
   if(panel==='connecting')online(enter.code);notice(msg.message);return;
  }
  if(msg.type==='lobby'){lobby(msg);return}
  if(msg.type==='waiting'){
   if(msg.paused){
    reset();targetOverride=-1;
    modal('等待同事重连','waiting','<div class="sub">已暂停，断线保座 30 秒</div><button class="ridge" data-act="home">退出房间</button>','');
   }else if(panel==='waiting')dismiss();
   return;
  }
  if(msg.type!=='frame')return;
  if(msg.snap)msg.view=SharedFrame.unpack(msg.snap,state);
  host=msg.host;
  if(turn!==msg.turn){
   turn=msg.turn;me=msg.me;map=msg.view.map;
   if(!begin(null,msg.view))return;
  }
  state=msg.view;latest=performance.now();
  if(state.phase==='end'){draw(.03);finish()}
 };
 s.onclose=e=>{
  if(ws!==s)return;ws=null;
  if(enter.op==='state')return;
  if(e.code===4001){stop();notice('座位已在其他连接恢复');return}
  if(seat){
   roundOff();turn=0;
   modal('连接中断','connecting','<div class="sub">正在尝试重连…</div>');
   retryTimer=setTimeout(reconnect,800);return;
  }
  stop();notice('联机已断开，请重新进入房间');
 };
}
function joinBox(code){
 const nick=$('#nick');
 ArcadeRoomEntry.join({name:nick.value,code,submit(name,value){nick.value=name;enter('join',value)}});
}
function enter(op,code){
 const name=$('#nick').value.trim();
 if(!name){notice('先填一个昵称');$('#nick').focus();return}
 set('parcel-name',name);
 modal('正在连接','connecting',`<div class="sub">正在进入房间…</div>`);
 socket({op,name,face:ArcadeLobby.face(),code,map});
}

function roundOff(){
 scout(false);
 cancelAnimationFrame(raf);raf=0;game=state=null;paused=false;
 home.hidden=false;match.hidden=true;last=rest=0;tip.hidden=inspector.hidden=true;
}
function stop(){
 if(seat)send({op:'leave'});
 saveSeat(null);retryUntil=0;
 disconnect();roundOff();turn=0;host=false;roomCode='';me=0;
 dismiss();setup();
}
function single(){
 stop();
 const g=P.make(crypto.getRandomValues(new Uint32Array(1))[0],map,['我'],size,level);
 if(begin(g,g))socket({op:'state',active:true});
}
function begin(local,snap){
 paused=ended=false;watch=me;game=local;state=snap;shown=0;dispatchUntil=0;rate=1;
 slot=kind=hover=over=targetOverride=-1;targetUntil=0;showTower='';
 match.hidden=false;home.hidden=true;dismiss();
 inspector.hidden=tip.hidden=$('#dispatch').hidden=$('#toast').hidden=true;
 returnHint='';$('#incoming').dataset.view='';$('#incoming').dataset.box='';$('#incoming').replaceChildren();$('#dispatch').replaceChildren();$('#speed').hidden=!game;put($('#speed'),'1×');
 try{
  scene??=new ParcelBoard($('#ground'),$('#field'),$('#fx'),$('#mini'));
  scene.prepare(map);cards();draw(.03);
 }catch(e){
  console.error(e);stop();scene=null;
  modal('无法启动战场','error','<p class="sub">请确认浏览器已启用硬件加速和 WebGL，重新加载后再试。</p>');return false;
 }
 rest=0;last=latest=performance.now();
 cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
 return true;
}
function ready(){
 if(!game||game.phase!=='plan')return;
 while(game.phase==='plan')P.step(game);
 reset();draw(.023);
}
function pause(){
 if(!state||panel||state.phase==='end')return;
 paused=!!game;
 modal(paused?'已暂停':'联机对战中','pause',`<div class="stack">
 <div class="sub">${P.maps[map].name}　${game?P.levels[level]:'房间 '+roomCode}　${state.wave?'第 '+state.wave+' 波':'备战中'}</div>
 <div class="sub">1–5 选塔　空格 急冻　F 拒收　B 随手记</div>
 ${game?'':'<div class="sub">比赛仍在继续，退出后由机器人接管。</div>'}
 <button class="go" data-act="resume">${icon('play')}继续对战</button>
 <div class="row">${game?'<button class="ridge" data-act="solo">重新开局</button>':''}<button class="ridge" data-act="home">退出对战</button></div>
 </div>`,'resume');
}
function resume(){paused=false;last=performance.now();dismiss()}
function notes(on){
 scout(false);
 if(on&&game&&!panel)pause();
 tip.hidden=true;pad.hidden=!on;veil.inert=on;home.inert=match.inert=on||!!panel;document.title=on?'随手记':'怪物快递';
 $('link[rel=icon]').href=on?'data:,':'/mark.svg';
 if(on){$('textarea').value=get('hall-notes');$('textarea').focus()}
 else $('textarea').blur();
}
function finish(){
 if(!state||state.phase!=='end')return;
 cancelAnimationFrame(raf);raf=0;
 const p=state.players[me],win=me===state.winner,tie=state.winner===-1;
 if(!ended){
  ended=true;
  if(game){recordProgress();send({op:'state',active:false});disconnect()}
  (win?[523,659,784,1046]:[494,392,330]).forEach((hz,i)=>tone(hz,.34,i*.12));
 }
 const list=[...state.players].sort((a,b)=>a.rank-b.rank);
 modal(win?'邮局守住了！':tie&&p.rank===1?'并列第一':'第 '+p.rank+' 名','finish',`<div class="stack">
 <div class="sub">${P.maps[map].name}　${state.reason==='survival'?'淘汰决胜':'七波结算'}　${Math.ceil(state.time)} 秒</div>
 <div class="results"><div><b></b><span>快递员</span><span>生命</span><span>攻破</span><span>寄费</span><span>消灭</span></div>${list.map(a=>`<div class="${a.id===me?'mine':''}"><b>${a.rank}</b><span>${escape(a.name)}${a.bot?' · AI':''}</span><strong>${a.hp}</strong><strong>${a.damage}</strong><strong>${a.trade}</strong><strong>${a.kills}</strong></div>`).join('')}</div>
 <div class="sub">共寄出 ${p.sent} 单　拒收 ${p.returned} 单　最终收入 +${p.income} / 5 秒</div>
 <div class="row"><button class="ridge" data-act="home">返回首页</button>${game?'<button class="go" data-act="solo">再来一局</button>':host?'<button class="go" data-act="again">返回房间</button>':'<span class="sub">等待房主返回房间</span>'}</div></div>`,'',true);
}

function scout(on){
 if(on&&(!state||panel||!pad.hidden||!state.players[me].hp||state.phase==='end'||!target()))return;
 if(scouting===on)return;
 scouting=on;stage.classList.toggle('scout',on);
 reset();tip.hidden=true;
 if(state?.players[me].hp)watch=scouting?target().id:me;
}
const remote=$('#remote');
remote.addEventListener('pointerdown',e=>{if(e.button===0){remote.setPointerCapture(e.pointerId);scout(true)}});
for(const event of ['pointerup','pointercancel','lostpointercapture'])remote.addEventListener(event,()=>scout(false));
document.addEventListener('keyup',e=>{if(e.code==='KeyQ')scout(false)});
window.addEventListener('blur',()=>scout(false));
function monitor(s,p,opp){
 remote.disabled=!p.hp;
 put($('#spy'),p.hp?(scouting?'松开返回':'按住 Q 侦察'):'我的防线');
 const pending=p.hp&&opp?P.incoming(s,opp.id)[0]:null;
 show($('#canReturn'),!p.hp?'已淘汰':pending?.from===me?
  (opp.cash>=P.returnFee(pending.pack)?'对手可拒收':'对手金币不足'):'');
 const shipment=$('#shipment');
 const pack=s.q.find(a=>a.box&&a.from===me&&a.to===opp?.id);
 shipment.hidden=!pack;
 if(pack){
  const item=P.cargo[pack.pack],remaining=Math.max(0,pack.at-s.time);
  const name=P.units[item.kind].name;
  html(shipment,`<i style="transform:scaleX(${P.clamp(1-remaining/(pack.back?2.6:4.2),0,1).toFixed(3)})"></i>${pack.back?'退回':'在途'} ${name}　${remaining.toFixed(1)}s`);
 }
}

function draw(dt){
 const s=state,p=s.players[me],events=s.events.filter(e=>e.id>shown);
 if(events.length)shown=events.at(-1).id;
 if(scouting&&(!p.hp||!target()))scout(false);
 if(scouting)watch=target().id;
 if(!p.hp&&!s.players[watch]?.hp){
  if(watch===me)reset();
  watch=s.players.find(a=>a.hp>0)?.id??me;
 }
 const opp=target(),watched=s.players[watch];
 scene.draw(s,watch,p.hp&&!scouting?opp:p,events,dt,{slot,kind,hover,over});
 update(s,p,opp,watched,events);
}
function refreshUI(){
 const p=state.players[me];
 update(state,p,target(),state.players[watch],[]);
}
function frame(now){
 if(!state||ended)return;
 const dt=Math.min(.25,Math.max(0,(now-last)/1000));last=now;
 if(!paused){
  if(game&&game.phase==='play'){
   rest+=dt*rate;
   while(rest>=P.DT&&game.phase==='play'){P.step(game);rest-=P.DT}
  }
  if(pad.hidden&&!document.hidden)draw(dt*(game?rate:1));
  if(state.phase==='end'){finish();return}
 }
 raf=requestAnimationFrame(frame);
}
function target(){
 const p=state.players[me];
 if(!p.hp)return state.players[watch];
 const to=performance.now()<targetUntil?targetOverride:p.target;
 return state.players[to]?.hp?state.players[to]:P.opponents(state,me)[0];
}
function control(op,fields={}){
 if(!state||panel||state.phase==='end'||!state.players[me].hp)return false;
 const cmd={op,...fields};
 if(op==='return')cmd.boxId=Number($('#incoming').dataset.box)||0;
 if(game){
  const error=P.issue(game,me,cmd);
  if(error){notice(error);return false}
  queueMicrotask(()=>{if(game&&state&&!ended)refreshUI()});
 }else {
  if(ws?.readyState!==1){notice('连接已断开');return false}
  send({op:'control',cmd});
  if(op==='target'){targetOverride=cmd.to;targetUntil=performance.now()+990}
 }
 return true;
}
function dispatch(line,duration=1950){
 const el=$('#dispatch');show(el,line);dispatchUntil=performance.now()+duration;
}
function reset(){
 slot=kind=hover=over=-1;inspector.hidden=tip.hidden=true;showTower='';
}
function buy(type){
 if(!state?.players[me].hp||scouting)return;
 if(slot>=0&&!state.players[me].towers[slot]){
  if(control('build',{type,slot}))reset();
  return;
 }
 slot=-1;inspector.hidden=true;kind=kind===type?-1:type;
}
function select(i){
 if(!state?.players[me].hp||scouting)return;
 const t=state.players[me].towers[i];
 if(t){
  kind=-1;slot=i===slot?-1:i;showTower='';inspect();
 }else if(kind>=0){
  if(control('build',{type:kind,slot:i}))reset();
 }else{slot=i===slot?-1:i;inspector.hidden=true}
}
function inspect(){
 if(slot<0||!state?.players[me].towers[slot]){inspector.hidden=true;return}
 const t=state.players[me].towers[slot],d=P.statsFor(t.type,t.lvl),next=d.up?P.statsFor(t.type,t.lvl+1):null;
 const key=[slot,d.id,t.lvl,state.players[me].cash>=d.up].join();
 if(inspector.hidden||showTower!==key){
  inspector.hidden=false;showTower=key;
  inspector.innerHTML=`<button class="exit" data-act="cancel" aria-label="收起">${icon('close')}</button>
  <h3>${d.name}　${t.lvl} 级</h3>
  <p>${d.desc}</p>
  <div class="stat">伤害 ${d.power}${next?' → '+next.power:''}　射程 ${d.range.toFixed(1)}${next?' → '+next.range.toFixed(1):''}</div>
  <p>满级 · ${d.skill}</p>
  <div class="row"><button class="ridge" data-act="sell">卖 +${Math.floor(t.spent*.75)}</button>
  ${next?`<button class="go" data-act="upgrade" ${state.players[me].cash<d.up?'disabled':''}>升级 ${coin}${d.up}</button>`:'<b>已满级</b>'}</div>`;
 }
 const {x,y}=scene.pad(slot),w=inspector.offsetWidth,h=inspector.offsetHeight;
 inspector.style.left=P.clamp((x<scene.w*.5?x+scene.scale:x-scene.scale-w),6,scene.w-w-6)+'px';
 inspector.style.top=P.clamp(y-h*.61,6,scene.h-h-6)+'px';
}


let pads=[],shop=[],cargo=[],tabs=[],padKey='';
function cards(){
 const icons=scene.icons;
 $('#shop').innerHTML=P.towers.map((a,i)=>`<button data-act="tower" data-i="${i}" style="--tone:${a.color}" aria-label="选择${a.name}"><kbd>${i+1}</kbd>
 <img draggable="false" alt="" src="${icons.towers[i]}"><div class="item"><b>${a.name}</b><span class="price">${coin}${a.cost}</span></div></button>`).join('');
 $('#cargo').innerHTML=P.cargo.map((a,i)=>{
  const u=P.units[a.kind];
  return `<button data-act="post" data-i="${i}" style="--tone:${u.color}" aria-label="寄出${u.name}"><i class="cd"></i>
  <img draggable="false" alt="" src="${icons.units[a.kind]}"><div class="item"><b>${u.name}${a.n>1?`<em>×${a.n}</em>`:''}</b><small></small></div><span class="price"></span></button>`;
 }).join('');
 $('#targets').innerHTML=state.players.filter(x=>x.id!==me).map(a=>`<button data-act="target" data-i="${a.id}" style="--tone:${P.colors[a.id]}" title="查看对手防线"><span></span><b>${icon('heart')}<strong></strong></b></button>`).join('');
 $('#pads').innerHTML=P.board(map).slots.map((v,i)=>`<button data-act="spot" data-i="${i}"></button>`).join('');
 pads=all('#pads button');shop=all('#shop button');cargo=all('#cargo button');tabs=all('#targets button');padKey='';
 put($('#owner'),state.players[me].name);$('#owner').style.borderColor=P.colors[me];
}
function positionPads(p){
 const k=[scene.w,scene.h,watch,...p.towers.map(t=>t?.type)].join();
 if(k===padKey)return;padKey=k;
 for(const [i,b] of pads.entries()){
  const t=p.towers[i],v=scene.pad(i,t?.84:.29),scale=scene.scale;
  const label=t?P.towers[t.type].name:'空地';
  b.setAttribute('aria-label',label+' '+(i+1));b.style.left=v.x+'px';b.style.top=v.y+'px';
  b.style.width=scale*1.58+'px';b.style.height=scale*(t?1.99:1.36)+'px';
 }
}
function tips(b){
 const op=b.dataset.act,i=+b.dataset.i;let title='',text='',more='';
 const p=state?.players[me];if(!p||panel||!pad.hidden||b.id==='incoming')return;
 if(op==='tower'){
  const t=P.towers[i];title=t.name;text=t.desc;more=`伤害 ${t.power}　射程 ${t.range.toFixed(1)}　间隔 ${t.delay} 秒`;
  over=i;
 }else if(op==='post'){
  const a=P.cargo[i],u=P.units[a.kind];title=u.name;text=a.desc;more=`${a.cost} 金币　冷却 ${a.cd} 秒　突破扣 ${u.hurt} 点`;
 }else if(op==='freeze'){
  title='急冻 · 空格';text='全场怪物损失 14% 最大生命并冻结 2.6 秒，首领冻结 1.7 秒。';more='冷却 24 秒';
 }else if(op==='return'){
  title='拒收 · F';text='花整单寄怪价的 50%，把在途最贵的一单退给寄件人。退件不能再次拒收。';more='按单付费，次数不限';
 }else return;
 tip.innerHTML=`<div class="hinthead">${title}</div><p>${text}</p><div class="stat">${more}</div>`;tip.hidden=false;
 const r=b.getBoundingClientRect(),w=tip.offsetWidth,h=tip.offsetHeight;
 tip.style.left=P.clamp(op==='post'?r.left-w-13:r.left+(r.width-w)/2,9,innerWidth-w-9)+'px';
 tip.style.top=P.clamp(op==='post'?r.top+(r.height-h)/2:r.top-h-12,8,innerHeight-h-8)+'px';
}
function cue(s,p,events){
 for(const e of events){
  if(e.type==='wave'){
   if(e.wave>1)dispatch('第 '+e.wave+' 波 · '+s.plan[e.wave-1].name,1220);
   tone(523,.17);tone(698,.23,.13);
  }
  if(e.type==='post'||e.type==='return'){
   const u=P.units[P.cargo[e.pack].kind];
   if(e.from===me){
    const fee=e.type==='return'?'　−'+e.fee+' 金币':'';
    dispatch((e.type==='return'?'已退回 ':'已寄出 ')+u.name+' → '+s.players[e.to].name+fee);
    tone(560,.17,0,830);tone(985,.18,.09);
   }
   if(e.to===me){tone(311,.23);tone(311,.23,.23);tone(440,.25,.46)}
  }
  if(e.type==='leak'&&e.from===me){
   dispatch('攻破 '+s.players[e.seat].name+'　+'+e.hurt*5+' 金币',1210);tone(1354,.17);
  }
  if(e.seat!==me)continue;
  if(e.type==='income'){
   tone(1050,.135);tone(1570,.125,.068);
   const mark=document.createElement('span');mark.className='earnings';mark.textContent='+'+e.coins;
   $('.money').append(mark);mark.addEventListener('animationend',()=>mark.remove(),{once:true});
  }
  if(['upgrade','build','sell'].includes(e.type)){tone(383,.1);tone(565,.16,.068);tone(756,.2,.135)}
  if(e.type==='freeze')tone(1577,.64,0,233);
  if(e.type==='leak'){tone(224,.29,0,73,'triangle');$('#life').animate([{transform:'scale(1.25)'},{transform:'none'}],{duration:289})}
  if(e.type==='kill'&&e.coins>5){tone(815,.12);tone(1265,.2,.083)}
 }
}
function update(s,p,opp,watched,events){
 const now=performance.now(),prep=s.phase==='plan';
 const finished=s.time>=P.LAST,canPost=!prep&&!finished&&p.hp>0;
 const timer=prep?Math.ceil(-s.time):Math.ceil(s.wave*P.PERIOD-s.time);
 cue(s,p,events);
 if(now>dispatchUntil)$('#dispatch').hidden=true;
 put($('#hp'),p.hp);put($('#cash'),p.cash);
 put($('#income'),s.time>=120?'已结清':'+'+p.income+' / 5秒');
 $('#payment i').style.transform='scaleX('+(prep||s.time>=120?1:Math.max(0,s.time%5/5))+')';
 put($('#wave'),prep?'布置防线':`第 ${s.wave} / ${P.WAVES} 波`);
 put($('#waveName'),prep?P.maps[s.map].name:finished?'最后清场':s.plan[s.wave-1].name);
 put($('#time'),!game&&now-latest>2800?'同步中':prep&&game?'':timer>0?timer+'s':'');
 $('#waves i').style.transform='scaleX('+(prep?(game?1:-s.time/P.PREP):P.clamp(1-(s.wave*P.PERIOD-s.time)/P.PERIOD,0,1))+')';
 $('#ready').hidden=!(prep&&game);
 positionPads(watched);monitor(s,p,opp);
 $('#pads').inert=!p.hp||scouting;
 $('#life').classList.toggle('warn',p.hp<=6);
 for(const [i,b] of shop.entries()){
  b.classList.toggle('poor',p.cash<P.towers[i].cost);b.classList.toggle('on',kind===i);b.disabled=!p.hp||scouting;
 }
 for(const b of tabs){
  const a=s.players[+b.dataset.i];put(b.querySelector('span'),a.name+(a.bot?' · AI':''));
  put(b.querySelector('strong'),a.hp||'淘汰');b.disabled=!a.hp;b.classList.toggle('on',opp?.id===a.id);
 }
 put($('#dest'),!p.hp?'已淘汰':finished?'已停运':prep?'发车后可寄':'寄给 '+(opp?.name||'—'));
 for(const [i,btn] of cargo.entries()){
  const a=P.cargo[i],cool=P.wait(s,p,i),lock=a.open>Math.max(s.wave,1);
  const wait=canPost&&cool>.001&&!lock;
  const money=btn.querySelector('.price');
  html(money,lock?`第${a.open}波`:wait?Math.ceil(cool)+'s':coin+a.cost);
  money.classList.toggle('wait',lock||wait);
  const add=Math.min(a.add,87-p.income);
  put(btn.querySelector('small'),add?'收入 +'+add:'收入已满');
  btn.classList.toggle('poor',p.cash<a.cost);
  btn.classList.toggle('locked',lock||finished);
  btn.querySelector('.cd').style.transform='scaleX('+(wait?Math.min(1,cool/a.cd):0)+')';btn.disabled=!p.hp;
 }
 const seconds=Math.max(0,p.freeze-s.time),chilling=!prep&&seconds>.001;
 put($('#freeze small'),chilling?Math.ceil(seconds)+'s':'空格');
 $('#freeze').classList.toggle('used',chilling);$('#freeze').disabled=!p.hp;
 const eligible=P.incoming(s,me)[0],alert=$('#incoming');
 const a=eligible||s.q.find(a=>a.to===me&&a.box);
 const fee=eligible?P.returnFee(eligible.pack):0;
 const short=Math.max(0,fee-p.cash);
 const hint=P.returnShortage(fee,p.cash);
 if(hint!==returnHint){
  const toast=$('#toast');
  if(returnHint&&!toast.hidden&&toast.textContent===returnHint)show(toast,hint);
  returnHint=hint;
 }
 alert.hidden=!p.hp||!a;
 if(!alert.hidden){
  alert.classList.toggle('passive',!fee);
  alert.classList.toggle('returned',a.back);
  alert.tabIndex=fee?0:-1;
  const item=P.cargo[a.pack],u=P.units[item.kind];
  const text=a.back?'退件':escape(s.players[a.from]?.name||'对手')+' 寄来';
  const key=[turn,a.id,a.pack,a.from,a.back,fee,short].join('.');
  if(alert.dataset.view!==key){
   alert.dataset.view=key;alert.dataset.box=fee?a.id:'';
   const price=fee?`<kbd>${short?'':'F '}拒收 ${fee} 金币${short?' · 差 '+short:''}</kbd>`:'';
   alert.innerHTML=`<img alt="" src="${scene.icons.units[item.kind]}"><span>${text} ${u.name}${item.n>1?' ×'+item.n:''}</span><strong></strong>${price}`;
  }
  put(alert.querySelector('strong'),Math.max(.1,a.at-s.time).toFixed(1)+'s');
 }
 const refuse=$('#refuse');
 put(refuse.querySelector('small'),short?'差 '+short+' 金':fee?'F · '+fee+' 金':'F · 半价');
 refuse.disabled=!p.hp;
 refuse.classList.toggle('lit',!!fee&&!short);
 refuse.classList.toggle('poor',!!short);
 const guide=$('#guide');let help='';
 if(s.phase==='end')help='';
 else if(!p.hp)help='已淘汰 · 正在观战 '+escape(watched.name)+'　点击右侧昵称切换';
 else if(scouting)help='侦察 <b>'+escape(watched.name)+'</b>　生命 '+watched.hp+'　收入 +'+watched.income+' / 5秒';
 else if(kind>=0)help=`已选 <b>${P.towers[kind].name}</b>，点击 ＋ 建造`;
 else if(slot>=0&&!p.towers[slot])help='点击下方防御塔，或按 <b>1–5</b> 建造';
 else if(prep&&slot<0)help=p.towers.filter(Boolean).length===1?'先选底部的塔，再点 <b>＋</b> 建造':game?'点击已有的塔升级，准备好后点 <b>立即发车</b>':'等待发车，可继续建造';
 else if(!prep&&s.time<7&&!p.sent&&slot<0)help='点右侧怪物寄给对手，<b>提高每次收入</b>';
 guide.hidden=!help||!alert.hidden;if(!guide.hidden)html(guide,help);
 if(slot>=0)inspect();
}


function click(op,i){
 switch(op){
  case 'prev':map=(map+P.maps.length-1)%P.maps.length;setup();break;
  case 'next':map=(map+1)%P.maps.length;setup();break;
  case 'level':level=(level+1)%P.levels.length;setup();break;
  case 'size':size=size===2?4:2;setup();break;
  case 'sound':sound=!sound;set('parcel-sound',sound?'1':'0');soundUI();tone(640);return;
  case 'help':help();break;
  case 'notes':notes(true);break;
  case 'back':notes(false);break;
  case 'home':stop();break;
  case 'online':online();break;
  case 'create':enter(op);break;
  case 'join':joinBox();break;
  case 'map':send({op:'map',map:i});break;
  case 'fill':send({op:'size',size:i});break;
  case 'start':case 'again':send({op});break;
  case 'copy':invite();break;
  case 'solo':single();break;
  case 'ready':ready();break;
  case 'speed':if(game){rate=rate===2?1:2;put($('#speed'),rate+'×')}break;
  case 'pause':pause();break;
  case 'resume':resume();break;
  case 'cancel':reset();break;
  case 'tower':buy(i);break;
  case 'spot':select(i);break;
  case 'upgrade':control('upgrade',{slot});break;
  case 'sell':if(control('sell',{slot}))reset();break;
  case 'return':case 'freeze':control(op);break;
  case 'target':
    if(state.players[me].hp)control('target',{to:i});
    else if(state.players[i].hp){watch=i;reset()}
    break;
  case 'post':control('post',{to:target()?.id,type:i});break;
 }
 if(!['notes','back','sell','upgrade','freeze','return','post','solo'].includes(op))tone(510,.072,0,663);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(b&&!b.disabled){click(b.dataset.act,+b.dataset.i);return}
 if(e.target===$('#pads'))reset();
});
document.addEventListener('pointerover',e=>{
 const b=e.target.closest('button[data-act]');
 if(!b||b.contains(e.relatedTarget))return;
 if(b.dataset.act==='spot'){hover=+b.dataset.i;return}
 tips(b);
});
document.addEventListener('pointerout',e=>{
 const b=e.target.closest('button[data-act]');if(!b||b.contains(e.relatedTarget))return;
 if(b.dataset.act==='spot')hover=-1;
 if(b.dataset.act==='tower')over=-1;
 tip.hidden=true;
});
stage.addEventListener('contextmenu',e=>{e.preventDefault();reset()});
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
 const key=e.code;
 if(!pad.hidden){if(key==='Escape'){e.preventDefault();notes(false)}return}
 if(key==='Escape'){
  e.preventDefault();if(scouting){scout(false);return}
  if(panel==='pause')resume();
  else if(panel&&panel!=='finish')stop();
  else if(!panel&&state){if(slot>=0||kind>=0)reset();else pause()}
  return;
 }
 if(e.target.matches('input,textarea')){
  if(key==='Enter'&&panel==='online')enter('create');
  return;
 }
 if(key==='KeyB'){e.preventDefault();notes(true);return}
 if(!state||panel||!state.players[me].hp)return;
 if(key==='KeyQ'){e.preventDefault();scout(true)}
 if(key==='Space'){e.preventDefault();control('freeze')}
 if(key==='KeyF'){e.preventDefault();control('return')}
 if(/^Digit[1-5]$/.test(key))buy(+key.slice(-1)-1);
});
$('textarea').oninput=e=>set('hall-notes',e.target.value);
window.addEventListener('resize',()=>{if(state){scene.resize();padKey='';tip.hidden=true;draw(.016)}});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&game&&game.phase==='play'&&!panel)pause()});
window.addEventListener('pagehide',()=>{disconnect()});
window.addEventListener('pageshow',e=>{if(e.persisted){roundOff();turn=0;dismiss();restoreSeat()}});
for(const el of all('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
setup();soundUI();
if(window.seatScreen)socket({});
const query=new URLSearchParams(location.search).get('room');
if(/^\d{4}$/.test(query||'')){saveSeat(null);online(query);history.replaceState(null,'',location.pathname)}else restoreSeat()
