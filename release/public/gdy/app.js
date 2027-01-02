'use strict';
const R=Gdy,C=Cards,$=s=>document.querySelector(s);
const home=$('#home'),lobby=$('#lobby'),play=$('#play'),final=$('#final');
const modal=$('#modal'),feedback=$('#toast'),nick=$('#nick');
const paths={
 back:'M21 12H3m8-8-8 8 8 8',next:'m9 5 7 7-7 7',close:'M5 5l14 14M5 19 19 5',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4.5 2.6q-1.5.7-1.5 2.1M12 17v.1',
 gear:'M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 chat:'M3 4h18v13h-9l-6 4v-4H3zM7 9h10M7 13h5',
 book:'M5 4h14v17H5zM8 2v4m8-4v4M9 10h6m-6 4h6m-6 4h3',
 note:'M19 13v7H4V5h7m-3 11 1-4 10-10 3 3-10 10z',
 plus:'M12 4v16M4 12h16',join:'M13 4h7v16h-7M3 12h12l-5-5m5 5-5 5',
 mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
 sound:'M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8m3-11q6 7 0 14',
 bulb:'M8 16c0-3-3-3-3-7a7 7 0 1 1 14 0c0 4-3 4-3 7zM10 20h4M11 22h2',
 copy:'M8 8h13v13H8zM4 16H3V3h13v1',
 sort:'M6 3v18l-4-4m4 4 4-4m8 4V3l-4 4m4-4 4 4',
 bot:'M4 7h16v13H4zM8 12v2m8-2v2M12 7V3m-2 0h4M1 12v4m22-4v4M10 17h4',
 speed:'M3 6l8 6-8 6zM13 6l8 6-8 6z',time:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
 trophy:'M6 3h12v6a6 6 0 0 1-12 0zM6 5H2q0 7 5 7m11-7h4q0 7-5 7m-5 3v5M7 21h10',
 check:'M4 12l5 5L20 6',swap:'M3 8h17l-4-4m5 12H4l4 4'
};
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+paths[k]+'"/></svg>';
document.querySelectorAll('[data-icon]').forEach(n=>n.outerHTML=icon(n.dataset.icon));
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const btn=(op,label,cls='',attrs='')=>'<button data-do="'+op+'" class="'+cls+'" '+attrs+'>'+label+'</button>';
const read=(key,session=false)=>{try{return (session?sessionStorage:localStorage).getItem('gdy-'+key)}catch{return null}};
const save=(key,value,session=false)=>{try{(session?sessionStorage:localStorage).setItem('gdy-'+key,value)}catch{}};
let state=null,socket,joining,away=false,retry,pending=false;
let audio,toastId,sound=read('sound')!=='off',fast=read('fast')==='yes';
let face=Number(read('face'));
if(!ArcadePortraits.valid(face))face=0;
let prefs={...R.rules(),size:4,fill:0};
try{
  const s=JSON.parse(read('options'));
  if(s&&[2,3,4,5,6].includes(s.size)&&[0,2,3,4,5,6].includes(s.fill))
    prefs={...R.rules(s),size:s.size,fill:s.fill};
}catch{}
nick.value=read('name')||'';
const intent=new URLSearchParams(location.search).get('room');
const storedTicket=()=>read('ticket',true);
function notice(text){
  clearTimeout(toastId);
  (modal.open?modal:document.body).append(feedback);
  feedback.textContent=text;feedback.hidden=false;
  toastId=setTimeout(()=>feedback.hidden=true,2500);
}
function dialog(title,html,cls=''){
  if(modal.contains(feedback)){feedback.hidden=true;document.body.append(feedback)}
  modal.className=cls;
  modal.removeAttribute('aria-labelledby');
  modal.innerHTML='<div class="head"><h2>'+title+'</h2>'+btn('close',icon('close'),'icon','aria-label="关闭"')+'</div>'+html;
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function audioIcon(){
  const b=$('[data-do=sound]');
  b.innerHTML=icon(sound?'sound':'mute');
  b.title=sound?'关闭音效':'开启音效';b.setAttribute('aria-pressed',sound);
}
function wakeAudio(){
  if(!sound||!window.AudioContext)return;
  try{
    audio??=new AudioContext();
    if(audio.state==='suspended')audio.resume().catch(()=>{});
  }catch{}
}
function tone(key){
  if(!audio||!sound||document.hidden||!$('#pad').hidden)return;
  const notes={turn:[659,831,1109],draw:[660,784,988],tap:[550],play:[290,400],pass:[260],
    bomb:[205,100,65,45],win:[523,659,784,1046,1319],end:[523,392,330],chat:[660,880]}[key]||[470];
  notes.forEach((n,i)=>{
    const src=audio.createOscillator(),vol=audio.createGain(),boom=key==='bomb';
    const t=audio.currentTime+i*(boom?.05:key==='tap'||key==='play'?.04:.088);
    src.type=boom?'sawtooth':'triangle';src.frequency.setValueAtTime(n,t);
    if(boom||key==='play')src.frequency.exponentialRampToValueAtTime(n*.48,t+.1);
    vol.gain.setValueAtTime(key==='turn'?.18:key==='tap'?.1:.13,t);
    vol.gain.exponentialRampToValueAtTime(.0001,t+(boom?.47:key==='tap'?.07:.23));
    src.connect(vol);vol.connect(audio.destination);src.start(t);src.stop(t+.5);
  });
}
const packName=n=>R.deckSize(n)>R.PACK_SIZE?'两副牌':'一副牌';
const drawName=o=>o.all?'全桌补牌':'赢家补牌';
const seatCounts=[2,3,4,5,6];
const directChoices=window.CabinetChoice;
function rememberOptions(changes){
  prefs={...prefs,...changes};
  save('options',JSON.stringify(prefs));
}
function tableRules(row){
  row('all','一圈结束',[[false,'赢家补一张'],[true,'全桌各补一张']]);
  row('forced','跟牌',[[false,'可以主动过牌'],[true,'有牌必接']]);
  row('short','顺子和连对',[[false,'三张、两对起'],[true,'限三张、两对']]);
  row('wildTwo','大小王',[[true,'可当任意点数'],[false,'不能当 2']]);
}
const ruleAnchors=new Map();
function homeView(){
  $('.faceBtn').innerHTML=C.avatar(face);
  const start=$('#home .start');
  tableRules((key,label,choices)=>{
    if(!ruleAnchors.has(key)){
      const anchor=document.createElement('span');
      anchor.hidden=true;
      start.before(anchor);
      ruleAnchors.set(key,anchor);
    }
    directChoices.mount(ruleAnchors.get(key),{label,choices,value:prefs[key],
      choose:value=>{rememberOptions({[key]:value});homeView()}
    });
  });
  $('#prefs').hidden=directChoices.viewport.matches;
  directChoices.mount(start,{
    label:'单人桌人数',summary:packName(prefs.size),value:prefs.size,
    choices:seatCounts.map(n=>[n,n+'人']),
    choose:size=>{rememberOptions({size});homeView()}
  });
  $('#prefs span').textContent=prefs.size+' 人局 · '+packName(prefs.size)+' · '+drawName(prefs);
  $('#prefs').title='牌桌设置';
}
function avatars(){
  ArcadePortraits.pick(face,i=>{face=i;save('face',i);homeView()});
}
function setup(){
  const o=state?.opts||prefs;
  if(modal.contains(feedback)){feedback.hidden=true;document.body.append(feedback)}
  modal.className='settings';
  const {field}=window.cabinetSettings(modal,'牌桌设置','settings');
  function row(id,title,pairs){
    field(title,pairs,'opt-'+id,o[id]);
  }
  if(!directChoices.viewport.matches){
    if(!state)row('size','单人桌人数',seatCounts.map(n=>[n,n+' 人']));
    else row('fill','联机桌人数',[[0,'仅真人'],...seatCounts.filter(n=>n>state.users.length).map(n=>[n,'电脑补至 '+n+' 人'])]);
  }
  tableRules(row);
  if(!modal.open)modal.showModal();
  modal.scrollTop=0;
}
function saveSettings(){
  const next={...prefs,...Object.fromEntries([...$('#settings').querySelectorAll('select')].map(s=>{
    const key=s.id.slice(4);return [key,typeof prefs[key]==='boolean'?s.value==='1':Number(s.value)];
  }))};
  if(state&&!state.game&&state.host){
    if(!send('settings',{...next,fill:$('#opt-fill')?next.fill:state.opts.fill}))return;
  }
  rememberOptions(next);
  homeView();modal.close();
}
function manual(trigger){
  // The table menu and guide reuse the same dialog. Restore the menu only
  // when the player closes its guide, never on a transition to results.
  if(modal.contains(trigger)){
    modal.addEventListener('close',()=>{
      if(!play.hidden&&!modal.open){
        menu();
        modal.querySelector('[data-do=help]').focus();
      }
    },{once:true});
  }
  const o=state?.opts||prefs;
  dialog('干瞪眼 · 玩法','<div class="instructions"><h3 data-manual>先出完就赢</h3>'+
    '<p>2 至 4 人用一副牌（54 张），5 至 6 人用两副牌（108 张），电脑也算人数。庄家 6 张，其他人 5 张。庄家先出，从右手边开始逆时针接牌。上一局赢家坐庄。</p>'+
    '<h3>同牌型、同张数，只大一点</h3>'+
    '<div class="samples">'+[[[16],[21]],[[12,13],[18,19]],[[0,5,10],[6,11,14]],[[8,9,14,15],[12,13,16,17]]].map(([a,b])=>
      '<div>'+a.map(i=>C.small(i)).join('')+icon('next')+b.map(i=>C.small(i)).join('')+'</div>').join('')+'</div>'+
    '<p>点数从 3、4 一直到 K、A、2。单张 2 能压任何较小的单张，对 2 同理。2 不能进顺子或连对。'+
    (o.short?'本桌顺子限 3 张，连对限 2 对。':'顺子至少 3 张，连对至少 2 对。')+'</p>'+
    '<h3>王与炸弹</h3><p>大小王不能单出，可以搭配普通牌代替'+(o.wildTwo?'任意点数':'除 2 之外的点数')+'。王补顺子最高到 A，跟牌仍须刚好大一级。有多种配法时，在出牌上方点选大小。默认勾选较大的顺子，选好再点「出牌」。只剩一张王时点「不出」，等待补牌。</p>'+
    '<p>三张或四张同点数都是炸弹。任意两张王组成王炸。王炸 ＞ 四炸 ＞ 三炸 ＞ 普通牌。炸弹张数相同时直接比点数。</p>'+
    '<h3>轮到你时</h3><p>点牌或滑动选牌。选好后点「出牌」，也可以在手牌或牌桌上点鼠标右键。点桌面空白处或按 Esc 取消选牌。轮到你时，金色提示条会显示手中能接的牌。点「提示」可轮换推荐。'+(o.forced?'本桌有牌必接。':'可以选「不出」。')+
    '接不上也要点「不出」。有人接牌后，轮回来仍可继续接。</p>'+
    '<p>一圈没人接，'+(o.all?'从最后出牌者起逆时针各摸一张，摸完为止':'最后出牌者摸一张')+'，由最后出牌者先出。牌堆空了就不再补牌。</p>'+
    '<h3>记分</h3><p>输家每剩一张扣 1 分，一手没出再翻倍。炸弹使全桌倍率依次升到 2 倍、4 倍、8 倍，之后不再增加。赢家获得其余人扣掉的总分。连续再来会累计，返回房间重置。</p>'+
    '<p>出牌不限时。点「托管」后电脑代打，随时可以取消。联机掉线后保留座位 30 秒，刷新可回座。按 B 切换随手记，Esc 返回。</p></div><button class="manualDone" data-do="close">知道了</button>','book');
}
function joinBox(code=''){
  dialog('加入房间','<form id="join"><input id="joinNick" aria-label="加入昵称" placeholder="输入昵称" maxlength="10" autocomplete="off" value="'+esc(nick.value)+'" required>'+
    '<input id="code" inputmode="numeric" aria-label="房号" placeholder="四位房号" maxlength="4" autocomplete="off" pattern="[0-9]{4}" value="'+esc(code)+'" required>'+
    '<button class="gold">进入房间</button></form>');
  $(!nick.value?'#joinNick':'#code').focus();
}
function invite(){
  const field=document.createElement('input');
  field.value=location.origin+'/gdy/?room='+state.code;
  field.style.cssText='position:fixed;left:-9999px';document.body.append(field);
  field.select();let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();
  if(ok)notice('邀请链接已复制');
  else dialog('邀请链接','<input readonly value="'+field.value+'">');
}
function lobbyView(){
  const {opts:o,users,host,code}=state;
  const ready=users.length>=2&&users.every(u=>u.online);
  const seats=Array.from({length:6},(_,i)=>{
    const u=users[i],bot=!u&&i<o.fill;
    return '<div class="chair '+(!u?'empty':'')+'">'+(u?C.avatar(u.face):'<i>'+icon(bot?'bot':'plus')+'</i>')+
      '<b>'+esc(u?.name||(bot?'电脑补位':'空位'))+'</b><small>'+
      (!u?'':!u.online?'重连中':u.host?(u.seat===state.me?'房主 · 我':'房主'):u.seat===state.me?'我 · 已就位':'已就位')+'</small></div>';
  }).join('');
  lobby.innerHTML='<div class="panel room"><div class="head"><h2>房间 <strong>'+code+'</strong></h2>'+
    btn('invite',icon('copy')+'复制邀请')+'</div>'+
    '<div class="chairs">'+seats+'</div><div class="conditions">'+
    [packName(Math.max(users.length,o.fill)),drawName(o),o.forced?'有牌必接':'可以过牌',o.short?'短顺':'可长顺',o.wildTwo?'王可配 2':'王不配 2'].map(s=>'<span>'+s+'</span>').join('')+'</div>'+
    (host?'<div class="row">'+btn('setup',icon('gear')+'牌桌设置')+btn('start',ready?'开始游戏':users.length<2?'等待牌友':'等待重连','gold',ready?'':'disabled')+'</div>':'<p>等待房主开局</p>')+'</div>';
  if(host)directChoices.mount(lobby.querySelector('.conditions'),{
    label:'电脑补位',summary:users.length+' 位真人',value:o.fill,
    choices:[[0,'仅真人'],...seatCounts.filter(n=>n>users.length).map(n=>[n,'补至'+n+'人'])],
    choose:fill=>send('settings',{fill})
  });
}
directChoices.viewport.addEventListener('change',()=>{
  if(modal.open&&modal.classList.contains('settings'))modal.close();
  if(!state)homeView();else if(!state.game)lobbyView();
});
function updateTitle(){
  document.title=!$('#pad').hidden?'随手记':!play.hidden&&play.classList.contains('myturn')?'轮到你出牌 · 干瞪眼':'干瞪眼';
}
function screen(target){
  for(const el of [home,lobby,play,final])el.hidden=el!==target;
  document.body.classList.toggle('inside',target!==home);
  document.body.classList.toggle('playing',target===play);
  $('#exit').classList.toggle('hallReturn',target===home);
 $('#exit span').textContent=target===home?'‹ 返回街机厅':target===play?'菜单':'离开';
  // Keep the shared public chat launcher away from the last playable card.
  $('#chatBtn').hidden=!state?.code&&!(state?.solo&&$('#chat h3 button'));
  $('#logBtn').hidden=target!==play;
  $('#meta').innerHTML=target===play?(state.code?'<span>'+esc(state.code)+'</span>':'')+'<span>第 '+state.handNo+' 局</span>':'';
  if(target!==play){
    $('#myMove').hidden=true;play.classList.remove('myturn');updateTitle();
  }
}
function toggleChat(on){
  $('#chat').hidden=!on;
  if(on){
    const badge=$('#chatBtn sup');badge.hidden=true;badge.textContent='';
    const log=$('#messages');log.scrollTop=log.scrollHeight;
    if(matchMedia('(pointer:fine)').matches)$('#message').focus();
  }else $('#message').blur();
}
function receiveChat(m){
  if(!state?.code||state.code!==m.code)return;
  const log=$('#messages'),row=document.createElement('div');
  row.innerHTML=C.avatar(m.face)+'<div><b>'+esc(m.mine?'我':m.name)+'</b><span>'+esc(m.text)+'</span></div>';
  if(m.mine)row.className='own';
  log.append(row);if(log.childElementCount>100)log.firstElementChild.remove();log.scrollTop=log.scrollHeight;
  if(m.mine&&$('#message').value.trim()===m.text)$('#message').value='';
  if(!m.mine&&($('#chat').hidden||!$('#pad').hidden)){
    const badge=$('#chatBtn sup');badge.hidden=false;badge.textContent=Math.min(99,Number(badge.textContent)+1);
    tone('chat');
  }
  if(!play.hidden&&$('#chat').hidden)bubble(m.seat,m.text);
}
function notes(show){
  if(show)modal.close();
  $('main').hidden=show;$('#pad').hidden=!show;
  updateTitle();$('link[rel=icon]').href=show?'data:,':'/mark.svg';
  if(show){
    try{$('textarea').value=localStorage.getItem('hall-notes')||''}catch{}
    $('textarea').focus();
  }else $('textarea').blur();
}
$('textarea').oninput=e=>{try{localStorage.setItem('hall-notes',e.target.value)}catch{}};
function clearRoom(){
  state=null;joining=null;pending=false;
  clearTimeout(retry);save('ticket','',true);
  const old=socket;socket=null;old?.close();
  modal.close();toggleChat(false);$('#linkState').hidden=true;
  $('#chatBtn sup').hidden=true;$('#chatBtn sup').textContent='';$('#message').value='';
  for(const key of ['#messages','#hand','#seats','#center','#lobby','#final'])$(key).replaceChildren();
  cancelTable();screen(home);homeView();
  history.replaceState(null,'','/gdy/');
}
function receive(m){
  if(m.type==='chat')return receiveChat(m);
  if(m.type==='error'){joining=null;pending=false;notice(m.message);if(!play.hidden)controls();return}
  if(m.type==='gone'){clearRoom();notice(m.reason);return}
  if(m.type!=='room')return;
  m.ticket??=state?.ticket;
  const prev=state;
  const changed=!prev||prev.rev!==m.rev;
  if(!prev||prev.game?.phase!==m.game?.phase)modal.close();
  if(changed)pending=false;
  state=m;joining=null;if(m.ticket!==prev?.ticket)save('ticket',m.ticket,true);
  $('#linkState').hidden=true;
  if(prev?.game?.phase==='end'&&m.game?.phase!=='end')final.replaceChildren();
  if(!m.game){
    if(m.host&&prev?.host&&!prev.game&&prev.users.length===m.users.length&&prev.opts.fill!==m.opts.fill)
      rememberOptions({fill:m.opts.fill});
    if(prev?.game){
      for(const key of ['#hand','#seats','#me','#center'])$(key).replaceChildren();
    }
    screen(lobby);lobbyView();return;
  }
  if(m.game.phase==='end'){
    cancelTable();screen(final);resultView();
    if(changed)tone(m.game.winner===m.me?'win':'end');
    return;
  }
  screen(play);paintTable(prev,changed);
}
function connect(){
  if(away||socket?.readyState===0||socket?.readyState===1)return;
  clearTimeout(retry);
  const ws=socket=ArcadeRoom.open();
  window.ArcadeChat?.attach(ws);
  ws.onopen=()=>{
    if(ws!==socket)return;
    const ticket=state?.ticket||storedTicket();
    if(ticket)send('resume',{ticket});
    else if(joining)send(joining.op,joining);
  };
  ws.onclose=()=>{
    if(ws!==socket||away)return;
    pending=false;
    if(state||storedTicket()){
      $('#linkState').hidden=false;retry=setTimeout(connect,1200);
    }else if(joining){joining=null;notice('连接失败，请稍后重试')}
  };
  ws.onmessage=e=>{if(ws===socket)receive(ArcadeRoom.read(e))};
}
function send(op,fields={}){
  if(socket?.readyState!==1){notice('正在重新连接…');connect();return false}
  ArcadeRoom.send(socket,{op,rev:state?.rev,...fields});
  return true;
}
function enter(op,code){
  if(state||joining)return;
  if(storedTicket()){connect();return}
  const name=nick.value.trim();
  if(!name&&op!=='solo'){notice('请先输入昵称');(modal.open?$('#joinNick'):nick)?.focus();return}
  save('name',name);
  joining={op,code,name,face,autoFace:!read('face'),...prefs,fast};
  if(socket?.readyState===1)send(op,joining);
  else connect();
}
function quit(){
  if(socket?.readyState===1)send('leave');
  clearRoom();
}
function menu(){
  if(!state)return;
  if(play.hidden){quit();return}
  dialog('牌桌菜单','<div class="stack">'+btn('close','继续游戏','gold')+btn('help','查看玩法')+btn('history','出牌记录')+
    btn('leaveConfirm',state.solo?'结束本局':'离开房间','danger')+'</div>');
}
const ops={
  close:()=>modal.close(),help:manual,avatar:avatars,setup,joinBox:()=>joinBox(),
  solo:()=>enter('solo'),create:()=>enter('create'),invite,start:()=>send('start'),again:()=>send('again'),
  lobby:()=>send('lobby'),quit,chat:()=>state?.solo?$('#chat h3 button')?.click():toggleChat($('#chat').hidden),
  say:b=>send('chat',{text:b.textContent}),
  notes:()=>notes(true),return:()=>notes(false),
  sound:()=>{sound=!sound;save('sound',sound?'on':'off');audioIcon();wakeAudio();tone('tap')},
  leaveConfirm:()=>dialog('离开牌桌？','<p>'+(state.solo?'本桌战绩将会重置。':'离开后电脑接手你的牌，不能再次入座。')+'</p><div class="row">'+btn('close','取消')+btn('quit','离开','danger')+'</div>')
};
$('#exit').onclick=e=>{if(state){e.preventDefault();menu()}};
document.addEventListener('click',e=>{
  wakeAudio();
  const b=e.target.closest('button[data-do]');
  if(b)ops[b.dataset.do]?.(b);
});
document.addEventListener('submit',e=>{
  e.preventDefault();
  if(e.target.id==='settings')saveSettings();
  else if(e.target.id==='join'){nick.value=$('#joinNick').value;enter('join',$('#code').value)}
  else if(e.target.id==='compose'){
    const text=$('#message').value.trim();
    if(text&&send('chat',{text}))$('#message').focus();
  }
});
document.addEventListener('keydown',e=>{
  if(e.target.id==='arcade-chat'||e.isComposing||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return;
  if(e.key==='Escape'&&!$('#pad').hidden){notes(false);return}
  if(modal.open)return;
  if(e.key==='Escape'&&!$('#chat').hidden){toggleChat(false);return}
  if(e.target.matches('input,textarea,select'))return;
  if(e.code==='KeyB'){e.preventDefault();notes(true);return}
  if(play.hidden||!$('#pad').hidden)return;
  if(e.key==='Escape'&&!clearCards())menu();
  if(e.code==='KeyH')ops.hint();
  if(e.code==='Enter'&&!e.target.closest('button,a'))ops.play();
  if(e.code==='Space'&&!e.target.closest('button,a')){e.preventDefault();ops.pass()}
});
window.addEventListener('pagehide',()=>{
  away=true;socket?.close();
});
window.addEventListener('pageshow',e=>{
  if(e.persisted){away=false;if(state||storedTicket())connect()}
});
function boot(){
  audioIcon();homeView();screen(home);
  $('#phrases').innerHTML=['快出牌呀','干瞪眼了','好牌！','留我一手','再来一局'].map(s=>btn('say',s)).join('');
  if(window.seatScreen||storedTicket())connect();
  else if(/^\d{4}$/.test(intent))joinBox(intent);
}
