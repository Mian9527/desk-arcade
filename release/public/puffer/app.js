'use strict';
const $=s=>document.querySelector(s);
const icons={
  chat:'M5 4h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-8l-6 4v-4a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3ZM7 9h10M7 13h6',
  back:'M20 12H4m7-7-7 7 7 7',help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6Q12 12 12 14m0 3h.01',
  user:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M4 21a8 7 0 0 1 16 0',
  group:'M14 8a4 4 0 1 1-8 0 4 4 0 0 1 8 0M2 20q1-6 8-6t8 6m-1-16q6 4 0 8m1 3q4 1 4 5',
  mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
  note:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',play:'M7 4 20 12 7 20Z',
  enter:'M13 4h7v16h-7M3 12h12l-5-5m5 5-5 5',close:'M6 6l12 12M6 18 18 6',
  copy:'M9 7V3h12v14h-3M3 7h12v14H3z',flag:'M5 22V3q4-3 8 0t8 0v11q-4 3-8 0t-8 0',
  bolt:'M14 2 4 14h7l-1 8 10-12h-7z', shell:'M9 20 2 10a10 10 0 0 1 20 0l-7 10H9ZM7 8l4 12m1-14v14m5-12-4 12'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(e=>e.outerHTML=icon(e.dataset.icon));
const home=$('#home'),table=$('#table'),pop=$('#pop'),panel=$('#panel'),nick=$('#nick'),size=$('#size');
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const read=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{localStorage.setItem(k,v)}catch{}};
let state,ws,deadline=0,audio,toastId,connected=false;
let advanced=read('puffer-mode')==='1', sound=read('puffer-sound')!=='0';
nick.value=read('puffer-nick')||'';
const fmt=v=>v.toLocaleString('en-US');
const btn=(op,text,css='')=>'<button class="'+css+'" data-do="'+op+'">'+text+'</button>';
function seats(n,allowNone=false){
  let html=allowNone?'<option value="0">不补电脑</option>':'';
  for(let i=2;i<=10;i++)html+='<option value="'+i+'" '+(i===n?'selected':'')+'>'+(allowNone?'补至 ':'')+i+' 人局</option>';
  return html;
}
size.innerHTML=seats(Number(read('puffer-size'))||4);
const rounds=$('#rounds');
function roundOptions(selected){
  return Array.from({length:30},(_,i)=>'<option value="'+(i+1)+'"'+(i+1===selected?' selected':'')+'>'+(i+1)+' 轮</option>').join('');
}
const preferred=Number(read('puffer-rounds'));
rounds.innerHTML=roundOptions(Number.isInteger(preferred)&&preferred>=1&&preferred<=30?preferred:8);
function mode(){
  document.querySelectorAll('#home [data-mode]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.mode===+advanced));
}
mode();
function soundButton(){
  const b=$('[data-do=audio]');
  b.innerHTML=icon(sound?'sound':'mute');
  b.title=sound?'关闭音效':'开启音效';
  b.setAttribute('aria-pressed',sound);
}
soundButton();
function chime(notes){
  if(!audio||!sound||!$('#pad').hidden||document.hidden)return;
  notes.forEach((hz,i)=>{
    const o=audio.createOscillator(),v=audio.createGain(),t=audio.currentTime+i*.09;
    o.frequency.value=hz;o.connect(v);v.connect(audio.destination);
    v.gain.setValueAtTime(.12,t);v.gain.exponentialRampToValueAtTime(.0001,t+.23);
    o.start(t);o.stop(t+.24);
  });
}
function toast(msg){
  clearTimeout(toastId);
  const el=$('#toast');
  (pop.open?pop:document.body).append(el);
  el.textContent=msg;el.hidden=false;
  toastId=setTimeout(()=>el.hidden=true,2600);
}
function modal(title,html){
  panel.innerHTML='<div class="bar"><h2>'+title+'</h2><button aria-label="关闭" data-do="close">'+icon('close')+'</button></div>'+html;
  pop.showModal();
}
pop.addEventListener('close',()=>{if(!pop.open)panel.replaceChildren()});
function help(){
  modal('怎么玩','<article><h3 data-manual>选一张题牌</h3><p>每轮三张牌，至少一张标有「奇闻」。选题的人先报一个正整数。之后依次报更大的数，或者质疑上一家吹牛。开牌后可点「查出处」核对奇闻。</p>'+
    '<h3>超过才算吹牛</h3><p>上家报得比答案大，上家吃罚分。小于或等于答案，质疑者吃罚分。比如答案是 50，报 50 安全，报 51 就可以抓他。</p>'+
    '<h3>罚分越少越好</h3><p>开局前房主可选 1 至 30 轮，默认 8 轮。质疑者下一轮先手。每 4 轮涨潮一次，当轮每张牌多 1 分。最后一轮先揭晓答案，再按净罚分排名，最低者获胜，可并列。</p>'+
    '<h3>进阶局</h3><p>报数至少是上家的两倍，获得一枚贝壳，每人每轮限一枚。每枚可抵 1 分，最低抵至 0。</p><p>被质疑时可直接开牌或反击。对方可以坚持，让输家吃双倍罚分，或撤回质疑并继续加码。每轮限一次反击，报到 99,999,999 直接接受质疑。</p>'+
    '<h3>联机</h3><p>每步 35 秒。超时默认选第一张、首报 1、质疑、开牌或坚持。离席由电脑接手。单人思考不限时。</p></article>');
}
function joinBox(code=''){
  modal('加入房间','<form id="join"><input maxlength="10" id="guest" aria-label="加入昵称" placeholder="昵称" value="'+esc(nick.value)+'" required><input inputmode="numeric" maxlength="4" id="code" aria-label="房间号" placeholder="四位房间号" pattern="[0-9]{4}" required value="'+esc(code)+'"><button class="gold">进入房间</button></form>');
  $(nick.value?'#code':'#guest').focus();
}
// Keep the composer and scroll position outside the frequently replaced board.
const roomView=$('#roomView'),chat=$('#chat'),chatToggle=$('#chatToggle'),log=$('#chatLog');
const message=$('#message'),unread=$('#unread'),latest=$('#latest');
const compact=matchMedia('(max-width:1149px), (max-aspect-ratio:4/5)');
function readChat(){
  log.scrollTop=log.scrollHeight;
  unread.hidden=latest.hidden=true;
  unread.textContent='';
}
function toggleChat(open){
  if(window.ArcadeChat)return;
  open=!!(open&&state?.code);
  chat.hidden=!open;
  chatToggle.setAttribute('aria-expanded',String(open));
  roomView.classList.toggle('chatting',open);
  $('#shade').hidden=!(open&&compact.matches);
  table.inert=open&&compact.matches;
  if(open){readChat();tick()}
  else if(chat.contains(document.activeElement))document.activeElement.blur();
}
function initChat(){
  chatToggle.hidden=!state?.code;
  log.replaceChildren();
  message.value='';
  readChat();
  toggleChat(!compact.matches);
}
function chatOptions(g){
  const mode=!g?'lobby':g.phase==='end'?'end':'play';
  const phrases=$('#phrases');
  if(phrases.dataset.mode===mode)return;
  phrases.dataset.mode=mode;
  const lines={lobby:['准备好了','等一下','开局吧'],play:['我不信','再加点','好家伙'],end:['再来一局','厉害了','下次见']};
  phrases.replaceChildren(...lines[mode].map(text=>{
    const b=document.createElement('button');
    b.textContent=text;
    b.onclick=()=>send('chat',{text});
    return b;
  }));
}
function nearBottom(){return log.scrollHeight-log.clientHeight-log.scrollTop<28}
function receiveChat(m){
  if(!state?.code||state.code!==m.code)return;
  if(m.mine&&message.value.trim()===m.text)message.value='';
  const follow=m.mine||nearBottom();
  const item=document.createElement('div'),meta=document.createElement('small'),body=document.createElement('p');
  if(m.mine)item.className='self';
  meta.textContent=(m.mine?'我':m.name)+'  '+new Date(m.time).toLocaleTimeString('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
  body.textContent=m.text;
  item.append(meta,body);
  log.append(item);
  if(log.childElementCount>100)log.firstElementChild.remove();
  if(!chat.hidden&&$('#pad').hidden&&!pop.open&&!document.hidden&&follow)readChat();
  else if(!m.mine){
    unread.textContent=String(Math.min(100,Number(unread.textContent)+1));
    unread.hidden=latest.hidden=false;
  }
}
function submitChat(){
  const text=message.value.replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu,' ').replace(/[\u061c\u200b\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu,'').trim();
  if(!text)return;
  if(Array.from(text).length>120)return toast('每条消息最多 120 个字');
  message.value=text;
  if(send('chat',{text}))message.focus({preventScroll:true});
}
chatToggle.onclick=()=>toggleChat(chat.hidden);
$('#closeChat').onclick=$('#shade').onclick=()=>{toggleChat(false);chatToggle.focus({preventScroll:true})};
$('#myTurn').onclick=()=>{
  toggleChat(false);
  const target=$('#amount')||$('.stage button:not([data-do=recap])');
  target?.focus({preventScroll:true});
  target?.scrollIntoView({block:'nearest'});
};
compact.addEventListener('change',()=>toggleChat(!compact.matches));
latest.onclick=readChat;
log.onscroll=()=>{if(!chat.hidden&&nearBottom()&&!latest.hidden)readChat()};
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&!chat.hidden&&$('#pad').hidden&&!pop.open&&!latest.hidden&&nearBottom())readChat();
});
let away=false;
window.addEventListener('pagehide',()=>{away=true;connected=false;ws?.close();if(state)reset()});
window.addEventListener('pageshow',e=>{if(e.persisted){away=false;connect()}});
function connect(){
  if(away||ws?.readyState===0||ws?.readyState===1)return;
  ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/puffer/play');
  window.ArcadeChat?.attach(ws);
  ws.onopen=()=>{connected=true};
  ws.onclose=e=>{
    if(e.target!==ws)return;
    connected=false;
    if(state){reset();toast('连接已断开，已离开牌桌')}
    if(!away)setTimeout(connect,1800);
  };
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data);
    if(msg.type==='error')return toast(msg.message);
    if(msg.type==='chat')return receiveChat(msg);
    if(msg.type!=='table')return;
    const prev=state;
    if(pop.open&&(!prev||(prev.game?.phase==='end'&&!msg.game)))pop.close();
    state=msg;deadline=Date.now()+msg.remaining;
    if(!prev)initChat();
    const g=msg.game;
    if(g&&g.phase!=='end'&&msg.rev!==prev?.rev){
      if(g.result)chime(g.result.loser===msg.me?[360,240,160]:[440,660,880]);
      else if(g.turn===msg.me)chime([600,800]);
      else chime([340]);
    }
    render();
  };
}
function send(op,data={}){
  if(!connected||ws.readyState!==1)return toast('正在连接牌桌，请稍后重试');
  ws.send(JSON.stringify({op,rev:state?.rev,...data}));
  return true;
}
function enter(op,code){
  const name=nick.value.trim();
  if(!name&&op!=='solo'){toast('请先输入昵称');nick.focus();return}
  save('puffer-nick',name);save('puffer-size',size.value);save('puffer-mode',+advanced);
  if(op!=='join')save('puffer-rounds',rounds.value);
  send(op,{name,code,size:+size.value,advanced,rounds:+rounds.value});
}
function reset(){
  state=null;home.hidden=false;roomView.hidden=true;table.innerHTML='';
  initChat();
  document.body.classList.remove('playing');
  $('#exit').innerHTML=icon('back')+'街机厅';
  if(pop.open)pop.close();
  history.replaceState(null,'','/puffer/');
}
function avatar(i){
  const colors=['#ffbe36','#ff7963','#42dda9','#a295ff','#55d4fc','#ff94bf','#ccdd64','#ff9968','#9abaff','#7bdfde'];
  return '<span class="face" style="--fish:'+colors[i]+'"><i></i></span>';
}
function lobby(){
  const {code,host,advanced,names,me,size}=state;
  return '<div class="lobby box"><div class="bar"><h2>房间 '+code+'</h2>'+btn('copy',icon('copy')+'复制邀请')+'</div>'+
    '<div class="people">'+names.map((n,i)=>'<div>'+avatar(i)+'<b>'+esc(n)+'</b>'+(i===0?'房主':i===me?'我':'')+'</div>').join('')+'</div>'+
    (host?'<div class="row room-options"><select id="type" aria-label="玩法"><option value="0">基础局</option><option value="1" '+(advanced?'selected':'')+'>进阶局</option></select><select id="fill" aria-label="电脑人数">'+seats(size,true)+'</select><select id="roomRounds" aria-label="房间轮数">'+roundOptions(state.rounds)+'</select></div><button data-do="start" class="gold" '+(names.length<2?'disabled':'')+'>'+(names.length<2?'等待同伴加入':'开始对局')+'</button>':
      '<p>'+(advanced?'进阶局':'基础局')+' · '+state.rounds+' 轮 · '+(size>names.length?'补至 '+size+' 人 · ':'')+'等待房主开局</p>')+'</div>';
}
function invitation(){
  const path=location.origin+'/puffer/?room='+state.code;
  const field=document.createElement('textarea');
  field.value=path;field.style.position='fixed';field.style.left='-999px';document.body.append(field);field.select();
  let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();
  if(ok)toast('邀请链接已复制');else modal('邀请链接','<input id="address" readonly value="'+esc(path)+'">');
}
const who=i=>i===state.me?'你':esc(state.game.players[i].name);
const score=p=>Math.max(0,p.points-p.shells);
function scores(g){
  return '<aside class="box"><div class="bar"><h3>牌桌</h3><small>'+(g.advanced?'贝壳　':'')+'净罚分</small></div><div class="players">'+
    g.players.map((p,i)=>'<div class="player '+(!g.result&&i===g.turn?'active':'')+'">'+avatar(i)+'<b>'+esc(p.name)+'</b>'+
      (i===state.me?'<small>我</small>':state.seats.includes(i)?'':'<small>电脑</small>')+
      (g.advanced?'<em>'+icon('shell')+p.shells+'</em>':'')+'<strong>'+score(p)+'</strong></div>').join('')+'</div></aside>';
}
function pick(g,mine){
  return '<div class="pick"><h2>'+(mine?'挑一张题牌':who(g.turn)+' 正在选题')+'</h2>'+
    '<div class="cards">'+g.cards.map((c,i)=>'<button data-pick="'+i+'" '+(mine?'':'disabled')+'>'+
      (c.featured?'<span class="curiosity">奇闻</span>':'<span>0'+(i+1)+'</span>')+
      '<i aria-hidden="true">★</i><b>'+esc(c.category)+'</b><small>罚 '+c.cost+' 分</small></button>').join('')+'</div>'+
    '<p>'+(g.round%4===0?'涨潮了，本轮每张牌已加 1 分':'选题的人先报数')+'</p></div>';
}
function actions(g,mine,last){
  if(!mine)return '<div class="wait"><i></i>'+who(g.turn)+({bid:' 正在考虑',defend:' 正在考虑是否反击',decide:' 正在考虑是否坚持'}[g.phase])+'</div>';
  if(g.phase==='defend')return '<h3>'+who(g.challenger)+' 质疑你！</h3><div class="row">'+btn('open','开牌')+btn('counter','反击 ×2','coral')+'</div>';
  if(g.phase==='decide')return '<h3>上家反击！坚持就翻倍</h3><div class="row">'+btn('withdraw','撤回并加码')+btn('insist','坚持质疑','coral')+'</div>';
  const canBid=!last||last.value<99999999, min=(last?.value||0)+1;
  const quick=last?[min,last.value+10,last.value*2].map((v,i)=>v<=99999999?'<button type="button" data-fill="'+v+'">'+['+1','+10','×2'][i]+'</button>':'').join(''):'';
  return '<form id="bid">'+(canBid?'<div class="choices"><input id="amount" inputmode="numeric" autocomplete="off" maxlength="8" aria-label="报数" placeholder="'+(last?'至少 '+fmt(min):'输入正整数')+'">'+quick+'</div>':'')+
    '<div class="row">'+(canBid?'<button class="gold">'+(g.mustRaise?'撤回后加码':last?'加码':'报数')+'</button>':'')+(last&&!g.mustRaise?'<button type="button" class="coral" data-do="challenge">质疑</button>':'')+'</div></form>';
}
function result(r){
  const source=r.source?'<a class="source" href="'+esc(r.source)+'" target="_blank" rel="noopener noreferrer">查出处 ↗</a>':'';
  return '<div class="result"><small>正确答案</small>'+source+'<h2>'+fmt(r.answer)+' '+esc(r.unit)+'</h2><p>'+who(r.bid.seat)+' 报了 '+fmt(r.bid.value)+'，'+who(r.challenger)+' 质疑'+(r.over?'成功':'失败')+'</p><b>'+who(r.loser)+' +'+r.penalty+' 罚分'+(r.double?'（反击翻倍）':'')+'</b></div>';
}
function board(g,mine){
  const q=g.question,last=g.bids.at(-1);
  const card='<div class="prompt"><div class="bar"><b>'+esc(q.category)+(q.unit?' · '+esc(q.unit):'')+'</b><span>罚 '+q.cost+' 分</span></div><h2>'+esc(q.text)+'</h2></div>';
  if(g.result){
    const lastRound=g.round===g.rounds;
    const action=state.host?btn('next',lastRound?'查看结算':'下一轮','gold'):'';
    const countdown=lastRound&&!state.solo?'<small id="settlementTimer"></small>':'';
    return card+result(g.result)+action+countdown+(!state.host&&!lastRound?'<p>即将进入下一轮</p>':'');
  }
  const track=g.bids.slice(-4).map(b=>'<div><small>'+who(b.seat)+'</small><strong>'+fmt(b.value)+(b.bonus?icon('shell'):'')+'</strong></div>').join('');
  return card+'<div class="track">'+(track||'<p>'+who(g.turn)+' 先报数</p>')+'</div>'+
    '<div class="controls">'+actions(g,mine,last)+'</div>';
}
function end(g){
  const sorted=g.players.map((p,i)=>({...p,i,net:score(p)})).sort((a,b)=>a.net-b.net);
  const win=sorted.filter(p=>p.net===sorted[0].net);
  return '<div class="box final"><h2>'+(win.length===sorted.length?'全员平局':win.map(p=>who(p.i)).join('、')+' 获胜')+'</h2>'+
    '<div class="bar"><h3>最终成绩</h3><small>罚分　'+(g.advanced?'贝壳　':'')+'净罚分</small></div>'+
    sorted.map(p=>'<div class="rank">'+avatar(p.i)+'<b>'+esc(p.name)+'</b><span>'+p.points+'</span>'+(g.advanced?'<span>'+p.shells+'</span>':'')+'<strong>'+p.net+'</strong></div>').join('')+
    '<div class="row">'+btn('recap','逐轮回顾')+(state.host?btn('again',state.solo?'再来一局':'返回房间','gold'):'')+'</div></div>';
}
function recap(){
  const g=state.game;
  modal('逐轮回顾','<article>'+g.history.map((r,i)=>'<h3>第 '+(i+1)+' 轮 · '+esc(r.question)+'</h3>'+result(r)).join('')+'</article>');
}
function render(){
  home.hidden=true;roomView.hidden=false;
  document.body.classList.add('playing');
  $('#exit').innerHTML=icon('back')+'离开';
  const g=state.game;
  roomView.classList.toggle('inGame',!!g&&g.phase!=='end');
  $('#myTurn').hidden=!g||!!g.result||g.turn!==state.me;
  if(state.code)chatOptions(g);
  if(!g){table.innerHTML=lobby();return}
  if(g.phase==='end'){table.innerHTML=end(g);return}
  const mine=g.turn===state.me;
  table.innerHTML='<div class="layout"><div class="box stage"><div class="bar"><b>第 '+g.round+' / '+g.rounds+' 轮</b>'+
    '<small>'+(g.advanced?'进阶局':'基础局')+(state.solo?'':' · '+state.code)+'</small>'+
    (g.history.length?btn('recap','回顾'):'')+'</div><div class="clock"><i></i></div>'+
    (g.phase==='pick'?pick(g,mine):board(g,mine))+'</div>'+scores(g)+'</div>';
  tick();
  if($('#amount')&&matchMedia('(pointer:fine)').matches&&$('#pad').hidden&&!pop.open&&!table.inert&&!chat.contains(document.activeElement)&&document.activeElement?.id!=='arcade-chat')$('#amount').focus({preventScroll:true});
}
function tick(){
  const el=$('.clock i');
  if(!el||!state?.game)return;
  const g=state.game;
  const timer=$('#settlementTimer');
  if(timer){
    const label=Math.max(0,Math.ceil((deadline-Date.now())/1000))+' 秒后自动结算';
    if(timer.textContent!==label)timer.textContent=label;
  }
  if(!chat.hidden&&!$('#myTurn').hidden&&compact.matches){
    const label='轮到你了 · '+Math.max(0,Math.ceil((deadline-Date.now())/1000))+'s';
    if($('#myTurn').textContent!==label)$('#myTurn').textContent=label;
  }
  const duration=g.result?9000:state.seats.includes(g.turn)?35000:1650;
  el.style.transform='scaleX('+(state.remaining?Math.max(0,Math.min(1,(deadline-Date.now())/duration)):1)+')';
}
setInterval(tick,100);
function note(on){
  if(on&&pop.open)pop.close();
  $('#pad').hidden=!on;$('main').hidden=on;
  document.title=on?'随手记':'河豚吹牛局';$('link[rel=icon]').href=on?'data:,':'/mark.svg';
  if(on){$('#pad textarea').value=read('hall-notes')||'';$('#pad textarea').focus()}
}
$('#pad textarea').oninput=e=>save('hall-notes',e.target.value);
function leave(){
  if(!state)return;
  if(state.game&&state.game.phase!=='end')modal('离开牌桌？','<p>'+(state.solo?'本局进度不会保留。':'离开后由电脑接手，无法重新入座。')+'</p><div class="row">'+btn('close','继续玩')+btn('quit','离开','coral')+'</div>');
  else quit();
}
function quit(){send('leave');reset()}
$('#exit').onclick=e=>{if(state){e.preventDefault();leave()}};
document.addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  if(!audio&&window.AudioContext)audio=new AudioContext();
  const d=b.dataset;
  if(d.mode!=null){advanced=d.mode==='1';mode();return}
  if(d.pick!=null)return send('pick',{value:+d.pick});
  if(d.fill){$('#amount').value=d.fill;return}
  const ops={solo:()=>enter('solo'),create:()=>enter('create'),joinBox:()=>joinBox(),help,recap,
    copy:invitation,quit,close:()=>pop.close(),note:()=>note(true),back:()=>note(false),
    audio:()=>{sound=!sound;save('puffer-sound',+sound);soundButton();chime([620])}};
  if(d.do in ops)ops[d.do]();
  else if(d.do)send(d.do);
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='compose')return submitChat();
  if(e.target.id==='join'){
    nick.value=$('#guest').value;
    enter('join',$('#code').value);return;
  }
  if(e.target.id==='bid'){
    const input=$('#amount');
    if(!input||!/^\d{1,8}$/.test(input.value.trim()))return toast('请输入 1 至 8 位正整数');
    send('bid',{value:Number(input.value)});
  }
});
document.addEventListener('change',e=>{
  if(e.target.id==='type')send('settings',{advanced:!!+e.target.value});
  if(e.target.id==='fill')send('settings',{size:+e.target.value});
  if(e.target.id==='roomRounds'&&send('settings',{rounds:+e.target.value})){
    rounds.value=e.target.value;
    save('puffer-rounds',rounds.value);
  }
});
document.addEventListener('keydown',e=>{
  if(e.repeat||e.isComposing||e.ctrlKey||e.altKey||e.metaKey)return;
  if(e.key==='Escape'&&!$('#pad').hidden){note(false);return}
  if(e.key==='Escape'&&!pop.open&&!chat.hidden){toggleChat(false);chatToggle.focus({preventScroll:true});return}
  if(e.code==='KeyB'&&$('#pad').hidden&&!e.target.matches('textarea,#nick,#guest,#message')){e.preventDefault();note(true)}
});
connect();
const invite=new URLSearchParams(location.search).get('room');
if(/^\d{4}$/.test(invite))joinBox(invite);
