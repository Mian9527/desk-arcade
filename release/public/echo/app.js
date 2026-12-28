import {ClockArena,itemIcons} from './scene.js';
const E=TimeEcho,Net=EchoNet,pipe=new Net.Playout(),blend=new Net.Blend(),$=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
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
 play:'M6 3 21 12 6 21Z' ,
 return:'M10 4 2.5 11l7.5 7v-4c5.5 0 9.5 2.5 11.5 6C21.5 10 17 7 10 7z',
 down:'M6 9l6 6 6-6'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const escape=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const get=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const html=(el,s)=>{if(el._html!==s){el.innerHTML=s;el._html=s}};
const put=(el,s)=>{s=String(s);if(el.textContent!==s)el.textContent=s};
const show=(el,s)=>{el.hidden=!s;if(s)put(el,s)};
let sound=get('echo-sound')==='1',audio,noticeTimer;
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

let map=[0,1,2].includes(+get('echo-map'))?+get('echo-map'):0;
let level=get('echo-level')&&E.levels[+get('echo-level')]?+get('echo-level'):0;
let size=get('echo-size')==='4'?4:2;
let panel='',scene=null,game=null,state=null,me=0,ws=null,host=false,turn=0,roomCode='';
let raf=0,paused=false,last=0,rest=0,latest=0,ended=false;

Object.assign(paths,{
 box:'M12 2 2 7v10l10 5 10-5V7zM2 7l10 5 10-5M12 22V12m-5-7 10 5v4',
 target:'M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M12 1v5m0 12v5M1 12h5m12 0h5m-10 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
 dash:'M6 3h6l7 9-7 9H6l7-9ZM2 7l4 5-4 5M17 5l5 7-5 7',
 warp:'M4 9A9 9 0 1 1 4 16M3 3v7h7m2-3v6l4 2',
 gem:'M12 1 3 12l9 11 9-11Zm0 0-4 11 4 11 4-11ZM3 12h18',
 film:'M2 4h20v16H2Zm3 0v16M19 4v16M2 9h3m-3 6h3m14-6h3m-3 6h3M10 9l5 3-5 3z'
});
const tip=$('#tip');
const maps=E.maps.map((m,id)=>{
 const walls=m.walls.map(([x,z,w,h])=>`<rect x="${50+(x-w/2)*3.7}" y="${29+(z-h/2)*3.7}" width="${w*3.7}" height="${h*3.7}" rx="1.5" fill="#b8ecfc" stroke="none"/>`).join('');
 return `<svg class="mapmini" aria-hidden="true" viewBox="0 0 100 58">
 <rect x="1" y="1" width="98" height="56" rx="9" fill="${['#21475b','#16495d','#472b50'][id]}" stroke="#89cad9"/>
 <circle cx="50" cy="29" r="18" stroke="#a1ebff" opacity=".28"/><circle cx="50" cy="29" r="10" stroke="#ffdf81" opacity=".5"/>
 <path d="M50 22v7l6 3" style="stroke:#ffcf68;stroke-width:3"/>${walls}
 <circle cx="9" cy="41" r="3.7" stroke="none" fill="#58f4ff"/><circle cx="91" cy="17" r="3.7" stroke="none" fill="#ff6a87"/></svg>`;
});
function setup(){
 html($('#area'),maps[map]+E.maps[map].name);
 html($('#level'),icon('clock')+E.levels[level]+icon('switch'));
 html($('#size'),icon('team')+(size===2?'双人对决':'四人混战')+icon('switch'));
 $('#level').title='单人难度';
 $('#size').title='单人对局人数，空位由机器人补齐';
 set('echo-map',map);set('echo-size',size);set('echo-level',level);
}
function modal(title,name,content,close='home',wide=false){
 panel=name;tip.hidden=true;home.inert=match.inert=true;veil.hidden=false;veil.inert=!pad.hidden;
 dialog.dataset.screen=name;dialog.className=wide?'wide':'';
 dialog.innerHTML=`<div class="sheetHeading"><h2 id="headline">${title}</h2>${close?`<button class="exit" aria-label="关闭" data-act="${close}">${icon('close')}</button>`:''}</div>${content}`;dialog.scrollTop=0;
}
function dismiss(){
 panel='';veil.hidden=true;home.inert=match.inert=!pad.hidden;dialog.innerHTML='';delete dialog.dataset.screen;
}

function help(){
 modal('时间分身 · 玩法','help',`<div class="manual" data-manual>
 <div>${icon('clock')}<p><b>10 秒一轮</b>每轮留下一个分身，之后每轮都按原路线移动，向原来的方向射击。试试先守路口，下一轮让分身掩护你抢核心。</p></div>
 <div>${icon('target')}<p><b>移动与开火</b>WASD 或方向键移动。默认自动瞄准射击，按住鼠标左键手动瞄准。数字键 1、2、3 切换双枪、霰弹和光束。</p></div>
 <div>${icon('warp')}<p><b>穿越火线</b>空格或右键冲刺，闪避子弹并撞伤敌人。每轮可按一次 Q，回到 2 秒前的位置，最多恢复 36 点生命。</p></div>
 <div>${icon('gem')}<p><b>抢分</b>金色核心随机刷新，本体独占 0.4 秒得 3 分。击倒本体得 4 分，打散分身得 1 分。分身得分归你，被打散后 2 秒重聚。</p></div>
 <div>${icon('flag')}<p><b>六轮定胜负</b>总分最高获胜。同分依次比击倒数、核心数、倒下次数少。Esc 菜单，B 随手记。联机时对战会继续。</p></div>
 </div><div class="row"><button class="ridge" data-act="items">${icon('box')}随机道具</button><button data-act="home" class="primary">知道了</button></div>`,'home',true);
}

function itemGuide(){
 const list=E.items.map((it,i)=>`<div style="--item:${it.color}">
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="${itemIcons[i]}"/></svg>
  <p><b>${it.name}</b>${it.desc}</p></div>`).join('');
 modal('随机道具','items',`<p class="sub">本体碰到就能拾取。四人局每轮 3 件，其他对局每轮 2 件。</p>
 <div class="manual pickups">${list}</div>
 <div class="row"><button class="ridge" data-act="itemBack">${icon('back')}${state?'返回菜单':'返回玩法'}</button>
 <button data-act="${state?'resume':'home'}" class="primary">${state?'继续对战':'明白了'}</button></div>`, 'itemBack',true);
}
function itemBack(){
 if(state){dismiss();pause()}else help();
}
function status(s,p){
 const out=[];
 const add=(i,text)=>out.push(`<span style="--item:${E.items[i].color}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${itemIcons[i]}"/></svg>${text}</span>`);
 if(p.guard>0)add(0,'护盾 '+p.guard);
 if(p.speed>0)add(2,`疾跑 ${(p.speed/E.HZ).toFixed(1)}s`);
 if(p.rapid>0)add(3,`连射 ${(p.rapid/E.HZ).toFixed(1)}s`);
 const last=s.events.findLast(e=>e.type==='pickup'&&e.owner===me);
 if(last&&last.kind===4)add(4,'脉冲清弹');
 else if(last&&last.kind===1&&out.length<3)add(1,'生命恢复');
 const bar=$('#buffs');
 bar.hidden=!out.length;html(bar,out.join(''));
}

ArcadeLaunchPanel({
  name:get('echo-name')||ArcadeRoomEntry.nickname(),
  open:online,
  enterRoom:enter
});
function online(code='',preferred){
 const name=preferred||get('echo-name')||ArcadeRoomEntry.nickname();
 modal('好友联机','online',ArcadeLobby.entry({name}));
 ArcadeLobby.identity();
 if(code)joinBox(code);else if(!name)$('#nick').focus();
}
function lobby(r){
 roundOff();map=r.map;setup();host=r.me===0;turn=0;roomCode=r.code;
 modal('房间 '+r.code,'lobby',ArcadeLobby.render({code:r.code,host,me:r.me,key:'act',leave:'home',
   users:r.names.map((name,i)=>({name,online:r.online?.[i],face:r.faces?.[i]})),fill:r.size,
   fields:{map:['地图',map,E.maps.map(m=>m.name)],size:['联机桌人数',r.size,{0:'仅真人',4:'电脑补至 4 人'}]},
   apply:v=>{
     if(+v.map!==r.map)send({op:'map',map:+v.map});
     if(+v.size!==r.size)send({op:'size',size:+v.size});
   }}),'',true);
}
async function invite(){
 const url=location.origin+'/echo/?room='+roomCode;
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
function send(msg){if(ws?.readyState===1)ArcadeRoom.send(ws,msg)}
function recordProgress(){
 if(game&&ws?.readyState===1)send({op:'journal',data:{phase:game.phase,map:game.map,time:Math.floor(game.time),wave:game.wave,loop:game.loop,winner:game.winner,players:game.players.map(p=>({hp:p.hp,score:p.score,kills:p.kills}))}});
}
setInterval(recordProgress,2000);
const seatKey='echo-seat';
let seat=null,retry=0,deadline=0,waiting=false;
function saveSeat(value){
 seat=value;
 try{if(value)sessionStorage.setItem(seatKey,JSON.stringify(value));else sessionStorage.removeItem(seatKey)}catch{}
}
function restore(){
 if(!seat||Date.now()>=deadline){stop();notice('未能恢复座位，请重新进入房间');return}
 roomCode=seat.code;
 if(!state)modal('正在恢复座位','connecting','<div class="sub">正在重新连接房间…</div>');
 socket({op:'resume',code:seat.code,ticket:seat.ticket,wire:2});
}
function disconnect(leave=true){
 clearTimeout(retry);
 if(leave){
  if(roomCode)send({op:'leave'});
  saveSeat(null);waiting=false;deadline=0;
 }
 if(!ws)return;
 const prev=ws;ws=null;
 prev.onclose=prev.onmessage=prev.onerror=prev.onopen=null;prev.close();
}

function socket(enter){
 disconnect(enter.op!=='resume');
 const s=ws=ArcadeRoom.open();
 window.ArcadeChat?.attach(s);
 s.onopen=()=>{if(ws===s)send(enter)};
 s.onmessage=e=>{
  if(ws!==s)return;
  const msg=ArcadeRoom.read(e);
  if(msg.type==='ticket'){
   deadline=0;saveSeat({code:msg.code,ticket:msg.ticket});return;
  }
  if(msg.type==='waiting'){
   const was=waiting;
   waiting=msg.waiting;keys.clear();pointer.active=false;chosen=-1;
   if(waiting){clearTimeout(noticeTimer);show($('#toast'),'对战暂停，等待断线玩家回座（最多 30 秒）')}
   else if(was)notice('对战继续');
   return;
  }
  if(msg.type==='removed'){stop();notice(msg.message);return}
  if(msg.type==='error'){
   if(enter.op==='resume'&&deadline){stop();notice(msg.message);return}
   if(panel==='connecting')online(enter.code);notice(msg.message);return;
  }
  if(msg.type==='lobby'){lobby(msg);return}
  if(msg.type!=='frame')return;
  host=msg.host;
  if(msg.snap)msg.view=Net.packet(msg,state);
  if(turn!==msg.turn){
   turn=msg.turn;me=msg.me;map=msg.view.map;
   if(!begin(null,msg.view))return;
  }
  else if(!ended)receive(msg.view);
  else if(panel==='finish')results();
 };
 s.onclose=()=>{
  if(ws!==s)return;ws=null;
  if(enter.op==='state')return;
  if(seat){
   waiting=true;keys.clear();pointer.active=false;chosen=-1;
   deadline||=Date.now()+30000;
   notice('连接中断，正在恢复座位');
   retry=setTimeout(restore,650);return;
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
 set('echo-name',name);
 modal('正在连接','connecting',`<div class="sub">正在进入房间…</div>`);
 socket({op,name,face:ArcadeLobby.face(),code,map,wire:2});
}



const helmets=E.colors.map((color,i)=>`<svg viewBox="0 0 60 60" aria-hidden="true" style="stroke:#061323;stroke-width:2.4">
 <path fill="${color}" d="M7 44 13 37 39 38 46 52 26 57 11 52l-8 3 6-8-6 1Z"/>
 <path fill="#a4bcc4" d="M16 40C3 31 9 9 24 5c13-4 27 3 29 18l-4 19-13 7-14-4Z"/>
 <path fill="${['#fff8e4','#ffd3c6','#fff0d4','#e6dcff'][i]}" d="M13 26Q10 6 31 5q17 0 22 16l-26 2-6 6Z"/>
 <path fill="#09233c" d="m22 24 32-4-1 10q-1 8-11 9l-14-2Z"/>
 <path stroke="${color}" stroke-width="4" d="M31 29 50 26"/>
 <path fill="#d6e4e3" d="M27 35 46 39l5-2-4 7-13 5-11-7Z"/>
 <circle cx="17" cy="32" r="11" fill="#18344e"/><circle cx="17" cy="32" r="8" fill="${color}"/><path d="M17 27v5l3 2"/>
 </svg>`);
const weapons=[
 '<path d="M17 9h39v10H39l-5 12H22l4-12h-9ZM4 22h37v10H25l-5 12H9l4-12H4Z"/><path d="M9 27h20m-9-13h24" style="stroke:#1b6d94;stroke-width:4"/>',
 '<path d="M3 22h9l4-7h37v6h6v8H28l3 7h-9l-3-7-7 11H5l4-11H3Z"/><path d="M27 22h26m-22 5h18" style="stroke:#d6632d;stroke-width:3.5"/>',
 '<path d="M2 18h10l6-6h20l4 4h15v5H42l-3 3 3 3h15v5H29l-4 7H13l4-7H2Z"/><path d="M15 24h30" style="stroke:#805ad8;stroke-width:6"/><circle cx="23" cy="23" r="7" fill="#eadfff"/>'
];
const gunButtons=E.guns.map((w,i)=>`<button data-act="gun" data-i="${i}" aria-label="${w.name}"><kbd>${i+1}</kbd>
 <svg viewBox="0 0 62 48" aria-hidden="true" style="fill:${['#b4f9ff','#ffda81','#c9afff'][i]};stroke:#071e31;stroke-width:2.5">${weapons[i]}</svg>
 <span><b>${w.short}</b><small>${['持续连射','近身爆发','直线贯穿'][i]}</small></span></button>`).join('');
$('#weapons').innerHTML=gunButtons;
const guns=all('#weapons button'),fighters=[],timer=$('#timer'),watch=$('.watch'),counter=$('#counter'),msg=$('#combatMsg');
const controls=$('#controls'),replay=$('#replay'),seek=$('#seek'),mode=$('#mode'),feed=$('#feed'),banner=$('#banner'),dash=$('#dash'),warp=$('#warp');
const label=p=>`${escape(p.name)}${p.bot?'<small>AI</small>':p.id===me&&p.name!=='我'?'<small>我</small>':''}`;
function teamCards(s){
 const list=[s.players[me],...s.players.filter(p=>p.id!==me)];
 for(const [i,side] of [$('#left'),$('#right')].entries()){
  const split=Math.ceil(list.length/2);
  side.innerHTML=list.slice(i*split,(i+1)*split).map(p=>`<div class="fighter" id="p${p.id}" style="--color:${E.colors[p.id]}">
  ${helmets[p.id]}<span><b>${label(p)}</b><i class="health"><i></i></i></span><strong>0</strong></div>`).join('');
 }
 for(const p of s.players){
  const el=$('#p'+p.id);
  fighters[p.id]={el,title:el.querySelector('b'),hp:el.querySelector('.health i'),score:el.querySelector('strong')};
 }
}
function skill(el,text,fill){
 el.classList.toggle('busy',fill<1);put(el.querySelector('small'),text);
 el.querySelector('.bar').style.transform=`scaleX(${fill})`;
}
function hud(s){
 for(const p of s.players){
  const card=fighters[p.id];
  card.el.classList.toggle('down',p.hp===0);
  html(card.title,label(p));put(card.score,p.score);
  card.hp.style.transform=`scaleX(${p.hp/100})`;
 }
 const player=s.players[me],n=s.loop,delay=E.LENGTH-s.frame;
 status(s,player);
 put(counter,(Math.ceil(delay/3)/10).toFixed(1));
 watch.style.setProperty('--delay',`${delay*100/E.LENGTH}%`);timer.classList.toggle('hot',delay<=90);
 put($('#round'),`${viewing?'回放':'第'} ${n} / 6 轮`);
 html($('#marks'),Array.from({length:6},(_,i)=>`<i class="${i+1<n?'lit':i+1===n?'now':''}"></i>`).join(''));
 const prep=s.phase==='prep',rewind=s.phase==='rewind';
 banner.hidden=!(rewind||prep);
 if(!banner.hidden){
  const wait=Math.min(3,Math.ceil(s.countdown/E.HZ));
  put($('#bannerTitle'),prep?`${E.maps[map].name}　${wait}`:`第 ${n} 轮　·　${wait}`);
  put($('#hint'),prep?'WASD 移动，抢占金色核心':'上轮 +'+player.delta+' 分　·　'+['沿另一侧包抄，让分身守住原路','分身会照旧开火，本体去抢核心','朝路口提前开火，下轮多一道封锁','跟着分身的火力冲过掩体','让分身掩护，本体绕开交火区'][n-2]);
 }
 let hint='';
 if(!viewing&&s.phase==='play'){
  if(player.dead)hint=`${(player.dead/E.HZ).toFixed(1)} 秒后重返战场`;
  else if(s.core?.contest&&s.core.owner===me)hint='有对手进入核心，先把他赶出去';
  else if(n===1&&s.frame<74)hint='独占金色核心 0.4 秒得 3 分';
 }
 if(viewing){
  const focus=focusEvent||scores.find(e=>e.round===chapter&&e.frame<=cursor&&e.frame+21>=cursor);
  if(focus&&focus.frame-cursor<31&&cursor-focus.frame<30)hint=focus.desc;
  else focusEvent=null;
 }
 show(msg,hint);
 if(!viewing){
  guns.forEach((b,i)=>b.classList.toggle('on',i===player.gun));
  put(mode,pointer.active?'手动瞄准':'自动瞄准');
  skill(dash,player.cd?`空格 · ${(player.cd/E.HZ).toFixed(1)}s`:'空格 / 右键',1-player.cd/E.DASH_CD);
  const ready=!!player.back;
  skill(warp,player.used?'本轮已用':ready?'Q · 可用':player.dead||prep||rewind?'Q · 记录中':`Q · ${(player.backIn/E.HZ).toFixed(1)}s`,player.used?0:ready?1:1-player.backIn/E.BACK);
 }
 html(feed,s.events.filter(v=>v.points).slice(-3).map(e=>`<div style="--color:${E.colors[e.owner]}"><b>${escape(s.players[e.owner].name)}${e.src>=4?'的分身':''}</b> ${
  e.type==='core'?'夺取核心':`${e.loser>=4?'打散':'击倒'} ${escape(s.players[e.victim].name)}${e.loser>=4?'的分身':''}`}　+${e.points}</div>`).join(''));
}
function tips(b){
 if(panel||!state||ended)return;
 const {act,i}=b.dataset,w=E.guns[+i];
 let title,body;
 if(act==='gun'){
  title=w.name;body=`${w.desc}。<br>伤害 ${w.damage}${w.count>1?' × '+w.count:''}　间隔 ${(w.delay/E.HZ).toFixed(2)} 秒`;
 }else if(act==='dash'){
  title='疾速冲刺';body='空格或右键沿移动方向冲刺，躲开攻击，撞到敌人造成 19 点伤害。冷却 2.47 秒。';
 }else if(act==='backtime'){
  title='时间回溯';body='按 Q 回到 2 秒前的光环处，最多恢复 36 点生命。每轮一次，复活后须重新记录 2 秒。';
 }else return;
 tip.innerHTML=`<b>${title}</b><p>${body}</p>`;tip.hidden=false;
 const r=b.getBoundingClientRect();
 tip.style.left=E.clamp(r.left+(r.width-tip.offsetWidth)/2,7,innerWidth-tip.offsetWidth-7)+'px';
 tip.style.top=(r.top-tip.offsetHeight-11)+'px';
}


const keys=new Set(),pointer={active:false,x:0,y:0};
let scores=[],focusEvent=null,selected=null;
let drawn=null,prev=null,lastSend=0,chosen=-1,serial=0,precount=0,records=[],viewing=false,playing=false,chapter=0,cursor=0,rate=1;
const held=(a,b)=>Number(keys.has(a)||keys.has(b));
function control(action=''){
 if(waiting)return;
 if(!state||ended||viewing||!pad.hidden&&action)return;
 const a=state.bodies.find(v=>v.id===me);
 const cmd={x:held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),z:held('KeyS','ArrowDown')-held('KeyW','ArrowUp'),
  manual:pointer.active,angle:a&&pointer.active?scene.fromMouse(pointer.x,pointer.y,a):0,
  dash:action==='dash',back:action==='backtime'};
 if(chosen>=0)cmd.gun=chosen;
 if(game)E.input(game,me,cmd);
 else if(ws?.readyState===1&&ws.bufferedAmount<8000){send({op:'control',cmd});lastSend=performance.now()}
 chosen=-1;
}
function cancelInput(){
 keys.clear();pointer.active=false;tip.hidden=true;control();
}
function command(action,i){
 if(!state||ended||panel||!pad.hidden)return;
 if(action==='gun'){
  chosen=i;control();tone(430+i*80,.084,0,613);return;
 }
 if(state.phase!=='play')return;
 const p=state.players[me];
 if(p.dead)return;
 if(action==='backtime'&&!p.back){notice(p.used?'本轮已回溯':'先存活 2 秒，再按 Q 回溯');return}
 if(action==='dash'&&p.cd)return;
 control(action);
}
function roundOff(){
 if(pair)setPair(null);selected=null;
 cancelAnimationFrame(raf);clearTimeout(noticeTimer);$('#toast').hidden=tip.hidden=true;
 pipe.reset();drawn=null;keys.clear();pointer.active=false;records=[];scores=[];focusEvent=null;prev=state=game=null;
 paused=ended=viewing=playing=false;rest=serial=precount=0;chosen=-1;
 home.hidden=false;match.hidden=true;controls.hidden=false;replay.hidden=true;
}
function stop(){
 disconnect();roundOff();turn=0;roomCode='';host=false;dismiss();setup();
}
function single(){
 disconnect();turn=0;me=0;host=false;
 const g=E.make(crypto.getRandomValues(new Uint32Array(1))[0],map,['我'],size,level);
 if(begin(g,E.view(g)))socket({op:'state',active:true});
}
function begin(g,s){
 roundOff();dismiss();home.hidden=true;match.hidden=false;game=g;
 records=Array.from({length:E.LOOPS},()=>[]);
 try{
  scene??=new ClockArena($('#back'),$('#floor'),$('#models'),$('#fx'));
  scene.prepare(s.map);teamCards(s);
  receive(s);draw(.016);
 }catch(err){
  console.error(err);stop();notice('3D 场景加载失败，请检查浏览器硬件加速');return false;
 }
 last=latest=performance.now();lastSend=0;
 if(!ended)raf=requestAnimationFrame(frame);
 tone(600,.18);return true;
}
function cues(s){
 for(const e of s.events){
  if(e.i<=serial)continue;
  serial=e.i;
  if(e.type==='start')tone(660,.24,0,1050);
  else if(e.type==='rewind')tone(870,.6,0,173,'triangle');
  else if(e.owner===me){
   if(e.type==='core'){tone(880,.2);tone(1175,.27,.085);tone(1568,.28,.18)}
   if(e.type==='pickup'){tone(660,.185);tone(989,.23,.071)}
   if(e.type==='kill'){tone(e.points===4?623:372,.17);tone(936,.19,.08)}
   if(e.type==='dash')tone(350,.17,0,84,'triangle');
   if(e.type==='back')tone(119,.36,0,952,'triangle');
   if(e.type==='beam'&&e.src===me)tone(1220,.23,0,152);
  }else if(e.type==='kill'&&e.loser===me)tone(233,.44,0,60,'triangle');
 }
 const self=s.bodies.find(v=>v.id===me);
 if(self?.shot&&self.gun!==2)tone(self.gun===1?141:312,.095,0,67,'triangle');
 const count=Math.min(3,Math.ceil(s.countdown/E.HZ));
 if(count&&count<=3&&count!==precount)tone(412,.106);
 precount=count;
}
function receive(s){
 if(ended)return;
 prev=state;state=s;latest=performance.now();
 if(s.lastRound){
  const prevTape=records[s.lastRound.loop-1];
  if(prevTape.at(-1)?.frame!==E.LENGTH)prevTape.push(s.lastRound);
 }
 if(s.phase==='play'||s.phase==='end'){
  const tape=records[s.loop-1],ls=tape.at(-1);
  if(!ls||s.frame%2===0||s.frame>=ls.frame+2||s.phase==='end'||s.events.some(e=>e.points&&e.t>ls.tick))tape.push(s);
 }
 // The arena animates at display rate, while scores and the clock follow
 // the server even when a background tab is throttled to a single repaint.
 if(!game){
  pipe.push(s,latest);hud(s);
  if(s.phase!=='end'&&(latest-lastSend>=(pointer.active?25:140)||s.phase!==prev?.phase))control();
 }
 cues(s);
 if(s.phase==='end'){draw(.016);finish()}
}
function draw(dt){
 if(!state||!pad.hidden)return;
 const display=game?blend.at(prev,state,rest/E.DT):pipe.sample(performance.now())||state;
 scene.draw(display,me,dt,pointer);
 if((game||ended)&&state!==drawn){hud(state);drawn=state}
}
function frame(now){
 if(!state||ended&&!viewing)return;
 const dt=E.clamp((now-last)/1000,0,.24);last=now;
 if(viewing){
  if(playing&&pad.hidden){
   cursor+=dt*E.HZ*rate;
   if(cursor>=E.LENGTH){
    if(!pair&&chapter<E.LOOPS-1&&records[chapter+1].length){
     chapter++;cursor-=E.LENGTH;scene.reset();chapterUI();
    }else{cursor=E.LENGTH;play(false)}
   }
   playback(dt);
  }
 }else if(!paused){
  if(game){
   rest+=dt;
   while(rest>=E.DT&&!ended){
    rest-=E.DT;control();E.step(game);receive(E.view(game));
   }
  }
  if(!ended)draw(dt);
 }
 if(!ended||viewing)raf=requestAnimationFrame(frame);
}
function pause(){
 if(viewing){results();return}
 if(!state||ended||panel)return;
 cancelInput();paused=!!game;
 modal(game?'已暂停':'对战进行中','pause',`<div class="stack">
 ${game?'':`<div class="sub">房间 ${roomCode}　·　离开后由机器人接手</div>`}
 <div class="row"><button class="ridge" data-act="items">${icon('box')}随机道具</button>
 <button class="primary" data-act="resume">${icon('play')}继续对战</button></div>
 <div class="row">
 ${game?`<button class="ridge" data-act="solo">${icon('switch')}重新开局</button>`:''}
 <button class="ridge" data-act="home">${icon('back')}${game?'返回首页':'离开房间'}</button>
 </div></div>`,'resume');
}
function resume(){
 paused=false;dismiss();last=performance.now();
}
function notes(showPad){
 const area=$('#pad textarea');pad.hidden=!showPad;
 home.inert=match.inert=showPad||!!panel;veil.inert=showPad;
 document.title=showPad?'随手记':'时间分身';
 if(showPad){
  cancelInput();if(game)paused=true;
  area.value=get('hall-notes');area.focus();
 }else{
  last=performance.now();paused=!!game&&(panel==='pause'||panel==='items');
  if(viewing)playback(.016);else if(state)draw(.016);
 }
}



const original=$('#original'),compare=$('#compare'),originBlend=new Net.Blend();
let originScene,pair=null;
function setPair(m){
 pair=m;
 stage.classList.toggle('paired',!!pair);
 original.hidden=$('#echoLabel').hidden=!pair;
 put(compare,pair?'退出对照':'看它从哪来');
 scene?.resize();
 if(pair){
  originScene??=new ClockArena(...original.querySelectorAll('canvas'));
  originScene.prepare(state.map);
  scene.reset();
 }
}
function togglePair(){
 if(!viewing||!pair&&!selected?.paired)return;
 setPair(pair?null:selected);
 playback(.016);
 last=performance.now();
}
function highlight(i){
 const m=scores[i];if(!m)return;
 openChapter(m.round,Math.max(0,m.frame-E.HZ),m);
}
function nextScore(){
 let i=scores.findIndex(m=>m.round>chapter||m.round===chapter&&m.frame>Math.max(cursor+1,selected?.frame??-1));
 highlight(Math.max(0,i));
}

function finish(){
 if(ended)return;
 if(!game)saveSeat(null);
 ended=true;scores=Net.momentsFor(records,me);cancelAnimationFrame(raf);cancelInput();
 if(game){recordProgress();send({op:'state',active:false});disconnect()}
 if(state.winner===me)[523,659,784,1047].forEach((h,i)=>tone(h,.32,i*.127));
 else tone(330,.6,0,242);
 results();
}
function results(){
 cancelAnimationFrame(raf);
 if(pair)setPair(null);selected=null;
 if(viewing){viewing=false;scene.reset();draw(.016)}
 playing=false;controls.hidden=false;replay.hidden=true;hud(state);
 const p=state.players[me],w=state.winner;
 const title=w===me?'时间主宰':p.rank===1?'并列第一':`第 ${p.rank} 名`;
 const best=scores.reduce((i,s,j)=>s.clone&&(i<0||Number(s.paired)*10+s.points>=Number(scores[i].paired)*10+scores[i].points)?j:i,-1);
 const order=[...state.players].sort((a,b)=>a.rank-b.rank);
 const rows=order.map(v=>`<div class="${v.id===me?'mine':''}"><b>${v.rank}</b><span>${label(v)}</span><strong>${v.kills}</strong><strong>${v.cores}</strong><strong>${v.erased}</strong><b>${v.score}</b></div>`).join('');
 modal(title,'finish',`<div class="stack">
 <div class="results"><div><b></b><span>选手</span><span>击倒</span><span>核心</span><span>打散</span><span>总分</span></div>${rows}</div>
 <div class="resultline"><span>你的分身贡献了 <b>${p.echoScore}</b> 分</span>
 <span>${best<0?'':`<button data-act="highlight" data-i="${best}">${icon('target')}分身高光</button>`}<button data-act="replay">${icon('film')}对战回放</button></span></div>
 <div class="row actions">
 <button class="ridge" data-act="home">${icon('back')}${game?'返回首页':'离开房间'}</button>
 ${game?`<button class="primary" data-act="solo">${icon('switch')}再来一局</button>`:host?'<button class="primary" data-act="again">回到房间</button>':'<div class="sub">等待房主再来一局</div>'}
 </div></div>`,'',true);
}
function play(running){
 playing=running;html($('#toggle'),icon(playing?'pause':'play'));
}
function chapterUI(moment=null){
 if(pair)setPair(null);
 selected=focusEvent=moment;
 compare.hidden=!moment?.paired;
 $('#nextScore').hidden=!scores.length;
 html($('#moments'),scores.map((m,i)=>m.round!==chapter?'':`<button class="${m.clone?'fromEcho':''}" style="left:${100*m.frame/E.LENGTH}%" data-act="highlight" data-i="${i}" title="${(m.frame/E.HZ).toFixed(1)} 秒 · ${m.desc}" aria-label="${m.desc}"></button>`).join(''));
 html($('#chapters'),records.map((r,i)=>`<button data-act="chapter" data-i="${i}" title="第 ${i+1} 轮" class="${chapter===i?'on':''}" ${r.length?'':'disabled'}>${i+1}</button>`).join(''));
 put($('#rate'),rate+'×');
}
function openChapter(i,at=0,moment=null){
 if(!ended||!records[i]?.length)return;
 cancelAnimationFrame(raf);dismiss();viewing=true;chapter=i;cursor=at;scene.reset();
 controls.hidden=true;replay.hidden=false;seek.max=E.LENGTH;
 play(true);chapterUI(moment);playback(.016);last=performance.now();
 raf=requestAnimationFrame(frame);
}
function playback(dt){
 const tape=records[chapter];if(!tape.length)return;
 const s=Net.sample(tape,cursor,blend);
 seek.value=Math.round(cursor);put($('#playtime'),`${(cursor/E.HZ).toFixed(1)} / 10.0 s`);
 hud(s);scene.draw(s,me,dt,null,pair?.src??focusEvent?.src);
 if(pair){
  const source=records[pair.clone-1],past=Net.sample(source,cursor,originBlend);
  originScene.draw(past,me,dt,null,me);
  originScene.route(source,me,cursor);scene.route(tape,pair.src,cursor);
  const clock=(cursor/E.HZ).toFixed(1)+' 秒';
  put($('#originLabel'),'第 '+pair.clone+' 轮 · 本体　'+clock+'\n'+(past.bodies.some(a=>a.id===me)?'金线标出刚走过的路线':'本体暂离战场'));
  put($('#echoLabel'),'第 '+(chapter+1)+' 轮 · 分身　'+clock+'\n'+(pair.frame/E.HZ).toFixed(1)+' 秒　'+pair.desc+(s.bodies.some(a=>a.id===pair.src)?'':'\n分身暂离战场'));
 }
}
function scrub(t){
 if(!viewing)return;
 play(false);focusEvent=null;cursor=E.clamp(t,0,E.LENGTH);scene.reset();if(pair)originScene.reset();playback(.016);
}
seek.addEventListener('input',()=>scrub(+seek.value));


function click(op,i){
 switch(op){
  case 'prev':map=(map+E.maps.length-1)%E.maps.length;setup();break;
  case 'next':map=(map+1)%E.maps.length;setup();break;
  case 'level':level=(level+1)%E.levels.length;setup();break;
  case 'size':size=size===2?4:2;setup();break;
  case 'sound':sound=!sound;set('echo-sound',sound?'1':'0');soundUI();tone(640);return;
  case 'help':help();break;
  case 'items':itemGuide();break;
  case 'itemBack':itemBack();break;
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
  case 'gun':case 'dash':case 'backtime':command(op,i);return;
  case 'pause':pause();break;
  case 'resume':resume();break;
  case 'result':results();break;
  case 'highlight':if(!viewing)rate=.5;highlight(i);break;
  case 'compare':togglePair();break;
  case 'nextScore':nextScore();break;
  case 'replay':rate=1;openChapter(records.findLastIndex(r=>r.length));break;
  case 'chapter':openChapter(i);break;
  case 'rate':rate=rate===1?2:rate===2?.5:1;put($('#rate'),rate+'×');break;
  case 'toggle':if(cursor>=E.LENGTH)cursor=0;play(!playing);break;
 }
 if(!['notes','back','solo'].includes(op))tone(510,.072,0,663);
}
document.addEventListener('click',e=>{
 const b=e.target.closest('button[data-act]');
 if(b&&!b.disabled)click(b.dataset.act,+b.dataset.i);
});
document.addEventListener('pointerover',e=>{
 const b=e.target.closest('button[data-act]');if(b&&!b.contains(e.relatedTarget))tips(b);
});
document.addEventListener('pointerout',e=>{
 const b=e.target.closest('button[data-act]');if(b&&!b.contains(e.relatedTarget))tip.hidden=true;
});
stage.addEventListener('contextmenu',e=>e.preventDefault());
stage.addEventListener('pointerdown',e=>{
 if(panel||!pad.hidden||ended||!state)return;
 if(e.button===2){e.preventDefault();command('dash');return}
 if(e.button!==0)return;
 pointer.active=true;pointer.x=e.clientX;pointer.y=e.clientY;
 stage.setPointerCapture(e.pointerId);control();
});
stage.addEventListener('pointermove',e=>{pointer.x=e.clientX;pointer.y=e.clientY});
for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,e=>{
 if(event==='pointerup'&&e.button!==0||!pointer.active)return;
 pointer.active=false;control();
});
const moving=/^(Key[WASD]|Arrow(Up|Left|Down|Right))$/;
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
 const key=e.code;
 if(!pad.hidden){if(key==='Escape'){e.preventDefault();notes(false)}return}
 if(key==='Escape'&&!e.repeat){
  e.preventDefault();
  if(panel==='items')itemBack();
  else if(panel==='pause')resume();
  else if(panel&&panel!=='finish')stop();
  else if(!panel&&state)pause();
  return;
 }
 if(e.target.matches('input:not([type=range]),textarea')){
  if(!e.repeat&&key==='Enter'&&panel==='online')enter('create');
  return;
 }
 if(key==='KeyB'&&!e.repeat){e.preventDefault();notes(true);return}
 if(!state||panel)return;
 if(viewing){
  if(key==='Space'){e.preventDefault();if(!e.repeat)click('toggle')}
  if(key==='ArrowLeft'||key==='ArrowRight'){e.preventDefault();scrub(cursor+(key==='ArrowLeft'?-6:6))}
  if(/^Digit[1-6]$/.test(key)&&!e.repeat)openChapter(+key.slice(-1)-1);
  return;
 }
 if(moving.test(key)){
  e.preventDefault();if(!e.repeat){keys.add(key);control()}return;
 }
 if(key==='Space'){e.preventDefault();if(!e.repeat)command('dash')}
 if(e.repeat)return;
 if(key==='KeyQ')command('backtime');
 if(/^(Digit|Numpad)[1-3]$/.test(key))command('gun',+key.slice(-1)-1);
});
document.addEventListener('keyup',e=>{if(keys.delete(e.code))control()});
$('textarea').oninput=e=>set('hall-notes',e.target.value);
window.addEventListener('blur',cancelInput);
window.addEventListener('resize',()=>{
 if(!state)return;scene.resize();if(pair)originScene.resize();tip.hidden=true;
 if(viewing)playback(.016);else draw(.016);
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){
  cancelInput();
  if(game&&!ended&&!panel&&pad.hidden)pause();
  if(viewing)play(false);
 }else last=performance.now();
});
window.addEventListener('pagehide',()=>disconnect(false));
window.addEventListener('pageshow',e=>{if(e.persisted){if(seat){deadline=Date.now()+30000;restore()}else stop()}});
for(const el of all('[data-icon]'))el.innerHTML=icon(el.dataset.icon);
setup();soundUI();
if(window.seatScreen)socket({});
const query=new URLSearchParams(location.search).get('room');
if(/^\d{4}$/.test(query||'')){saveSeat(null);online(query);history.replaceState(null,'',location.pathname)}
else{
 try{seat=JSON.parse(sessionStorage.getItem(seatKey))}catch{}
 if(seat?.ticket&&seat.code){deadline=Date.now()+30000;restore()}
}
