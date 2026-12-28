import {TrackView} from './scene.js';

const C=CartRace,$=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
const home=$('#home'),race=$('#race'),veil=$('#veil'),dialog=$('#modal'),pad=$('#pad'),field=$('#field');
const paths={
 back:'M20 12H4m7-7-7 7 7 7',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',speed:'M4 6l6 6-6 6m9-12 6 6-6 6',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01',
 team:'M10 8a3.4 3.4 0 1 1-6.8 0A3.4 3.4 0 1 1 10 8M1 20q0-6 6-6t6 6H1m13-15a3.5 3.5 0 1 1 0 7m2 2q6 0 6 6h-5',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 edit:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',pause:'M7 5h3v14H7zM15 5h3v14h-3z',close:'M6 6l12 12M6 18 18 6',
 clock:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 flag:'M5 22V3c6-5 9 4 16 0v12c-7 4-10-5-16 0m0-6c6-5 9 4 16 0M10 3v11m6-9v11',switch:'M4 9q3-9 13-5l3 4h-6m6-5v5M20 15q-3 9-13 5l-3-4h6m-6 5v-5',
 copy:'M9 7V3h12v14h-3M3 7h12v14H3z'
};
const icon=k=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[k]}"/></svg>`;
const art={
 bomb:`<path fill="#e63523" d="M13 17h38v39H13z"/><g fill="#33435b"><rect x="9" y="13" width="46" height="9" rx="4"/><rect x="9" y="48" width="46" height="10" rx="4"/></g><path fill="#ffecbe" d="M11 26h42v17H11z"/><text x="32" y="40" font-size="15" font-family="Arial" text-anchor="middle" font-weight="1000" stroke="none" fill="#c22115">TNT</text><path stroke="#ffcc79" stroke-width="4" d="M31 13Q31 3 42 7"/><path fill="#ffcd25" stroke="#fff8bb" d="m45 1 2 5 7-2-5 6 6 5-8-2-5 6 1-8-7-3 7-2z"/>`,
 jet:`<path fill="#ff9320" d="M23 34 7 44 3 60l17-4 12-15"/><path fill="#ffed58" d="m26 35-14 9-3 10 11-5 11-10"/><path fill="#ed4030" d="m15 32-10-5 13-9 12 2m14 14 1 12-8 13-6-11"/><path fill="#ffe9bf" d="M13 33Q28 5 59 5q0 28-28 46Z"/><path fill="#f44221" d="M39 9Q48 5 59 5q0 11-4 20Z"/><circle fill="#31dbff" cx="34" cy="30" r="7"/>`,
 shield:`<path fill="#41dbe5" stroke="#d5fff1" d="M32 4q-15 10-25 9 0 34 25 47 25-13 25-47-10 1-25-9"/><path fill="#128acc" stroke="#e4ffff" d="M32 12v40q17-11 18-33z"/><path stroke="white" stroke-width="6" d="m20 31 8 8 16-17"/>`,
 bolt:`<path fill="#ff981e" stroke="#fff2b4" d="M28 4 7 36h19l-7 25 38-40H37L50 4Z"/><path fill="#fff58c" stroke="none" d="M30 8 16 31h16l-5 15 20-21H29L42 8Z"/>`,
 pulse:`<circle cx="32" cy="32" r="24" stroke="#c179ff" stroke-width="4"/><circle cx="32" cy="32" r="16" fill="#932beb" stroke="#ffb0fa"/><path fill="#fffbef" stroke="#fff7f7" d="m32 9 5 18 17 5-17 4-5 19-5-19-17-4 17-5z"/>`,
 empty:`<path fill="#43c9f8" stroke="#b3ffff" d="M4 23 17 8h30l13 15-28 34Z"/><path stroke="#e3ffff" d="m4 23 56 0M17 8l15 49L47 8"/><text x="32" y="41" font-size="33" font-weight="bold" text-anchor="middle" stroke="none" fill="#102939">?</text>`
};
const token=k=>`<svg viewBox="0 0 64 64" aria-hidden="true" stroke="#142545" stroke-width="2.6">${art[k]}</svg>`;
const escape=v=>String(v).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const get=k=>{try{return localStorage.getItem(k)||''}catch{return ''}};
const set=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
const html=(el,s)=>{if(el._html!==s){el.innerHTML=s;el._html=s}};
const put=(el,s)=>{s=String(s);if(el.textContent!==s)el.textContent=s};
const show=(el,s)=>{el.hidden=!s;if(s)put(el,s)};
const two=n=>String(n).padStart(2,'0');
function clock(t){
 const a=Math.max(0,Math.floor(t*100+.000001));
 return two(Math.floor(a/6000))+':'+two(Math.floor(a/100)%60)+'.'+two(a%100);
}
function mapIcon(id){
 const tr=C.course(id);let d='';
 for(let s=0;s<tr.L;s+=11){
  const p=tr.frame(s);d+=(s?' L':'M')+Math.round(p.x)+' '+Math.round(p.z);
 }
 const color=['#ffbd40','#42eeff','#ff7646'][id];
 return `<svg viewBox="-194 -188 388 376" aria-hidden="true"><path stroke="${color}" style="stroke-width:21" d="${d}Z"/><circle cx="${tr.frame(0).x}" cy="${tr.frame(0).z}" r="18" fill="#fff"/></svg>`;
}
const mapArt=C.maps.map((a,i)=>mapIcon(i)),levels=['休闲','竞速','极限'];
let map=[0,1,2].includes(+get('cart-map'))?+get('cart-map'):0;
let level=get('cart-level')!==''&&levels[+get('cart-level')]?+get('cart-level'):1;
let sound=get('cart-sound')==='1',audio,noticeTimer;
function soundUI(){
 for(const el of all('[data-act=audio]')){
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
 clearTimeout(noticeTimer);show($('#alert'),s);noticeTimer=setTimeout(()=>show($('#alert'),''),2850);
}
function setup(){
 const best=Number(get('cart-best-'+map)),tr=C.course(map);
 html($('#mapArt'),mapArt[map]);put($('#mapName'),C.maps[map].name);
 put($('#best'),best?'最佳 '+clock(best):`2 圈 · ${(tr.total/1000).toFixed(2)} km`);
 html($('#level'),levels[level]+icon('switch'));
 set('cart-level',level);set('cart-map',map);
}
let panel='',scene=null,game=null,state=null,me=0,ws=null,host=false,turn=0;
let paused=false,last=0,rest=0,shown=0,rendered=null,logs=[],raf=0,resultSaved=false,record=false;
let latest=0,frames=0,frameCost=0,prevCount='',roomCode='';
const keys=new Set();
let review,segments=[];
function modal(title,name,content,close='home',wide=false){
 panel=name;home.inert=true;race.inert=true;veil.hidden=false;dialog.dataset.screen=name;dialog.className=wide?'wide':'';
 dialog.innerHTML=`<div class="dialogHead"><h2 id="dialogTitle">${title}</h2>${close?`<button class="glass square" aria-label="关闭" data-act="${close}">${icon('close')}</button>`:''}</div>${content}`;
}
function dismiss(){panel='';veil.hidden=true;home.inert=race.inert=false;dialog.innerHTML='';delete dialog.dataset.screen}
function help(){
 modal('疯狂矿车 · 玩法','help',`<div class="stack" data-manual>
 <div class="panes">
  <div><b>弯道漂移</b><p>自动加速。按 A / D 或 ← → 变道，S 减速。转向时按住空格，进度条亮起后松开就能喷射。</p></div>
  <div><b>抢近路</b><p>提前切到青色箭头一侧，冲进窄桥。橙色箭头加速，蓝色跳台能飞过落石和炸药桶。</p></div>
 </div>
 <div class="detail">按住 <kbd>R</kbd> 回看　 <kbd>Q</kbd> 丢炸药桶，冷却 9 秒　 <kbd>E</kbd> 用道具</div>
 <div class="guide">${[
  ['jet','推进约 3 秒，直道超车。'],['shield','6 秒内抵消一次攻击或落石。'],
  ['bolt','锁定前方对手，约 1.3 秒后击中。'],['pulse','震开附近对手，自己短暂提速。']
 ].map(([k,v])=>`<div>${token(k)}<section><b>${C.items[k]}</b><p>${v}</p></section></div>`).join('')}</div>
 <p class="sub">最后 260 米紧跟前车能大幅提速。两圈定胜负，冠军冲线 12 秒后结算。</p>
 <button class="start action" data-act="home">知道了</button></div>`, 'home',true);
}

ArcadeLaunchPanel({
  name:get('cart-name')||ArcadeRoomEntry.nickname(),
  open:online,
  enterRoom:enter
});
function online(code='',preferred){
 const name=preferred||get('cart-name')||ArcadeRoomEntry.nickname();
 modal('好友联机','online',ArcadeLobby.entry({name}));
 ArcadeLobby.identity();
 if(code)joinBox(code);else if(!name)$('#nick').focus();
}
function dot(i){return `<i class="dot" style="--dot:${C.colors[i]}"></i>`}
function lobby(r){
 roundOff();map=r.map;setup();host=r.me===0;turn=0;roomCode=r.code;
 modal('房间 '+r.code,'lobby',ArcadeLobby.render({code:r.code,host,me:r.me,key:'act',leave:'home',
   users:r.names.map((name,i)=>({name,online:r.online?.[i],face:r.faces?.[i]})),max:8,fill:8,
   fields:{map:['地图',map,C.maps.map(m=>m.name)]},
   apply:v=>{
     if(+v.map!==r.map)send({op:'map',map:+v.map});

   }}),'',true);
}
async function invite(){
 const url=location.origin+'/cart/?room='+roomCode;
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
 if(game&&ws?.readyState===1)send({op:'journal',data:{phase:game.phase,map:game.map,time:Math.floor(game.time),wave:game.wave,loop:game.loop,winner:game.winner,players:game.cars.map(p=>({lap:p.lap,s:Math.floor(p.s),finish:p.finish,rank:p.rank}))}});
}
setInterval(recordProgress,2000);
let seat=null,retryTimer,retryUntil=0;
function saveSeat(value){
 seat=value;
 try{
  if(value)sessionStorage.setItem('cart-seat',JSON.stringify(value));
  else sessionStorage.removeItem('cart-seat');
 }catch{}
}
function restoreSeat(){
 try{seat=JSON.parse(sessionStorage.getItem('cart-seat'))}catch{}
 if(!seat?.ticket||!/^\d{4}$/.test(seat.code))return;
 retryUntil=Date.now()+30000;
 reconnect();
}
function reconnect(){
 modal('正在恢复座位','connecting','<div class="sub">正在重新连接房间…</div>');
 socket({op:'resume',code:seat.code,ticket:seat.ticket});
}
function disconnect(){
 clearTimeout(retryTimer);
 if(!ws)return;
 const prev=ws;ws=null;
 prev.onclose=prev.onmessage=prev.onerror=prev.onopen=null;prev.close();
}
function socket(enter){
 disconnect();
 const s=ws=ArcadeRoom.open();
 window.ArcadeChat?.attach(s);
 s.onopen=()=>send(enter);
 s.onmessage=e=>{
  if(ws!==s)return;
  const msg=ArcadeRoom.read(e);
  if(msg.type==='lobby'||msg.type==='seat'){
   retryUntil=0;roomCode=msg.code;
   if(msg.ticket)saveSeat({code:msg.code,ticket:msg.ticket});
  }
  if(msg.type==='pause'){
   keys.clear();scene?.lookBack(false);
   if(msg.paused)notice('比赛暂停，等待断线车手回座（最多 30 秒）');
   else if(state)notice('比赛继续');
   return;
  }
  if(msg.type==='removed'){stop();notice(msg.message);return}
  if(msg.type==='error'){
   if(enter.op==='resume'&&panel==='connecting'){stop();notice(msg.message);return}
   if(panel==='connecting')online(enter.code);notice(msg.message);return;
  }
  if(msg.type==='lobby'){lobby(msg);return}
  if(msg.type!=='frame')return;
  if(msg.snap)msg.view=SharedFrame.unpack(msg.snap,state);
  host=msg.host;
  if(turn!==msg.turn){
   turn=msg.turn;me=msg.me;map=msg.view.map;
   if(!begin(null,msg.view))return;
  }
  state=msg.view;latest=performance.now();
  review.observe(state);
  if(state.phase==='end')finish();
 };
 s.onclose=e=>{
  if(ws!==s)return;ws=null;
  if(enter.op==='state')return;
  if(seat&&e.code!==4001){
   retryUntil||=Date.now()+30000;
   if(Date.now()<retryUntil){
    roundOff();turn=0;
    modal('连接中断','connecting','<div class="sub">正在尝试回座…</div>');
    retryTimer=setTimeout(reconnect,1000);return;
   }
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
 set('cart-name',name);
 modal('正在连接','connecting',`<div class="sub">正在进入房间…</div>`);
 socket({op,name,face:ArcadeLobby.face(),code,map});
}
function roundOff(){
 review=null;segments=[];
 cancelAnimationFrame(raf);raf=0;keys.clear();game=state=rendered=null;paused=false;
 home.hidden=false;race.hidden=true;last=rest=0;
}
function stop(){
 send({op:'leave'});saveSeat(null);retryUntil=0;
 disconnect();roundOff();turn=0;host=false;roomCode='';me=0;
 dismiss();setup();
}
function single(){
 stop();me=0;
 const g=C.make((Date.now()^Math.floor(Math.random()*0x10000000))>>>0,map,['我'],level);
 if(begin(g,g))socket({op:'state',active:true});
}
function begin(local,snap){
 review=cartReview(C.course(map),me);segments=[];
 paused=false;game=local;state=snap;resultSaved=record=false;shown=0;
 logs=[];prevCount='';rendered=null;keys.clear();race.hidden=false;home.hidden=true;dismiss();
 html($('#log'),'');show($('#count'),'');show($('#signal'),'');show($('#hint'),'');
 try{
  scene??=new TrackView(field,$('#fx'));
  scene.lookBack(false);scene.prepare(map);
  buildMini();
  scene.render(state,me,0,[]);
  hud(state,[]);
 }catch(e){
  console.error(e);stop();scene=null;
  modal('无法启动 3D 画面','error','<p class="sub">请确认浏览器已启用硬件加速和 WebGL，再重新开跑。</p>');return false;
 }
 frameCost=frames=rest=0;latest=last=performance.now();
 cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);
 return true;
}
function control(extra={}){
 if(!state||state.phase==='end')return;
 const cmd={steer:+(keys.has('KeyD')||keys.has('ArrowRight'))-+(keys.has('KeyA')||keys.has('ArrowLeft')),
  drift:keys.has('Space'),brake:keys.has('KeyS')||keys.has('ArrowDown'),...extra};
 scene?.lookBack(keys.has('KeyR')&&!state.cars[me].finish);
 if(game)C.input(game,me,cmd);else send({op:'control',cmd});
}
function pause(){
 if(!state||panel||state.phase==='end'||!pad.hidden)return;
 keys.clear();control();paused=!!game;
 modal(paused?'已暂停':'联机比赛进行中','pause',`<div class="stack">
 <div class="detail">${C.maps[map].name}　${clock(state.time)}　 第 ${state.cars[me].rank} 名</div>
 <div class="detail">A / D 变道　 空格漂移，松开加速　 S 减速<br>Q 丢炸药桶　 E 使用道具　 R 回看　 B 随手记</div>
 <button class="start action" data-act="resume">继续比赛</button>
 <div class="row">${game?'<button class="soft" data-act="solo">重新开跑</button>':''}<button class="soft" data-act="home">${game?'退出比赛':'退出房间'}</button></div></div>`,'resume');
}
function resume(){paused=false;last=performance.now();dismiss()}
function notes(on){
 if(on&&game&&!panel)pause();
 if(on){keys.clear();control()}
 pad.hidden=!on;veil.inert=on;home.inert=race.inert=on||!!panel;document.title=on?'随手记':'疯狂矿车';
 $('link[rel=icon]').href=on?'data:,':'/mark.svg';
 if(on){$('textarea').value=get('hall-notes');$('textarea').focus()}
 else $('textarea').blur();
}
const signed=v=>(v>=.005?'+':'')+(Math.abs(v)<.005?0:v).toFixed(2)+' s';
function comparison(){
 segments=review.rows();
 const [a,b]=review.counts;
 return `<section class="splits"><header><strong>两圈分段</strong><span>受击　${a.hits} / ${b.hits}</span><span>捷径　${a.cuts} / ${b.cuts}</span><small>首圈 / 次圈</small></header>
 ${segments.length?`<div class="sectors">${segments.map(({start,end,loss},i)=>`<button data-act="sector" data-index="${i}" aria-pressed="false">
 <small>${!i&&loss>=.005?'最亏 · ':''}${Math.round(start)}–${Math.round(end)} m</small><b class="${loss>=.005?'slow':''}">${signed(loss)}</b></button>`).join('')}</div>
 <div id="trace">点选路段查看走线 · 仅比较两圈都跑完的共同路段</div>`:'两圈尚无完整的共同路段'}</section>`;
}
function sector(el){
 const {laps,bend,start,end}=segments[+el.dataset.index];
 for(const btn of all('.sectors button'))btn.setAttribute('aria-pressed',btn===el);
 const paths=laps.map(({line},i)=>`<polyline stroke="${i?'#56f6ef':'#ffce65'}" stroke-dasharray="${i?'6 4':'none'}" points="${line.map((x,j)=>j*10+','+(42+x*5).toFixed(1)).join(' ')}"/>`).join('');
 const x=600*(bend-start)/(end-start);
 $('#trace').innerHTML=`<div class="lines"><span>左<br>右</span><svg viewBox="0 0 600 84" role="img" aria-label="横向为行进距离，上左下右，虚线为第二圈">
 <path d="M0 42H600" stroke="#536c85" stroke-dasharray="4 8"/>${bend===null?'':`<path d="M${x} 0v84" stroke="#fff8"/>`}${paths}</svg></div>
 ${laps.map(({time,speed,times},i)=>`<p><b>${i?'次圈 ┄':'首圈 ━'}　${time.toFixed(2)} s</b>　${bend===null?'段首':'入弯 '+Math.round(bend)+' m'} · ${Math.round(speed)} km/h　松手 ${times.length?times.map(t=>'+'+t.toFixed(2)+' s').join('、'):'—'}</p>`).join('')}
 <small>从左向右行驶 · 松手时间从段首算起 · 分岔区间已排除</small>`;
 $('#trace').scrollIntoView({block:'nearest'});
}
function finish(){
 if(!state||state.phase!=='end')return;
 cancelAnimationFrame(raf);raf=0;keys.clear();
 const c=state.cars[me],best=+get('cart-best-'+map);
 if(!resultSaved){
  resultSaved=true;
  if(c.finish&&(!best||c.finish<best)){
   set('cart-best-'+map,c.finish);record=true;
  }
  if(game){recordProgress();send({op:'state',active:false});disconnect()}
  for(let i=0;i<4;i++)tone([523,659,784,1046][i],.34,i*.12);
 }
 const list=[...state.cars].sort((a,b)=>a.rank-b.rank);
 modal(c.rank===1&&c.finish?'冠军冲线！':`第 ${c.rank} 名`,'result',`<div class="stack">
 <div class="record">${c.finish?clock(c.finish):'未冲线'} ${record?' · 个人最佳':''}</div>
 ${comparison()}
 <div class="scoreboard">${list.map(a=>`<div class="line ${a.id===me?'me':''}"><span class="num">${a.rank}</span>${dot(a.id)}<b>${escape(a.name)}${a.id===me&&!game?'（我）':''}</b><time>${a.finish?clock(a.finish):'差 '+Math.ceil(C.course(map).total-a.s)+' m'}</time></div>`).join('')}</div>
 <div class="row">${[['漂移加速',c.stats.drifts],['命中对手',c.stats.hits],['抢入捷径',c.stats.cuts]].map(([k,v])=>`<div class="stat"><b>${v}</b>${k}</div>`).join('')}</div>
 <div class="row"><button class="soft" data-act="home">${game?'返回车库':'退出房间'}</button>${game?'<button class="blue action" data-act="another">下一赛道</button><button class="start action" data-act="solo">再跑一局</button>':host?'<button class="start action" data-act="again">返回房间</button>':'<span class="sub">等待房主返回房间</span>'}</div>
 </div>`,'home',true);
}

const mini=$('#mini').getContext('2d'),base=document.createElement('canvas');
base.width=432;base.height=378;
const mx=p=>216+p.x*.94,my=p=>192+p.z*.94;
function buildMini(){
 const tr=C.course(map),o=base.getContext('2d');
 o.clearRect(0,0,432,378);o.lineJoin=o.lineCap='round';
 function stroke(a,b,route,width,col){
  o.beginPath();o.lineWidth=width;o.strokeStyle=col;
  for(let s=a;s<b;s+=3){
   const p=tr.frame(s,route);o.lineTo(mx(p),my(p));
  }
  if(route===-1)o.closePath();
  o.stroke();
 }
 stroke(0,tr.L,-1,21,'#08213ae8');stroke(0,tr.L,-1,9,'#fff6df');
 for(const g of tr.gates){stroke(g.start,g.end,g.id,17,'#08213a');stroke(g.start,g.end,g.id,7,'#38f3ff')}
 const p=tr.frame(0);
 for(let i=-2;i<2;i++)for(let j=0;j<2;j++){
  o.fillStyle=(i+j)%2?'#fff':'#081827';o.fillRect(mx(p)+i*9,my(p)+j*9-9,9,9);
 }
}
function miniMap(s){
 mini.clearRect(0,0,432,378);mini.drawImage(base,0,0);
 const tr=C.course(s.map);
 const dot=c=>{
  const p=tr.world(c.s,c.x,c.route),x=mx(p),y=my(p),self=c.id===me;
  mini.lineWidth=self?5:4;mini.strokeStyle=self?'white':'#0a1733';
  mini.fillStyle=C.colors[c.id];mini.beginPath();
  mini.arc(x,y,self?15:9,0,Math.PI*2);mini.fill();mini.stroke();
  if(self){
   mini.fillStyle='#123047';mini.beginPath();
   mini.moveTo(x+10*p.tx,y+10*p.tz);mini.lineTo(x-5*p.tx+7*p.tz,y-5*p.tz-7*p.tx);mini.lineTo(x-5*p.tx-7*p.tz,y-5*p.tz+7*p.tx);mini.fill();
  }
 };
 s.cars.filter(a=>a.id!==me).forEach(dot);dot(s.cars[me]);
}
function messages(s,events){
 logs=logs.filter(a=>a.until>s.time);
 for(const e of events){
  if(e.car!==me)continue;
  let m={rock:'撞到落石',blast:'爆炸冲击',drop:'炸药桶已放下',shield:'晶盾开启',pad:'加速带',jet:'火箭推进',pulse:'释放冲击波',block:'晶盾抵挡',jump:'飞跃加速',cut:'抄近路！',shock:'被雷击中',bolt:'追击雷发射',lap:'最后一圈！'}[e.type];
  if(e.type==='item')m='获得 '+C.items[e.value];
  if(e.type==='drift')m=['','漂移加速','强力漂移','完美漂移！'][e.value];
  if(e.type==='hit')m='命中 '+s.cars[e.value].name;
  if(m)logs.push({text:m,until:s.time+1.85});
  if(['pad','jet','drift','jump','cut'].includes(e.type))tone(180,.46,0,880,'triangle');
  if(['blast','shock','rock','bump'].includes(e.type))tone(157,.24,0,44,'sawtooth');
  if(['item','hit','block','lap','finish'].includes(e.type)){tone(621);tone(880,.16,.085)}
  if(e.type==='lock'){tone(370,.19);tone(370,.22,.27)}
  if(e.type==='drop')tone(265,.22,0,110);
 }
 html($('#log'),logs.slice(-3).map(a=>`<div>${escape(a.text)}</div>`).join(''));
}
function hud(s,events){
 const c=s.cars[me],tr=C.course(s.map),left=tr.total-c.s,lap=c.s>=tr.L?2:1,t=s.time;
 const {delta,gain,turn}=review;
 show($('#split'),lap===1?'':delta===null?'分岔 · 汇合后对时':'对首圈　'+signed(delta));
 $('#split').classList.toggle('slow',delta>=.005);
 show($('#pass'),!c.finish&&gain?'超越 +'+gain:'');
 show($('#bend'),turn&&!keys.has('KeyR')?(turn<0?'‹‹ 左弯':'右弯 ››'):'');
 $('#bend').dataset.side=String(turn);
 put($('#place'),c.rank);put($('#lap'),`第 ${lap} / 2 圈`);put($('#timer'),clock(c.finish||t));put($('#speed'),Math.round(c.v*3.6));
 const grade=c.drift>=.96?3:c.drift>=.65?2:c.drift>=.32?1:0;
 const meter=$('#meter');
 meter.style.transform='scaleX('+c.drift+')';meter.style.background=['#56a3de','#52f6ff','#ffcf37','#ff7855'][grade];
 const drift=$('#drift');
 put(drift,c.dir?['蓄力中','松开加速','松开强力加速','松开完美加速'][grade]:c.finish?'已冲线':c.draft>.6&&left<260?'强力尾流！':c.boost?'喷射中':c.draft>.72?'尾流加速':'空格漂移');
 drift.style.color=c.dir||c.boost?'#ffd34b':c.draft>.6?'#64ffff':'#c9e6ff';
 $('#bomb').classList.toggle('empty',c.trap>0);
 put($('#cd'),c.trap>0?Math.ceil(c.trap):'');
 $('#pocket').classList.toggle('empty',!c.gear);
 html($('#pocket .token'),token(c.gear||'empty'));put($('#pocket b'),C.items[c.gear]||'道具');
 const num=c.finish?'冲线！':t<0?String(Math.ceil(-t)):t<.82?'出发！':s.events.some(e=>e.type==='lap'&&e.car===me&&t-e.t<1)?'最后一圈':'';
 show($('#count'),num);$('#count').classList.toggle('word',num.length>1);
 if(prevCount!==num){if(num)tone(t<0?490:980,.25);prevCount=num}
 const gate=tr.gates.find(g=>g.start>c.s%tr.L&&g.start-c.s%tr.L<94);
 let sign='',hint='';
 if(c.finish)sign=`第 ${c.rank} 名　结算倒计时 ${Math.max(0,Math.ceil(s.limit-t))}`;
 else if(c.alert>0)sign='追击雷锁定　'+c.alert.toFixed(1)+' s';
 else if(c.route!==-1)sign='捷径 · 窄桥';
 else if(gate)sign=(gate.side<0?'← 左侧捷径':'右侧捷径 →')+'　'+Math.ceil(gate.start-c.s%tr.L)+' m';
 else if(left<260)sign=(c.rank===1?'守住第一':c.draft>.6?'尾流冲刺':'终点冲刺')+'　'+Math.max(1,Math.ceil(left))+' m';
 else if(s.limit<145)sign='冲线倒计时　'+Math.ceil(s.limit-t);
 else if(c.shield>0)sign='晶盾　'+c.shield.toFixed(1)+' s';
 show($('#signal'),sign);$('#signal').classList.toggle('hot',c.alert>0);
 if(c.finish)hint='等待其他车手冲线';
 else if(scene.rear)hint=c.trap>0?'回看中　 松开 R 向前':'回看中　 按 Q 丢炸药桶';
 else if(t<2.7)hint='A / D 变道　 按住空格漂移，松开加速';
 else if(c.gear==='shield'&&c.alert>0)hint='按 E 开盾';
 else if(c.gear&&t<16)hint='按 E 使用'+C.items[c.gear];
 else if(!c.trap&&t<9)hint='按住 R 回看　 按 Q 丢炸药桶';
 else if(c.drift>=.96)hint='松开空格！';
 else if(left<260&&left>90&&c.rank>1&&c.draft<.6)hint='跟准前车，借尾流反超';
 show($('#hint'),hint);
 messages(s,events);miniMap(s);
}
// Smooth authoritative 15 Hz snapshots between packets. No client sends
// a position, speed, pickup, ranking, or finish time to the room.
function smooth(s,dt,now){
 let a=1-Math.exp(-dt*(game?80:25));
 const age=game?rest:Math.max(0,Math.min(.08,(now-latest)*.001));
 const tr=C.course(s.map);
 const cars=s.cars.map(c=>{
  const prev=rendered?.cars[c.id],next={...c};
  if(!prev||c.finish||prev.route!==c.route||Math.abs(prev.s-c.s)>8)return next;
  const gate=tr.gates[c.route];
  const forward=c.v*(gate?.ratio||1)*age;
  next.s=C.mix(prev.s,c.s+forward,a);
  next.x=C.mix(prev.x,c.x+c.vx*age,a);next.vx=C.mix(prev.vx,c.vx,a);
  return next;
 });
 rendered={...s,cars};return rendered;
}
function frame(now){
 if(!state||state.phase==='end')return;
 const dt=Math.max(0,Math.min(.2,(now-last)/1000));last=now;
 if(!paused&&pad.hidden){
  if(game){
   rest+=dt;
   while(rest>=C.DT&&game.phase!=='end'){C.step(game);review.observe(game);rest-=C.DT}
  }
  const events=state.events.filter(e=>e.id>shown);
  if(events.length)shown=events.at(-1).id;
  if(state.cars[me].finish)scene.lookBack(false);
  const drawn=smooth(state,dt,now);
  scene.render(drawn,me,dt,events);hud(state,events);
  if(dt>.001&&dt<.17){
   frameCost+=dt;frames++;
   if(frames===42){
    if(frameCost>1.77&&scene.quality>.68){scene.quality=Math.max(.68,scene.quality*.83);scene.resize()}
    else if(frameCost<.82&&scene.quality<1){scene.quality=Math.min(1,scene.quality+.04);scene.resize()}
    frameCost=frames=0;
   }
  }
  if(state.phase==='end'){finish();return}
 }
 raf=requestAnimationFrame(frame);
}

const actions={
 sector,
 prev:()=>{map=(map+2)%3;setup()},next:()=>{map=(map+1)%3;setup()},level:()=>{level=(level+1)%3;setup()},
 home:stop,solo:single,online:()=>online(),create:()=>enter('create'),join:()=>joinBox(),
 map:el=>send({op:'map',map:Number(el.dataset.index)}),copy:invite,start:()=>send({op:'start'}),
 again:()=>send({op:'again'}),another:()=>{map=(map+1)%3;single()},
 help,pause,resume,notes:()=>notes(true),return:()=>notes(false),
 audio:()=>{sound=!sound;set('cart-sound',sound?'1':'0');soundUI();tone(740)}
};
document.addEventListener('click',e=>{
 const el=e.target.closest('button[data-act]');
 if(!el||el.disabled)return;
 const id=el.dataset.act;el.blur();if(id!=='audio')tone(390,.085);actions[id]?.(el);
});
const driveKeys=['ArrowLeft','ArrowRight','ArrowDown','KeyA','KeyD','KeyS','Space','KeyQ','KeyE','KeyR'];
document.addEventListener('keydown',e=>{
 if(e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return;
 if(e.key==='Escape'){
  e.preventDefault();if(e.repeat)return;
  if(!pad.hidden)notes(false);
  else if(panel==='pause')resume();
  else if(!panel)pause();
  else if(panel!=='lobby'&&panel!=='result')stop();
  return;
 }
 if(!pad.hidden)return;
 if(e.target instanceof HTMLInputElement){
  if(e.key==='Enter'&&!e.repeat&&panel==='online')enter('create');
  return;
 }
 if(e.code==='KeyB'){if(!e.repeat)notes(true);e.preventDefault();return}
 if(!state||panel||!driveKeys.includes(e.code)||state.phase==='end')return;
 e.preventDefault();if(e.repeat||keys.has(e.code))return;
 keys.add(e.code);
 if(e.code==='KeyE'||e.code==='KeyQ'){
  if(state.phase==='play')control(e.code==='KeyE'?{use:true}:{trap:true});
 }else control();
});
document.addEventListener('keyup',e=>{
 if(!keys.delete(e.code)||!state||panel)return;
 if(e.code==='Space')review.release(state.cars[me],state.time);
 control();
});
function blur(){keys.clear();control();if(game&&!panel&&pad.hidden)pause()}
$('textarea').oninput=()=>set('hall-notes',$('textarea').value);
window.addEventListener('blur',blur);
window.addEventListener('resize',()=>{if(!race.hidden)scene?.resize()});
window.addEventListener('pagehide',()=>{disconnect();roundOff();turn=0});
window.addEventListener('pageshow',e=>{if(e.persisted)restoreSeat()});
document.addEventListener('visibilitychange',()=>{if(document.hidden)blur()});
field.addEventListener('webglcontextlost',e=>{
 e.preventDefault();stop();scene=null;notice('绘图连接中断，请重新开跑');
});
all('[data-icon]').forEach(el=>el.insertAdjacentHTML('afterbegin',icon(el.dataset.icon)));
$('#bomb .token').innerHTML=token('bomb');
setup();soundUI();
if(window.seatScreen)socket({});
const code=new URLSearchParams(location.search).get('room');
if(/^\d{4}$/.test(code||'')){saveSeat(null);online(code);history.replaceState(null,'',location.pathname)}
else restoreSeat();
